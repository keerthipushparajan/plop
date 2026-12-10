import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/fonts';
import './ui/base.css';
import './core/bridge';
import { App } from './journeys/App';

const root = document.getElementById('root');
if (!root) throw new Error('plop. could not find its root element');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
