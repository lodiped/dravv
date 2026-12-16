# Régua de seções (SectionRuler)

Toda página de marca (`src/routes/<marca>/+page.svelte`) tem a régua de navegação lateral: linhas fixas na esquerda, uma por seção, que viram o nome da seção no hover e levam até ela no clique.

## Como ativar numa página

1. Importe e coloque a régua dentro do `<main>`, logo depois do `<SafariToolbarTint />`:
   ```svelte
   import SectionRuler from '$lib/components/brand/SectionRuler.svelte';

   <SectionRuler />
   ```
   Ela não recebe cores: funciona igual em página clara ou escura (veja "Cores" abaixo).
2. Marque cada seção com `data-ruler="<nome>"`, traduzido quando houver texto em PT/EN:
   `data-ruler={isPt ? 'Início' : 'Intro'}`. A ordem da régua é a ordem no HTML.
   - Os componentes de `src/lib/components/brand/` já marcam a própria `<section>` raiz (Cores, Aplicações, Área de Respiro, Redução Mínima, Usos Incorretos, Arquétipos, Tipografia, Logos, Padrões, Mockups).
   - Na página, marque o palco do morph (`Início` / `Intro`) e a história da marca (`A Marca` / `The Brand`).
   - Componente novo de seção: coloque `data-ruler` na `<section>` raiz dele.
   - Seção fixada (pin) cujo estado final é o que interessa: adicione `data-ruler-target="end"` e o clique leva ao fim da animação, não ao começo. Usado em Cores (todas as cores abertas) e Arquétipos (os dois cards).
3. Use o `<BrandFooter>`. É ele que mostra a régua.

## Quando ela aparece

A régua aparece junto com o blur-in do rodapé, não no fim literal da página. As duas usam o mesmo gatilho, `FOOTER_REVEAL` em `$lib/sectionRuler.svelte.ts`. O `BrandFooter` chama `revealSectionRuler` no `onEnter` do `animateOnScroll`.

- Não crie outro gatilho (scroll em %, fim da página, timer). Se o momento do rodapé mudar, mude `FOOTER_REVEAL` e os dois continuam juntos.
- Página sem `BrandFooter` (ex.: DRAVV, cujo rodapé é fixo e não anima): coloque um marcador depois da última seção, `<div aria-hidden="true" class="h-px" use:animateOnScroll={{ ...FOOTER_REVEAL, onEnter: revealSectionRuler }}></div>`.
- Depois de aparecer, a régua fica até sair da página (ela some ao trocar de rota).
- Chegar no rodapé fica salvo no `localStorage`, por página (`dravv:ruler-seen:/<marca>`). Numa nova visita à mesma página, a régua já aparece ao carregar. É `localStorage` e não cookie porque só o navegador precisa disso: o site é estático, e um cookie iria junto em toda requisição à toa. Se o armazenamento estiver bloqueado, ela volta a esperar o rodapé.

## Comportamento

- Aparece só do `md` para cima. No celular não há hover, e ela cobriria o conteúdo.
- A seção atual fica com a linha maior, na cor de destaque.
- Seções fixadas pelo GSAP (pin) são acessadas pelo `.pin-spacer`, ou seja, pelo começo da animação.
- Fonte herdada da página, como todo componente de marca.

## Cores

A régua não tem fundo. Linhas e textos usam `INVERT_INK` (branco puro, de `palette.ts`) com `mix-blend-mode: difference` no `<nav>`, então aparecem invertidos sobre qualquer fundo: foto, cor da marca, página clara ou escura. É a segunda exceção à regra de "sem cor fixa" nos componentes de marca, ao lado de `STATUS_COLORS`.

- O `mix-blend-difference` tem que ficar no `<nav>`, não nos filhos: a animação de entrada usa opacidade e blur no `<nav>`, que isolam os filhos, e aí o blend só misturaria dentro dele.
- A seção atual se destaca pelo tamanho (linha mais longa e mais grossa, texto em negrito), não por cor.
