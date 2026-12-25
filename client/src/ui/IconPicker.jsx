import { ICONS } from '@shared/icons.js';
import { useAppStore } from '../store/useAppStore.js';
import Avatar from './Avatar.jsx';

export default function IconPicker() {
  const icon = useAppStore((s) => s.icon);
  const setIcon = useAppStore((s) => s.setIcon);
  return (
    <div className="icon-picker" role="group" aria-label="Your picture">
      {ICONS.map((id) => (
        <button type="button" key={id} aria-label={id} aria-pressed={id === icon} onClick={() => setIcon(id)}><Avatar icon={id} size="100%" /></button>
      ))}
    </div>
  );
}
