// Synthetic fixtures at the /pa boundary (evaluateCase), shared by
// tests/pa-engine-parity.test.mjs and scripts/pa-engine-parity.mjs.
// The same inputs run against the engine copies this desk carried at 2d2ca73 and against the
// pinned imports in src/vendor, so a pin move or engine swap that changes what /pa withholds,
// what reaches evidence review, or what a protocol decides shows up as a diff.
// Every name, date, number and address below is fictional.

import { createHash } from 'node:crypto';

const digest = (value) => `sha256:${createHash('sha256').update(JSON.stringify(value ?? null)).digest('hex')}`;

// An identifier-bearing referral fax. Every identifier must stay out of anything past Gate 1.
export const IDENTIFIER_FAX = [
  'FAX PRIOR AUTH COVER · Patient: Nadia Kowalski · DOB: 03/22/1979 · MRN: MRN-73019',
  'Member ID: SUB-9924108 · Callback Phone: (813) 555-0192 · Address: 418 Bayshore Blvd, Tampa, FL 33606',
  'Ordering Prescriber: Dr. Arjun Patel, MD · Suncoast Endocrinology Clinic',
  'Requested Order: Semaglutide 2.4 mg weekly subcutaneous pen (Wegovy 2.4 mg)',
  'Diagnosis: Obesity with weight-related hypertension and prediabetes, ICD-10-CM E66.01.',
  'Prior Therapy: Completed 26-week Structured nutrition and activity program (2026-05-04 to 2026-11-02).',
  'Labs: HbA1c 5.9% on 2026-11-10, BMI 33.4 kg/m2 on 2026-11-28.',
  'Contraindication Screen: Negative personal or family history of medullary thyroid carcinoma, MEN2, or pancreatitis.'
].join('\n');

export const IDENTIFIER_VALUES = Object.freeze([
  'Nadia', 'Kowalski', '03/22/1979', 'MRN-73019', 'SUB-9924108', '555-0192', '418 Bayshore', '33606', 'Arjun', 'Patel'
]);

// The same referral with no identifiers left in it. It must reach evidence review intact.
export const CLEAN_FAX = [
  'FAX PRIOR AUTH COVER',
  'Requested Order: Semaglutide 2.4 mg weekly subcutaneous pen (Wegovy 2.4 mg)',
  'Diagnosis: Obesity with weight-related hypertension and prediabetes, ICD-10-CM E66.01.',
  'Prior Therapy: Completed 26-week Structured nutrition and activity program.',
  'Labs: HbA1c 5.9%, BMI 33.4 kg/m2.',
  'Contraindication Screen: Negative personal or family history of medullary thyroid carcinoma, MEN2, or pancreatitis.'
].join('\n');

// The clean referral with an astral character (U+1D4D0) ahead of every quote, so UTF-16 and
// code point offsets disagree.
export const ASTRAL_FAX = CLEAN_FAX.replace('FAX PRIOR AUTH COVER', 'FAX PRIOR AUTH COVER \u{1D4D0}');

const BOUNDARY_CASE = 'nadia-kowalski-ready';

export function boundaryInputs(engine) {
  const inputs = [
    { key: 'boundary:identifier-fax', caseId: BOUNDARY_CASE, options: { faxOverride: IDENTIFIER_FAX } },
    { key: 'boundary:clean-fax', caseId: BOUNDARY_CASE, options: { faxOverride: CLEAN_FAX } },
    { key: 'boundary:astral-fax', caseId: BOUNDARY_CASE, options: { faxOverride: ASTRAL_FAX } },
    { key: 'boundary:engine-fault', caseId: BOUNDARY_CASE, options: { simulateRedactorFault: true } }
  ];
  const variants = [
    ['default', {}],
    ['clinician', { clinicianConfirmed: true }],
    ['clinician+provenance', { clinicianConfirmed: true, provenanceConfirmed: true }]
  ];
  for (const c of engine.SYNTHETIC_CASES) {
    for (const planId of Object.keys(engine.PLAN_PROFILES)) {
      for (const [name, opts] of variants) {
        inputs.push({ key: `case:${c.id}:${planId}:${name}`, caseId: c.id, options: { planId, ...opts } });
      }
    }
  }
  return inputs;
}

// Fax identifiers that must not get past Gate 1 into the screened chart or any evidence quote.
// Read from the fax that actually ran: every labelled header value (patient, DOB, MRN, member ID,
// phone, street and ZIP) plus each part of every people-map name, matched as whole words. The
// PAS bundle and X12 278 legitimately carry the structured EHR patient, so they are not searched.
const ABSENT = /^(?:missing|exact date missing|unknown)$/i;

export function faxIdentifiers(faxText, peopleMap) {
  const values = new Set();
  for (const m of String(faxText).matchAll(/(?:Patient|DOB|MRN|Member ID|Phone|Address):\s*([^·\n]+)/g)) {
    const value = m[1].trim();
    if (ABSENT.test(value)) continue;
    if (/^\d+\s/.test(value) && value.includes(',')) {
      const parts = value.split(',').map((x) => x.trim());
      values.add(parts[0]);
      const zip = parts.at(-1).match(/\b\d{5}\b/);
      if (zip) values.add(zip[0]);
    } else {
      values.add(value);
    }
  }
  for (const person of peopleMap?.people || []) {
    for (const name of [person.name, ...(person.aliases || [])]) {
      for (const part of name.split(/[\s,]+/)) if (part.length >= 3 && !/^Dr\.?$/.test(part)) values.add(part);
    }
  }
  return [...values].sort();
}

const escape = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function leakedIdentifiers(identifiers, downstreamText) {
  return identifiers.filter((v) => new RegExp(`(?<![A-Za-z0-9])${escape(v)}(?![A-Za-z0-9])`).test(downstreamText));
}

function leakedFrom(result, input, engine) {
  const fixture = engine.getCaseFaxFixture(input.caseId);
  const fax = input.options.faxOverride !== undefined ? input.options.faxOverride : fixture.rawClinicFax;
  const downstream = [result.redaction.text, ...result.evidenceMap.criteria.map((c) => c.verbatimQuote ?? '')].join('\n');
  return leakedIdentifiers(faxIdentifiers(fax, fixture.peopleMap), downstream);
}

// What /pa shows and decides at the boundary.
export function projectBoundary(result, input, engine) {
  const r = result.redaction;
  const e = result.evidenceMap;
  const v = result.validation;
  return {
    screen: {
      blocked: r.blocked,
      status: r.status,
      identifierCount: r.identifierCount,
      reviewCount: r.reviewCount,
      leaked: leakedFrom(result, input, engine),
      text: r.text
    },
    evidence: {
      status: e.status,
      blocked: e.blocked,
      routingDecision: e.routingDecision,
      counts: e.counts,
      criteria: e.criteria.map((c) => ({
        id: c.id,
        status: c.status,
        quoteVerified: c.quoteVerified,
        holdReason: c.holdReason,
        verbatimQuote: c.verbatimQuote,
        startOffset: c.startOffset,
        endOffset: c.endOffset
      }))
    },
    decision: {
      overallStatus: v.overallStatus,
      readyForPas: v.readyForPas,
      protocol: v.protocol?.id ?? null,
      plan: v.plan?.id ?? null,
      counts: v.counts,
      checks: ['schemaChecks', 'adminChecks', 'clinicalChecks', 'provenanceChecks'].flatMap((group) =>
        (v[group] || []).map((c) => `${group}:${c.id}:${c.status}`)
      ),
      oneNextMove: digest(v.oneNextMove),
      pasBundle: result.pasBundle ? digest(result.pasBundle) : null,
      closedLoopTask: result.closedLoopTask ? digest(result.closedLoopTask) : null,
      x12_278: result.roundTrip ? digest(result.roundTrip) : null
    }
  };
}

// The screen block alone, for the exact snapshot of the pinned engine.
export function screenSnapshot(run) {
  return Object.fromEntries(Object.entries(run).map(([key, p]) => [key, p.screen]));
}

// Outcome view: what the parity test holds equal across the engine swap. The engines name
// their statuses and tokens differently (the fork said 'clean' where the owner engine says
// 'review' for a span it wants a person to look at), so status, counts and screened text are
// recorded but not held equal. Withholding, evidence outcomes and decisions are.
export function outcomeView(projection) {
  const { screen, evidence, decision } = projection;
  return {
    screen: { blocked: screen.blocked, leaked: screen.leaked },
    evidence: {
      status: evidence.status,
      blocked: evidence.blocked,
      routingDecision: evidence.routingDecision,
      counts: evidence.counts,
      criteria: evidence.criteria.map(({ id, status, quoteVerified, holdReason }) => ({ id, status, quoteVerified, holdReason }))
    },
    decision
  };
}

export function runBoundary(engine) {
  const out = {};
  for (const input of boundaryInputs(engine)) {
    const caseItem = engine.getCaseById(input.caseId);
    out[input.key] = projectBoundary(engine.evaluateCase(caseItem, input.options), input, engine);
  }
  return out;
}
