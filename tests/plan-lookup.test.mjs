import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PLAN_PROFILES, getPlanProfile, listPlanProfiles } from '../src/engine/plans.js';

describe('Fictional plan lookup', () => {
  it('resolves every listed plan to its own profile', () => {
    for (const plan of listPlanProfiles()) {
      assert.equal(getPlanProfile(plan.id), plan);
    }
  });

  it('uses the existing default for an omitted or unknown plan ID', () => {
    const fallback = PLAN_PROFILES['meridian-strict'];
    assert.equal(getPlanProfile(), fallback);
    assert.equal(getPlanProfile('unknown-demo-plan'), fallback);
  });

  it('does not mistake inherited object properties for plan IDs', () => {
    const fallback = PLAN_PROFILES['meridian-strict'];
    for (const key of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
      assert.equal(getPlanProfile(key), fallback, key);
    }
  });
});
