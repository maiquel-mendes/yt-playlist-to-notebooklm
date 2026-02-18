function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getVideoIdFromHref(href) {
  if (!href) return null;
  try {
    const url = new URL(href, 'https://www.youtube.com');
    const v = url.searchParams.get('v');
    if (v && v.length > 0) return v;
  } catch (e) {}
  
  const match = href.match(/[?&]v=([^&]+)/);
  return match && match[1] ? match[1] : null;
}

function parseDuration(durationStr) {
  if (!durationStr) return 0;
  
  const match = durationStr.match(/(\d+):(\d+)/);
  if (!match) return 0;
  
  const minutes = parseInt(match[1]) || 0;
  const seconds = parseInt(match[2]) || 0;
  
  if (durationStr.includes(':') && durationStr.split(':').length === 3) {
    const hours = minutes;
    return hours * 3600 + seconds * 60;
  }
  
  return minutes * 60 + seconds;
}

async function extractAllVideoIdsFromPlaylist() {
  if (!window.location.pathname.startsWith('/playlist')) {
    console.warn('[Content] Não é uma página de playlist');
    return [];
  }

  function collectFromPlaylistRenderers() {
    const videos = [];
    const seenIds = new Set();
    
    const elements = document.querySelectorAll('ytd-playlist-video-renderer');
    
    elements.forEach(video => {
      const link = video.querySelector('a[href*="/watch?v="]');
      if (!link) return;
      
      const href = link.getAttribute('href');
      const videoId = getVideoIdFromHref(href);
      if (!videoId || seenIds.has(videoId)) return;
      
      seenIds.add(videoId);
      
      let duration = 0;
      const durationEl = video.querySelector('#text') || 
                        video.querySelector('.ytp-time-duration') ||
                        video.querySelector('span[aria-label*="minuto"]') ||
                        video.querySelector('span[aria-label*="minute"]');
      
      if (durationEl) {
        const ariaLabel = durationEl.getAttribute('aria-label') || durationEl.textContent || '';
        duration = parseDuration(ariaLabel);
      }
      
      if (duration === 0) {
        const lengthText = video.textContent || '';
        const lengthMatch = lengthText.match(/(\d+):(\d+)/);
        if (lengthMatch) {
          duration = parseDuration(lengthMatch[0]);
        }
      }
      
      videos.push({ id: videoId, duration });
    });
    
    return videos;
  }

  let result = collectFromPlaylistRenderers();
  let selectorUsed = 'ytd-playlist-video-renderer';

  if (result.length === 0) {
    const fallbackSelectors = [
      '#contents.ytd-playlist-video-list-renderer a[href*="/watch?v="]',
      '#playlist a[href*="/watch?v="]',
      'ytd-playlist-video-list-renderer a[href*="/watch?v="]'
    ];

    for (const sel of fallbackSelectors) {
      const elements = document.querySelectorAll(sel);
      if (elements.length > 0) {
        selectorUsed = sel;
        const seenIds = new Set();
        elements.forEach(link => {
          const href = link.getAttribute('href');
          const videoId = getVideoIdFromHref(href);
          if (videoId && !seenIds.has(videoId)) {
            seenIds.add(videoId);
            result.push({ id: videoId, duration: 0 });
          }
        });
        if (result.length > 0) break;
      }
    }
  }

  const containerToScroll = document.querySelector('#contents') || 
                            document.querySelector('ytd-playlist-video-list-renderer') ||
                            document.documentElement;

  let lastHeight = 0;
  let attempts = 0;
  let sameHeightCount = 0;
  const maxAttempts = 30;
  const maxScrollTime = 30000;
  const scrollDelay = 800;
  const startTime = Date.now();

  while (attempts < maxAttempts) {
    if (Date.now() - startTime > maxScrollTime) {
      console.warn('[Content] Timeout de scroll atingido');
      break;
    }

    const current = collectFromPlaylistRenderers();
    
    if (current.length > result.length) {
      result = current;
    }

    try {
      containerToScroll.scrollIntoView({ behavior: 'smooth', block: 'end' });
    } catch (e) {
      window.scrollTo(0, document.body.scrollHeight);
    }
    
    await sleep(scrollDelay);

    let newHeight;
    try {
      newHeight = document.querySelector('#contents')?.scrollHeight || 
                  document.body.scrollHeight;
    } catch (e) {
      newHeight = document.body.scrollHeight;
    }

    if (newHeight === lastHeight) {
      sameHeightCount++;
      if (sameHeightCount >= 3) {
        break;
      }
    } else {
      sameHeightCount = 0;
    }
    lastHeight = newHeight;
    attempts++;
  }

  const finalResult = collectFromPlaylistRenderers();
  const seenIds = new Set(result.map(v => v.id));
  finalResult.forEach(v => {
    if (!seenIds.has(v.id)) {
      result.push(v);
    }
  });

  console.log(`[Content] Extraídos ${result.length} vídeos (seletor: ${selectorUsed})`);
  
  return result;
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "getPlaylistVideos") {
    extractAllVideoIdsFromPlaylist()
      .then(videos => {
        sendResponse({ success: true, videos });
      })
      .catch(err => {
        console.error('[Content] Erro na extração:', err);
        sendResponse({ success: false, error: err.message });
      });
    return true;
  }
});
