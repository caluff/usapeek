import { BRAND_COLORS } from "./logo";

// Standalone form navigations cannot depend on the app shell, hydration or a
// stylesheet request. Only pass trusted, server-rendered markup and local SVG.
export function handoffDocument({
  nonce,
  logo,
  title,
  content,
}: {
  nonce: string;
  logo: string;
  title: string;
  content: string;
}) {
  return `<!doctype html><html lang="es"><head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${title} | USAPEEK</title>
    <style nonce="${nonce}">
      :root {
        color-scheme: light dark;
        --ink: ${BRAND_COLORS.navy};
        --accent: ${BRAND_COLORS.accent};
        --muted: oklch(0.45 0 0);
        --background: ${BRAND_COLORS.surface};
      }
      @media (prefers-color-scheme: dark) {
        :root {
          --ink: ${BRAND_COLORS.surface};
          --accent: #b794f4;
          --muted: oklch(0.72 0 0);
          --background: oklch(0.205 0 0);
        }
        svg [fill="${BRAND_COLORS.navy}"] { fill: var(--ink) }
        svg [stroke="${BRAND_COLORS.navy}"] { stroke: var(--ink) }
      }
      body {
        margin: 0;
        background: var(--background);
        color: var(--ink);
        font: 1rem/1.5 system-ui, sans-serif;
        text-align: center;
      }
      main {
        box-sizing: border-box;
        min-height: 100svh;
        padding: 2rem 1.25rem;
        display: grid;
        grid-template-rows: 1fr auto 1fr;
        justify-items: center;
        gap: 1.5rem;
      }
      svg { width: 7rem; height: auto; align-self: end }
      h1 {
        margin: 0;
        font-size: clamp(1.375rem, 4vw, 1.625rem);
        font-weight: 600;
        line-height: 1.25;
        letter-spacing: -0.03em;
        text-wrap: balance;
      }
      p { margin: 0 auto 1.25rem; max-width: 38ch; color: var(--muted); text-wrap: pretty }
      button, a {
        display: inline-grid;
        place-items: center;
        min-height: 2.75rem;
        padding: 0 1.25rem;
        color: inherit;
        font: 600 0.875rem/1.5 system-ui, sans-serif;
        text-underline-offset: 0.25em;
        cursor: pointer;
      }
      button, .primary {
        border: 0;
        background: ${BRAND_COLORS.accent};
        color: white;
        text-decoration: none;
      }
      :focus-visible { outline: 2px solid var(--accent); outline-offset: 4px }
      @media (hover: hover) and (pointer: fine) {
        button:hover, .primary:hover { background: color-mix(in srgb, ${BRAND_COLORS.accent} 90%, black) }
        a:not(.primary):hover { color: var(--accent) }
      }
      .indicator {
        width: 1.25rem;
        height: 1.25rem;
        margin: auto;
        border-radius: 50%;
        border: 2px solid color-mix(in srgb, var(--accent) 18%, transparent);
        border-top-color: var(--accent);
      }
      @media (prefers-reduced-motion: no-preference) {
        .indicator { animation: spin 960ms linear infinite }
        @keyframes spin { to { transform: rotate(1turn) } }
      }
    </style>
  </head><body><main>
    ${logo}
    <h1>${title}</h1>
    <div>${content}</div>
  </main></body></html>`;
}
