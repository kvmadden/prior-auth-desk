import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ABOUT_ENTRY } from '../src/ui/about-data.js';

test('Prior Auth Desk about metadata follows Tier 1 public CR-05/CR-06 rules', () => {
  assert.equal(ABOUT_ENTRY.id, 'pa-desk');
  assert.equal(ABOUT_ENTRY.tier, 'public');
  assert.equal(ABOUT_ENTRY.triggerLabel, 'What is Prior Auth Desk?');
  assert.ok(ABOUT_ENTRY.blocks.problem.body.length > 10);
  assert.ok(ABOUT_ENTRY.blocks.dataBoundary.body.length > 10);
  assert.ok(ABOUT_ENTRY.blocks.tryNow.body.length > 10);

  const text = JSON.stringify(ABOUT_ENTRY);
  assert.equal(text.includes(';'), false);
  assert.equal(text.includes('\u2014'), false);
  assert.equal(/\p{Extended_Pictographic}/u.test(text), false);
});

test('app.js mounts the About drawer without auto-opening on load', () => {
  const appSrc = fs.readFileSync(new URL('../src/ui/app.js', import.meta.url), 'utf8');
  const drawerSrc = fs.readFileSync(new URL('../src/ui/about-drawer.js', import.meta.url), 'utf8');
  assert.match(appSrc, /mountAboutDrawer\(\)/);
  assert.match(drawerSrc, /let isOpen = false/);
  assert.match(drawerSrc, /Escape/);
});
