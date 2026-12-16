import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateCase, getCaseById, getCaseFaxFixture, listPlanProfiles, SYNTHETIC_CASES
} from '../src/engine/index.js';

test('privacy failures stop every packet before a simulated claim, even with both confirmations', () => {
  for (const item of SYNTHETIC_CASES) {
    for (const plan of listPlanProfiles()) {
      for (const confirmed of [false, true]) {
        const result = evaluateCase(item, {
          simulateRedactorFault: true, planId: plan.id, clinicianConfirmed: confirmed, provenanceConfirmed: confirmed
        });
        assert.equal(result.evidenceMap.blocked, true);
        assert.equal(result.validation.readyForPas, false);
        assert.equal(result.validation.overallStatus, 'blocked_by_redactor');
        assert.equal(result.validation.oneNextMove.code, 'RETRY_PRIVACY_SCREEN');
        assert.equal(result.validation.taskLifecycle.currentStatus, 'on-hold');
        assert.equal(result.validation.taskLifecycle.steps.at(-1).state, 'pending');
        assert.equal(result.pasBundle, null);
        assert.equal(result.closedLoopTask, null);
        assert.equal(result.roundTrip, null);
      }
    }
  }
});

test('an otherwise complete order cannot produce an approval from missing or unreadable chart evidence', () => {
  const item = getCaseById('nadia-kowalski-ready');
  for (const change of [{ faxOverride: null }, { faxOverride: '' }, { ocrConfidenceOverride: 41 }]) {
    const result = evaluateCase(item, change);
    assert.equal(result.evidenceMap.status, 'needs_review');
    assert.equal(result.validation.readyForPas, false);
    assert.equal(result.validation.oneNextMove.code, 'REVIEW_CHART_EVIDENCE');
    assert.equal(result.roundTrip, null);
    assert.equal(result.pasBundle, null);
  }
  assert.equal(evaluateCase(item).roundTrip.payerResponse.disposition, 'complete');
});

test('a flexible plan accepts explicit duration alone, never a conflicting or missing duration', () => {
  const item = getCaseById('carmen-delgado-plan-sensitive');
  const planId = 'pelican-flex';
  const { rawClinicFax } = getCaseFaxFixture(item.id);
  assert.equal(evaluateCase(item, { planId }).evidenceMap.status, 'evidence_complete');
  assert.equal(evaluateCase(item).evidenceMap.status, 'needs_review');
  for (const qualifier of ['conflicting dates over 16 weeks', 'an unclear duration', '4 weeks']) {
    const faxOverride = rawClinicFax.replace('16 weeks', qualifier);
    assert.notEqual(faxOverride, rawClinicFax);
    const result = evaluateCase(item, { planId, faxOverride });
    assert.equal(result.evidenceMap.status, 'needs_review');
    assert.equal(result.roundTrip, null);
  }
});

test('the desk retains reviews between tabs and clears both on a packet, plan or screening change', async (t) => {
  // Drive the same event handlers as the single-page app, without a browser dependency.
  const controls = new Map();
  function control(id) {
    const element = {
      options: [],
      addEventListener(key, fn) { this[key] = fn; }
    };
    controls.set(id, element);
    return element;
  }
  const root = control('app-root');
  const packet = control('case-select');
  const plan = control('plan-select');
  const tabs = control('chapter-tablist');
  const selectTab = (chapter) => tabs.click({ target: { closest: () => ({ dataset: { chapter } }) } });
  const reviewIds = ['toggle-prov-attest', 'toggle-clin-confirm'];
  for (const id of [...reviewIds, 'toggle-redactor-fault']) control(id);
  const creatinine = control('calc-scr');
  const units = control('calc-scr-unit');
  const checkReviews = (expected) => {
    for (const id of reviewIds) {
      const tag = root.innerHTML.match(new RegExp('<button[^>]*id="' + id + '"[^>]*>'))?.[0];
      assert.ok(tag?.includes('aria-pressed="' + expected + '"'), id + ' should be ' + expected);
    }
  };
  globalThis.document = {
    getElementById: (id) => controls.get(id) || null,
    querySelectorAll: () => []
  };
  globalThis.window = {
    location: { hash: '#ch-04' }, history: { replaceState() {} }, addEventListener() {}, scrollTo() {}
  };
  t.after(() => { delete globalThis.document; delete globalThis.window; });
  await import('../src/ui/app.js');
  for (const change of [
    () => packet.change({ target: { value: 'nadia-kowalski-ready' } }),
    () => plan.change({ target: { value: 'pelican-flex' } }),
    () => {
      selectTab('ch-02');
      controls.get('toggle-redactor-fault').click();
      selectTab('ch-05');
      assert.doesNotMatch(root.innerHTML, /Certified in total|A1\b|claimResponse|toggle-clin-confirm/i);
      assert.match(root.innerHTML, /privacy screen/i);
      selectTab('ch-02');
      controls.get('toggle-redactor-fault').click();
      selectTab('ch-04');
    }
  ]) {
    checkReviews(false);
    for (const id of reviewIds) controls.get(id).click();
    selectTab('ch-05');
    selectTab('ch-04');
    checkReviews(true);
    change();
    checkReviews(false);
  }
  selectTab('ch-03');
  creatinine.change({ target: { value: '2.4' } });
  const result = () => root.innerHTML.match(/class="metric-val">([^<]+)/)?.[1];
  const before = result();
  assert.match(before, /mL\/min/);
  units.change({ target: { value: 'umol/L' } });
  assert.equal(result(), before);
  creatinine.change({ target: { value: '' } });
  assert.equal(result(), 'Invalid input');
});

test('the fax shown for each order names the same fictional patient and diagnosis as the intake bundle', () => {
  for (const item of SYNTHETIC_CASES) {
    const { rawClinicFax } = getCaseFaxFixture(item.id);
    const { intakeBundle } = evaluateCase(item);
    const resource = (type) => intakeBundle.entry.find((entry) => entry.resource.resourceType === type).resource;
    assert.ok(rawClinicFax.includes('Patient: ' + item.patientDisplay), item.id);
    assert.ok(rawClinicFax.includes(resource('Condition').code.coding[0].code), item.id);
    assert.ok(rawClinicFax.includes(resource('Coverage').subscriberId || 'Member ID: missing'), item.id);
    if (resource('Patient').birthDate.length === 4) {
      assert.doesNotMatch(rawClinicFax, /DOB: \d{2}\/\d{2}\/\d{4}/);
    }
  }
});
