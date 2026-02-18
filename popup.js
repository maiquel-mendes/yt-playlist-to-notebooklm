document.addEventListener('DOMContentLoaded', async () => {
  const statusEl = document.getElementById('status');
  const outputSection = document.getElementById('outputSection');
  const linksEl = document.getElementById('links');
  const urlInput = document.getElementById('playlistUrl');
  const processBtn = document.getElementById('processUrl');
  const themeToggle = document.getElementById('themeToggle');
  const sunIcon = document.getElementById('sunIcon');
  const moonIcon = document.getElementById('moonIcon');

  function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'light';
    setTheme(savedTheme);
  }

  function setTheme(theme) {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      sunIcon.style.display = 'block';
      moonIcon.style.display = 'none';
    } else {
      document.documentElement.removeAttribute('data-theme');
      sunIcon.style.display = 'none';
      moonIcon.style.display = 'block';
    }
    localStorage.setItem('theme', theme);
  }

  function toggleTheme() {
    const currentTheme = localStorage.getItem('theme') || 'light';
    setTheme(currentTheme === 'dark' ? 'light' : 'dark');
  }

  themeToggle.addEventListener('click', toggleTheme);

  function showLoading(message = 'Carregando vídeos...') {
    statusEl.innerHTML = `<span class="spinner"></span>${message}`;
    statusEl.className = 'status loading show';
  }

  function showError(message, tip = '') {
    let html = message;
    if (tip) {
      html += `<div class="tip">💡 ${tip}</div>`;
    }
    statusEl.innerHTML = html;
    statusEl.className = 'status error show';
  }

  function showSuccess(count, totalDuration = null) {
    let text = `✅ ${count} vídeos encontrados!`;
    if (totalDuration) {
      text += ` (${totalDuration})`;
    }
    statusEl.textContent = text;
    statusEl.className = 'status success show';
  }

  function formatDuration(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}h ${minutes}min`;
    }
    return `${minutes}min ${secs}s`;
  }

  function parsePlaylistUrl(url) {
    try {
      const urlObj = new URL(url);
      const listParam = urlObj.searchParams.get('list');
      if (listParam && url.includes('youtube.com/playlist')) {
        return listParam;
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  function updateStats(count, durationStr) {
    document.querySelector('#videoCount span').textContent = `${count} vídeos`;
    document.querySelector('#totalDuration span').textContent = durationStr || '0min';
  }

  async function processTab(tab, isRetry = false) {
    if (!tab || !tab.id) {
      showError('Nenhuma aba ativa encontrada.');
      return;
    }

    if (!tab.url || !tab.url.includes('youtube.com/playlist')) {
      showError('Abra uma playlist do YouTube primeiro.', 'URL deve conter youtube.com/playlist');
      return;
    }

    if (!isRetry) {
      showLoading('Carregando vídeos...');
    }

    const MAX_RETRIES = 3;
    const RETRY_DELAY = 2000;
    let result = null;
    let lastError = null;
    let gotResponse = false;
    let connectionError = false;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      if (attempt > 0) {
        showLoading(`Tentativa ${attempt + 1}/${MAX_RETRIES}...`);
        await new Promise(r => setTimeout(r, RETRY_DELAY));
      }

      lastError = null;
      connectionError = false;
      try {
        result = await chrome.tabs.sendMessage(tab.id, { action: "getPlaylistVideos" });
      } catch (e) {
        lastError = e;
        if (e.message && e.message.includes('Could not establish connection')) {
          connectionError = true;
        }
      }

      const runtimeError = chrome.runtime.lastError;
      
      if (result && typeof result === 'object' && result.success) {
        gotResponse = true;
        break;
      }
      
      if (connectionError || (runtimeError && runtimeError.message && 
          (runtimeError.message.includes('No message handler') || 
           runtimeError.message.includes('Could not establish connection')))) {
        console.log(`[Retry] Conexão perdida, recarregando página...`);
        try {
          await chrome.tabs.reload(tab.id);
          await new Promise(r => setTimeout(r, 2000));
        } catch (reloadErr) {
          console.warn('[Reload Error]', reloadErr);
        }
        continue;
      }
      
      if (runtimeError) {
        console.warn('[Attempt Error]', runtimeError);
      }
    }

    if (!gotResponse) {
      if (lastError || chrome.runtime.lastError) {
        console.error('[Error]', lastError || chrome.runtime.lastError);
        showError('Erro de conexão.', 'Recarregue a página da playlist e tente novamente.');
      } else {
        showError('Nenhum vídeo encontrado.', 'Role a playlist até o fim e tente novamente.');
      }
      return;
    }

    if (!result || typeof result !== 'object') {
      showError('Resposta inválida do content script.', 'Tente recarregar a página.');
      console.error('[Invalid Response]', result);
      return;
    }

    if (!result.success) {
      showError('Erro ao extrair vídeos.', result.error || 'Erro desconhecido');
      return;
    }

    const videoArray = result.videos || [];

    if (!Array.isArray(videoArray) || videoArray.length === 0) {
      showError('Nenhum vídeo encontrado.', 'Role a playlist até o fim e tente novamente.');
      return;
    }

    const validVideos = videoArray.filter(v => v && v.id && typeof v.id === 'string' && v.id.length > 0);
    
    if (validVideos.length === 0) {
      showError('Nenhum vídeo válido encontrado.', 'A estrutura da página pode ter mudado.');
      return;
    }

    const totalDuration = validVideos.reduce((sum, v) => sum + (v.duration || 0), 0);
    const durationStr = totalDuration > 0 ? formatDuration(totalDuration) : null;

    linksEl.value = validVideos.map(v => `https://www.youtube.com/watch?v=${v.id}`).join('\n');
    
    updateStats(validVideos.length, durationStr);
    
    outputSection.classList.add('show');
    showSuccess(validVideos.length, durationStr);

    document.getElementById('openNotebook').addEventListener('click', () => {
      chrome.tabs.create({ url: 'https://notebooklm.google.com/' });
    });

    document.getElementById('copyLinks').addEventListener('click', () => {
      linksEl.select();
      document.execCommand('copy');
      const btn = document.getElementById('copyLinks');
      const originalText = btn.textContent;
      btn.textContent = '✅ Copiado!';
      setTimeout(() => btn.textContent = originalText, 2000);
    });
  }

  function openAndProcessPlaylist(url) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs && tabs.length > 0) {
        const currentTab = tabs[0];
        
        showLoading('Abrindo playlist...');

        chrome.tabs.update(currentTab.id, { url: url }, (updatedTab) => {
          if (chrome.runtime.lastError) {
            showError('Erro ao abrir a aba.', chrome.runtime.lastError.message);
            return;
          }

          const checkAndProcess = () => {
            chrome.tabs.get(updatedTab.id, (tab) => {
              if (chrome.runtime.lastError) {
                showError('Erro ao verificar a aba.', chrome.runtime.lastError.message);
                return;
              }
              
              if (tab && tab.status === 'complete') {
                setTimeout(() => processTab(tab), 1000);
              } else {
                setTimeout(checkAndProcess, 500);
              }
            });
          };
          
          setTimeout(checkAndProcess, 1500);
        });
      } else {
        showError('Nenhuma aba encontrada.');
      }
    });
  }

  processBtn.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    if (!url) {
      showError('Cole uma URL de playlist do YouTube.');
      return;
    }

    const playlistId = parsePlaylistUrl(url);
    if (!playlistId) {
      showError('URL inválida.', 'Cole um link de playlist do YouTube (youtube.com/playlist?list=...)');
      return;
    }

    openAndProcessPlaylist(url);
  });

  initTheme();

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (tab && tab.url && tab.url.includes('youtube.com/playlist')) {
      urlInput.value = tab.url;
      processTab(tab);
    } else {
      statusEl.textContent = 'Cole o link da playlist acima ou abra uma.';
      statusEl.className = 'status info show';
    }
  } catch (err) {
    console.error('[Popup Error]', err);
    showError('Falha inesperada.', err.message || 'Verifique o console para detalhes.');
  }
});
