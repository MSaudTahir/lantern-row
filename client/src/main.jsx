import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { loadAllPacks, loadPack, wait } from './packs/index.js';
import { useAppStore } from './store/useAppStore.js';
import { watchInstall } from './net/install.js';
import { watchUpdates } from './net/updates.js';
import './styles/global.css';
import './styles/cards.css';
import './styles/screens.css';
import './styles/home.css';
import './styles/solid.css';
import './styles/table.css';
import './styles/hand.css';
import './styles/dock.css';
import './styles/overlays.css';
import { listenForPresses } from './ui/sound.js';

// A phone keeps :hover on whatever was touched last, so hover effects ask for this first.
document.documentElement.classList.toggle('touch', matchMedia('(hover: none)').matches);
listenForPresses();
watchInstall();
watchUpdates();

// Your own deck first, so the home screen doesn't open in another one and then change. Not a
// top-level await: a deck's file imports from this one, so each would wait for the other forever.
const mine = useAppStore.getState().myPack();
// On a very slow line the default deck opens the page, and yours takes over when it comes.
const coming = loadPack(mine);
Promise.race([coming, wait(3000)]).then(() => {
  useAppStore.getState().setPack(mine);
  coming.then((here) => { if (here && useAppStore.getState().screen === 'home') useAppStore.getState().setPack(useAppStore.getState().myPack()); });
  if (!navigator.connection?.saveData) setTimeout(loadAllPacks, 5000);
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
});
