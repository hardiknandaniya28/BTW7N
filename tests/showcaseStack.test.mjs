import assert from 'node:assert/strict';
import test from 'node:test';
import { computeShowcaseStackTransforms } from '../src/utils/showcaseStack.ts';

const DESKTOP_METRICS = {
  maskHeight: 770,
  row1Height: 608,
  row2Height: 608,
};

test('Initial showcase state has zero overlap between Row 1 and Row 2', () => {
  const initial = computeShowcaseStackTransforms(0, DESKTOP_METRICS, false);
  assert.ok(initial.row1Y > 0);
  assert.equal(initial.row1Y, initial.row2Y);
  assert.equal(initial.overlapProgress, 0);
});

test('Row 1 docks to sticky top (y = 0), holds cleanly, and stays pinned while Row 2 overlaps upward', () => {
  const docked = computeShowcaseStackTransforms(0.1, DESKTOP_METRICS, false);
  assert.equal(docked.row1Y, 0);
  assert.equal(docked.row2Y, 0);
  assert.equal(docked.overlapProgress, 0);

  const holdEnd = computeShowcaseStackTransforms(0.22, DESKTOP_METRICS, false);
  assert.equal(holdEnd.row1Y, 0);
  assert.equal(holdEnd.row2Y, 0);
  assert.equal(holdEnd.overlapProgress, 0);

  const mid = computeShowcaseStackTransforms(0.54, DESKTOP_METRICS, false);
  assert.equal(mid.row1Y, 0);
  assert.ok(Math.abs(mid.overlapProgress - 0.5) < 1e-12);
  assert.ok(Math.abs(mid.row2Y + DESKTOP_METRICS.row1Height * 0.5) < 1e-9);

  const covered = computeShowcaseStackTransforms(0.86, DESKTOP_METRICS, false);
  assert.equal(covered.row1Y, 0);
  assert.equal(covered.overlapProgress, 1);
  assert.equal(covered.row2Y, -DESKTOP_METRICS.row1Height);
});

test('Reverse scrolling returns Row 2 symmetrically without jumps or hysteresis', () => {
  const samples = [0, 0.05, 0.1, 0.22, 0.4, 0.54, 0.72, 0.86, 1];
  const forward = samples.map((p) =>
    computeShowcaseStackTransforms(p, DESKTOP_METRICS, false),
  );
  const backward = [...samples]
    .reverse()
    .map((p) => computeShowcaseStackTransforms(p, DESKTOP_METRICS, false))
    .reverse();

  assert.deepEqual(backward, forward);
});

test('Short mobile viewports handle tail overflow smoothly after full Row 2 coverage', () => {
  const shortMobile = {
    maskHeight: 500,
    row1Height: 460,
    row2Height: 560,
  };

  const coveredStart = computeShowcaseStackTransforms(0.86, shortMobile, false);
  assert.equal(coveredStart.row2Y, -460);

  const tailEnd = computeShowcaseStackTransforms(1, shortMobile, false);
  assert.equal(tailEnd.row2Y, -460 - (560 - 500));
});

test('Reduced motion disables sticky overlap translation', () => {
  const result = computeShowcaseStackTransforms(0.65, DESKTOP_METRICS, true);
  assert.deepEqual(result, { row1Y: 0, row2Y: 0, overlapProgress: 0 });
});
