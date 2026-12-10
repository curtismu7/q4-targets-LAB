// Spec change 4 and 5 + owner correction 2026-12-09: three NARROWING layers,
// allowed-root-fields, denied-fields, typed roots, bare-vs-dotted deny.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  judge, readDocument, SAMPLES, DEFAULT_LAYERS, AGENT_KEYS, BOOKING_FIELDS,
  validateLayers, run, validate, effectiveLayers,
} from '../src/targets/graphql.js';
import { BOUNDS } from '../src/bounds.js';
import { findTarget } from '../src/targets/index.js';
import { createSession } from '../src/session.js';

const verdict = (doc, layers) => judge(readDocument(doc), effectiveLayers(layers ?? DEFAULT_LAYERS));

// ----------------------------------------------------------------------
// Toy reader
// ----------------------------------------------------------------------
test('toy reader: dotted field paths, arguments, directives, comments, typed operations, refusal of aliases and fragments', () => {
  assert.deepEqual(readDocument('{ myBookings { reference flight } }').operations[0].paths, ['myBookings.reference', 'myBookings.flight']);
  assert.deepEqual(readDocument('query Q { myBookings(first: 3) @a(x: 1) { reference # comment\n } }').operations[0].paths, ['myBookings.reference']);
  assert.deepEqual(readDocument('{ myBookings(filter: "}{") { reference } }').operations[0].paths, ['myBookings.reference']);
  assert.equal(readDocument('query { ref: myBookings { reference } }').error, 'aliases (a: b) are not supported by this toy reader');
  assert.equal(readDocument('{ myBookings { ref: reference } }').error, 'aliases (a: b) are not supported by this toy reader');
  assert.equal(readDocument('query { ...f }').error, 'fragments (...) are not supported by this toy reader');
  assert.match(readDocument('{ a { b { c { d { e } } } } }').error, /nests too deeply/);
});

test('toy reader: empty document, unbalanced braces, two operations, subscriptions are caught before any workspace is touched', () => {
  assert.throws(() => validate({ document: '' }), (e) => e.code === 'invalid_request');
  assert.throws(() => validate({ document: 'x'.repeat(2001) }), (e) => e.code === 'invalid_request');
  assert.equal(verdict('query { myBookings ').code, 'unreadable_document');
  assert.equal(verdict('query { a { b { c { d { e } } } } }').code, 'unreadable_document');
  assert.equal(verdict('query { myBookings { reference } } query { myBookings { flight } }').code, 'one_operation_required');
  assert.equal(verdict(SAMPLES.both).code, 'one_operation_required');
  assert.equal(verdict('subscription Watch { myBookings { reference } }').code, 'operation_type_not_allowed');
  assert.equal(verdict('query { __typename }').code, 'introspection_not_allowed');
  assert.equal(verdict('query { myBookings { __typename } }').code, 'introspection_not_allowed');
  // Unknown root: refused naming the field at the application (mock knows only myBookings).
  const u = verdict('query { flights { number } }');
  assert.equal(u.allowed, false);
  assert.equal(u.code, 'unknown_root');
  // Unknown leaf field inside the known root.
  const uf = verdict('query { myBookings { color } }');
  assert.equal(uf.allowed, false);
  assert.equal(uf.code, 'unknown_field');
});

test('toy reader refuses malformed field syntax instead of turning ignored tokens into an allow', () => {
  const malformed = [
    'query { myBookings() { reference } }',
    'query { myBookings { reference ] } }',
    'query { myBookings { reference : } }',
    'query { myBookings { reference ) } }',
    'query { myBookings { reference 3 } }',
    'query @{ myBookings { reference } }',
    'query @ { myBookings { reference } }',
    'query { myBookings @ { reference } }',
    'query { myBookings { reference } } ]',
    'query { myBookings(filter: ]) { reference } }',
    'query Q($n: ]) { myBookings { reference } }',
    'query Q($n Int) { myBookings { reference } }',
    'query { myBookings(first 3) { reference } }',
    'query { myBookings @a(x ]) { reference } }',
    'query { myBookings(filter: [3: 4]) { reference } }',
    'query { myBookings(filter: {nested 3}) { reference } }',
  ];
  for (const doc of malformed) {
    assert.ok(readDocument(doc).error, doc);
    assert.equal(verdict(doc).code, 'unreadable_document', doc);
    assert.equal(verdict(doc).allowed, false, doc);
  }
  assert.equal(readDocument('query @skip { myBookings @include { reference } }').error, undefined);
  assert.equal(readDocument('query Q($n: Int = 3) { myBookings(filter: [3, {nested: $n}]) { reference } }').error, undefined);
});

test('a closing brace without an open selection set is unreadable and cannot hide a second operation', () => {
  for (const doc of [
    '} myBookings { reference }',
    '} myBookings { reference } query B { myBookings { flight } }',
  ]) {
    assert.ok(readDocument(doc).error, doc);
    const result = verdict(doc);
    assert.equal(result.allowed, false, doc);
    assert.equal(result.code, 'unreadable_document', doc);
  }
});

test('hostile documents never crash, hang or recurse: unbalanced, deeply nested, odd characters and repeated operations are bounded', () => {
  const deep = `query ${'{ a '.repeat(500)}${'}'.repeat(500)}`;
  const docs = [
    '{', '}', '{ {', 'query', 'query {', '{ f(', '"', '"""', '{ f(a: "x }',
    '\u0000', '{ \u202e myBookings }', deep, '🙂 { myBookings }', '@', '...', '{ f ... }',
    'Mutation { cancelBooking }', 'mutation{cancelBooking}', '# query\nmutation { cancelBooking }',
    'query { myBookings { reference } } mutation { cancelBooking }',
    'query { myBookings { reference } }\n"""\nquery\n"""\nmutation X { cancelBooking }',
    'fragment F on Mutation { cancelBooking } query { ...F }', 'query { x: cancelBooking }',
    '{ myBookings { reference } }'.repeat(300),
  ];
  assert.equal(deep.length > BOUNDS.maxGraphqlChars, true, 'reader safety is tested independently of request length validation');
  for (const doc of docs) {
    const started = Date.now();
    const r = verdict(doc);
    assert.equal(r.allowed, false, doc.slice(0, 70));
    assert.ok(Date.now() - started < 500, `fast: ${doc.slice(0, 30)}`);
  }
  assert.equal(verdict(deep).code, 'unreadable_document');
  assert.equal(verdict('{ myBookings { reference } }\u202e').code, 'unreadable_document');
});

test('validation retains bounds, rejects control characters and stray body fields before evaluation', () => {
  for (const document of [5, '', 'x'.repeat(2001), 'a\u0001b']) {
    assert.throws(() => validate({ document }), (e) => e.code === 'invalid_request');
  }
  assert.throws(() => validate({ document: 'x', extra: 1 }), (e) => e.code === 'invalid_request');
  const proto = JSON.parse('{"document":"{ myBookings { reference } }","layers":{"__proto__":{"allow":[]}}}');
  assert.throws(() => validate(proto), (e) => {
    assert.equal(e.code, 'invalid_request');
    assert.equal(e.message, 'layers: unknown field "__proto__"');
    return true;
  });
});

// ----------------------------------------------------------------------
// Composition: narrowing allowed-root-fields, union denied-fields
// ----------------------------------------------------------------------
test('narrowing: the application lists query:myBookings and the rule/key lists are empty -> allowed (no narrowing)', () => {
  const r = verdict('query { myBookings { reference flight } }');
  assert.equal(r.allowed, true);
  assert.equal(r.decisions.length, 2);
  assert.ok(r.decisions.every((d) => d.allowed));
});

test('narrowing: a rule trying to allow a root the application does NOT allow is still refused (rule cannot widen)', () => {
  const r = verdict('query { myBookings { reference } }', {
    application: { allow: ['query:other'], deny: [] },
    accessRule: { allow: ['query:myBookings'], deny: [] },
    agentKeyId: 'trip-reader',
  });
  assert.equal(r.allowed, false);
  assert.equal(r.code, 'root_not_allowed');
  assert.equal(r.blockedLayer, 'application');
});

test('narrowing: a rule with allowed-root-fields that omits myBookings narrows the application', () => {
  const r = verdict('query { myBookings { reference } }', {
    application: { allow: ['query:myBookings'], deny: [] },
    accessRule: { allow: ['query:somethingElse'], deny: [] },
    agentKeyId: 'trip-reader',
  });
  assert.equal(r.allowed, false);
  assert.equal(r.blockedLayer, 'accessRule');
  assert.equal(r.code, 'root_not_allowed');
});

test('typed roots: typed allowed-root "query:myBookings" does NOT permit a mutation; typed entries must match the operation', () => {
  const r = verdict('mutation { myBookings { reference } }', {
    application: { allow: ['query:myBookings'], deny: [] },
    accessRule: { allow: [], deny: [] },
    agentKeyId: 'trip-reader',
  });
  assert.equal(r.allowed, false);
  assert.equal(r.code, 'root_not_allowed');
  assert.equal(r.blockedLayer, 'application');
});

test('typed roots: untyped entry "myBookings" permits both query and mutation', () => {
  for (const doc of ['query { myBookings { reference } }', 'mutation { myBookings { reference } }']) {
    const r = verdict(doc, {
      application: { allow: ['myBookings'], deny: [] },
      accessRule: { allow: [], deny: [] },
      agentKeyId: 'trip-reader',
    });
    assert.equal(r.allowed, true, doc);
  }
});

test('deny union: a bare-name deny at the application blocks the field at any depth', () => {
  const r = verdict('query { myBookings { paymentCard } }', {
    application: { allow: [], deny: ['paymentCard'] },
    accessRule: { allow: [], deny: [] },
    agentKeyId: 'trip-reader',
  });
  assert.equal(r.allowed, false);
  assert.equal(r.code, 'denied');
  assert.equal(r.blockedField, 'myBookings.paymentCard');
  assert.equal(r.blockedLayer, 'application');
});

test('deny union: a bare-name deny also matches the root-field segment', () => {
  const r = verdict('query { myBookings { reference flight } }', {
    application: { allow: [], deny: [] },
    accessRule: { allow: [], deny: ['myBookings'] },
    agentKeyId: 'trip-reader',
  });
  assert.equal(r.allowed, false);
  assert.equal(r.code, 'denied');
  assert.equal(r.blockedField, 'myBookings.reference');
  assert.equal(r.blockedLayer, 'accessRule');
});

test('deny union: a bare root-field deny blocks descendants, not only the bare root path', () => {
  for (const doc of ['query { myBookings { reference } }', 'query { myBookings { reference flight } }']) {
    const r = verdict(doc, {
      application: { allow: [], deny: [] },
      accessRule: { allow: [], deny: [] },
      agentKeyId: 'trip-reader',
      agentKey: { allow: [], deny: ['myBookings'] },
    });
    assert.equal(r.allowed, false, doc);
    assert.equal(r.code, 'denied');
    assert.equal(r.blockedField, 'myBookings.reference');
    assert.equal(r.blockedLayer, 'agentKey');
    assert.match(r.reason, /myBookings/);
    assert.match(r.reason, /agent key/);
  }
});

test('deny union: a dotted deny matches the chain from the root, not a different parent', () => {
  const denyLayers = { application: { allow: [], deny: ['myBookings.passportNumber'] }, accessRule: { allow: [], deny: [] }, agentKeyId: 'trip-reader' };
  assert.equal(verdict('query { myBookings { passportNumber } }', denyLayers).allowed, false);
  assert.equal(verdict('query { myBookings { reference } }', denyLayers).allowed, true);
});

test('deny union: an access-rule deny beats the application permit', () => {
  const r = verdict('query { myBookings { paymentCard } }', {
    application: { allow: [], deny: [] },
    accessRule: { allow: [], deny: ['paymentCard'] },
    agentKeyId: 'trip-reader',
  });
  assert.equal(r.allowed, false);
  assert.equal(r.blockedLayer, 'accessRule');
});

test('deny union: the lab-assumed agent-key deny still blocks a field no other layer denied', () => {
  const r = verdict('query { myBookings { paymentCard } }', {
    application: { allow: [], deny: [] },
    accessRule: { allow: [], deny: [] },
    agentKeyId: 'loyalty-bot',
  });
  assert.equal(r.allowed, false);
  assert.equal(r.blockedLayer, 'agentKey');
  assert.match(r.reason, /loyalty-bot/);
});

test('agent-key allow and deny lists are independently editable and narrow every preceding layer', () => {
  const denied = verdict('query { myBookings { reference flight } }', {
    application: { allow: [], deny: [] },
    accessRule: { allow: [], deny: [] },
    agentKeyId: 'trip-reader',
    agentKey: { allow: ['query:myBookings'], deny: ['flight'] },
  });
  assert.equal(denied.allowed, false);
  assert.equal(denied.blockedField, 'myBookings.flight');
  assert.equal(denied.blockedLayer, 'agentKey');
  const narrowed = verdict('query { myBookings { reference } }', {
    application: { allow: [], deny: [] },
    accessRule: { allow: [], deny: [] },
    agentKeyId: 'trip-reader',
    agentKey: { allow: ['query:other'], deny: [] },
  });
  assert.equal(narrowed.allowed, false);
  assert.equal(narrowed.blockedLayer, 'agentKey');
  assert.equal(narrowed.code, 'root_not_allowed');
});

test('empty allowed-root-fields: the application lists nothing = all roots; the rule then narrows', () => {
  const okLayers = { application: { allow: [], deny: [] }, accessRule: { allow: ['query:myBookings'], deny: [] }, agentKeyId: 'trip-reader' };
  assert.equal(verdict('query { myBookings { reference } }', okLayers).allowed, true);
  const narrowed = { application: { allow: [], deny: [] }, accessRule: { allow: ['query:other'], deny: [] }, agentKeyId: 'trip-reader' };
  const r = verdict('query { myBookings { reference } }', narrowed);
  assert.equal(r.allowed, false);
  assert.equal(r.blockedLayer, 'accessRule');
});

test('a refusal rejects the WHOLE document, naming the field and the deciding layer', () => {
  const r = verdict('query { myBookings { reference paymentCard } }', {
    application: { allow: [], deny: [] },
    accessRule: { allow: [], deny: [] },
    agentKeyId: 'loyalty-bot',
  });
  assert.equal(r.allowed, false, 'the document is rejected whole even though reference is fine');
  assert.match(r.reason, /myBookings\.paymentCard/);
  assert.match(r.reason, /agent key/);
});

// ----------------------------------------------------------------------
// Layer validation
// ----------------------------------------------------------------------
test('layer validation: bad types, bad roots, bad modes, unknown fields, duplicates, stray keys are refused with invalid_request', () => {
  assert.throws(() => validateLayers({ application: { allow: ['foo:myBookings'], deny: [] } }), (e) => e.code === 'invalid_request');
  assert.throws(() => validateLayers({ application: { allow: ['query:'], deny: [] } }), (e) => e.code === 'invalid_request');
  assert.throws(() => validateLayers({ application: { allow: ['not a root'], deny: [] } }), (e) => e.code === 'invalid_request');
  assert.throws(() => validateLayers({ application: { allow: ['query:not-a-root'], deny: [] } }), (e) => e.code === 'invalid_request');
  assert.throws(() => validateLayers({ application: { allow: ['a'.repeat(81)], deny: [] } }), (e) => e.code === 'invalid_request');
  assert.throws(() => validateLayers({ application: { allow: ['query:' + 'a'.repeat(81)], deny: [] } }), (e) => e.code === 'invalid_request');
  for (const source of [
    () => validateLayers({ application: { allow: ['x'.repeat(300_000)], deny: [] } }),
    () => validateLayers({ [`${'x'.repeat(300_000)}-not-a-layer`]: {} }),
    () => validateLayers(JSON.parse(`{"${'x'.repeat(300_000)}\\u2028\\nforged=1":{}}`)),
    () => validateLayers(JSON.parse('{"__proto__":{"allow":[]}}')),
    () => validateLayers(JSON.parse('{"application":{"__proto__":{"allow":[]}}}')),
  ]) {
    assert.throws(source, (e) => {
      assert.equal(e.code, 'invalid_request');
      assert.ok(e.message.length <= 120, `bounded error: ${e.message.length}`);
      assert.ok(e.message.length < 1000, 'user text is not reflected without a bound');
      return true;
    });
  }
  assert.throws(() => validateLayers({ application: { allow: ['query:a', 'query:a'], deny: [] } }), (e) => e.code === 'invalid_request');
  assert.throws(() => validateLayers({ application: { allow: [], deny: ['a..b'] } }), (e) => e.code === 'invalid_request');
  assert.throws(() => validateLayers({ application: { allow: [], deny: ['.a'] } }), (e) => e.code === 'invalid_request');
  assert.throws(() => validateLayers({ application: { allow: [], deny: ['a.'] } }), (e) => e.code === 'invalid_request');
  assert.throws(() => validateLayers({ accessRule: { mode: 'deny' } }), (e) => e.code === 'invalid_request');
  assert.throws(() => validateLayers({ agentKey: { allow: [], deny: ['a..b'] } }), (e) => e.code === 'invalid_request');
  assert.throws(() => validateLayers({ agentKey: { mode: 'deny' } }), (e) => e.code === 'invalid_request');
  assert.throws(() => validateLayers({ agentKeyId: 'made-up' }), (e) => e.code === 'invalid_request');
  assert.throws(() => validateLayers({ extra: 1 }), (e) => e.code === 'invalid_request');
  assert.throws(() => validate({ document: 'query { myBookings { reference } }', layers: { application: { allow: [], deny: [] }, extra: 1 } }), (e) => e.code === 'invalid_request');
});

// ----------------------------------------------------------------------
// run(): the result, trace and run-observability rows all use the same decisions
// ----------------------------------------------------------------------
test('run(): the result lists, per requested field, shown or blocked and the deciding layer; the trace and run-observability rows pick the same decisions up', () => {
  const s = createSession();
  const r = run(s, validate({
    document: 'query { myBookings { reference flight } }',
    layers: { application: { allow: [], deny: [] }, accessRule: { allow: ['query:myBookings'], deny: [] }, agentKeyId: 'trip-reader' },
  }));
  assert.equal(r.verdict, 'allowed');
  assert.equal(r.operationType, 'query');
  // Two decisions, both allowed; each decision lists path, allowed and the layer (null = no deny; allowed at the root by all layers).
  assert.equal(r.decisions.length, 2);
  for (const d of r.decisions) assert.equal(d.allowed, true);
  // The run-observability event carries the same decisions.
  const ev = r.events.find((e) => e.step === 'field-decision');
  assert.equal(ev.outcome, 'allowed');
  assert.deepEqual(ev.detail.decisions, r.response.decisions.map(({ path, shown, returnable, decidedBy }) => ({ path, shown, returnable, layer: decidedBy })));
});

test('run(): a refusal names the field and the layer in the headline, the steps, the response and the events; endpoint-only rule still says it cannot tell', () => {
  const s = createSession();
  const r = run(s, validate({ document: 'query { myBookings { reference paymentCard } }', layers: { application: { allow: [], deny: [] }, accessRule: { allow: [], deny: [] }, agentKeyId: 'loyalty-bot' } }));
  assert.equal(r.verdict, 'refused');
  assert.equal(r.code, 'denied');
  assert.equal(r.blockedField, 'myBookings.paymentCard');
  assert.equal(r.blockedLayer, 'agentKey');
  assert.match(r.headline, /myBookings\.paymentCard/);
  assert.match(r.headline, /agent key/);
  assert.match(r.response.message, /myBookings\.paymentCard/);
  assert.match(r.response.message, /agent key/);
  assert.equal(r.response.data, undefined, 'no field is returned after a whole-document refusal');
  assert.ok(r.response.decisions.every((d) => d.shown === false));
  assert.equal(r.response.decisions.find((d) => d.path === 'myBookings.reference').returnable, true);
  assert.equal(r.response.decisions.find((d) => d.path === 'myBookings.paymentCard').returnable, false);
  const eventDecisions = r.events.find((e) => e.step === 'field-decision').detail.decisions;
  assert.deepEqual(eventDecisions, r.response.decisions.map(({ path, shown, returnable, decidedBy }) => ({ path, shown, returnable, layer: decidedBy })), 'observability does not say permitted fields were returned');
  const ev = r.events.find((e) => e.step === 'field-decision');
  assert.equal(ev.outcome, 'refused');
  assert.equal(ev.detail.blockedLayer, 'agentKey');
  assert.equal(ev.detail.blockedField, 'myBookings.paymentCard');
  assert.match(r.steps[0].evidence, /cannot tell one field from another/);
});

test('run(): with no layers posted, the defaults apply (query:myBookings and mutation:myBookings permitted; no deny)', () => {
  const s = createSession();
  const q = run(s, validate({ document: SAMPLES.query }));
  assert.equal(q.verdict, 'allowed');
  const m = run(s, validate({ document: SAMPLES.mutation }));
  assert.equal(m.verdict, 'allowed');
  assert.equal(m.operationType, 'mutation');
});

test('AGENT_KEYS shape and honesty: three invented keys, each labelled invented; BOOKING_FIELDS has seven fields', () => {
  assert.equal(AGENT_KEYS.length, 3);
  assert.equal(BOOKING_FIELDS.length, 7);
  for (const k of AGENT_KEYS) {
    assert.match(k.id, /^[a-z][a-z-]+[a-z]$/);
    assert.match(k.label, /invented/);
    assert.ok(Array.isArray(k.allow) || k.allow === undefined);
    assert.ok(Array.isArray(k.deny));
    for (const d of k.deny) assert.ok(typeof d === 'string');
  }
});

test('run() through the findTarget interface (the doctor and the API path)', () => {
  const t = findTarget('graphql');
  const s = createSession();
  const r = t.run(s, t.validate({ document: SAMPLES.query }));
  assert.equal(r.verdict, 'allowed');
  assert.equal(r.target, 'graphql');
  assert.equal(r.mock, true);
});
