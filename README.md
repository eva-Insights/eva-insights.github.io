# XAI Eva Insights

Site de apresentação do trabalho de mestrado de Rodnney C. Machado (PPGES/UNIPAMPA, 2026): detecção de intrusões explicável e auditável para redes veiculares CAN e Wi-Fi, com SHAP, explicações em linguagem natural por LLMs e auditoria da fidelidade das explicações.

Publicado em: https://eva-insights.github.io

## Estrutura

- `index.html`: moldura da página (cabeçalho, rodapé, lightbox).
- `js/data.js`: todo o conteúdo, em português, espanhol e inglês (`SITE.pt`, `SITE.es`, `SITE.en`). Para editar textos, mexa só aqui.
- `js/app.js`: renderiza as seções a partir de `data.js`; idioma por `?lang=pt|es|en` ou pelo seletor.
- `js/theme-init.js`: aplica o tema claro/escuro antes da primeira pintura.
- `css/styles.css`: estilos, com variáveis de cor por domínio (CAN, Wi-Fi, auditoria).
- `img/`: figuras da dissertação e primeira página do artigo.

## Links

- Ferramenta: https://github.com/AI-Horizon-Labs/XAI-Eva-Insights
- Artigo (JBCS 2026): https://doi.org/10.5753/jbcs.2026.6210
