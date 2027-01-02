# Profundidade por volume, física e movimento

Data: 2027-01-01. Pedido do dono do projeto, com a landing de ambi.ai como referência inicial.

## Contexto

O visual "Doca" (0007) dependia de brilhos no fundo e de vidro em todos os painéis, um tratamento
genérico. O gráfico do painel era achatado: as maiores entradas deixavam os outros dias ilegíveis.

## Decisão

- Da referência fica a composição: título central, objetos em planos diferentes, texto com
  recuos que acende com a rolagem e fechamento em bloco. Nenhum recurso do site foi copiado.
- Os objetos são os produtos da demonstração, modelados em código com Three.js. Flutuam, reagem ao
  ponteiro, podem ser arremessados e, com a rolagem, voam para a prateleira.
- Profundidade vem de volume: saldo e fluxo são caixas cuja face da frente é a medida.
- Em seguida o dono pediu fumaça, vidro e mais realismo. A fumaça é uma simulação de fluido em
  WebGL 2, sem biblioteca; os painéis são de vidro para ela aparecer por trás. Isso substitui a
  regra anterior de fundo liso e vidro só em barras fixas.
- Metal, plástico, borracha e papelão têm relevo calculado no shader e luz de estúdio, sem baixar
  texturas.
- No gráfico, cada sentido ocupa a altura da sua maior barra, na mesma unidade, e há recorte de
  7, 14 e 30 dias. As cores passam no teste de daltonismo e contraste.
- Uma primeira versão só em CSS foi recusada pelo dono, que pediu GSAP, Three.js e física mesmo com
  a regra contrária do projeto. Esta decisão substitui aquela regra.
- Física com cannon-es, em JavaScript puro. O Rapier é mais rápido, mas é WASM e exigiria
  `wasm-unsafe-eval` na política de conteúdo; para cerca de 25 corpos não compensa.
- As caixas usam projeção oblíqua: a frente tem a altura exata do número, em pixels, e só a
  profundidade acompanha o ponteiro.

## Consequências

- O 3D pesa cerca de 180 kB comprimidos, baixados só por quem o vê, e para de desenhar quando nada
  se move ou a tela sai de vista.
- Sem WebGL ou com movimento reduzido, tudo aparece em HTML, SVG e CSS, já no lugar.
- A fumaça desenha sem parar na landing; no sistema, para cerca de 5 segundos depois do último
  movimento. Em máquina lenta a simulação reduz a própria resolução.
- As flutuações e a fumaça da abertura têm botão de pausa.
- As capturas em `docs/screenshots` mostram o visual antigo até serem refeitas.
