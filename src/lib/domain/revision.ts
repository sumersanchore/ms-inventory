/**
 * Wire revisions (change_set.rev, stream.head, stream.floor_rev) are PostgreSQL bigint
 * serialized as non-negative integer strings to avoid IEEE-754 precision loss.
 */
export function parseRevision(raw: string): bigint {
  if (!/^(0|[1-9]\d*)$/.test(raw)) {
    throw new Error(`Invalid revision string: ${raw}`);
  }
  return BigInt(raw);
}

export function compareRevisions(a: string, b: string): -1 | 0 | 1 {
  const bigA = parseRevision(a);
  const bigB = parseRevision(b);
  if (bigA < bigB) return -1;
  if (bigA > bigB) return 1;
  return 0;
}
