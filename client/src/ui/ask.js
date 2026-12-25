import { useAppStore } from '../store/useAppStore.js';

// Asks before something that can't be taken back. Resolves to true or false.
export function ask(title, { body, yes = 'Yes', no = 'Cancel', danger = true } = {}) {
  const { openModal, closeModal } = useAppStore.getState();
  return new Promise((resolve) => openModal({ title, body, yes, no, danger, resolve: (v) => { closeModal(); resolve(v); } }));
}
