# YouTube Playlist → NotebookLM

Extensão para Chrome que extrai links de vídeos de playlists do YouTube para usar no NotebookLM.

## Recursos

- 🎯 Extrai todos os vídeos de uma playlist do YouTube
- ⏱️ Exibe duração total da playlist
- 🔄 Retry automático em caso de erros de conexão
- 🎨 Interface moderna com suporte a tema claro/escuro
- 📋 Botão para copiar todos os links
- 🚀 Abre direto no NotebookLM

## Como Usar

1. **Instalação**
   - Abra `chrome://extensions/`
   - Ative o "Modo do desenvolvedor"
   - Clique em "Carregar sem compactação"
   - Selecione a pasta da extensão

2. **Uso**
   - Abra uma playlist no YouTube
   - Clique no ícone da extensão (ou cole o link da playlist)
   - Clique em "Processar"
   - Copie os links e cole no NotebookLM

## Estrutura dos Arquivos

```
├── manifest.json    # Manifesto da extensão (Manifest V3)
├── popup.html      # Interface do popup
├── popup.js        # Lógica do popup
└── content.js      # Script injetado na página do YouTube
```

## Permissões

- `activeTab` - Acesso à aba ativa
- `https://www.youtube.com/*` - Acesso às páginas do YouTube

## Tecnologias

- JavaScript (Vanilla)
- HTML/CSS
- Chrome Extensions API (Manifest V3)

## Licença

MIT
