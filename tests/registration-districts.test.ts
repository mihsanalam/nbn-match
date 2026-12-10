import assert from 'node:assert/strict';
import test from 'node:test';

import { districtsByDivision } from '../src/lib/registration-copy.ts';

const expectedCounts: Record<string, number> = {
  dhaka: 13,
  chattogram: 11,
  rajshahi: 8,
  khulna: 10,
  barishal: 6,
  sylhet: 4,
  rangpur: 8,
  mymensingh: 4,
};

test('C: district options cover all 64 districts exactly once', () => {
  const all = Object.values(districtsByDivision).flat();
  assert.equal(all.length, 64, 'Bangladesh has 64 districts');
  assert.equal(new Set(all.map((district) => district.value)).size, 64, 'district values must be unique');
  assert.equal(new Set(all.map((district) => district.label.en)).size, 64, 'English district names must be unique');
});

test('C: each division has the correct number of districts', () => {
  for (const [division, count] of Object.entries(expectedCounts)) {
    assert.equal(districtsByDivision[division]?.length, count, `${division} should have ${count} districts`);
  }
  assert.equal(Object.keys(districtsByDivision).length, Object.keys(expectedCounts).length);
});
