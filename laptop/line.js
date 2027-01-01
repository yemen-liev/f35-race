// Between the picture on the laptop (live.js) and the control page (connect.js): the one thing the game itself leaves to a hand,
// linking it to the stream. A line of its own beside the game's, found by the same code. It carries «link», «cut» and how the
// link stands, never the account: that one stays in the laptop.
import { Link, relays } from '../remote.js';
export const line = (code, role, hear, tell) => new Link({ code: code + ' laptop', role, brokers: relays(location), hear, tell });
