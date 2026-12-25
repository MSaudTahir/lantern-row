import ActionFace from './ActionFace.jsx';
import MoneyFace from './MoneyFace.jsx';
import PropertyFace from './PropertyFace.jsx';
import RentFace from './RentFace.jsx';
import TownBackdrop from './TownBackdrop.jsx';

export default {
  faces: { money: MoneyFace, property: PropertyFace, rent: RentFace, action: ActionFace },
  Backdrop: TownBackdrop,
  lamp: '#ffd27a',
  table: {
    name: 'Canal at Dusk',
    swatch: '#2c4a72',
    vars: { '--felt-a': '#3f6d92', '--felt-b': '#2c4a72', '--felt-c': '#182848', '--rim-a': '#9a6a4a', '--rim-b': '#3a231a', '--scene-a': '#0f172c', '--scene-b': '#0a101f', '--glow': 'rgba(255,195,92,0.12)' },
  },
};
