import { cardById } from '../packs/active.js';

export function bankTotal(bank) {
  return bank.reduce((sum, id) => sum + cardById(id).value, 0);
}
