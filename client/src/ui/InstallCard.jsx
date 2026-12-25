import { useState } from 'react';
import { install, useInstall } from '../net/install.js';
import Icon from './Icon.jsx';

const HIDDEN = 'md-install-hidden';

// Offers to put the game on the home screen, until it is there or the player says no.
export default function InstallCard() {
  const how = useInstall();
  const [hidden, setHidden] = useState(() => localStorage.getItem(HIDDEN) === '1');
  if (how === 'none' || hidden) return null;
  return (
    <section className="glass home-panel install-card">
      <img src="/icons/icon-192.png" alt="" width="48" height="48" />
      <div>
        <h2>Play it like an app</h2>
        <p>{how === 'ios' ? <>Tap <Icon name="share" size={16} /> Share, then <b>Add to Home Screen</b>.</> : 'Full screen, one tap from your home screen.'}</p>
      </div>
      <div className="install-buttons">
        {how === 'prompt' && <button className="btn small" onClick={install}>Install</button>}
        <button className="btn ghost small" onClick={() => { localStorage.setItem(HIDDEN, '1'); setHidden(true); }}>Not now</button>
      </div>
    </section>
  );
}
