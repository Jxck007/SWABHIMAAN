import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {inShell} from './hooks/useHostShell';
import './index.css';

// Set before the first paint. The app sends later changes through its trusted bridge.
const start=new URLSearchParams(window.location.search);
document.documentElement.dataset.theme=start.get('theme')==='dark'?'dark':'light';
if(inShell)document.documentElement.dataset.shell='';

createRoot(document.getElementById('root')!).render(<App />);
