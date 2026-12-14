# Pasta `static` de uma marca

Guia de como montar `static/brand/<slug>/` para uma marca nova, usando a Rovaro como modelo.
`<slug>` é o nome curto da marca em minúsculas, sem espaço nem acento (ex.: `rovaro`, `fistel`).
É o mesmo nome da rota (`src/routes/<slug>/`) e do JSON (`src/lib/brands/<slug>.json`).

Tudo que está em `static/` vira público no site: o caminho `static/brand/rovaro/aplic/foto.png`
é servido em `/brand/rovaro/aplic/foto.png`, e é esse caminho (começando em `/brand/...`) que vai
no JSON.

## Visão geral

```text
static/brand/<slug>/
├── logo.svg                 ← logo principal (morph do topo, respiro, tamanho mínimo, rodapé)
├── footer.png               ← (opcional) imagem de encerramento acima do rodapé
├── aplic/                   ← aplicações da logo (grid colorido + preto e branco)
│   ├── Logo 1.svg
│   ├── Logo 1.png           ← (opcional) mesmo nome do SVG: vira o download PNG
│   ├── Logo 2.svg
│   ├── …
│   └── foto.png             ← (opcional, nome fixo) exemplo de logo sobre foto
├── mockup/                  ← fotos de mockups (scroll lateral)
│   ├── 1.png
│   └── …
├── misuse/                  ← usos incorretos
│   ├── stretched.svg
│   ├── …
│   └── chatgpt.png          ← (opcional, nome fixo) exemplo "com efeitos"
├── pattern/                 ← (opcional) patterns / texturas
│   ├── pattern-dark.png
│   └── pattern-light.png
├── fonts/                   ← (opcional) só se a fonte for arquivo local
│   └── MinhaFonte-Regular.woff2
└── download/                ← (opcional) pacote para baixar
    └── <slug>-logos.zip
```

Nenhuma seção é obrigatória. Se a pasta ou o item no JSON não existe, a seção simplesmente não
aparece na página.

**Nomes de arquivo:** espaços e maiúsculas funcionam (`Logo 1.svg`), mas prefira minúsculas com
hífen (`logo-1.svg`) em marcas novas. Os únicos nomes que **precisam** ser exatos são os
"fixos" marcados abaixo (`foto.png`, `chatgpt.png`, e o `.png` irmão de cada SVG em `aplic/`).

---

## Arquivos da raiz

### `logo.svg` — logo principal

| | |
|---|---|
| **Formato** | SVG vetorial (exportado do Illustrator com "Style Attributes / CSS interno") |
| **Usado em** | Morph do topo da página (DRAVV → marca), Área de Respiro, Tamanho Mínimo, rodapé |
| **No JSON** | `logos[0].src`, `clearspace[].src`, `minimumSize[].src` |

- Precisa ter `viewBox` justo (sem margem sobrando em volta do desenho): o diagrama de respiro e o
  tamanho mínimo medem a logo pelo `viewBox`.
- Formas como `rect`, `circle`, `polygon` funcionam (o morph converte em `path`), mas texto
  (`<text>`) não: converta textos em contorno antes de exportar.
- Na Rovaro o arquivo se chama `Logo 1.svg`. Para marcas novas, use `logo.svg`.

### `footer.png` — imagem de encerramento (opcional)

Foto ou composição em tela cheia mostrada logo antes do rodapé. Na Rovaro é 1920 × 1080.
Hoje é colocada direto na página da marca (`<img src="/brand/<slug>/footer.png">`), não pelo JSON.

---

## `aplic/` — Aplicações

Cada arquivo é uma variação da logo (cores, fundo, versão reduzida…) mostrada no grid colorido.

| Arquivo | O que é | Obrigatório |
|---|---|---|
| `Logo N.svg` (qualquer nome) | Uma variação da logo | Sim, ao menos um |
| `Logo N.png` | Mesmo nome do SVG ao lado: vira o botão "↓ PNG" daquela variação | Não. Sem ele, o PNG é gerado do SVG na hora |
| `foto.png` | **Nome fixo.** Logo aplicada sobre uma fotografia. Aparece no fim do bloco, com o aviso de contraste | Não |

No JSON, cada variação é um item em `applications`:

```json
{ "id": "<slug>-aplic-1", "src": "/brand/<slug>/aplic/Logo 1.svg", "backgroundColor": "#8A3B34" }
```

- `png` (opcional): caminho do PNG de download quando ele **não** tem o mesmo nome do SVG
  (ex.: a Naciopetro exporta `Horizontal 1@2000x.png` ao lado de `Horizontal 1.svg`).
- `backgroundColor`: cor do card. Se ficar de fora, o site escolhe a cor da paleta que dá mais
  contraste com a logo.
- `logoColor` / `subtextColor` (opcionais): recolorem o SVG. Só funcionam se o SVG usar as classes
  `.cls-1` (logo) e `.cls-2` (assinatura) num `<style>` interno, que é o padrão do Illustrator.
- A **faixa preto e branco** (Negativo / Positivo) é gerada a partir do **primeiro** SVG da lista
  (ou da aba ativa, se houver versões), pintado de preto e de branco. Não precisa de arquivo próprio.

### Marca com várias versões (abas)

Quando a logo tem versões diferentes (horizontal, vertical, só o símbolo…), as Aplicações viram
**abas**, uma por versão. Exemplo: a Naciopetro.

```text
aplic/
├── Horizontal 1.svg   Horizontal 1@2000x.png
├── Horizontal 2.svg   …
├── Vertical 1.svg     …
└── Marca 1.svg        …   (símbolo)
```

No JSON, liste as versões em `applicationVariants` (a ordem é a ordem das abas) e marque cada
aplicação com `variant`:

```json
"applicationVariants": [
  { "id": "horizontal", "name": { "pt": "Horizontal", "en": "Horizontal" } },
  { "id": "vertical", "name": { "pt": "Vertical", "en": "Vertical" } },
  { "id": "symbol", "name": { "pt": "Símbolo", "en": "Symbol" } }
],
"applications": [
  {
    "id": "<slug>-horizontal-1",
    "variant": "horizontal",
    "src": "/brand/<slug>/aplic/Horizontal 1.svg",
    "png": "/brand/<slug>/aplic/Horizontal 1@2000x.png",
    "backgroundColor": "#FFFFFF"
  }
]
```

- Cada aba mostra só as aplicações daquela versão, com a sua própria faixa preto e branco.
- As setas do modal navegam dentro da aba aberta.
- Sem `applicationVariants` (ou com uma versão só), o bloco continua sendo um grid único.
- Use também as outras versões nos blocos de **Área de Respiro** e **Tamanho mínimo** (uma entrada
  por versão, cada uma com seu `src` e seu `widthMm`).
- `foto.png`: na Rovaro, 1680 × 945. Qualquer proporção horizontal funciona.
- PNGs de download: exporte grandes (a Rovaro usa ~4000 px de largura) e com fundo transparente.

---

## `mockup/` — Mockups

Fotos da marca aplicada (embalagem, fachada, uniforme…), mostradas no scroll lateral.

- Nomes: `1.png`, `2.png`, `3.png`… (a ordem vem do JSON, não do nome).
- Tamanho: **1920 × 1080** (16:9) como a Rovaro. A partir de telas `lg` (1024 px) cada foto
  ocupa a tela inteira na altura e é cortada nas laterais, então deixe o assunto principal perto do
  centro.
- Peso: a pasta da Rovaro tem ~20 MB. Prefira JPG/WebP comprimido (~300–800 KB por foto) quando a
  foto não precisar de transparência.

```json
{ "id": "<slug>-mockup-1", "src": "/brand/<slug>/mockup/1.png" }
```

`caption` (`{ "pt": "...", "en": "..." }`) é opcional.

---

## `misuse/` — Usos incorretos

| Arquivo | O que é | Obrigatório |
|---|---|---|
| `stretched.svg`, `skewed.svg`, `reordered.svg`, `incomplete.svg`… | Cada um é a logo usada de um jeito errado (esticada, inclinada, elementos trocados, faltando parte…). Nomes livres | Ao menos um para a seção aparecer |
| `chatgpt.png` | **Nome fixo.** A logo "enfeitada" com efeitos (brilho, metal, sombra), PNG com **fundo transparente**. Aparece depois dos cards, num quadro escuro, com o aviso contra efeitos | Não |

```json
{
  "id": "<slug>-misuse-stretched",
  "src": "/brand/<slug>/misuse/stretched.svg",
  "label": { "pt": "Não distorça as proporções", "en": "Don't stretch or squash" },
  "description": { "pt": "A logo sempre escala por igual.", "en": "Always scale the logo evenly." }
}
```

- Exporte os erros com o mesmo `viewBox`/enquadramento da logo correta, para os cards ficarem
  alinhados.
- O nome `chatgpt.png` é sensível a maiúsculas no servidor. Se o arquivo vier com outro nome
  (ex.: `chatGPT.png` na Naciopetro), passe o caminho na página com `effectsSrc`.
- O fundo do quadro do `chatgpt.png` pode ser trocado pela página com
  `effectsBackground="#000000"` (a Rovaro usa preto).

---

## `pattern/` — Patterns (opcional)

Texturas ou padrões gráficos da marca. A Rovaro não tem; a Fistel tem dois.

```json
{
  "id": "<slug>-pattern-dark",
  "name": { "pt": "Pattern Escuro", "en": "Dark Pattern" },
  "src": "/brand/<slug>/pattern/pattern-dark.png",
  "tile": false,
  "surface": "dark",
  "backgroundColor": "#101820"
}
```

- `tile: true` repete a imagem como azulejo (use PNG que emende nas bordas); `false` mostra uma
  imagem só, cobrindo o card.
- `surface`: `"dark"` ou `"light"`, só para o texto escolher a cor certa quando não houver
  `backgroundColor`.

---

## `fonts/` — Fontes locais (opcional)

Só use se a fonte da marca vier em arquivo (`.woff2`, `.otf`, `.ttf`). A Rovaro usa fontes do
Adobe Fonts (link no `<svelte:head>` da página), então não tem essa pasta; a Fistel tem.

1. Coloque os arquivos em `static/brand/<slug>/fonts/` (prefira `.woff2`).
2. Crie `src/routes/<slug>/fonts.css` com um `@font-face` por peso/estilo, apontando para
   `/brand/<slug>/fonts/...`.
3. Importe só na página da marca: `import './fonts.css';`.
4. No JSON, `typography[].fontFamily` precisa ter o mesmo nome do `@font-face`.

Nunca coloque fontes de cliente no `app.html` nem no `layout.css` (detalhes em
`.agents/rules/brand-fonts.md`).

---

## `download/` — Pacote para baixar (opcional)

- `<slug>-logos.zip`: todas as logos (SVG + PNG), para o botão "Baixar todas as logos (ZIP)" no
  fim das Aplicações e no rodapé.
- O link do Google Drive não é arquivo: vai só no JSON.

```json
"downloads": {
  "zip": "/brand/<slug>/download/<slug>-logos.zip",
  "drive": "https://drive.google.com/drive/folders/..."
}
```

---

## O que vai só no JSON (sem arquivo)

Estes blocos usam os arquivos acima ou não precisam de arquivo nenhum:

| Bloco | Campos principais |
|---|---|
| Cores | `colors[]`: `name`, `value` (hex), `role` (`primary`, `secondary`, `accent`, `surface`, `muted`), `rgb`, `cmyk`, `pantone` |
| Tipografia | `typography[]`: `name`, `fontFamily`, `weights[]`, `sample` |
| Área de Respiro | `clearspace[]`: `src` (a logo), `unit` (ex.: `{ "type": "ratio", "of": "height", "value": "1/4" }` para x = A/4) |
| Tamanho mínimo | `minimumSize[]`: `src` (a logo), `widthMm` (ex.: `30`) |
| Arquétipos | `archetypes[]`: `id` (ex.: `everyman`), `percentage`, `backgroundColor` |
| Textos | `name`, `year`, `tagline`, `summary`, `story` |

A lista completa de campos está em `src/lib/brands/types.ts`.

---

## Checklist rápido para uma marca nova

1. Criar `static/brand/<slug>/` com `logo.svg`.
2. `aplic/` com as variações em SVG (e PNGs de mesmo nome, se quiser download em alta).
3. (Opcional) `aplic/foto.png`, `mockup/`, `misuse/` (+ `chatgpt.png`), `pattern/`, `fonts/`,
   `download/<slug>-logos.zip`, `footer.png`.
4. Criar `src/lib/brands/<slug>.json` apontando para esses caminhos.
5. Criar a página `src/routes/<slug>/+page.svelte` (a skill `new-brand` monta a partir daqui).
