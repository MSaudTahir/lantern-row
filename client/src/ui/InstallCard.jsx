import { useState } from 'react';
import { hideInstall, install, offerInstall, useInstall } from '../net/install.js';
import Icon from './Icon.jsx';

// Offers to put the game on the home screen, until it is there or the player says no.
export default function InstallCard() {
  const how = useInstall();
  const [hidden, setHidden] = useState(false);
  if (hidden || !offerInstall(how)) return null;
  return (
    <section className="glass home-panel install-card">
      <img src="/icons/icon-192.png" alt="" width="48" height="48" />
      <div>
        <h2>Get the app</h2>
        {how === 'ios' && <p>Tap <Icon name="share" size={16} /> Share, then <b>Add to Home Screen</b>.</p>}
      </div>
      <div className="install-buttons">
        {how === 'prompt' && <button className="btn small" onClick={install}>Install</button>}
        <button className="btn ghost small" onClick={() => { hideInstall(); setHidden(true); }}>Not now</button>
      </div>
    </section>
  );
}
