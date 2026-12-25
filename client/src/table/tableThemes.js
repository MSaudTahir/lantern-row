import { packArt } from '../packs/index.js';

// Table looks. 'classic' is whatever the card pack was drawn to sit on.
// Each theme is just a bag of CSS custom properties applied to the scene.
const FIXED = {
  midnight: {
    name: 'Midnight Blue',
    swatch: '#16407c',
    vars: { '--felt-a': '#2f6bb8', '--felt-b': '#16407c', '--felt-c': '#0a1f3d', '--rim-a': '#46506b', '--rim-b': '#12141c', '--scene-a': '#070c16', '--scene-b': '#04060c', '--glow': 'rgba(120,180,255,0.10)' },
  },
  crimson: {
    name: 'Crimson Club',
    swatch: '#7a1f2c',
    vars: { '--felt-a': '#ad3a48', '--felt-b': '#7a1f2c', '--felt-c': '#3d0d14', '--rim-a': '#6b3f22', '--rim-b': '#231009', '--scene-a': '#14070a', '--scene-b': '#0b0405', '--glow': 'rgba(255,150,120,0.10)' },
  },
  slate: {
    name: 'Slate & Gold',
    swatch: '#333c46',
    vars: { '--felt-a': '#525e6b', '--felt-b': '#333c46', '--felt-c': '#1a1f25', '--rim-a': '#b08d4a', '--rim-b': '#4a3a18', '--scene-a': '#0c0f12', '--scene-b': '#07090b', '--glow': 'rgba(255,214,130,0.12)' },
  },
  sand: {
    name: 'Desert Sand',
    swatch: '#a98b58',
    vars: { '--felt-a': '#d6bb88', '--felt-b': '#a98b58', '--felt-c': '#6d5735', '--rim-a': '#7b5a34', '--rim-b': '#33230f', '--scene-a': '#17120b', '--scene-b': '#0a0806', '--glow': 'rgba(255,220,160,0.12)' },
  },
  neon: {
    name: 'Neon Nights',
    swatch: '#2b1b4d',
    vars: { '--felt-a': '#3c2570', '--felt-b': '#231543', '--felt-c': '#0d0820', '--rim-a': '#7b3fd4', '--rim-b': '#2a1050', '--scene-a': '#0a0616', '--scene-b': '#05030b', '--glow': 'rgba(190,120,255,0.16)' },
  },
};

export const tableThemes = () => ({ classic: packArt().table, ...FIXED });

export function themeVars(key) {
  return (FIXED[key] || packArt().table).vars;
}
