document.addEventListener('DOMContentLoaded', async () => {
  const statusEl = document.getElementById('status');
  const outputEl = document.getElementById('output');
  const linksEl = document.getElementById('links');

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab.url || !tab.url.includes('youtube.com/playlist')) {
      statusEl.textContent = '❌ Abra uma playlist do YouTube primeiro.';
      statusEl.className = 'error';
      return;
    }

    statusEl.textContent = '⏳ Carregando vídeos... (pode levar alguns segundos)';

    const videoIds = await chrome.tabs.sendMessage(tab.id, { action: "getPlaylistVideos" });

    if (!Array.isArray(videoIds) || videoIds.length === 0) {
      statusEl.innerHTML = '⚠️ Nenhum vídeo encontrado.<br>💡 Dica: role a playlist até o fim e tente novamente.';
      statusEl.className = 'error';
      return;
    }

    linksEl.value = videoIds.map(id => `https://www.youtube.com/watch?v=${id}`).join('\n');
    outputEl.style.display = 'block';
    statusEl.textContent = `✅ ${videoIds.length} vídeos encontrados!`;

    document.getElementById('openNotebook').addEventListener('click', () => {
      chrome.tabs.create({ url: 'https://notebooklm.google.com/' });
    });

  } catch (err) {
    console.error('[Popup Error]', err);
    statusEl.innerHTML = '❌ Falha na comunicação.<br>Verifique o console (Inspecionar popup).';
    statusEl.className = 'error';
  }
});
