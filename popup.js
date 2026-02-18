document.addEventListener('DOMContentLoaded', async () => {
  const statusEl = document.getElementById('status');
  const outputEl = document.getElementById('output');
  const linksEl = document.getElementById('links');

  const TIMEOUT_MS = 15000;

  function showError(message, tip = '') {
    let html = `❌ ${message}`;
    if (tip) {
      html += `<br><span style="font-size:11px;color:#666">💡 ${tip}</span>`;
    }
    statusEl.innerHTML = html;
    statusEl.className = 'error';
  }

  function showSuccess(count) {
    statusEl.textContent = `✅ ${count} vídeos encontrados!`;
    statusEl.className = '';
  }

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab) {
      showError('Nenhuma aba ativa encontrada.');
      return;
    }

    if (!tab.id) {
      showError('ID da aba não disponível.');
      return;
    }

    if (!tab.url || !tab.url.includes('youtube.com/playlist')) {
      showError('Abra uma playlist do YouTube primeiro.', 'URL deve conter youtube.com/playlist');
      return;
    }

    statusEl.textContent = '⏳ Carregando vídeos... (pode levar alguns segundos)';
    statusEl.className = '';

    const timeoutPromise = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Timeout: content script não respondeu')), TIMEOUT_MS)
    );

    const messagePromise = chrome.tabs.sendMessage(tab.id, { action: "getPlaylistVideos" });
    
    let videoIds;
    try {
      videoIds = await Promise.race([messagePromise, timeoutPromise]);
    } catch (timeoutErr) {
      showError('Tempo limite excedido.', 'A playlist pode ser muito grande. Tente novamente.');
      return;
    }

    if (chrome.runtime.lastError) {
      console.error('[Runtime Error]', chrome.runtime.lastError);
      showError('Erro de comunicação.', 'Recarregue a página da playlist e tente novamente.');
      return;
    }

    if (!videoIds || typeof videoIds !== 'object') {
      showError('Resposta inválida do content script.');
      console.error('[Invalid Response]', videoIds);
      return;
    }

    if (!videoIds.success) {
      showError('Erro ao extrair vídeos.', videoIds.error || 'Erro desconhecido');
      return;
    }

    const videoArray = videoIds.ids;

    if (!Array.isArray(videoArray)) {
      showError('Resposta inválida do content script.');
      console.error('[Invalid Response]', videoArray);
      return;
    }

    if (videoArray.length === 0) {
      showError('Nenhum vídeo encontrado.', 'Role a playlist até o fim e tente novamente.');
      return;
    }

    const validIds = videoArray.filter(id => typeof id === 'string' && id.length > 0);
    
    if (validIds.length === 0) {
      showError('Nenhum ID de vídeo válido encontrado.', 'A estrutura da página pode ter mudado.');
      return;
    }

    linksEl.value = validIds.map(id => `https://www.youtube.com/watch?v=${id}`).join('\n');
    outputEl.style.display = 'block';
    showSuccess(validIds.length);

    document.getElementById('openNotebook').addEventListener('click', () => {
      chrome.tabs.create({ url: 'https://notebooklm.google.com/' });
    });

  } catch (err) {
    console.error('[Popup Error]', err);
    showError('Falha inesperada.', err.message || 'Verifique o console para detalhes.');
  }
});
