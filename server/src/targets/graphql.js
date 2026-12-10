// Target 6: GraphQL-aware authorization. The 1.14.0 release notes describe a GraphQL application type with FIELD-LEVEL access.
// The console's own wording (paraphrased, never quoted on the card) says:
//   - the application policy has an allowed-root-fields list (entry points, typed `query:hello`, `mutation:createTicket`;
//     empty = all) and a denied-fields list (a bare name denies the field at any depth; a dotted path such as
//     `user.salary` denies that chain from the root); introspection can be blocked; limits exist;
//   - a matched access-policy rule has its own two lists, pre-filled from the application's. The application's lists ALWAYS
//     apply underneath: a field denied at the application stays denied; a root field allowed only at the application still
//     needs allowing in the rule. The rule NARROWS the application policy and NEVER widens it. Both rule lists empty = the
//     application policy as-is.
//   - a deny on a field somewhere in a document refuses the whole call.
// The agent key's own rules are a third layer the console did not show: the lab models it as one more narrowing layer and says
// so on the card ("lab's assumption").
//
// Everything below is the lab's own mechanics: a TOY reader (not a GraphQL parser) that lists the dotted field paths of one
// operation up to a depth cap, plus the layer merge above. Anything the reader cannot read is refused. It is linear,
// iterative (no recursion) and bounded. No product was called: every verdict is the lab's own.
import { BOUNDS } from '../bounds.js';
import { boundedText, isPlainObject, makeResult, onlyFields, step } from './common.js';
import { invalidRequest } from '../errors.js';

// The PingAir booking the field lists talk about (invented).
export const BOOKING_FIELDS = Object.freeze(['reference', 'flight', 'seat', 'passengerName', 'passportNumber', 'loyaltyTier', 'paymentCard']);
export const BOOKING = Object.freeze({
  reference: 'AB12CD',
  flight: 'PA102',
  seat: '14A',
  passengerName: 'A Traveller',
  passportNumber: 'X0000000',
  loyaltyTier: 'gold',
  paymentCard: '4000••••••••0002',
});
// The document's selection set: myBookings { <field>... }. The toy reader reports dotted paths (e.g. myBookings.reference).
export const TOP_LEVEL_FIELD = 'myBookings';
export const ALLOWED_QUERY_FIELDS = Object.freeze([TOP_LEVEL_FIELD]); // top-level field the mock recognises
export const FIELD_DEPTH_CAP = 3; // depth the reader follows: myBookings.<field> is depth 2; deeper is refused

// Three narrowing layers. The console names two; the agent key is the lab's assumption for a third.
// Each layer: { allow: string[], deny: string[] }. allow is root-field names (optionally typed query:/mutation:/subscription:);
// deny is bare names (any depth) or dotted paths (from the root). Empty allow = the layer permits every root field.
// Three invented agent keys; none is a Privilege object name.
export const AGENT_KEYS = Object.freeze([
  Object.freeze({ id: 'trip-reader', label: 'Trip reader (invented key)', allow: Object.freeze([]), deny: Object.freeze([]) }),
  Object.freeze({ id: 'seat-picker', label: 'Seat picker (invented key)', allow: Object.freeze([]), deny: Object.freeze(['passportNumber']) }),
  Object.freeze({ id: 'loyalty-bot', label: 'Loyalty bot (invented key)', allow: Object.freeze([]), deny: Object.freeze(['paymentCard']) }),
]);

// The card's starting layers (Reset restores these). Matches the console: the application's allow list is empty here is not
// used (all roots would be allowed); we list `query:myBookings` to make the teaching moment visible.
export const DEFAULT_LAYERS = Object.freeze({
  application: Object.freeze({ allow: Object.freeze(['query:myBookings', 'mutation:myBookings']), deny: Object.freeze([]) }),
  accessRule: Object.freeze({ allow: Object.freeze([]), deny: Object.freeze([]) }),
  agentKeyId: 'trip-reader',
});

export const SAMPLES = Object.freeze({
  query: 'query Trip {\n  myBookings {\n    reference\n    flight\n  }\n}',
  beyondBaseline: 'query Trip {\n  myBookings {\n    reference\n    seat\n    paymentCard\n  }\n}',
  forbidden: 'query Trip {\n  myBookings {\n    reference\n    passportNumber\n  }\n}',
  mutation: 'mutation Rename {\n  myBookings {\n    reference\n  }\n}',
  both: 'query A { myBookings { reference } }\nquery B { myBookings { flight } }',
});

export const validate = (body) => {
  const b = onlyFields(body, ['document', 'layers'], 'graphql');
  const out = { document: boundedText(b.document, BOUNDS.maxGraphqlChars, 'document') };
  if (b.layers !== undefined) out.layers = validateLayers(b.layers);
  return out;
};

// --- layer field lists -----------------------------------------------------
// allow entries: [type:]name where type is query/mutation/subscription and name is the root field (myBookings in this lab).
// An empty allow list means "no narrowing at this layer" (the root fields the application lists still govern).
const TYPES = new Set(['query', 'mutation', 'subscription']);
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
function parseAllowEntry(e, what) {
  if (typeof e !== 'string' || e.length === 0) throw invalidRequest(`${what}: each entry must be a non-empty string`);
  if (e.length > 80) throw invalidRequest(`${what}: an entry must be at most 80 characters`);
  const colon = e.indexOf(':');
  if (colon === -1) {
    if (!NAME.test(e)) throw invalidRequest(`${what}: "${e.slice(0, 30)}" is not a root-field name`);
    return { type: null, root: e };
  }
  const type = e.slice(0, colon);
  const root = e.slice(colon + 1);
  if (!TYPES.has(type)) throw invalidRequest(`${what}: "${type.slice(0, 20)}" is not query, mutation or subscription`);
  if (!root) throw invalidRequest(`${what}: the entry "${e.slice(0, 30)}" names no root field`);
  if (!NAME.test(root)) throw invalidRequest(`${what}: "${e.slice(0, 30)}" is not a typed root-field name`);
  return { type, root };
}
// deny entries: bare name (any depth) OR dotted path (exact chain from the root). No wildcard, no leading dot.
function parseDenyEntry(e, what) {
  if (typeof e !== 'string' || e.length === 0) throw invalidRequest(`${what}: each entry must be a non-empty string`);
  if (e.length > 80) throw invalidRequest(`${what}: an entry must be at most 80 characters`);
  if (e.startsWith('.') || e.endsWith('.')) throw invalidRequest(`${what}: "${e.slice(0, 30)}" is not a path`);
  const parts = e.split('.');
  for (const p of parts) if (!NAME.test(p)) throw invalidRequest(`${what}: "${e.slice(0, 30)}" is not a name or a dotted path of names`);
  return e;
}

function fieldList(value, what, parser) {
  if (!Array.isArray(value)) throw invalidRequest(`${what} must be a list`);
  if (value.length > 24) throw invalidRequest(`${what} lists more than 24 entries`);
  const seen = new Set();
  const out = [];
  for (const v of value) {
    const parsed = parser(v, what);
    const key = JSON.stringify(parsed);
    if (seen.has(key)) throw invalidRequest(`${what}: duplicate entry`);
    seen.add(key);
    out.push(parsed);
  }
  return out;
}

export function validateLayers(layers) {
  if (!isPlainObject(layers)) throw invalidRequest('layers must be an object');
  for (const k of Object.keys(layers)) if (!['application', 'accessRule', 'agentKeyId', 'agentKey'].includes(k)) throw invalidRequest(`layers: unknown field "${String(k).slice(0, 30).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, '?')}"`);
  if (layers.agentKeyId !== undefined && layers.agentKeyId !== null) {
    if (typeof layers.agentKeyId !== 'string' || !AGENT_KEYS.some((k) => k.id === layers.agentKeyId)) {
      throw invalidRequest(`layers.agentKeyId must be one of: ${AGENT_KEYS.map((k) => k.id).join(', ')}`);
    }
  }
  for (const k of ['application', 'accessRule', 'agentKey']) {
    const L = layers[k];
    if (L === undefined || L === null) continue;
    if (!isPlainObject(L)) throw invalidRequest(`layers.${k} must be an object`);
    for (const key of Object.keys(L)) if (!['allow', 'deny'].includes(key)) throw invalidRequest(`layers.${k}: unknown field "${String(key).slice(0, 30).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, '?')}"`);
    if (L.allow !== undefined && L.allow !== null) fieldList(L.allow, `layers.${k}.allow`, parseAllowEntry);
    if (L.deny !== undefined && L.deny !== null) fieldList(L.deny, `layers.${k}.deny`, parseDenyEntry);
  }
  return layers;
}

// Merge the posted layers over the defaults. Each layer is optional.
export function effectiveLayers(layers) {
  const l = layers ?? {};
  const app = l.application ?? {};
  const ar = l.accessRule ?? {};
  const baseKey = AGENT_KEYS.find((k) => k.id === (l.agentKeyId ?? DEFAULT_LAYERS.agentKeyId));
  const key = l.agentKey ?? {};
  const agentKey = {
    ...baseKey,
    allow: [...(key.allow ?? baseKey.allow)],
    deny: [...(key.deny ?? baseKey.deny)],
  };
  return {
    application: {
      allow: [...(app.allow ?? DEFAULT_LAYERS.application.allow)],
      deny: [...(app.deny ?? DEFAULT_LAYERS.application.deny)],
    },
    accessRule: {
      allow: [...(ar.allow ?? DEFAULT_LAYERS.accessRule.allow)],
      deny: [...(ar.deny ?? DEFAULT_LAYERS.accessRule.deny)],
    },
    agentKey,
  };
}

// ---------------------------------------------------------------------------
// Toy reader: tokens and a single-operation document, listing dotted field paths.
// Same defensive style as before: linear, iterative, bounded; anything it cannot read is refused.
// ---------------------------------------------------------------------------
function tokenize(doc) {
  const tokens = [];
  let i = 0;
  const n = doc.length;
  while (i < n) {
    const c = doc[i];
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === ',') { i += 1; continue; }
    if (c === '#') { while (i < n && doc[i] !== '\n') i += 1; continue; }
    if (c === '"') {
      if (doc.startsWith('"""', i)) return { error: 'block strings are not supported by this toy reader' };
      i += 1; let closed = false;
      const start = i - 1;
      while (i < n) { if (doc[i] === '\\') { i += 2; continue; } if (doc[i] === '"') { closed = true; i += 1; break; } if (doc[i] === '\n') break; i += 1; }
      if (!closed) return { error: 'unterminated string' };
      tokens.push({ t: 'string', v: doc.slice(start, i) });
      continue;
    }
    if (/[A-Za-z_]/.test(c)) { let j = i + 1; while (j < n && /[A-Za-z0-9_]/.test(doc[j])) j += 1; tokens.push({ t: 'name', v: doc.slice(i, j) }); i = j; continue; }
    if (/[0-9-]/.test(c)) { let j = i + 1; while (j < n && /[0-9.eE+-]/.test(doc[j])) j += 1; tokens.push({ t: 'num', v: doc.slice(i, j) }); i = j; continue; }
    if (c === '.' && doc.startsWith('...', i)) { tokens.push({ t: 'spread', v: '...' }); i += 3; continue; }
    if ('{}()[]:!=$@|&'.includes(c)) { tokens.push({ t: 'p', v: c }); i += 1; continue; }
    return { error: `an unexpected character (U+${doc.codePointAt(i).toString(16).toUpperCase().padStart(4, '0')})` };
  }
  return { tokens };
}

export function readDocument(doc) {
  const tk = tokenize(doc);
  if (tk.error) return { error: tk.error };
  const { tokens } = tk;
  if (tokens.some((x) => x.t === 'spread')) return { error: 'fragments (...) are not supported by this toy reader' };
  const operations = [];
  let i = 0;
  const isP = (token, value) => token?.t === 'p' && token.v === value;
  // Parse the small supported grammar inside variable declarations, field arguments and directive arguments.
  // Never skip these regions broadly: ignored hostile syntax must not disappear from authorization.
  const readGroup = (close, readContent) => {
    const start = i;
    i += 1;
    if (BOUNDS.maxGraphqlDepth < 1) return { error: 'a value nests too deeply' };
    if (isP(tokens[i], close)) return { error: 'empty variable, argument, list or object syntax is not supported' };
    const outcome = readContent();
    if (outcome?.error) return outcome;
    if (!isP(tokens[i], close)) return { error: `a region starting with token ${start} is malformed or unbalanced` };
    i += 1;
    return { ok: true };
  };
  const readValue = (depth = 0) => {
    if (depth > BOUNDS.maxGraphqlDepth) return { error: 'a value nests too deeply' };
    const x = tokens[i];
    if (x?.t === 'string') { i += 1; return { ok: true }; }
    if (x?.t === 'num') {
      if (!/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/.test(x.v)) return { error: 'a numeric value is malformed' };
      const number = Number(x.v);
      if (!Number.isFinite(number) || Math.abs(number) > 1_000_000) return { error: 'a numeric value is out of bounds' };
      i += 1; return { ok: true };
    }
    if (x?.t === 'name') {
      if (!['null', 'true', 'false'].includes(x.v)) return { error: 'enum values are not supported by this toy reader' };
      i += 1; return { ok: true };
    }
    if (isP(x, '$')) { i += 1; if (tokens[i]?.t !== 'name') return { error: 'a variable value has no name' }; i += 1; return { ok: true }; }
    if (isP(x, '[')) {
      const result = readGroup(']', () => {
        while (i < tokens.length && !isP(tokens[i], ']')) {
          const value = readValue(depth + 1);
          if (value?.error) return value;
        }
        return { ok: true };
      });
      return result;
    }
    if (isP(x, '{')) {
      return readGroup('}', () => {
        while (i < tokens.length && !isP(tokens[i], '}')) {
          if (tokens[i]?.t !== 'name') return { error: 'an object field has no name' };
          i += 1;
          if (!isP(tokens[i], ':')) return { error: 'an object field has no colon' };
          i += 1;
          const value = readValue(depth + 1);
          if (value?.error) return value;
        }
        return { ok: true };
      });
    }
    return { error: `unsupported value "${String(x?.v ?? 'end of document').slice(0, 20)}"` };
  };
  const readVariables = () => {
    if (!isP(tokens[i], '$')) return { error: 'a variable declaration must start with $name: Type' };
    i += 1;
    if (tokens[i]?.t !== 'name') return { error: 'a variable declaration has no name' };
    i += 1;
    if (!isP(tokens[i], ':')) return { error: 'a variable declaration has no colon' };
    i += 1;
    if (isP(tokens[i], '[')) { i += 1; if (tokens[i]?.t !== 'name') return { error: 'a list variable has no type' }; i += 1; if (isP(tokens[i], '!')) i += 1; if (!isP(tokens[i], ']')) return { error: 'a list variable has no closing bracket' }; i += 1; }
    else if (tokens[i]?.t === 'name') i += 1;
    else return { error: 'a variable declaration has no type' };
    if (isP(tokens[i], '!')) i += 1;
    if (isP(tokens[i], '=')) { i += 1; const value = readValue(); if (value?.error) return value; }
    return { ok: true };
  };
  const readParenthesized = (kind) => readGroup(')', () => {
    if (kind === 'variables') return readVariables();
    if (tokens[i]?.t !== 'name') return { error: 'an argument has no name' };
    i += 1;
    if (!isP(tokens[i], ':')) return { error: 'an argument has no colon' };
    i += 1;
    return readValue();
  });
  while (i < tokens.length) {
    const tkn = tokens[i];
    let type = 'query'; let name = null;
    if (tkn.t === 'name' && TYPES.has(tkn.v)) {
      type = tkn.v; i += 1;
      if (tokens[i]?.t === 'name') { name = tokens[i].v; i += 1; }
      if (isP(tokens[i], '(')) { const result = readParenthesized('variables'); if (result?.error) return { error: result.error }; }
      while (isP(tokens[i], '@')) {
        i += 1;
        if (tokens[i]?.t !== 'name') return { error: 'a directive has no name' };
        i += 1;
        if (isP(tokens[i], '(')) { const result = readParenthesized('directive'); if (result?.error) return { error: result.error }; }
      }
    } else if (!(tkn.t === 'p' && tkn.v === '{')) {
      return { error: `a definition starts with "${String(tkn.v).slice(0, 20)}", not an operation` };
    }
    if (!(tokens[i]?.t === 'p' && tokens[i].v === '{')) return { error: 'an operation has no selection set' };
    // Selection set: list every leaf field as its dotted path. An alias is refused. Depth is the brace level, capped.
    const paths = [];
    const stack = [];
    let depth = 0;
    let pendingName = null;
    for (; i < tokens.length; i += 1) {
      const x = tokens[i];
      if (isP(x, '{')) {
        if (depth > 0 && !pendingName) return { error: 'a selection set has no field name' };
        depth += 1;
        stack.push(pendingName);
        pendingName = null;
        if (depth > FIELD_DEPTH_CAP) return { error: 'the document nests too deeply for this toy reader' };
        continue;
      }
      if (isP(x, '}')) {
        if (depth === 0) return { error: 'a closing brace has no open selection set' };
        if (pendingName) { const p = [...stack.filter(Boolean), pendingName].join('.'); if (p) paths.push(p); pendingName = null; }
        stack.pop();
        depth -= 1;
        if (depth === 0) { i += 1; break; }
        continue;
      }
      if (depth === 0) return { error: `an unexpected token "${String(x.v).slice(0, 20)}" appears outside a selection set` };
      if (isP(x, '(')) {
        if (!pendingName) return { error: 'arguments have no field name' };
        const result = readParenthesized('field');
        if (result?.error) return { error: result.error };
        i -= 1;
        continue;
      }
      if (isP(x, '@')) {
        i += 1;
        if (tokens[i]?.t !== 'name') return { error: 'a directive has no name' };
        if (isP(tokens[i + 1], '(')) { i += 1; const result = readParenthesized('directive'); if (result?.error) return { error: result.error }; i -= 1; }
        continue;
      }
      if (x.t === 'name') {
        if (isP(tokens[i + 1], ':')) return { error: 'aliases (a: b) are not supported by this toy reader' };
        if (pendingName) { const p = [...stack.filter(Boolean), pendingName].join('.'); if (p) paths.push(p); }
        pendingName = x.v;
        continue;
      }
      return { error: `an unexpected token "${String(x.v).slice(0, 20)}" appears in a selection set` };
    }
    if (depth !== 0) return { error: 'unbalanced braces' };
    if (pendingName) { const p = [...stack.filter(Boolean), pendingName].join('.'); if (p) paths.push(p); }
    operations.push({ type, name, paths });
  }
  if (operations.length === 0) return { error: 'no operation found' };
  return { operations };
}

// ---------------------------------------------------------------------------
// The console-described composition: narrowing layers. Allowed roots are intersected; denied fields are unioned.
// ---------------------------------------------------------------------------
const LAYER_LABEL = { application: 'application policy', accessRule: 'access-policy rule', agentKey: 'agent key' };

// Does this layer's allow list permit the given typed root field? An empty list narrows nothing.
function layerAllowsRoot(layerAllow, type, root) {
  if (!layerAllow || layerAllow.length === 0) return true;
  return layerAllow.some((e) => {
    const { type: t, root: r } = parseAllowEntry(e, 'allow');
    // Untyped entries match any operation type; typed entries must match.
    return r === root && (t === null || t === type);
  });
}

// Does a deny list match a dotted field path? A bare name matches at any depth; a dotted entry matches the chain from the root.
function deniesPath(deny, path) {
  return deny.some((entry) => {
    if (entry === path) return true; // dotted exact
    if (!entry.includes('.')) {
      // A bare name matches any path segment, including the root.
      return path.split('.').includes(entry);
    }
    return false;
  });
}

// Decide one dotted path under `myBookings.<...>` for a typed operation.
function decideOne(opType, path, layers) {
  const parts = path.split('.');
  const root = parts[0];
  if (root !== TOP_LEVEL_FIELD) {
    return { path, allowed: false, layer: 'application', code: 'unknown_root', reason: `"${root}" is not a root field this lab's mock knows (only "${TOP_LEVEL_FIELD}").` };
  }
  if (parts.length !== 2 || !BOOKING_FIELDS.includes(parts[1])) {
    return { path, allowed: false, layer: 'application', code: 'unknown_field', reason: `"${path}" is not a field of this lab's invented booking (${TOP_LEVEL_FIELD}.${BOOKING_FIELDS.join(`, ${TOP_LEVEL_FIELD}.`)}).` };
  }
  // Allowed at the root: intersect the layers (empty list narrows nothing).
  const app = layers.application.allow;
  const ar = layers.accessRule.allow;
  const key = layers.agentKey.allow;
  if (!layerAllowsRoot(app, opType, root)) {
    return { path, allowed: false, layer: 'application', code: 'root_not_allowed', reason: `The application policy does not list "${opType}:${root}" in its allowed-root-fields.` };
  }
  if (!layerAllowsRoot(ar, opType, root)) {
    return { path, allowed: false, layer: 'accessRule', code: 'root_not_allowed', reason: `The access-policy rule narrows the application: its allowed-root-fields does not list "${opType}:${root}". The rule can only narrow the application, never widen it.` };
  }
  if (!layerAllowsRoot(key, opType, root)) {
    return { path, allowed: false, layer: 'agentKey', code: 'root_not_allowed', reason: `The agent key "${layers.agentKey.id}" narrows the application: its allowed-root-fields does not list "${opType}:${root}".` };
  }
  // Deny at the path: union of all three deny lists, evaluated in order application -> access rule -> agent key.
  if (deniesPath(layers.application.deny, path)) return { path, allowed: false, layer: 'application', code: 'denied', reason: `The application policy denies "${path}".` };
  if (deniesPath(layers.accessRule.deny, path)) return { path, allowed: false, layer: 'accessRule', code: 'denied', reason: `The access-policy rule denies "${path}".` };
  if (deniesPath(layers.agentKey.deny, path)) return { path, allowed: false, layer: 'agentKey', code: 'denied', reason: `The agent key "${layers.agentKey.id}" denies "${path}".` };
  return { path, allowed: true, layer: null, code: null, reason: 'Allowed: listed by the root allow lists and not denied by any layer.' };
}

export function judge(parsed, layers) {
  if (parsed.error) return { allowed: false, code: 'unreadable_document', reason: `The toy reader could not read it (${parsed.error}), so it is refused.`, decisions: [] };
  const ops = parsed.operations;
  if (ops.length !== 1) return { allowed: false, code: 'one_operation_required', reason: `The document holds ${ops.length} operations; the lab allows exactly one per request, so it cannot tell which one is meant.`, decisions: [] };
  const op = ops[0];
  if (op.type === 'subscription') return { allowed: false, code: 'operation_type_not_allowed', reason: 'This is a subscription. The lab\'s rule: queries and mutations only.', decisions: [] };
  if (op.paths.length === 0) return { allowed: false, code: 'no_fields', reason: 'The operation names no fields; there is nothing to authorize.', decisions: [] };
  const bad = op.paths.find((p) => p.split('.').some((part) => part.startsWith('__')));
  if (bad) return { allowed: false, code: 'introspection_not_allowed', reason: `"${bad.slice(0, 40)}" is an introspection field; the lab does not allow it.`, decisions: [] };
  const decisions = op.paths.map((p) => decideOne(op.type, p, layers));
  const blocked = decisions.find((d) => !d.allowed);
  if (blocked) {
    return {
      allowed: false,
      code: blocked.code,
      reason: `"${blocked.path}" is refused: ${blocked.reason} (deciding layer: ${LAYER_LABEL[blocked.layer]}). A request naming any non-returnable field is refused whole, the console\'s "a denied field refuses the call" rule.`,
      decisions,
      blockedField: blocked.path,
      blockedLayer: blocked.layer,
    };
  }
  return { allowed: true, code: null, reason: `The root field is allowed by every layer's allow list that narrows, and no layer denies any requested field.`, decisions };
}

export function run(_session, input) {
  const parsed = readDocument(input.document);
  const layers = effectiveLayers(input.layers);
  const j = judge(parsed, layers);
  const ops = parsed.operations || [];
  const returned = j.allowed
    ? Object.fromEntries(j.decisions.map((d) => [d.path.split('.')[1], BOOKING[d.path.split('.')[1]]]))
    : null;

  const fmtAllow = (xs) => (xs.length ? `[${xs.join(', ')}]` : '(empty: no narrowing)');
  const fmtDeny = (xs) => (xs.length ? `[${xs.join(', ')}]` : '(none)');
  const layerSummary = `application: allow ${fmtAllow(layers.application.allow)}, deny ${fmtDeny(layers.application.deny)}; access rule: allow ${fmtAllow(layers.accessRule.allow)}, deny ${fmtDeny(layers.accessRule.deny)}; agent key ${layers.agentKey.id}: allow ${fmtAllow([...layers.agentKey.allow])}, deny ${fmtDeny([...layers.agentKey.deny])}`;
  const opType = ops[0]?.type ?? '?';

  const steps = [
    step('endpoint', 'Endpoint-only rule: POST /graphql', 'pass', 'Allowed. A rule that sees only the endpoint cannot tell one field from another.'),
    step('read', 'Read the document (toy reader, not a parser)', parsed.error ? 'fail' : 'pass', parsed.error ? `Could not read: ${parsed.error}.` : ops.map((o) => `${o.type}${o.name ? ` ${o.name}` : ''}: ${o.paths.join(', ') || 'no fields'}`).join(' | ')),
    step('layers', 'Three narrowing layers (agent key = the lab\'s assumption)', 'info', layerSummary),
    step('decide', 'Field-level decision (a deny refuses the whole document)', j.allowed ? 'pass' : 'fail', j.reason),
  ];

  const word = j.allowed ? 'ALLOWED' : 'REFUSED';
  const events = [
    { layer: 'agent', step: 'request', actor: 'client', outcome: 'info', message: `A client sent a ${input.document.length}-character document to POST /graphql.`, detail: { chars: input.document.length, agentKey: layers.agentKey.id, operationType: opType } },
    { layer: 'privilege', step: 'field-decision', actor: 'lab-graphql-rule', outcome: j.allowed ? 'allowed' : 'refused', message: j.allowed ? 'Every layer allowed every requested field; no deny matched.' : `Refused at the ${j.blockedLayer ?? 'reader'}: ${j.code}.`, detail: { code: j.code, blockedField: j.blockedField ?? null, blockedLayer: j.blockedLayer ?? null, decisions: j.decisions.map((d) => ({ path: d.path, shown: j.allowed, returnable: d.allowed, layer: d.layer })) } },
  ];
  const headline = `${word}. ${j.reason}`;
  return makeResult({
    target: 'graphql', verdict: j.allowed ? 'allowed' : 'refused', word,
    headline, steps,
    request: { method: 'POST', path: '/graphql', document: input.document, layers: { application: layers.application, accessRule: layers.accessRule, agentKeyId: layers.agentKey.id, agentKey: { allow: layers.agentKey.allow, deny: layers.agentKey.deny } }, operationType: opType },
    response: j.allowed
      ? { ok: true, operation: opType, data: { myBookings: [returned] }, decisions: j.decisions.map((d) => ({ path: d.path, shown: true, returnable: true, decidedBy: d.layer })) }
      : { ok: false, error: j.code, message: j.reason, blockedField: j.blockedField ?? null, blockedLayer: j.blockedLayer ?? null, decisions: j.decisions.map((d) => ({ path: d.path, shown: false, returnable: d.allowed, decidedBy: d.layer })) },
    events,
    extra: {
      code: j.code, endpointOnly: 'allowed', parsed,
      blockedField: j.blockedField ?? null, blockedLayer: j.blockedLayer ?? null,
      decisions: j.decisions,
      operationType: opType,
      layers: { application: { allow: [...layers.application.allow], deny: [...layers.application.deny] }, accessRule: { allow: [...layers.accessRule.allow], deny: [...layers.accessRule.deny] }, agentKey: { id: layers.agentKey.id, allow: [...layers.agentKey.allow], deny: [...layers.agentKey.deny] } },
    },
  });
}

export const meta = {
  id: 'graphql', number: 6, title: 'GraphQL-aware authorization',
  deck: 'Authorize operations rather than only the endpoint.',
  idea: 'The 1.14.0 release notes describe field-level access for GraphQL: each layer (application policy, matched access-policy rule, agent key) has an allowed-root-fields list and a denied-fields list, and a deny on a field refuses the whole call. Each layer can only NARROW the application policy, never widen it. The agent key layer is this lab\'s assumption (the console did not show it). The reader is a toy, not a parser.',
  labInvented: ['The toy reader (not a GraphQL parser) that lists dotted field paths', 'The three narrowing layers (application policy, access-policy rule, agent key) and the three invented agent keys', 'The agent key as a third narrowing layer (the console wording did not show it; this is the lab\'s assumption)', 'Refusing the whole document when any field is non-returnable, naming the field and the deciding layer', 'The invented booking and its seven fields', 'The error codes'],
};
