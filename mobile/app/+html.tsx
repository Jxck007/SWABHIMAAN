import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function RootHtml({ children }: PropsWithChildren) {
  return <html lang="en">
    <head>
      <meta charSet="utf-8" />
      <title>SWABHIMAAN</title>
      <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
      <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
      <meta name="color-scheme" content="light only" />
      <ScrollViewStyleReset />
      <style>{'html,body,#root{background-color:#F8F8F3;color-scheme:only light}body{margin:0}'}</style>
    </head>
    <body>{children}</body>
  </html>;
}
