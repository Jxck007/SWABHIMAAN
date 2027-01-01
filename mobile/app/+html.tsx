import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';
import { darkColors, lightColors } from '../src/ui/tokens';

const paint = `
  html,body,#root{background-color:var(--app-canvas)}
  html{--app-canvas:${lightColors.canvas};color-scheme:light}
  @media(prefers-color-scheme:dark){html:not([data-appearance]){--app-canvas:${darkColors.canvas};color-scheme:dark}}
  html[data-appearance="dark"]{--app-canvas:${darkColors.canvas};color-scheme:dark}
  html[data-appearance="light"]{--app-canvas:${lightColors.canvas};color-scheme:light}
  body{margin:0}
`;

// Apply an explicit saved scheme before painting the page. System uses the media query.
const initialAppearance = `try {
  var theme = JSON.parse(localStorage.getItem('swabhimaan.appearance.v1') || 'null')?.theme;
  if (theme === 'light' || theme === 'dark') document.documentElement.dataset.appearance = theme;
} catch {}`;

export default function RootHtml({ children }: PropsWithChildren) {
  return <html lang="en">
    <head>
      <meta charSet="utf-8" />
      <title>SWABHIMAAN</title>
      <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
      <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
      <meta name="color-scheme" content="light dark" />
      <ScrollViewStyleReset />
      <style>{paint}</style>
      <script dangerouslySetInnerHTML={{ __html: initialAppearance }} />
    </head>
    <body>{children}</body>
  </html>;
}
