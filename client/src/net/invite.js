// A link that opens the game at somebody's table: /?join=CODE.
export const inviteLink = (code) => `${location.origin}/?join=${code}`;
// Nobody else can open an address that means "this computer".
export const onlyHere = /^(localhost|127\.|\[::1\])/.test(location.hostname);

// The code this page was opened with, taken out of the address so that a reload doesn't ask again.
export function takeInvite() {
  const code = (new URLSearchParams(location.search).get('join') || '').toUpperCase();
  if (!code) return '';
  history.replaceState(null, '', location.pathname + location.hash);
  return /^[A-Z2-9]{4}$/.test(code) ? code : '';
}

// The phone's own share sheet where there is one, otherwise the clipboard. Resolves to what happened.
export async function share(code) {
  const url = inviteLink(code);
  if (navigator.share && document.documentElement.classList.contains('touch')) {
    try { await navigator.share({ title: 'Third Set', text: `Join my Third Set game: ${code}`, url }); return 'shared'; } catch (err) { if (err.name === 'AbortError') return 'closed'; }
  }
  try { await navigator.clipboard.writeText(url); return 'copied'; } catch { return 'failed'; }
}
