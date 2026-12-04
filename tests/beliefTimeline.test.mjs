import assert from 'node:assert/strict';
import test from 'node:test';
import { BELIEF_TIMINGS_MS, resolveBeliefStage } from '../src/utils/beliefTimeline.ts';

test('Belief sequence progresses strictly in order: BTW7N -> VISIONS -> AND -> REALITY', () => {
  // Scene 1: BTW7N alone
  const s1 = resolveBeliefStage(0, 0);
  assert.deepEqual(s1, {
    stage: 1,
    showBrand: true,
    showVisions: false,
    showAnd: false,
    showReality: false,
  });

  // Scene 1 fade-out: BTW7N smoothly fades away before VISIONS appears
  const s1Fade = resolveBeliefStage(BELIEF_TIMINGS_MS.brandFadeStart, 0);
  assert.deepEqual(s1Fade, {
    stage: 1.5,
    showBrand: false,
    showVisions: false,
    showAnd: false,
    showReality: false,
  });

  // Scene 2: After BTW7N disappears, VISIONS appears on left
  const s2 = resolveBeliefStage(BELIEF_TIMINGS_MS.visionsStart, 0);
  assert.deepEqual(s2, {
    stage: 2,
    showBrand: false,
    showVisions: true,
    showAnd: false,
    showReality: false,
  });

  // Scene 3: AND appears in center alongside VISIONS
  const s3 = resolveBeliefStage(BELIEF_TIMINGS_MS.andStart, 0);
  assert.deepEqual(s3, {
    stage: 3,
    showBrand: false,
    showVisions: true,
    showAnd: true,
    showReality: false,
  });

  // Scene 4: REALITY appears on right; VISIONS AND REALITY remain together
  const s4 = resolveBeliefStage(BELIEF_TIMINGS_MS.realityStart, 0);
  assert.deepEqual(s4, {
    stage: 4,
    showBrand: false,
    showVisions: true,
    showAnd: true,
    showReality: true,
  });
});

test('Scroll progression smoothly advances Belief stages if visitor scrolls early', () => {
  assert.equal(resolveBeliefStage(100, 0.06).stage, 2);
  assert.equal(resolveBeliefStage(100, 0.13).stage, 3);
  assert.equal(resolveBeliefStage(100, 0.2).stage, 4);
});
