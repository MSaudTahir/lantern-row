import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { watchInstall } from './net/install.js';
import { watchUpdates } from './net/updates.js';
import './styles/global.css';
import './styles/cards.css';
import './styles/screens.css';
import './styles/table3d.css';

watchInstall();
watchUpdates();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
