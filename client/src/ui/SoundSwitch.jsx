import { useState } from 'react';
import { setSound, soundOn } from './sound.js';
import Icon from './Icon.jsx';

export default function SoundSwitch() {
  const [on, setOn] = useState(soundOn);
  const set = (v) => { setSound(v); setOn(v); };
  return (
    <div className="seg" role="group" aria-label="Sound">
      <button className={on ? 'on' : ''} aria-pressed={on} onClick={() => set(true)}><Icon name="sound" size={15} /> On</button>
      <button className={on ? '' : 'on'} aria-pressed={!on} onClick={() => set(false)}><Icon name="mute" size={15} /> Off</button>
    </div>
  );
}
