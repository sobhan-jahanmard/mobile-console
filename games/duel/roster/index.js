// Every fighter's tables, in the order of the menu
import * as frost from './frost.js';
import * as ember from './ember.js';
import * as shadow from './shadow.js';
import * as kaveh from './kaveh.js';
import * as dancer from './dancer.js';
import * as zahhak from './zahhak.js';
import * as rostam from './rostam.js';
import * as sohrab from './sohrab.js';
import * as arash from './arash.js';
import * as hashashin from './hashashin.js';

export const FIGHTERS = { frost, ember, shadow, kaveh, dancer, zahhak, rostam, sohrab, arash, hashashin };
export const ROSTER = Object.keys(FIGHTERS);
/** One table for all: every fighter's part under his id */
export const each = (part) => Object.fromEntries(ROSTER.map((id) => [id, FIGHTERS[id][part]]));
