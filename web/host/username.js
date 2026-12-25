// Who this phone is to the others: a username. There are no accounts yet, so every start of the app gets a new
// guest_123456789 until the player picks a name (Settings, Edit profile). That one stays on this phone. The lobby server
// lets only one of the players who are online have a name (server/src/main.rs), and invitations go by it.
const PICKED = 'mc.username', GUEST = 'mc.guest';

export const guestName = () => 'guest_' + String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e9).padStart(9, '0');
/** As people type or paste it: 'Ali_7' from ' @Ali_7 '. '' when it can't be a username */
export function readName(text) {
  const name = String(text).trim().replace(/^@/, '');
  return /^[\p{L}\p{M}\p{N}_.-]{3,20}$/u.test(name) ? name : '';
}
export const sameName = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
export const isPicked = (storage = localStorage) => !!readName(storage.getItem(PICKED) || '');

/** The name for this start. The page may be loaded again while the app runs (an update): the guest stays the same then */
export function myName(storage = localStorage, session = sessionStorage) {
  const picked = readName(storage.getItem(PICKED) || '');
  if (picked) return picked;
  const guest = readName(session.getItem(GUEST) || '') || guestName();
  session.setItem(GUEST, guest);
  return guest;
}
export const pickName = (name, storage = localStorage) => storage.setItem(PICKED, name);
/** Somebody else who is online has it: another guest name for now */
export function newGuest(session = sessionStorage) {
  const guest = guestName();
  session.setItem(GUEST, guest);
  return guest;
}
export const dropName = (storage = localStorage) => storage.removeItem(PICKED);
