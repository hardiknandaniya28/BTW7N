import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSpacesParticleAttributes,
  evaluateChoreographyCycle,
  getSpacesParticleTier,
} from '../src/utils/spacesParticles.ts';

test('Particle tier scales cleanly down for mobile and low-power environments', () => {
  const desktop = getSpacesParticleTier(false, 12, false);
  const mobile = getSpacesParticleTier(true, 4, false);

  assert.equal(desktop.total, 16400);
  assert.equal(mobile.total, 7200);
  assert.ok(desktop.total > mobile.total);
  assert.ok(mobile.maxPixelRatio <= 1.5);
});

test('Particle generator constructs symmetrical opposing figures, streams, and enclosing sphere', () => {
  const tier = getSpacesParticleTier(false, 8, false);
  const attrs = buildSpacesParticleAttributes(tier);

  assert.equal(attrs.positions.length, tier.total * 3);
  assert.equal(attrs.roles.length, tier.total);
  assert.equal(attrs.params.length, tier.total * 4);

  let leftFigure = 0;
  let rightFigure = 0;
  let streams = 0;
  let sphere = 0;
  let minSphereR = Infinity;
  let maxSphereR = 0;

  for (let i = 0; i < attrs.count; i++) {
    const role = attrs.roles[i];
    const side = attrs.params[i * 4];
    const x = attrs.positions[i * 3];
    const y = attrs.positions[i * 3 + 1];
    const z = attrs.positions[i * 3 + 2];

    if (role === 0) {
      if (side < 0) leftFigure++;
      else rightFigure++;
      assert.ok(Math.abs(x) > 0.7 && Math.abs(x) < 1.6);
    } else if (role === 1) {
      streams++;
    } else if (role === 2) {
      sphere++;
      const r = Math.hypot(x, y / 1.04, z);
      minSphereR = Math.min(minSphereR, r);
      maxSphereR = Math.max(maxSphereR, r);
    }
  }

  assert.equal(leftFigure, tier.figurePerSide);
  assert.equal(rightFigure, tier.figurePerSide);
  assert.equal(streams, tier.streamPerSide * 2);
  assert.equal(sphere, tier.sphereShell);
  assert.ok(minSphereR > 2.8 && maxSphereR < 3.6);
});

test('Choreography cycle loops continuously without discontinuities and pulls back smoothly', () => {
  const start = evaluateChoreographyCycle(0, false);
  const mid = evaluateChoreographyCycle(9, false);
  const wrap = evaluateChoreographyCycle(18, false);

  assert.ok(mid.cameraZ > start.cameraZ + 2.0);
  assert.ok(mid.shellReveal > start.shellReveal + 0.5);
  assert.ok(Math.abs(wrap.cameraZ - start.cameraZ) < 1e-9);
  assert.ok(Math.abs(wrap.shellReveal - start.shellReveal) < 1e-9);

  const reduced = evaluateChoreographyCycle(4, true);
  assert.equal(reduced.idleYaw, 0);
  assert.equal(reduced.idlePitch, 0);
});
