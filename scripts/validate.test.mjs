// node --test scripts/validate.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('validate.mjs', import.meta.url));
const term = extra => ({ term: 'ovary', status: 'draft', sources: ['fma'], ...extra });
const concept = (fma, extra = {}, en = {}) => ({ id: `FMA${fma}`, ids: { fma, ...extra.ids }, terms: { en: term(en) }, ...extra.concept });
function validate(...concepts) {
  const dir = mkdtempSync(join(tmpdir(), 'terminologie-'));
  try {
    writeFileSync(join(dir, 'genital.json'), JSON.stringify({ system: 'genital', concepts }));
    const { status, stderr } = spawnSync(process.execPath, [script, dir], { encoding: 'utf8' });
    return { status, stderr };
  } finally { rmSync(dir, { recursive: true }); }
}
const refuses = (pattern, ...concepts) => { const result = validate(...concepts); assert.equal(result.status, 1); assert.match(result.stderr, pattern); };

test('the data in the repository are valid', () => {
  assert.equal(spawnSync(process.execPath, [script]).status, 0);
});

test('TA98 codes with the F or M of the genital organs pass, other endings do not', () => {
  assert.equal(validate(concept('1', { ids: { ta98: 'A09.1.01.001F' } })).status, 0);
  refuses(/invalid ta98/, concept('1', { ids: { ta98: 'A09.1.01.001X' } }));
});

test('two concepts cannot share an identifier', () => {
  refuses(/wikidata "Q1" is already used by FMA1/, concept('1', { ids: { wikidata: 'Q1' } }), concept('2', { ids: { wikidata: 'Q1' } }));
});

test('what the schema refuses, the script refuses too', () => {
  refuses(/duplicate sources/, concept('1', {}, { sources: ['fma', 'fma'] }));
  refuses(/duplicate levels/, concept('1', { concept: { levels: ['medical', 'medical'] } }));
  refuses(/"note" must be a string/, concept('1', { concept: { note: 5 } }));
  refuses(/without @/, concept('1', {}, { status: 'verified', reviewedBy: ['@someone'] }));
});

test('a textbook or a contributor as the source needs a note', () => {
  refuses(/"textbook" needs a "note"/, concept('1', {}, { sources: ['textbook'] }));
  assert.equal(validate(concept('1', {}, { sources: ['textbook'], note: 'Author, 2020, p. 12' })).status, 0);
});
