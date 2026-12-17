// /pa boundary parity: the pinned Patient Identifier Screen and Prior Auth Evidence Review
// imports must withhold, route and decide exactly as the engine copies this desk carried at
// 2d2ca73. The baseline run is recorded in tests/fixtures/pa-engine-parity.baseline.json by
// `node scripts/pa-engine-parity.mjs --write`, which reads the old copies from git objects.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as engine from '../src/engine/index.js';
import {
  ASTRAL_FAX,
  CLEAN_FAX,
  IDENTIFIER_FAX,
  IDENTIFIER_VALUES,
  boundaryInputs,
  faxIdentifiers,
  leakedIdentifiers,
  outcomeView,
  runBoundary,
  screenSnapshot
} from './fixtures/pa-boundary.mjs';

const baseline = JSON.parse(fs.readFileSync(new URL('./fixtures/pa-engine-parity.baseline.json', import.meta.url), 'utf8'));
const now = runBoundary(engine);
const nadia = engine.getCaseById('nadia-kowalski-ready');

test('baseline covers every /pa boundary fixture', () => {
  assert.equal(baseline.baseline.slice(0, 7), '2d2ca73');
  assert.deepEqual(Object.keys(baseline.fixtures).sort(), boundaryInputs(engine).map((i) => i.key).sort());
});

test('the leak check catches identifiers when nothing is screened', () => {
  const ids = faxIdentifiers(IDENTIFIER_FAX, engine.getCaseFaxFixture('nadia-kowalski-ready').peopleMap);
  for (const value of IDENTIFIER_VALUES) assert.ok(IDENTIFIER_FAX.includes(value), `fixture lacks ${value}`);
  assert.deepEqual(leakedIdentifiers(ids, IDENTIFIER_FAX), ids);
  for (const [id, fixture] of Object.entries(engine.CASE_FAX_FIXTURES)) {
    const caseIds = faxIdentifiers(fixture.rawClinicFax, fixture.peopleMap);
    // People maps may list names a fax never prints, so only require the header values be caught.
    const caught = leakedIdentifiers(caseIds, fixture.rawClinicFax);
    assert.ok(caught.length >= 6, `${id} header yields identifiers`);
    const patient = fixture.peopleMap.people.find((p) => p.role === 'patient');
    for (const part of patient.name.split(' ').filter((p) => p.length >= 3)) assert.ok(caught.includes(part), `${id} ${part}`);
  }
});

test('no fax identifier reaches the screened chart or an evidence quote on any fixture', () => {
  for (const [key, run] of Object.entries(now)) assert.deepEqual(run.screen.leaked, [], key);
  for (const [key, run] of Object.entries(baseline.fixtures)) assert.deepEqual(run.screen.leaked, [], `baseline ${key}`);
});

test('the pinned screen output matches its recorded snapshot exactly', () => {
  assert.deepEqual(screenSnapshot(now), baseline.pinnedScreen);
});

test('an identifier-bearing fax is still withheld before evidence review', () => {
  for (const run of [baseline.fixtures['boundary:identifier-fax'], now['boundary:identifier-fax']]) {
    assert.equal(run.screen.blocked, false);
    assert.ok(run.screen.identifierCount > 0);
    assert.deepEqual(run.screen.leaked, []);
  }
  const result = engine.evaluateCase(nadia, { faxOverride: IDENTIFIER_FAX });
  for (const value of IDENTIFIER_VALUES) {
    assert.ok(!result.redaction.text.includes(value), `screened text still holds ${value}`);
    for (const c of result.evidenceMap.criteria) assert.ok(!String(c.verbatimQuote).includes(value));
  }
  assert.ok(result.redaction.text.includes('Semaglutide 2.4 mg weekly'));
});

test('a faulted screen blocks the referral and nothing reaches the payer', () => {
  const run = now['boundary:engine-fault'];
  assert.equal(run.screen.blocked, true);
  assert.equal(run.screen.text, engine.BLOCKED_TEXT);
  assert.equal(run.evidence.blocked, true);
  assert.equal(run.decision.pasBundle, null);
  assert.equal(run.decision.x12_278, null);
});

test('a clean fax reaches evidence review unchanged', () => {
  const run = now['boundary:clean-fax'];
  assert.equal(run.screen.blocked, false);
  assert.equal(run.screen.text, CLEAN_FAX);
  assert.equal(run.evidence.blocked, false);
  assert.deepEqual(run.evidence.counts, { found: 4, review: 0, total: 4 });
  assert.ok(run.evidence.criteria.every((c) => c.quoteVerified));
  assert.deepEqual(outcomeView(run), outcomeView(baseline.fixtures['boundary:clean-fax']));
});

test('an astral character ahead of the quotes does not send criteria to review', () => {
  const run = now['boundary:astral-fax'];
  assert.equal(run.screen.text, ASTRAL_FAX);
  assert.ok(run.evidence.criteria.every((c) => c.status === 'evidence_found' && c.quoteVerified));
  assert.ok(run.evidence.criteria.every((c) => run.screen.text.slice(c.startOffset, c.endOffset) === c.verbatimQuote));
  assert.equal(engine.verifyVerbatimSpan('\u{1D4D0} HbA1c 5.9%', 'HbA1c', 3, 8).valid, true);
  assert.equal(engine.verifyVerbatimSpan('\u{1D4D0} HbA1c 5.9%', 'HbA1c', 2, 7).valid, false);
  assert.equal(engine.verifyVerbatimSpan('HbA1c', 'HbA1c', 0, 99).valid, false);
});

test('evidence outcomes and protocol decisions match the 2d2ca73 engines on every fixture', () => {
  const changed = Object.keys(baseline.fixtures).filter(
    (key) => JSON.stringify(outcomeView(baseline.fixtures[key])) !== JSON.stringify(outcomeView(now[key]))
  );
  assert.deepEqual(changed, []);
  const statuses = new Set(Object.values(now).map((r) => r.decision.overallStatus));
  assert.ok(statuses.size >= 8, 'fixtures exercise the protocol decision paths');
});
