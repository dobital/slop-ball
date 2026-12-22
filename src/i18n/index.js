// Languages (taken from Starbugs): German, English, French. All visible texts are
// flat keys in de.js, en.js and fr.js; t('key', { n: 3 }) fills in placeholders
// like {n}. Lists (e.g. the instructions) are fetched by list('key').
import { FLAGS } from '../config.js';
import { de } from './de.js';
import { en } from './en.js';
import { fr } from './fr.js';

export const DICTS = { de, en, fr };
export const LANGS = ['de', 'en', 'fr'];
// Each language is called in the choice what it calls itself
export const LANG_NAMES = { de: 'DEUTSCH', en: 'ENGLISH', fr: 'FRANÇAIS' };
const LOCALES = { de: 'de-DE', en: 'en-GB', fr: 'fr-FR' };
const KEY = 'slopball.lang';

function stored() {
  try {
    return globalThis.localStorage?.getItem(KEY) ?? null;
  } catch {
    return null;
  }
}

// Saved choice, otherwise browser language, otherwise German (DEV: ?lang= takes precedence)
function initial() {
  if (LANGS.includes(FLAGS.lang)) return FLAGS.lang;
  const s = stored();
  if (LANGS.includes(s)) return s;
  const nav = String(globalThis.navigator?.language ?? 'de').slice(0, 2).toLowerCase();
  return LANGS.includes(nav) ? nav : 'de';
}

let current = initial();

export function lang() {
  return current;
}

export function setLang(l, persist = true) {
  if (!LANGS.includes(l)) return;
  current = l;
  if (!persist) return;
  try {
    globalThis.localStorage?.setItem(KEY, l);
  } catch {
    // Storage blocked (private window): then it applies to this visit only
  }
}

// French typography: non-breaking space before ! ? : ; and inside « »
function typo(s) {
  return current === 'fr' ? s.replace(/ ([!?:;»])/g, ' $1').replace(/« /g, '« ') : s;
}

function lookup(key) {
  return DICTS[current][key] ?? de[key];
}

export function t(key, params) {
  let s = lookup(key);
  if (typeof s !== 'string') return key;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (params[k] ?? m));
  return typo(s);
}

export function list(key) {
  const v = lookup(key);
  return Array.isArray(v) ? v.map(typo) : [];
}

// Level reached by a leaderboard entry, with a star after a victory ('' for entries without one)
export function reachedLevel(e) {
  return e.level ? t(e.victory ? 'scores.won' : 'scores.level', { n: e.level }) : '';
}

export function formatDate(iso) {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return '–';
  const month = current === 'de' ? '2-digit' : 'short';
  return new Intl.DateTimeFormat(LOCALES[current], { day: current === 'de' ? '2-digit' : 'numeric', month, year: 'numeric' }).format(d);
}
