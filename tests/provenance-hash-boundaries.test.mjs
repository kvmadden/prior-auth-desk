import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { sha256Hex } from '../src/engine/sha256.js';

describe('Provenance digest padding boundaries', () => {
  for (const length of [55, 56, 63, 64, 65, 119, 120]) {
    it(`matches Node crypto for a ${length}-byte synthetic quote`, () => {
      const quote = 'x'.repeat(length);
      assert.equal(sha256Hex(quote), createHash('sha256').update(quote, 'utf8').digest('hex'));
    });
  }

  it('uses UTF-8 byte length when a multibyte quote crosses the padding boundary', () => {
    const quote = 'x'.repeat(54) + 'é';
    assert.equal(Buffer.byteLength(quote, 'utf8'), 56);
    assert.equal(sha256Hex(quote), createHash('sha256').update(quote, 'utf8').digest('hex'));
  });
});
