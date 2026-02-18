// content.js – versão robusta com scroll e extração direta do DOM

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function extractAllVideoIdsFromPlaylist() {
  // Certifica-se de que estamos numa playlist
  if (!window.location.pathname.startsWith('/playlist')) {
    return [];
  }

  const videoIds = new Set();

  // Função para coletar IDs visíveis
  function collectVisibleIds() {
    document.querySelectorAll('a[href*="/watch?v="]').forEach(link => {
      const url = new URL(link.href, 'https://www.youtube.com');
      const v = url.searchParams.get('v');
      if (v) videoIds.add(v);
    });
  }

  // Rolar até o final da playlist para carregar todos os vídeos
  const playlistContainer = document.querySelector('#contents.ytd-playlist-video-list-renderer');
  if (!playlistContainer) {
    // Tenta outro seletor comum
    collectVisibleIds();
    return Array.from(videoIds);
  }

  let lastHeight = 0;
  let attempts = 0;
  const maxAttempts = 20; // evita loop infinito

  while (attempts < maxAttempts) {
    collectVisibleIds();
    playlistContainer.scrollIntoView({ behavior: 'smooth', block: 'end' });
    await sleep(800); // espera o YouTube carregar mais vídeos

    const newHeight = playlistContainer.scrollHeight;
    if (newHeight === lastHeight) {
      // Nada novo foi carregado → fim da lista
      break;
    }
    lastHeight = newHeight;
    attempts++;
  }

  collectVisibleIds(); // coleta final
  return Array.from(videoIds);
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "getPlaylistVideos") {
    // Resposta assíncrona requer true
    extractAllVideoIdsFromPlaylist().then(ids => {
      sendResponse(ids);
    });
    return true; // necessário para respostas assíncronas
  }
});
