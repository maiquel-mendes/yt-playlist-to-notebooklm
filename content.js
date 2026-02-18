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

async function extractAllVideoIdsFromPlaylist() {
  if (!window.location.pathname.startsWith('/playlist')) {
    console.warn('[Content] Não é uma página de playlist');
    return [];
  }

  function collectFromPlaylistRenderers() {
    const videoIds = new Set();
    
    const videos = document.querySelectorAll('ytd-playlist-video-renderer');
    
    videos.forEach(video => {
      const link = video.querySelector('a[href*="/watch?v="]');
      if (link) {
        const href = link.getAttribute('href');
        const videoId = getVideoIdFromHref(href);
        if (videoId) videoIds.add(videoId);
      }
    });
    
    return { ids: videoIds, count: videos.length };
  }

  let result = collectFromPlaylistRenderers();
  let selectorUsed = 'ytd-playlist-video-renderer';

  if (result.ids.size === 0) {
    const fallbackSelectors = [
      '#contents.ytd-playlist-video-list-renderer a[href*="/watch?v="]',
      '#playlist a[href*="/watch?v="]',
      'ytd-playlist-video-list-renderer a[href*="/watch?v="]'
    ];

    for (const sel of fallbackSelectors) {
      const elements = document.querySelectorAll(sel);
      if (elements.length > 0) {
        selectorUsed = sel;
        elements.forEach(link => {
          const href = link.getAttribute('href');
          const videoId = getVideoIdFromHref(href);
          if (videoId) result.ids.add(videoId);
        });
        if (result.ids.size > 0) break;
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
    
    if (current.ids.size > result.ids.size) {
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
  finalResult.ids.forEach(id => result.ids.add(id));

  const uniqueIds = Array.from(result.ids).filter(id => id && typeof id === 'string' && id.length > 0);
  
  console.log(`[Content] Extraídos ${uniqueIds.length} vídeos (seletor: ${selectorUsed})`);
  
  return uniqueIds;
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "getPlaylistVideos") {
    extractAllVideoIdsFromPlaylist()
      .then(ids => {
        sendResponse({ success: true, ids });
      })
      .catch(err => {
        console.error('[Content] Erro na extração:', err);
        sendResponse({ success: false, error: err.message });
      });
    return true;
  }
});
