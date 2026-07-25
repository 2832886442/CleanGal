import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

import './css/variables.css';
import './css/base.css';
import './css/fonts.css';
import './css/animations.css';
import './css/layout.css';
import './css/components.css';
import './css/themes.css';
import './css/responsive.css';

const initTheme = () => {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme && savedTheme !== 'system') {
    document.documentElement.classList.add(savedTheme);
  } else {
    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.classList.add(isDark ? 'dark' : 'light');
  }
};

initTheme();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);