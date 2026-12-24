import { createRoot } from 'react-dom/client';
import { App } from './App';
import { refuseZoom, watchInstall } from './app/device';
import './theme.css';
import './app.css';

const root = createRoot(document.getElementById('root')!);
refuseZoom();
watchInstall();

if (import.meta.env.DEV && location.pathname === '/gallery')
  void import('./dev/Gallery').then(({ default: Gallery }) => root.render(<Gallery />));
else if (import.meta.env.DEV && location.pathname === '/scene')
  void import('./dev/Scenes').then(({ default: Scenes }) => root.render(<Scenes />));
else root.render(<App />);
