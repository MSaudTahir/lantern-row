import ActionFace from './ActionFace.jsx';
import MoneyFace from './MoneyFace.jsx';
import PropertyFace from './PropertyFace.jsx';
import RentFace from './RentFace.jsx';
import TownBackdrop from './TownBackdrop.jsx';

export default {
  faces: { money: MoneyFace, property: PropertyFace, rent: RentFace, action: ActionFace },
  Backdrop: TownBackdrop,
  lamp: '#ffd27a',
  board: {
    floor: [160, 80, 'l M0 20 q20 -14 40 0 t40 0 t40 0 t40 0 T- 3;l M-40 60 q20 -14 40 0 t40 0 M80 60 q20 -14 40 0 t40 0 T- 3'],
    medal: 'c 0 0 96 T~;c 0 0 74 T~;c 0 0 52 T~;a 12 0 0;p M-6 -78 L0 -96 L6 -78 Z T-;/',
    rim: [56, 'c 0 0 12 T~;c 0 0 5 T-'],
  },
  table: {
    name: 'Canal at Dusk',
    swatch: '#2c4a72',
    vars: { '--felt-a': '#3f6d92', '--felt-b': '#2c4a72', '--felt-c': '#182848', '--rim-a': '#9a6a4a', '--rim-b': '#3a231a', '--scene-a': '#0f172c', '--scene-b': '#0a101f', '--glow': 'rgba(255,195,92,0.12)' },
  },
};
