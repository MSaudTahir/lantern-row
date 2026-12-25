// Each pack's drawings. Its words are in shared/packs/, because the server writes the game log.
import { packId } from './active.js';
import './motion.css';
import lanternRow from './lantern-row/index.js';
import mainboard from './mainboard/index.js';

const ART = { 'lantern-row': lanternRow, mainboard };

export const packArt = () => ART[packId];
