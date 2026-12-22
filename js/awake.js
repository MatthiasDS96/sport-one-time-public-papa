// Scherm aanhouden tijdens een training of rustsessie: hoogstens één slot, en altijd terug vrijgeven.
let lock = null, wanted = false, busy = false;

export async function keepAwake() {
  wanted = true;
  if (busy || (lock && !lock.released)) return;
  busy = true;
  try {
    const l = await navigator.wakeLock?.request('screen');
    if (wanted) lock = l; else l?.release();
  } catch { /* niet ondersteund */ }
  busy = false;
}

export function letSleep() {
  wanted = false;
  lock?.release().catch(() => {});
  lock = null;
}

// iOS geeft het slot zelf vrij op de achtergrond: opnieuw vragen bij het terugkeren
document.addEventListener('visibilitychange', () => { if (!document.hidden && wanted) keepAwake(); });
