import assert from 'node:assert/strict';
import test from 'node:test';
import { getLocalHour, resolveTimeBasedTheme } from '../src/utils/themeTime.ts';

test('Day Mode runs from 06:00 to 17:59 in UTC and named timezones', () => {
  // 06:00 UTC -> Day
  assert.equal(getLocalHour(new Date('2026-12-03T06:00:00Z'), 'UTC'), 6);
  assert.equal(resolveTimeBasedTheme(new Date('2026-12-03T06:00:00Z'), 'UTC'), 'day');

  // 17:59 UTC -> Day
  assert.equal(getLocalHour(new Date('2026-12-03T17:59:00Z'), 'UTC'), 17);
  assert.equal(resolveTimeBasedTheme(new Date('2026-12-03T17:59:00Z'), 'UTC'), 'day');

  // 00:30 UTC is 06:00 IST (Asia/Kolkata, UTC+05:30) -> Day in Asia/Kolkata
  assert.equal(getLocalHour(new Date('2026-12-03T00:30:00Z'), 'Asia/Kolkata'), 6);
  assert.equal(resolveTimeBasedTheme(new Date('2026-12-03T00:30:00Z'), 'Asia/Kolkata'), 'day');
});

test('Night Mode runs from 18:00 to 05:59 across boundaries', () => {
  // 18:00 UTC -> Night
  assert.equal(getLocalHour(new Date('2026-12-03T18:00:00Z'), 'UTC'), 18);
  assert.equal(resolveTimeBasedTheme(new Date('2026-12-03T18:00:00Z'), 'UTC'), 'night');

  // 00:00 UTC -> Night (and verifies hour 24 is normalized to 0)
  assert.equal(getLocalHour(new Date('2026-12-03T00:00:00Z'), 'UTC'), 0);
  assert.equal(resolveTimeBasedTheme(new Date('2026-12-03T00:00:00Z'), 'UTC'), 'night');

  // 05:59 UTC -> Night
  assert.equal(getLocalHour(new Date('2026-12-03T05:59:00Z'), 'UTC'), 5);
  assert.equal(resolveTimeBasedTheme(new Date('2026-12-03T05:59:00Z'), 'UTC'), 'night');

  // 12:30 UTC is 18:00 IST (Asia/Kolkata) -> Night in Asia/Kolkata, Day in UTC
  assert.equal(resolveTimeBasedTheme(new Date('2026-12-03T12:30:00Z'), 'UTC'), 'day');
  assert.equal(resolveTimeBasedTheme(new Date('2026-12-03T12:30:00Z'), 'Asia/Kolkata'), 'night');
});
