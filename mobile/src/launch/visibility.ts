import { createContext, useContext } from 'react';

export const LaunchVisibility = createContext(true);
export function useWelcomeVisible() {
  return useContext(LaunchVisibility);
}
