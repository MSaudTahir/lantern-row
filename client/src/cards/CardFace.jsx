import ActionFace from './faces/ActionFace.jsx';
import MoneyFace from './faces/MoneyFace.jsx';
import PropertyFace from './faces/PropertyFace.jsx';
import RentFace from './faces/RentFace.jsx';

const FACES = { money: MoneyFace, property: PropertyFace, rent: RentFace, action: ActionFace };

// `color` is the district a wild property is currently being played as, when it is on a table.
export default function CardFace({ card, color }) {
  const Kind = FACES[card.kind];
  return <Kind card={card} color={color} />;
}
