import './motion.css';
import ActionFace from './ActionFace.jsx';
import MoneyFace from './MoneyFace.jsx';
import PropertyFace from './PropertyFace.jsx';
import RentFace from './RentFace.jsx';
import TownBackdrop from './TownBackdrop.jsx';

export default {
  faces: { money: MoneyFace, property: PropertyFace, rent: RentFace, action: ActionFace },
  Backdrop: TownBackdrop,
};
