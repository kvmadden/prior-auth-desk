import { mountAboutDrawer } from './about-drawer.js';
import {
  SYNTHETIC_CASES,
  listPlanProfiles,
  evaluateCase,
  getCaseFaxFixture,
  validateNpi,
  PII_REDACTION_BENCHMARK,
  ROUTING_EVAL_120_BENCHMARK,
  normalizeClinicalMeasurement,
  calculateCkdEpi2021Egfr,
  X12_278_AAA_RECOVERY_CATALOG,
  mapX12AaaRejectToRecovery
} from '../engine/index.js';

const CHAPTERS = [
  { id: 'ch-01', num: '01', label: 'Fax intake' },
  { id: 'ch-02', num: '02', label: 'Privacy screen' },
  { id: 'ch-03', num: '03', label: 'Chart quotes' },
  { id: 'ch-04', num: '04', label: 'Pharmacist sign-off' },
  { id: 'ch-05', num: '05', label: 'Payer delivery' }
];

const state = {
  chapterId: 'ch-01',
  caseId: 'elena-rostova-confirm',
  planId: 'meridian-strict',
  simulateRedactorFault: false,
  provenanceConfirmed: false,
  clinicianConfirmed: false,
  egfr: {
    creatinine: 1.42,
    unit: 'mg/dL',
    age: 64,
    sex: 'F',
    ldlMmol: 3.4,
    a1cIfcc: 64
  },
  aaaCode: '42'
};

function cleanCopy(str) {
  return String(str ?? '')
    .replace(/\u2014/g, ', ')
    .replace(/\u2013/g, ' to ')
    .replace(/;/g, '.');
}

function esc(str) {
  return cleanCopy(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function rawEsc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function toneForStatus(status) {
  const s = String(status || '').toLowerCase();
  if (s === 'ready' || s === 'pass' || s === 'passed' || s === 'complete' || s === 'evidence_found' || s === 'clean' || s === 'verified' || s === 'meets') {
    return 'tone-ok';
  }
  if (s === 'blocked' || s === 'fail' || s === 'failed' || s === 'error' || s === 'missing') {
    return 'tone-stop';
  }
  return 'tone-warn';
}

function getSelectedCase() {
  return SYNTHETIC_CASES.find((c) => c.id === state.caseId) || SYNTHETIC_CASES[0];
}

function buildPacketBanner({ caseItem, validation }) {
  const status = validation.overallStatus;
  const badge = status === 'blocked_by_redactor'
    ? { label: 'Privacy check failed', tone: 'tone-stop' }
    : status === 'ready_to_submit'
      ? { label: state.chapterId === 'ch-05' ? 'Simulated approval' : 'Ready for simulation', tone: 'tone-ok' }
      : { label: 'On hold', tone: 'tone-warn' };

  return `
    <div class="packet-banner">
      <div>
        <p class="packet-meta-title">${esc(caseItem.patientDisplay)} · ${esc(caseItem.therapyShort)}</p>
        <p class="packet-meta-sub">${esc(caseItem.specialty)} · ${esc(validation.plan.name)}</p>
      </div>
      <span class="status-badge ${badge.tone}">${badge.label}</span>
    </div>
  `;
}

function decision({ validation, evidenceMap }) {
  const next = validation.oneNextMove;
  switch (validation.overallStatus) {
    case 'clinician_confirmation':
      return {
        title: 'A clinician needs to confirm the severity finding.',
        detail: evidenceMap.criteria.find((item) => item.id === 'recent-lab-severity')?.verbatimQuote?.replace(/^Labs & Severity: /, '') || next.whyItUnblocks
      };
    case 'hold_provenance_review': {
      const reasons = {
        expired_provenance: 'A source record has expired.',
        definition_drift: 'One check used an outdated rule.',
        unconfirmed_provenance: 'A quote still needs human review.'
      };
      return {
        title: 'Verify the source records before release.',
        detail: validation.provenanceChecks.filter((check) => check.status !== 'verified')
          .map((check) => reasons[check.status] || check.detail).join(' ')
      };
    }
    case 'ready_to_submit':
      return {
        title: 'The packet passes this plan’s checks.',
        detail: 'Preview how the fictional plan would respond. Nothing leaves your browser.'
      };
    case 'hold_interface_error': {
      const errors = {
        'bundle-references': 'a broken record link',
        'practitioner-npi': 'an invalid prescriber number',
        'medication-rxnorm': 'a missing medication code'
      };
      const issues = validation.schemaChecks.filter((check) => check.status === 'fail')
        .map((check) => errors[check.id] || check.label);
      return {
        title: 'Ask the clinic to correct the order.',
        detail: issues.length ? `The electronic order has ${new Intl.ListFormat('en').format(issues)}.` : next.headline
      };
    }
    case 'hold_illegible_scan':
      return { title: 'Ask for a clearer scan.', detail: 'Part of the fax is unreadable. The desk keeps the legible findings and holds the rest for review.' };
    case 'hold_incomplete_packet':
      return { title: `Request missing fax page ${evidenceMap.missingPages.join(', ')}.`, detail: 'The other pages are still on file. Signing off cannot replace the missing page.' };
    case 'action_clinical_gap':
      return { title: 'Ask the clinic for updated evidence.', detail: next.whyItUnblocks };
    case 'hold_admin_gap':
      return { title: 'Complete the missing paperwork.', detail: next.headline };
    case 'action_clarify_evidence':
      return {
        title: 'The plan needs more precise dates.',
        detail: 'The order gives an approximate age and treatment duration. This plan needs the birth date and the dates of treatment.'
      };
    default:
      return { title: next.headline, detail: next.whyItUnblocks };
  }
}

function chapterButton(id, label) {
  return `<button type="button" class="btn-secondary btn-primary" data-goto-chapter="${id}">${esc(label)}</button>`;
}

function renderStopped(result) {
  const { validation } = result;
  const privacy = result.evidenceMap.blocked;
  return `
    <section class="chapter-panel" id="panel-${state.chapterId}" role="tabpanel" aria-labelledby="tab-${state.chapterId}">
      <p class="eyebrow">Fictional referral · No claim created</p>
      <h1 class="chapter-title">${privacy ? 'The fax stopped at the privacy screen.' : 'The chart needs review.'}</h1>
      ${buildPacketBanner(result)}
      <div class="specimen-box">
        <h2 class="specimen-title">${esc(validation.oneNextMove.headline)}</h2>
        <p class="ledger-body">${esc(validation.oneNextMove.whyItUnblocks)} No payer response was simulated.</p>
        ${privacy ? chapterButton('ch-02', 'Return to the privacy screen') : chapterButton('ch-03', 'Review chart quotes')}
      </div>
    </section>
  `;
}

function buildPager() {
  const idx = CHAPTERS.findIndex((c) => c.id === state.chapterId);
  const prev = idx > 0 ? CHAPTERS[idx - 1] : null;
  const next = idx < CHAPTERS.length - 1 ? CHAPTERS[idx + 1] : null;
  return `
    <nav class="chapter-pager" aria-label="Chapter step navigation">
      <div>
        ${prev ? `<button type="button" class="btn-secondary" data-goto-chapter="${prev.id}">Previous: ${prev.num} ${esc(prev.label)}</button>` : ''}
      </div>
      <div>
        ${next ? `<button type="button" class="btn-secondary" data-goto-chapter="${next.id}">Next: ${next.num} ${esc(next.label)}</button>` : `<a class="header-back-link" href="/projects/clinical-evidence-map/">Return to PA review case note</a>`}
      </div>
    </nav>
  `;
}

function renderChapter01(result) {
  const { redaction, evidenceMap, validation } = result;
  const action = decision(result);
  const ready = validation.overallStatus === 'ready_to_submit';
  return `
    <section class="chapter-panel" id="panel-ch-01" role="tabpanel" aria-labelledby="tab-ch-01">
      <p class="eyebrow">01 · Fictional referral</p>
      <h1 class="chapter-title">Is this ready to send?</h1>
      <p class="chapter-lede">Check the fax and decide whether to sign off. Nothing gets sent.</p>
      ${buildPacketBanner(result)}
      <div class="specimen-box">
        <h2 class="specimen-title">${esc(action.title)}</h2>
        <p class="ledger-body">${esc(action.detail)}</p>
        ${ready ? chapterButton('ch-05', 'Preview the plan response') : chapterButton('ch-04', 'Review the hold')}
      </div>
      <div class="intake-results">
        <button type="button" data-goto-chapter="ch-02"><strong>${redaction.identifierCount} identifiers masked</strong>Compare the fax and screened copy</button>
        <button type="button" data-goto-chapter="ch-03"><strong>${evidenceMap.counts.found} of ${evidenceMap.counts.total} quotes verified</strong>Check the chart evidence</button>
      </div>
    </section>
  `;
}

function extractFourRepresentativeLines(rawFax, redactedText, removedSpans) {
  const rawLines = String(rawFax || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const redLines = String(redactedText || '').split('\n').map((l) => l.trim()).filter(Boolean);
  const pairs = [];
  for (let i = 0; i < Math.min(rawLines.length, redLines.length); i += 1) {
    if (rawLines[i] !== redLines[i]) {
      pairs.push({ before: rawLines[i], after: redLines[i] });
    }
    if (pairs.length === 4) break;
  }
  if (pairs.length === 0) {
    return removedSpans.slice(0, 4).map((s) => ({
      before: `${s.label}: ${s.original}`,
      after: `${s.label}: ${s.token}`
    }));
  }
  return pairs;
}

function renderChapter02(evalResult) {
  const { caseItem, redaction } = evalResult;
  const fixture = getCaseFaxFixture(caseItem.id);
  const sampleRows = extractFourRepresentativeLines(
    fixture.rawClinicFax,
    redaction.text,
    redaction.removedSpans || []
  );

  return `
    <section class="chapter-panel" id="panel-ch-02" role="tabpanel" aria-labelledby="tab-ch-02">
      <p class="eyebrow">02 · Privacy screen</p>
      <h1 class="chapter-title">${redaction.blocked ? 'Screening stopped.' : 'What did the screen remove?'}</h1>
      <p class="chapter-lede">${redaction.blocked ? 'No chart text reached the next step. Clear the fault to run the check again.' : 'Compare the fictional fax with the text used to check the chart. Try a failure to see which steps stop.'}</p>
      ${buildPacketBanner(evalResult)}

      <div class="specimen-box">
        <div class="specimen-header">
          <p class="specimen-caption">${redaction.blocked ? 'No claim or payer response' : `${redaction.identifierCount} identifiers masked · ${redaction.reviewCount} items to double-check`}</p>
          <button type="button" class="btn-secondary ${state.simulateRedactorFault ? 'btn-primary' : ''}" id="toggle-redactor-fault" aria-pressed="${state.simulateRedactorFault}">
            ${state.simulateRedactorFault ? 'Clear fault and run again' : 'Simulate a screening failure'}
          </button>
        </div>
        ${redaction.blocked ? `
          <p class="ledger-body">The simulated fault cleared both sign-offs. Check this packet again after screening succeeds.</p>
        ` : `
          <table class="redaction-table">
            <thead>
              <tr>
                <th scope="col">Original fax</th>
                <th scope="col">Screened copy</th>
              </tr>
            </thead>
            <tbody>
              ${sampleRows.map((row) => `
                <tr>
                  <td class="mono-cell">${esc(row.before)}</td>
                  <td class="mono-cell">${esc(row.after)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          ${redaction.review.length ? `
            <h2 class="specimen-title">Words to check by hand</h2>
            <ul class="review-words">
              ${redaction.review.map((item) => `
                <li><strong>${esc(redaction.text.slice(item.start, item.end))}</strong> · ${esc(item.reason)}</li>
              `).join('')}
            </ul>
          ` : ''}
        `}
      </div>
      ${redaction.blocked ? '' : `
        <details class="deep-disclosure">
          <summary>Read the full screened fax</summary>
          <div class="disclosure-body">
            <pre class="json-pre">${esc(redaction.text)}</pre>
            <p class="quiet-note">Screen tested with ${PII_REDACTION_BENCHMARK.totalIdentifiers} synthetic identifiers. This demo does not establish HIPAA de-identification.</p>
          </div>
        </details>
        ${buildPager()}
      `}
    </section>
  `;
}

function renderChapter03(evalResult) {
  const { evidenceMap } = evalResult;
  const egfrRes = calculateCkdEpi2021Egfr({
    serumCreatinine: state.egfr.creatinine,
    unit: state.egfr.unit,
    ageYears: state.egfr.age,
    sex: state.egfr.sex
  });
  const ldlNorm = normalizeClinicalMeasurement({
    analyte: 'ldl',
    value: state.egfr.ldlMmol,
    unit: 'mmol/L',
    targetUnit: 'mg/dL'
  });
  const a1cNorm = normalizeClinicalMeasurement({
    analyte: 'hba1c',
    value: state.egfr.a1cIfcc,
    unit: 'mmol/mol',
    targetUnit: '%'
  });

  let renalNote = 'Clears standard adult renal initiation thresholds (eGFR at or above 45 mL/min/1.73m2).';
  let renalTone = 'tone-ok';
  if (egfrRes.valid && egfrRes.renalFlags.metforminContraindicated) {
    renalNote = 'eGFR below 30: metformin contraindicated and severe renal specialist review flagged.';
    renalTone = 'tone-stop';
  } else if (egfrRes.valid && egfrRes.renalFlags.metforminInitiationHold) {
    renalNote = 'eGFR 30 to 44: new metformin initiation held and SGLT2i glycemic efficacy reduced.';
    renalTone = 'tone-warn';
  }

  return `
    <section class="chapter-panel" id="panel-ch-03" role="tabpanel" aria-labelledby="tab-ch-03">
      <p class="eyebrow">03 · Chart quotes</p>
      <h1 class="chapter-title">What does the fax actually say?</h1>
      <p class="chapter-lede">Each quote comes from the screened fax. A quote can still need review if the page is blurry or a date is missing.</p>
      ${buildPacketBanner(evalResult)}
      <div class="specimen-box">
        <div class="specimen-header">
          <h2 class="specimen-title">${evidenceMap.counts.found} of ${evidenceMap.counts.total} quotes verified</h2>
          ${chapterButton('ch-04', 'Review the packet')}
        </div>
        <ul class="ledger-list">
          ${evidenceMap.criteria.map((c) => `
            <li class="ledger-row">
              <span class="ledger-label">${esc(c.label)}</span>
              <span class="ledger-body">
                ${c.verbatimQuote ? `<code class="quote-span">${esc(c.verbatimQuote)}</code>` : ''}
                ${c.holdReason ? `<strong>${esc(c.holdReason)}</strong>` : ''}
              </span>
              <span class="status-badge ${toneForStatus(c.status)}">${c.status === 'evidence_found' ? 'Verified quote' : 'Needs review'}</span>
            </li>
          `).join('')}
        </ul>
        <p class="quiet-note">The separate routing test decided ${ROUTING_EVAL_120_BENCHMARK.autoAssembledCalls} of ${ROUTING_EVAL_120_BENCHMARK.totalCalls} calls and sent the rest to review.</p>
      </div>

      <details class="deep-disclosure" id="lab-example">
        <summary>Try a separate lab calculation</summary>
        <div class="disclosure-body">
        <p class="ledger-body">These sample numbers are independent of the referral. Changing them only updates this calculator.</p>
        <div class="specimen-header">
          <h2 class="specimen-title">2021 CKD-EPI race-free eGFR and UCUM unit normalizer</h2>
          <p class="specimen-caption">Inker et al., NEJM 2021 · NGSP-IFCC HbA1c · UCUM molar factors</p>
        </div>

        <div class="controls-grid">
          <div class="field-control">
            <label for="calc-scr">Serum creatinine</label>
            <input id="calc-scr" type="number" step="any" min="0" value="${state.egfr.creatinine}">
          </div>
          <div class="field-control">
            <label for="calc-scr-unit">Creatinine unit</label>
            <select id="calc-scr-unit">
              <option value="mg/dL" ${state.egfr.unit === 'mg/dL' ? 'selected' : ''}>mg/dL</option>
              <option value="umol/L" ${state.egfr.unit === 'umol/L' ? 'selected' : ''}>umol/L</option>
            </select>
          </div>
          <div class="field-control">
            <label for="calc-age">Adult age (years)</label>
            <input id="calc-age" type="number" step="1" min="18" max="105" value="${state.egfr.age}">
          </div>
          <div class="field-control">
            <label for="calc-sex">Sex parameter</label>
            <select id="calc-sex">
              <option value="F" ${state.egfr.sex === 'F' ? 'selected' : ''}>Female</option>
              <option value="M" ${state.egfr.sex === 'M' ? 'selected' : ''}>Male</option>
            </select>
          </div>
          <div class="field-control">
            <label for="calc-ldl">LDL-C (mmol/L to mg/dL)</label>
            <input id="calc-ldl" type="number" step="0.1" min="0.5" max="12" value="${state.egfr.ldlMmol}">
          </div>
          <div class="field-control">
            <label for="calc-a1c">HbA1c (IFCC mmol/mol to %)</label>
            <input id="calc-a1c" type="number" step="1" min="25" max="140" value="${state.egfr.a1cIfcc}">
          </div>
        </div>

        <div class="calc-readout">
          <div class="metric-pair">
            <span class="metric-kicker">2021 CKD-EPI eGFR</span>
            <span class="metric-val">${egfrRes.valid ? `${egfrRes.egfrRounded.toFixed(1)} mL/min/1.73m2` : 'Invalid input'}</span>
            <span class="metric-sub">${egfrRes.valid ? `KDIGO stage ${egfrRes.kdigoStage} (SCr ${egfrRes.serumCreatinineMgDl.toFixed(2)} mg/dL)` : esc(egfrRes.error)}</span>
          </div>
          <div class="metric-pair">
            <span class="metric-kicker">Step-therapy renal flag</span>
            <span class="metric-val"><span class="status-badge ${egfrRes.valid ? renalTone : 'tone-warn'}">${egfrRes.valid ? `Stage ${egfrRes.kdigoStage}` : 'Check input'}</span></span>
            <span class="metric-sub">${egfrRes.valid ? esc(renalNote) : 'Enter valid sample values.'}</span>
          </div>
          <div class="metric-pair">
            <span class="metric-kicker">UCUM lab conversions</span>
            <span class="metric-val">${ldlNorm.valid ? `${ldlNorm.normalizedValue.toFixed(1)} mg/dL` : 'Invalid'} · ${a1cNorm.valid ? `${a1cNorm.normalizedValue.toFixed(1)}%` : 'Invalid'}</span>
            <span class="metric-sub">LDL (${state.egfr.ldlMmol} mmol/L) and NGSP HbA1c (${state.egfr.a1cIfcc} mmol/mol)</span>
          </div>
        </div>
        </div>
      </details>

      ${buildPager()}
    </section>
  `;
}

function renderChapter04(evalResult) {
  const { validation, intakeBundle } = evalResult;
  const prac = (intakeBundle.entry || [])
    .map((e) => e.resource)
    .find((r) => r && r.resourceType === 'Practitioner');
  const rawNpi = prac?.identifier?.[0]?.value || '';
  const npiCheck = validateNpi(rawNpi);

  const action = decision(evalResult);
  const ready = validation.overallStatus === 'ready_to_submit';
  const needsSource = validation.overallStatus === 'hold_provenance_review';
  const needsClinician = validation.overallStatus === 'clinician_confirmation';
  const allChecks = [
    ...(validation.schemaChecks || []),
    ...(validation.adminChecks || []),
    ...(validation.clinicalChecks || []),
    ...(validation.provenanceChecks || [])
  ];

  return `
    <section class="chapter-panel" id="panel-ch-04" role="tabpanel" aria-labelledby="tab-ch-04">
      <p class="eyebrow">04 · Pharmacist sign-off</p>
      <h1 class="chapter-title">${esc(action.title)}</h1>
      ${buildPacketBanner(evalResult)}
      <div class="specimen-box">
        <h2 class="specimen-title">${ready ? 'Review complete' : 'What’s holding this up?'}</h2>
        <p class="ledger-body">${esc(action.detail)}</p>
        ${needsClinician ? '<p class="ledger-body">Check the severity finding in the fictional fax, then record the clinician’s review to see how it changes the outcome.</p>' : ''}
        ${needsSource ? '<p class="ledger-body">Open the source records below. To see the effect of a fresh review, confirm the records for this packet.</p>' : ''}
        ${!needsSource && !needsClinician && !ready ? `
          <details class="deep-disclosure">
            <summary>Read the draft request for a correction</summary>
            <div class="disclosure-body">${esc(validation.oneNextMove.draftMessage)}</div>
          </details>
          <p class="quiet-note">A sign-off alone cannot clear this hold. No message will be sent.</p>
        ` : ''}
        <div class="action-toggle-row">
          ${ready ? chapterButton('ch-05', 'Preview the plan response') : ''}
          <button type="button" class="btn-secondary ${state.clinicianConfirmed ? 'is-on' : needsClinician ? 'btn-primary' : ''}" id="toggle-clin-confirm" aria-pressed="${state.clinicianConfirmed}">
            ${state.clinicianConfirmed ? 'Undo clinician review' : 'Confirm clinician review'}
          </button>
          <button type="button" class="btn-secondary ${state.provenanceConfirmed ? 'is-on' : needsSource ? 'btn-primary' : ''}" id="toggle-prov-attest" aria-pressed="${state.provenanceConfirmed}">
            ${state.provenanceConfirmed ? 'Undo source review' : 'Confirm source records'}
          </button>
        </div>
        <p class="quiet-note">Simulated reviews apply only to this referral and plan. Switching either or restarting the privacy screen clears both.</p>
      </div>
      <details class="deep-disclosure" id="check-results">
        <summary>Inspect all ${allChecks.length} checks</summary>
        <div class="disclosure-body">
        <div class="specimen-header">
          <h2 class="specimen-title">Bundle validation and steward checks</h2>
          <p class="specimen-caption">Ordering NPI ${esc(rawNpi || 'missing')} · CMS 80840 Luhn: ${npiCheck.valid ? 'Valid' : 'Failed'}</p>
        </div>

        <ul class="ledger-list">
          ${allChecks.map((chk) => `
            <li class="ledger-row">
              <span class="ledger-label">${esc(chk.id || chk.category || 'check')}</span>
              <span class="ledger-body">
                <strong>${esc(chk.label || chk.title || 'Rule check')}:</strong> ${esc(chk.detail || chk.message || '')}
              </span>
              <span class="status-badge ${toneForStatus(chk.status)}">${esc(chk.status)}</span>
            </li>
          `).join('')}
        </ul>

        </div>
      </details>

      <details class="deep-disclosure" id="source-records">
        <summary>Inspect ${validation.provenanceRecords.length} source records</summary>
        <div class="disclosure-body">
          <ul class="ledger-list">
            ${validation.provenanceRecords.map((p) => `
              <li class="ledger-row">
                <span class="ledger-label">${esc(p.targetRefs.join(', '))}</span>
                <span class="ledger-body">
                  <strong>${esc(p.steward)}</strong> (${esc(p.modeLabel)}) · Recorded ${esc(p.occurredDate)}, expires ${esc(p.expiresOn)}.
                </span>
                <span class="status-badge">v${esc(p.definitionVersion)}</span>
              </li>
            `).join('')}
          </ul>
        </div>
      </details>

      ${buildPager()}
    </section>
  `;
}

function renderChapter05(evalResult) {
  const { roundTrip, pasBundle } = evalResult;
  const action = decision(evalResult);
  const pr = roundTrip.payerResponse;
  const aaaSelected = mapX12AaaRejectToRecovery(state.aaaCode);
  const aaaCatalogEntries = Object.values(X12_278_AAA_RECOVERY_CATALOG);

  return `
    <section class="chapter-panel" id="panel-ch-05" role="tabpanel" aria-labelledby="tab-ch-05">
      <p class="eyebrow">05 · Simulated plan response</p>
      <h1 class="chapter-title">${pr.authNumber ? 'The fictional plan approved this request.' : pr.disposition === 'error' ? 'The order failed the format check.' : 'The request is on hold.'}</h1>
      <p class="chapter-lede">This result uses your selected plan and sign-offs. No request was sent to a payer.</p>
      ${buildPacketBanner(evalResult)}
      <div class="specimen-box">
        <h2 class="specimen-title">${esc(action.title)}</h2>
        ${pr.authNumber ? `
          <p class="ledger-body">Sample authorization <strong>${esc(pr.authNumber)}</strong> runs from ${esc(pr.effectivePeriod.start)} to ${esc(pr.effectivePeriod.end)}.</p>
        ` : `<p class="ledger-body">${esc(action.detail)}</p>`}
        ${chapterButton('ch-04', pr.authNumber ? 'Check the sign-offs' : 'Review the hold')}
        <p class="quiet-note">X12 278 · ${esc(pr.x12.hcr01Code)} · ${esc(pr.x12.hcr01Label)}</p>
      </div>
      <details class="deep-disclosure" id="gateway-example">
        <summary>Try a separate gateway error</summary>
        <div class="disclosure-body">
        <p class="ledger-body">Choose a rejection code to see who could resolve it. This example leaves the referral unchanged and sends no retries.</p>
        <div class="controls-grid">
          <div class="field-control">
            <label for="aaa-code-select">X12 278 rejection code</label>
            <select id="aaa-code-select">
              ${aaaCatalogEntries.map((item) => `
                <option value="${item.aaa03Code}" ${state.aaaCode === item.aaa03Code ? 'selected' : ''}>
                  AAA03 · ${item.aaa03Code}
                </option>
              `).join('')}
            </select>
            <strong>${esc(aaaSelected.x12Definition)}</strong>
          </div>
        </div>

        <div class="calc-readout">
          <div class="metric-pair">
            <span class="metric-kicker">X12 / PAS outcome</span>
            <span class="metric-val">HCR01 ${esc(aaaSelected.x12Hcr01Code)} · ${esc(aaaSelected.pasClaimResponseOutcome)}</span>
            <span class="metric-sub">Follow-up AAA04 = ${esc(aaaSelected.aaa04FollowUpCode)} (${esc(aaaSelected.aaa04FollowUpLabel)})</span>
          </div>
          <div class="metric-pair">
            <span class="metric-kicker">Assigned owner and retry</span>
            <span class="metric-val">${aaaSelected.autoRetryEligible ? 'Eligible for automatic retry' : 'Manual correction'}</span>
            <span class="metric-sub">Owner role: ${esc(aaaSelected.ownerRole.replace(/_/g, ' '))}</span>
          </div>
          <div class="metric-pair">
            <span class="metric-kicker">Remediation action</span>
            <span class="metric-sub">${esc(aaaSelected.remediationStep)}</span>
          </div>
        </div>
        </div>
      </details>

      <details class="deep-disclosure">
        <summary>Inspect the simulated claim (FHIR JSON)</summary>
        <div class="disclosure-body">
          <pre class="json-pre">${rawEsc(JSON.stringify(pasBundle, null, 2))}</pre>
        </div>
      </details>

      ${buildPager()}
    </section>
  `;
}

function populateHeaderSelects() {
  const caseSelect = document.getElementById('case-select');
  const planSelect = document.getElementById('plan-select');
  if (caseSelect && !caseSelect.options.length) {
    caseSelect.innerHTML = SYNTHETIC_CASES.map((c) => (
      `<option value="${c.id}">${esc(c.patientDisplay)}</option>`
    )).join('');
  }
  if (planSelect && !planSelect.options.length) {
    planSelect.innerHTML = listPlanProfiles().map((p) => (
      `<option value="${p.id}">${esc(p.name.split(' (')[0])}</option>`
    )).join('');
  }
  if (caseSelect) caseSelect.value = state.caseId;
  if (planSelect) planSelect.value = state.planId;
}

function syncTabsUI() {
  const tabs = document.querySelectorAll('.chapter-tab');
  tabs.forEach((btn) => {
    const active = btn.dataset.chapter === state.chapterId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
    btn.setAttribute('tabindex', active ? '0' : '-1');
  });
}

function changePacket(changes) {
  Object.assign(state, changes, { clinicianConfirmed: false, provenanceConfirmed: false });
  render();
}

function render() {
  populateHeaderSelects();
  syncTabsUI();

  const evalResult = evaluateCase(getSelectedCase(), {
    planId: state.planId,
    simulateRedactorFault: state.simulateRedactorFault,
    provenanceConfirmed: state.provenanceConfirmed,
    clinicianConfirmed: state.clinicianConfirmed
  });

  const root = document.getElementById('app-root');
  if (!root) return;

  const openSections = Array.from(document.querySelectorAll('details[open][id]'), (item) => item.id);
  const focusId = document.activeElement?.id;
  if ((evalResult.evidenceMap.blocked && state.chapterId !== 'ch-02') ||
      (!evalResult.roundTrip && ['ch-04', 'ch-05'].includes(state.chapterId))) {
    root.innerHTML = renderStopped(evalResult);
  } else if (state.chapterId === 'ch-01') root.innerHTML = renderChapter01(evalResult);
  else if (state.chapterId === 'ch-02') root.innerHTML = renderChapter02(evalResult);
  else if (state.chapterId === 'ch-03') root.innerHTML = renderChapter03(evalResult);
  else if (state.chapterId === 'ch-04') root.innerHTML = renderChapter04(evalResult);
  else root.innerHTML = renderChapter05(evalResult);

  bindDynamicControls();
  for (const id of openSections) {
    const section = document.getElementById(id);
    if (section) section.open = true;
  }
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
}

function setChapter(chapterId, pushHash = true) {
  if (!CHAPTERS.some((c) => c.id === chapterId)) return;
  state.chapterId = chapterId;
  if (pushHash && window.location.hash !== `#${chapterId}`) {
    window.history.replaceState(null, '', `#${chapterId}`);
  }
  render();
  document.getElementById(`tab-${chapterId}`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  window.scrollTo({ top: 0 });
}

function bindDynamicControls() {
  const faultBtn = document.getElementById('toggle-redactor-fault');
  if (faultBtn) {
    faultBtn.addEventListener('click', () => {
      changePacket({ simulateRedactorFault: !state.simulateRedactorFault });
    });
  }

  const provBtn = document.getElementById('toggle-prov-attest');
  if (provBtn) {
    provBtn.addEventListener('click', () => {
      state.provenanceConfirmed = !state.provenanceConfirmed;
      render();
    });
  }

  const clinBtn = document.getElementById('toggle-clin-confirm');
  if (clinBtn) {
    clinBtn.addEventListener('click', () => {
      state.clinicianConfirmed = !state.clinicianConfirmed;
      render();
    });
  }

  const scrInput = document.getElementById('calc-scr');
  const scrUnit = document.getElementById('calc-scr-unit');
  const ageInput = document.getElementById('calc-age');
  const sexSelect = document.getElementById('calc-sex');
  const ldlInput = document.getElementById('calc-ldl');
  const a1cInput = document.getElementById('calc-a1c');

  if (scrInput) {
    scrInput.addEventListener('change', (e) => {
      state.egfr.creatinine = e.target.value === '' ? '' : Number(e.target.value);
      render();
    });
  }
  if (scrUnit) {
    scrUnit.addEventListener('change', (e) => {
      const conversion = normalizeClinicalMeasurement({
        analyte: 'creatinine', value: state.egfr.creatinine, unit: state.egfr.unit, targetUnit: e.target.value
      });
      state.egfr.unit = e.target.value;
      state.egfr.creatinine = conversion.valid ? Number(conversion.normalizedValue.toPrecision(10)) : '';
      render();
    });
  }
  if (ageInput) {
    ageInput.addEventListener('change', (e) => {
      state.egfr.age = e.target.value === '' ? '' : Number(e.target.value);
      render();
    });
  }
  if (sexSelect) {
    sexSelect.addEventListener('change', (e) => {
      state.egfr.sex = e.target.value;
      render();
    });
  }
  if (ldlInput) {
    ldlInput.addEventListener('change', (e) => {
      state.egfr.ldlMmol = e.target.value === '' ? '' : Number(e.target.value);
      render();
    });
  }
  if (a1cInput) {
    a1cInput.addEventListener('change', (e) => {
      state.egfr.a1cIfcc = e.target.value === '' ? '' : Number(e.target.value);
      render();
    });
  }

  const aaaSelect = document.getElementById('aaa-code-select');
  if (aaaSelect) {
    aaaSelect.addEventListener('change', (e) => {
      state.aaaCode = e.target.value;
      render();
    });
  }

  document.querySelectorAll('[data-goto-chapter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setChapter(btn.dataset.gotoChapter);
    });
  });
}

function init() {
  const hash = window.location.hash.replace('#', '');
  if (CHAPTERS.some((c) => c.id === hash)) {
    state.chapterId = hash;
  }

  const caseSelect = document.getElementById('case-select');
  const planSelect = document.getElementById('plan-select');
  if (caseSelect) {
    caseSelect.addEventListener('change', (e) => {
      changePacket({ caseId: e.target.value });
    });
  }
  if (planSelect) {
    planSelect.addEventListener('change', (e) => {
      changePacket({ planId: e.target.value });
    });
  }

  const tablist = document.getElementById('chapter-tablist');
  if (tablist) {
    tablist.addEventListener('click', (e) => {
      const tab = e.target.closest('.chapter-tab');
      if (!tab) return;
      setChapter(tab.dataset.chapter);
    });
    tablist.addEventListener('keydown', (e) => {
      if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      const idx = CHAPTERS.findIndex((c) => c.id === state.chapterId);
      let nextIdx;
      if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = CHAPTERS.length - 1;
      else if (e.key === 'ArrowRight') nextIdx = (idx + 1) % CHAPTERS.length;
      else nextIdx = (idx - 1 + CHAPTERS.length) % CHAPTERS.length;
      const nextId = CHAPTERS[nextIdx].id;
      setChapter(nextId);
      const btn = document.getElementById(`tab-${nextId}`);
      if (btn) btn.focus();
    });
  }

  const homeLink = document.getElementById('brand-home-link');
  if (homeLink) {
    homeLink.addEventListener('click', (e) => {
      e.preventDefault();
      setChapter('ch-01');
    });
  }

  window.addEventListener('hashchange', () => {
    const nextHash = window.location.hash.replace('#', '');
    if (CHAPTERS.some((c) => c.id === nextHash) && nextHash !== state.chapterId) {
      setChapter(nextHash, false);
    }
  });

  mountAboutDrawer();
  render();
}

init();
