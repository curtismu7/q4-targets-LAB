// Every hostile-input bound in one place. The spec lists them; tests pin them.
export const BOUNDS = Object.freeze({
  maxBodyBytes: 16 * 1024,        // the largest legitimate body is a 2000-character GraphQL document, all escaped (6 bytes each) = 12 KB
  maxGraphqlChars: 2000,
  maxInspectChars: 1000,
  minTtlSec: 1,
  maxTtlSec: 3600,                // one hour of lab time
  maxAdvanceMs: 3_600_000,
  maxGrantsKept: 20,
  maxFetchLogKept: 20,
  maxRunsKept: 20,
  maxGraphqlDepth: 20,            // nesting the toy parser follows before it refuses the document
});
