// The try-out's stand-in for the game's remote.js. Nothing leaves this page: the "other phone" is the practice race in practice.js.
import { hearFromControl } from './practice.js';

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', LONG = 10;
export const relays = () => ['here'];
export function tidy(text) {
  const code = [...String(text ?? '').toUpperCase().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))].filter(c => LETTERS.includes(c)).join('');
  return code.length === LONG ? code : '';
}
export const grouped = code => code.slice(0, 5) + '-' + code.slice(5);
const newId = () => Array.from({ length: 9 }, () => LETTERS[Math.floor(Math.random() * 31)]).join('');
const delay = () => 60 + Math.random() * 140;      // about what a message takes between two phones

export class Link {
  constructor({ hear, tell = () => {} }) { Object.assign(this, { hear, tell, closed: false, up: 0, due: 0 }); }
  async open() { setTimeout(() => { if (!this.closed) { this.up = 1; this.tell(1); } }, 500); return this; }
  async send(message, id = newId()) {
    if (this.closed || !this.up) return id;
    const answer = m => { this.due = Math.max(this.due + 1, Date.now() + delay()); setTimeout(() => { if (!this.closed) this.hear(m); }, this.due - Date.now()); };      // answers arrive in the order they were given
    setTimeout(() => { if (!this.closed) hearFromControl({ at: Date.now(), ...message, id }, answer); }, delay());
    return id;
  }
  wake() {}
  close() { this.closed = true; this.up = 0; this.tell(0); }
}
