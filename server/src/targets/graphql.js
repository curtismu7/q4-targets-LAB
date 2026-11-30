// Target 6: GraphQL-aware authorization. The deck's target: authorize operations rather than only the endpoint.
// Everything below is the lab's own mechanics: a TOY reader (not a GraphQL parser) that finds the operation type and the top-level fields of one document, and
// three invented rules. Anything the toy reader cannot read is refused. It is linear, iterative (no recursion) and bounded.
import { BOUNDS } from '../bounds.js';
import { boundedText, makeResult, onlyFields, step } from './common.js';

export const ALLOWED_QUERY_FIELDS = Object.freeze(['flights', 'airports', 'myBookings']);
export const SAMPLES = Object.freeze({
  query: 'query MyTrips {\n  myBookings {\n    reference\n    flight\n  }\n}',
  mutation: 'mutation Cancel {\n  cancelBooking(reference: "AB12CD") {\n    status\n  }\n}',
  both: 'query A { flights { number } }\nmutation B { cancelBooking(reference: "AB12CD") { status } }',
});

export const validate = (body) => {
  const b = onlyFields(body, ['document'], 'graphql');
  return { document: boundedText(b.document, BOUNDS.maxGraphqlChars, 'document') };
};

// Tokens: names, punctuation, and the skipped strings and comments. Returns { tokens } or { error }.
function tokenize(doc) {
  const tokens = [];
  let i = 0;
  const n = doc.length;
  while (i < n) {
    const c = doc[i];
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === ',') { i += 1; continue; }
    if (c === '#') { while (i < n && doc[i] !== '\n') i += 1; continue; }
    if (c === '"') {
      if (doc.startsWith('"""', i)) { const end = doc.indexOf('"""', i + 3); if (end < 0) return { error: 'unterminated block string' }; i = end + 3; continue; }
      i += 1; let closed = false;
      while (i < n) { if (doc[i] === '\\') { i += 2; continue; } if (doc[i] === '"') { closed = true; i += 1; break; } if (doc[i] === '\n') break; i += 1; }
      if (!closed) return { error: 'unterminated string' };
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

// -> { operations: [{ type, name, fields }] } or { error }. No recursion: depth is a counter, capped.
export function readDocument(doc) {
  const tk = tokenize(doc);
  if (tk.error) return { error: tk.error };
  const { tokens } = tk;
  if (tokens.some((x) => x.t === 'spread')) return { error: 'fragments (...) are not supported by this toy reader' };
  const operations = [];
  let i = 0;
  const skipBalanced = (open, close) => { // tokens[i] is `open`
    let depth = 0;
    for (; i < tokens.length; i += 1) {
      if (tokens[i].t === 'p' && tokens[i].v === open) depth += 1;
      else if (tokens[i].t === 'p' && tokens[i].v === close) { depth -= 1; if (depth === 0) { i += 1; return true; } }
      if (depth > BOUNDS.maxGraphqlDepth) return false;
    }
    return false;
  };
  while (i < tokens.length) {
    const tkn = tokens[i];
    let type = 'query'; let name = null;
    if (tkn.t === 'name' && ['query', 'mutation', 'subscription'].includes(tkn.v)) {
      type = tkn.v; i += 1;
      if (tokens[i]?.t === 'name') { name = tokens[i].v; i += 1; }
      if (tokens[i]?.t === 'p' && tokens[i].v === '(') { if (!skipBalanced('(', ')')) return { error: 'unbalanced variable list' }; }
      while (tokens[i]?.t === 'p' && tokens[i].v === '@') { i += 2; if (tokens[i]?.t === 'p' && tokens[i].v === '(') { if (!skipBalanced('(', ')')) return { error: 'unbalanced directive' }; } }
    } else if (!(tkn.t === 'p' && tkn.v === '{')) {
      return { error: `a definition starts with "${String(tkn.v).slice(0, 20)}", not an operation` };
    }
    if (!(tokens[i]?.t === 'p' && tokens[i].v === '{')) return { error: 'an operation has no selection set' };
    // The selection set: collect the field names at depth 1 (a name there is a field, an alias or a directive name; nested bodies are deeper).
    const fields = []; let depth = 0;
    for (; i < tokens.length; i += 1) {
      const x = tokens[i];
      if (x.t === 'p' && x.v === '{') { depth += 1; if (depth > BOUNDS.maxGraphqlDepth) return { error: 'the document nests too deeply for this toy reader' }; continue; }
      if (x.t === 'p' && x.v === '}') { depth -= 1; if (depth === 0) { i += 1; break; } continue; }
      if (depth !== 1) continue;
      if (x.t === 'p' && x.v === '(') { if (!skipBalanced('(', ')')) return { error: 'unbalanced arguments' }; i -= 1; continue; }
      if (x.t === 'p' && x.v === '@') { i += 1; continue; } // a directive's name is not a field
      if (x.t === 'name') {
        if (tokens[i + 1]?.t === 'p' && tokens[i + 1].v === ':' && tokens[i + 2]?.t === 'name') { fields.push(tokens[i + 2].v); i += 2; } else fields.push(x.v);
      }
    }
    if (depth !== 0) return { error: 'unbalanced braces' };
    operations.push({ type, name, fields });
  }
  if (operations.length === 0) return { error: 'no operation found' };
  return { operations };
}

export function judge(parsed) {
  if (parsed.error) return { allowed: false, code: 'unreadable_document', reason: `The toy reader could not read it (${parsed.error}), so it is refused.` };
  const ops = parsed.operations;
  if (ops.length !== 1) return { allowed: false, code: 'one_operation_required', reason: `The document holds ${ops.length} operations; the lab allows exactly one per request, so it cannot tell which one is meant.` };
  const op = ops[0];
  if (op.type !== 'query') return { allowed: false, code: 'operation_type_not_allowed', reason: `This is a ${op.type}. The lab's rule: queries only.` };
  const bad = op.fields.find((f) => f.startsWith('__'));
  if (bad) return { allowed: false, code: 'introspection_not_allowed', reason: `"${bad.slice(0, 40)}" is an introspection field; the lab does not allow it.` };
  const outside = op.fields.find((f) => !ALLOWED_QUERY_FIELDS.includes(f));
  if (outside) return { allowed: false, code: 'field_not_allowed', reason: `The field "${outside.slice(0, 40)}" is not on the lab's allowed list (${ALLOWED_QUERY_FIELDS.join(', ')}).` };
  return { allowed: true, code: null, reason: `A query on ${op.fields.length ? op.fields.join(', ') : 'no fields'}, all on the allowed list.` };
}

export function run(_session, input) {
  const parsed = readDocument(input.document);
  const j = judge(parsed);
  const ops = parsed.operations || [];
  const steps = [
    step('endpoint', 'Endpoint-only rule: POST /graphql', 'pass', 'Allowed. A rule that sees only the endpoint cannot tell a query from a mutation, so it allows both.'),
    step('read', 'Read the operation (toy reader)', parsed.error ? 'fail' : 'pass', parsed.error ? `Could not read: ${parsed.error}.` : ops.map((o) => `${o.type}${o.name ? ` ${o.name}` : ''}: ${o.fields.join(', ') || 'no fields'}`).join(' | ')),
    step('operation', 'Operation-aware rule', j.allowed ? 'pass' : 'fail', j.reason),
  ];
  const word = j.allowed ? 'ALLOWED' : 'REFUSED';
  const events = [
    { layer: 'agent', step: 'request', actor: 'client', outcome: 'info', message: `A client sent a ${input.document.length}-character document to POST /graphql.`, detail: { chars: input.document.length } },
    { layer: 'privilege', step: 'operation-check', actor: 'lab-graphql-rule', outcome: j.allowed ? 'allowed' : 'refused', message: j.allowed ? 'The operation-aware rule allowed it.' : `The operation-aware rule refused it: ${j.code}.`, detail: { code: j.code } },
  ];
  return makeResult({
    target: 'graphql', verdict: j.allowed ? 'allowed' : 'refused', word,
    headline: `${word}. The endpoint-only rule allows it either way; the operation-aware rule: ${j.reason}`, steps,
    request: { method: 'POST', path: '/graphql', document: input.document }, response: j.allowed ? { ok: true, operation: ops[0].type } : { ok: false, error: j.code, message: j.reason },
    events, extra: { code: j.code, endpointOnly: 'allowed', parsed },
  });
}

export const meta = {
  id: 'graphql', number: 6, title: 'GraphQL-aware authorization',
  deck: 'Authorize operations rather than only the endpoint.',
  idea: 'Every GraphQL request goes to one endpoint, so in this preview a rule that only sees the endpoint treats a read and a cancellation the same. The target is to authorize the operation inside the request.',
  labInvented: ['The toy reader (not a GraphQL parser)', 'The rules: queries only, one operation per request, three allowed fields, no introspection', 'Refusing what the toy reader cannot read', 'The error codes'],
};
