import ActionFace from './ActionFace.jsx';
import Backdrop from './Backdrop.jsx';
import MoneyFace from './MoneyFace.jsx';
import PropertyFace from './PropertyFace.jsx';
import RentFace from './RentFace.jsx';

export default {
  faces: { money: MoneyFace, property: PropertyFace, rent: RentFace, action: ActionFace },
  Backdrop,
  lamp: '#8dffb8',
  board: {
    floor: [120, 120, 'l M0 20 H40 L60 40 V120 T- 3;l M60 0 V14 L84 38 H120 T- 3;l M20 120 V84 L0 64 T- 3;c 40 20 5 T-;c 84 38 5 T-;c 20 84 5 T-;c 100 90 5 T-;l M100 90 V120 T- 3'],
    medal: 'a 4 0 0;n 5 0 0;/;l M-40 -62 V-96 T- 5;l M-20 -62 V-96 T- 5;l M0 -62 V-96 T- 5;l M20 -62 V-96 T- 5;l M40 -62 V-96 T- 5;/;p M-62 -62 H62 V62 H-62 Z T-',
    rim: [54, 'r -9 -7 18 14 2 K-;r -5 -4 10 8 1 T-;l M-14 -3 H-9 S- 2;l M-14 3 H-9 S- 2;l M9 -3 H14 S- 2;l M9 3 H14 S- 2'],
  },
  table: {
    name: 'Circuit Board',
    swatch: '#1c5a4c',
    vars: { '--felt-a': '#2f7d68', '--felt-b': '#1c5a4c', '--felt-c': '#0d2f2c', '--rim-a': '#4a5570', '--rim-b': '#161c2c', '--scene-a': '#0d1322', '--scene-b': '#080b14', '--glow': 'rgba(141,255,184,0.10)' },
  },
};
