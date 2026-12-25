import { existsSync, mkdirSync } from 'node:fs';

mkdirSync('.check-output', { recursive: true });

// The system Chrome the browser checks drive. Set CHROME to override.
export function chromePath() {
  const found = [
    process.env.CHROME,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].find((p) => p && existsSync(p));
  if (!found) throw new Error('Chrome not found. Set CHROME to its path.');
  return found;
}
