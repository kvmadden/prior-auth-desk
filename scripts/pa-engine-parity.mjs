// Runs the /pa boundary fixtures (tests/fixtures/pa-boundary.mjs) against two engine sets and
// diffs them:
//   before: the engine copies this desk carried at a baseline commit (default 2d2ca73),
//           src/engine/redaction-gate.js + redaction-helpers.js and the verifyVerbatimSpan in
//           src/engine/evidence-map.js, read from git objects
//   after:  the pinned imports in src/vendor (the working tree as it is)
// Everything else, the desk's fixtures and its FHIR, HL7 v2 and X12 278 gates, is the working
// tree in both runs, so the only thing that differs is the engine.
//
//   node scripts/pa-engine-parity.mjs            compare and fail on any outcome change
//   node scripts/pa-engine-parity.mjs --check    also fail if tests/fixtures/pa-engine-parity.baseline.json
//                                                no longer matches a fresh run (stale recording)
//   node scripts/pa-engine-parity.mjs --write    re-record that file: the baseline run plus an exact
//                                                snapshot of the pinned engine's screen block
//
// Needs full git history for the baseline commit. No network, no live records.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { runBoundary, outcomeView, screenSnapshot } from '../tests/fixtures/pa-boundary.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const baselineRev = '2d2ca73';
const write = args.includes('--write');
const check = args.includes('--check');
const recordFile = path.join(root, 'tests/fixtures/pa-engine-parity.baseline.json');
const git = (...a) => execFileSync('git', a, { cwd: root, stdio: ['ignore', 'pipe', 'inherit'] }).toString();

function replaceOnce(text, find, replacement, label) {
  const at = text.indexOf(find);
  if (at < 0 || text.indexOf(find, at + 1) >= 0) throw new Error(`baseline splice failed: ${label}`);
  return text.slice(0, at) + replacement + text.slice(at + find.length);
}

function resolveBaseline() {
  try {
    return git('rev-parse', '--verify', '--quiet', `${baselineRev}^{commit}`).trim();
  } catch {
    throw new Error(`baseline ${baselineRev} is not in this clone. Fetch full history (git fetch --unshallow).`);
  }
}

function buildBaselineTree(tree, commit) {
  fs.cpSync(path.join(root, 'src'), path.join(tree, 'src'), { recursive: true });
  fs.writeFileSync(path.join(tree, 'package.json'), '{"type":"module"}\n');
  const engine = path.join(tree, 'src/engine');
  for (const file of ['redaction-gate.js', 'redaction-helpers.js']) {
    fs.writeFileSync(path.join(engine, file), git('show', `${commit}:src/engine/${file}`));
  }
  fs.writeFileSync(path.join(engine, 'baseline-evidence-map.js'), git('show', `${commit}:src/engine/evidence-map.js`));
  fs.writeFileSync(path.join(engine, 'redaction.js'), "export * from './redaction-gate.js';\n");

  // Swap only the copied quote check back in. The desk's own criteria reading stays.
  let evidence = fs.readFileSync(path.join(engine, 'evidence-map.js'), 'utf8');
  evidence = replaceOnce(
    evidence,
    "import { verifyVerbatimSpan as ownerVerifyVerbatimSpan } from '../vendor/prior-auth-evidence-review/selectiveAbstention.mjs';",
    "import { verifyVerbatimSpan as baselineVerifyVerbatimSpan } from './baseline-evidence-map.js';",
    'owner import'
  );
  const start = evidence.indexOf('export function verifyVerbatimSpan(');
  const end = evidence.indexOf('\n}\n', start);
  if (start < 0 || end < 0) throw new Error('baseline splice failed: verifyVerbatimSpan wrapper');
  evidence =
    evidence.slice(0, start) +
    'export function verifyVerbatimSpan(...a) {\n  return baselineVerifyVerbatimSpan(...a);\n}\n' +
    evidence.slice(end + 3);
  fs.writeFileSync(path.join(engine, 'evidence-map.js'), evidence);

  // Nothing outside src/vendor may still reach a pinned engine, or "before" would run it too.
  for (const file of fs.readdirSync(path.join(tree, 'src'), { recursive: true })) {
    if (file.startsWith('vendor') || !/\.m?js$/.test(file)) continue;
    const text = fs.readFileSync(path.join(tree, 'src', file), 'utf8');
    if (/patient-identifier-screen\/(?!metrics)|selectiveAbstention|ownerVerifyVerbatimSpan/.test(text)) {
      throw new Error(`baseline tree still reaches a pinned engine from src/${file}`);
    }
  }
}

const commit = resolveBaseline();
const tree = fs.mkdtempSync(path.join(os.tmpdir(), 'pa-parity-'));
try {
  buildBaselineTree(tree, commit);
  const before = runBoundary(await import(pathToFileURL(path.join(tree, 'src/engine/index.js'))));
  const after = runBoundary(await import(pathToFileURL(path.join(root, 'src/engine/index.js'))));
  const record = { baseline: commit, fixtures: before, pinnedScreen: screenSnapshot(after) };
  if (write) {
    fs.writeFileSync(recordFile, `${JSON.stringify(record, null, 2)}\n`);
    console.log(`wrote ${path.relative(root, recordFile)} from ${commit.slice(0, 7)}`);
  }
  let stale = false;
  if (check) {
    stale = !isDeepStrictEqual(JSON.parse(fs.readFileSync(recordFile, 'utf8')), JSON.parse(JSON.stringify(record)));
    if (stale) console.error(`${path.relative(root, recordFile)} is stale. Re-record with --write and review the diff.`);
  }
  let changed = 0;
  let screenOnly = 0;
  for (const key of Object.keys(before)) {
    if (!isDeepStrictEqual(outcomeView(before[key]), outcomeView(after[key]))) {
      changed += 1;
      console.error(`OUTCOME CHANGED ${key}`);
      console.error(`  before ${JSON.stringify(outcomeView(before[key]))}`);
      console.error(`  after  ${JSON.stringify(outcomeView(after[key]))}`);
    } else if (!isDeepStrictEqual(before[key].screen.text, after[key].screen.text)) {
      screenOnly += 1;
    }
  }
  const total = Object.keys(before).length;
  console.log(`${total} fixtures · baseline ${commit.slice(0, 7)} vs pinned imports · ${changed} outcome changes · ${screenOnly} with different screened text`);
  process.exitCode = changed || stale ? 1 : 0;
} finally {
  fs.rmSync(tree, { recursive: true, force: true });
}
