import './mainboard.css';
import ActionFace from './ActionFace.jsx';
import Backdrop from './Backdrop.jsx';
import MoneyFace from './MoneyFace.jsx';
import PropertyFace from './PropertyFace.jsx';
import RentFace from './RentFace.jsx';

export default {
  faces: { money: MoneyFace, property: PropertyFace, rent: RentFace, action: ActionFace },
  Backdrop,
  lamp: '#8dffb8',
  table: {
    name: 'Circuit Board',
    swatch: '#1c5a4c',
    vars: { '--felt-a': '#2f7d68', '--felt-b': '#1c5a4c', '--felt-c': '#0d2f2c', '--rim-a': '#4a5570', '--rim-b': '#161c2c', '--scene-a': '#0d1322', '--scene-b': '#080b14', '--glow': 'rgba(141,255,184,0.10)' },
  },
};
