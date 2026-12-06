import assert from 'node:assert/strict';
import test from 'node:test';

import { buildProfileCard } from '../src/lib/profile-card.ts';

test('A8: profile card uses the fixed field order', () => {
  const card = buildProfileCard({
    serial: 3,
    event_code: '126101',
    profile: {
      fullName: 'Md Mihsan',
      birthDate: '2000-01-01',
      height: "5'7\"",
      weight: '70',
      profession: 'Engineer',
      city: 'dhaka',
      email: 'private@example.com',
    },
  });

  assert.equal(card.serial, 3);
  assert.equal(card.eventCode, '126101');
  assert.equal(card.name, 'Md Mihsan');
  assert.deepEqual(
    card.rows.map((row) => row.label),
    ['Date of birth', 'Height', 'Weight', 'Profession', 'Home District'],
  );
  assert.deepEqual(
    card.rows.map((row) => row.value),
    ['2000-01-01', "5'7\"", '70', 'Engineer', 'dhaka'],
  );
});

test('A8: blanks and missing fields are omitted', () => {
  const card = buildProfileCard({
    profile: { fullName: '   ', height: '', profession: 'Doctor' },
  });
  assert.equal(card.serial, null);
  assert.equal(card.eventCode, null);
  assert.equal(card.name, null);
  assert.deepEqual(card.rows, [{ label: 'Profession', value: 'Doctor' }]);
});
