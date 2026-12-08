import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App.jsx';
import { canAnimate } from './lib/motion';

// motion styles only switch on for visitors who haven't asked for less of it
if (canAnimate()) document.documentElement.classList.add('motion');

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
