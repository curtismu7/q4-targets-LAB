import test from 'node:test';
import assert from 'node:assert/strict';
import { judge, readDocument, SAMPLES } from '../src/targets/graphql.js';
import { findTarget } from '../src/targets/index.js';
import { createSession } from '../src/session.js';

const verdict = (doc) => judge(readDocument(doc));

test('the three samples: a query is allowed, a mutation is refused, two operations are refused', () => {
  assert.equal(verdict(SAMPLES.query).allowed, true);
  assert.equal(verdict(SAMPLES.mutation).code, 'operation_type_not_allowed');
  assert.equal(verdict(SAMPLES.both).code, 'one_operation_required');
});

test('the toy reader: shorthand, aliases, variables, arguments with braces in strings and comments are read; fields come only from the top level', () => {
  assert.deepEqual(readDocument('{ flights airports }').operations[0].fields, ['flights', 'airports']);
  assert.deepEqual(readDocument('query Q($n: Int = 3) @a(x: 1) { f: flights(first: $n) { number } # comment {\n airports }').operations[0].fields, ['flights', 'airports']);
  assert.deepEqual(readDocument('{ flights(filter: "}{") { number } }').operations[0].fields, ['flights']);
  assert.equal(readDocument('query { flights { a { b { c } } } }').operations[0].fields.length, 1);
});

test('a mutation cannot be smuggled past the rule: odd casing, a comment, a string, a second operation, a fragment or an alias do not help', () => {
  for (const doc of [
    'Mutation { cancelBooking }', 'mutation{cancelBooking}', '# query\nmutation { cancelBooking }', 'query { flights } mutation { cancelBooking }',
    'query { flights }\n"""\nquery\n"""\nmutation X { cancelBooking }', 'fragment F on Mutation { cancelBooking } query { ...F }', 'query { x: cancelBooking }', 'subscription { flights }', 'query { __typename }', 'query { flights, cancelBooking }',
  ]) assert.equal(verdict(doc).allowed, false, doc);
});

test('hostile documents never crash, hang or recurse: unbalanced, deeply nested, odd characters, empty tokens', () => {
  const deep = `query ${'{ a '.repeat(500)}${'}'.repeat(500)}`;
  for (const doc of ['{', '}', '{ {', 'query', 'query {', '{ f(', '"', '"""', '{ f(a: "x }', '\u0000', '{ ‮ flights }', '{ f }'.repeat(300), deep, '🙂 { flights }', '@', '...', '{ f ... }']) {
    const t0 = Date.now();
    const r = verdict(doc);
    assert.equal(typeof r.allowed, 'boolean');
    assert.ok(Date.now() - t0 < 500, `fast: ${doc.slice(0, 20)}`);
  }
  assert.equal(verdict(deep).allowed, false);
  assert.equal(verdict('{ flights }‮').allowed, false);
});

test('run(): the endpoint-only rule allows everything, the operation-aware rule decides, the result says which', () => {
  const t = findTarget('graphql'); const s = createSession();
  const q = t.run(s, t.validate({ document: SAMPLES.query })); const m = t.run(s, t.validate({ document: SAMPLES.mutation }));
  assert.deepEqual([q.verdict, m.verdict, q.endpointOnly, m.endpointOnly], ['allowed', 'refused', 'allowed', 'allowed']);
  assert.match(m.steps[0].evidence, /cannot tell a query from a mutation/);
  assert.throws(() => t.validate({ document: '' }), (e) => e.code === 'invalid_request');
  assert.throws(() => t.validate({ document: 'x'.repeat(2001) }), (e) => e.code === 'invalid_request');
  assert.throws(() => t.validate({ document: 'a\u0001b' }), (e) => e.code === 'invalid_request');
  assert.throws(() => t.validate({ document: 5 }), (e) => e.code === 'invalid_request');
  assert.throws(() => t.validate({ document: 'x', extra: 1 }), (e) => e.code === 'invalid_request');
});
