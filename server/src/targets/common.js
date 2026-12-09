// Helpers every target shares: strict input checking and the one result shape.
import { invalidRequest } from '../errors.js';

export const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// An object with only the allowed fields (a stray field is refused, never ignored).
export function onlyFields(body, allowed, what) {
  if (!isPlainObject(body)) throw invalidRequest(`${what} must be a JSON object`);
  for (const k of Object.keys(body)) if (!allowed.includes(k)) throw invalidRequest(`${what}: unknown field "${String(k).slice(0, 40).replace(/[^\w.-]/g, '?')}"`);
  return body;
}
export function oneOf(value, list, what) {
  if (typeof value !== 'string' || !list.includes(value)) throw invalidRequest(`${what} must be one of: ${list.join(', ')}`);
  return value;
}
export function wholeNumber(value, min, max, what) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) throw invalidRequest(`${what} must be a whole number from ${min} to ${max}`);
  return value;
}
export function boolean(value, what) {
  if (typeof value !== 'boolean') throw invalidRequest(`${what} must be true or false`);
  return value;
}
// Text a visitor typed: a string of 1..max characters; control characters other than tab and newline are refused.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
export function boundedText(value, max, what) {
  if (typeof value !== 'string' || value.length < 1) throw invalidRequest(`${what} must be text`);
  if (value.length > max) throw invalidRequest(`${what} is longer than ${max} characters`);
  if (CONTROL.test(value)) throw invalidRequest(`${what} has a control character`);
  return value;
}

export const step = (id, label, outcome, evidence) => ({ id, label, outcome, evidence });
// outcome: pass | fail | info | skipped (the page shows a word and a shape for each).

/**
 * One run of a target. verdict: 'allowed' | 'refused' | 'shown'. `word` is what the page prints (ALLOWED, REFUSED, ...).
 * events: what the run leaves behind for the observability panel: { layer, step, actor, outcome, message, detail }.
 * Everything is mock: `mock: true` is part of the shape, there is no other kind of run in this lab.
 */
export function makeResult({ target, verdict, word, headline, steps, request, response, events, extra = {} }) {
  return { target, mock: true, verdict, word, headline, steps, request, response, events, ...extra };
}
