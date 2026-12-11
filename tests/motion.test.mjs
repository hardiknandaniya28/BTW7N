import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isValidOrientationSample,
  normalizeTiltDegrees,
  remapTiltToViewport,
  shortestAngleDelta,
} from '../src/utils/motion.ts';

test('isValidOrientationSample accepts finite numbers and rejects null/undefined/NaN', () => {
  assert.equal(isValidOrientationSample(35, -12), true);
  assert.equal(isValidOrientationSample(0, 0), true);
  assert.equal(isValidOrientationSample(null, 10), false);
  assert.equal(isValidOrientationSample(10, undefined), false);
  assert.equal(isValidOrientationSample(Number.NaN, 5), false);
  assert.equal(isValidOrientationSample(5, Infinity), false);
});

test('shortestAngleDelta wraps cleanly across ±180° and ±90° boundaries', () => {
  assert.equal(shortestAngleDelta(179, -179, 360), -2);
  assert.equal(shortestAngleDelta(-179, 179, 360), 2);
  assert.equal(shortestAngleDelta(-88, 88, 180), 4);
  assert.equal(shortestAngleDelta(88, -88, 180), -4);
  assert.equal(shortestAngleDelta(15, 5, 180), 10);
});

test('remapTiltToViewport swaps axes correctly across portrait and landscape orientations', () => {
  assert.deepEqual(remapTiltToViewport(10, 20, 0), { xDeg: 20, yDeg: 10 });
  assert.deepEqual(remapTiltToViewport(10, 20, 90), { xDeg: -10, yDeg: 20 });
  assert.deepEqual(remapTiltToViewport(10, 20, 180), { xDeg: -20, yDeg: -10 });
  assert.deepEqual(remapTiltToViewport(10, 20, 270), { xDeg: 10, yDeg: -20 });
});

test('normalizeTiltDegrees applies deadzone, sensitivity, and bounds strictly in [-1, 1]', () => {
  assert.deepEqual(normalizeTiltDegrees(0.1, -0.15), { x: 0, y: 0 });

  const gentle = normalizeTiltDegrees(12, -12, { sensitivity: 0.72 });
  assert.ok(gentle.x > 0 && gentle.x < 0.6, `Expected calm deflection, got ${gentle.x}`);
  assert.ok(gentle.y < 0 && gentle.y > -0.6);

  const extreme = normalizeTiltDegrees(90, -90, { sensitivity: 2 });
  assert.ok(extreme.x <= 1 && extreme.x > 0.9);
  assert.ok(extreme.y >= -1 && extreme.y < -0.9);
});
