declare module 'react-dom/client' {
  export function createRoot(container: HTMLElement): { render(children: import('react').ReactNode): void };
}
