---
trigger: model_decision
description: Como organizar e isolar fontes locais (.otf/.ttf/.woff2) e via CDN (Google Fonts/Adobe) em cada página estática de marca (/brand/nome) neste projeto SvelteKit.
---

# Fontes por Projeto de Marca

## Regra estrutural das rotas de marca

- **Nunca use rota dinâmica `[slug]` para páginas de marca**. Com `export const prerender = true` (`src/routes/+layout.ts`), cada marca deve ter sua **pasta estática própria** na raiz de `src/routes/` (ex.: `src/routes/dravv/+page.svelte`, `src/routes/astral/+page.svelte`, `src/routes/fistel/+page.svelte`, `src/routes/rovaro/+page.svelte`) para gerar um `.html` direto e abrir ao digitar a URL (`/<marca>`).
- **Nunca adicione fontes de clientes no `app.html` ou no `src/routes/layout.css`**. As fontes de cada marca devem ficar isoladas na própria rota para que o CSS/link seja incluído apenas no `.html` daquela marca.

---

## Caso 1: Fontes locais (`.woff2`, `.otf`, `.ttf`)

1. Coloque os arquivos em `static/brand/<marca>/fonts/`:
   ```text
   static/brand/fistel/fonts/
     ├── MinhaFonte-Regular.woff2
     └── MinhaFonte-Bold.otf
   ```
   *(Prefira `.woff2` sempre que possível para menor peso; mantenha `.otf`/`.ttf` quando necessário.)*

2. Crie `src/routes/<marca>/fonts.css` com o `@font-face` apontando para `/brand/<marca>/fonts/...`:
   ```css
   @font-face {
   	font-family: 'Nome da Fonte';
   	src: url('/brand/fistel/fonts/MinhaFonte-Bold.otf') format('opentype');
   	font-weight: 700;
   	font-style: normal;
   	font-display: swap;
   }
   ```

3. Importe apenas no `+page.svelte` daquela marca:
   ```ts
   import './fonts.css';
   ```

---

## Caso 2: Fontes via CDN (Google Fonts, Adobe Fonts, Fontshare)

- Coloque o `<link>` diretamente no `<svelte:head>` do `+page.svelte` daquela marca:
  ```svelte
  <svelte:head>
  	<!-- O <title> fica no <SeoMeta />, fora deste bloco (veja a skill new-brand). -->
  	<link
  		rel="stylesheet"
  		href="https://fonts.googleapis.com/css2?family=Syne:wght@400;700&display=swap"
  	/>
  </svelte:head>
  ```
- Adicione `preconnect` para os domínios da CDN antes dos links (Adobe: `use.typekit.net` e `p.typekit.net`; Google: `fonts.googleapis.com` e `fonts.gstatic.com`, com `crossorigin` no gstatic e na Typekit).
- No `onMount`, chame `repaintWhenBrandFontsLoad(main, brand.typography)` (de `$lib/brandFonts`) e rode o retorno no cleanup. No primeiro acesso (sem cache) as fontes da CDN chegam depois da primeira pintura, e o texto dentro das camadas do GSAP pode ficar na fonte do sistema até recarregar. A função pede todos os pesos logo de início, força o redesenho quando eles chegam e atualiza o ScrollTrigger. Exemplo: Naciopetro.
- Se a marca misturar fonte local + CDN, você também pode colocar `@import url('https://...');` no topo de `src/routes/<marca>/fonts.css` antes dos `@font-face`.

---

## Conexão com o JSON e `<Typography>`

- No `src/lib/brands/<marca>.json`, configure `typography[].fontFamily` com o mesmo nome declarado no `@font-face` ou na CDN (ex.: `"'Nome da Fonte', sans-serif"`).
- O componente `src/lib/components/brand/Typography.svelte` aplica `fontFamily` e `weights` automaticamente apenas para exibição informativa.
- A página da marca aplica a fonte no `<main>` e **todos** os componentes herdam. Nunca use `font-mono` (nem outra classe de família do Tailwind) ou `font-family="monospace"` em componentes de marca ou na rota da marca: todo texto da página usa só as fontes da marca.
