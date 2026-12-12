import assert from 'node:assert/strict';
import test from 'node:test';

import {
  memberFields,
  normalizeDivisions,
  optionalAtSubmit,
  registrationSections,
  requiredByStep,
} from '../src/lib/registration-copy.ts';

const optional = new Set<string>(optionalAtSubmit);
const sectionFields = registrationSections.flatMap((section) =>
  section.fields.map((field) => field.name),
);

test('personal and permanent address fields are required at submit', () => {
  for (const name of [
    'presentHouseRoad',
    'presentThana',
    'presentDivision',
    'presentDistrict',
    'permanentVillage',
    'permanentThana',
  ]) {
    assert.equal(optional.has(name), false, `${name} should be required`);
    assert.ok(sectionFields.includes(name), `${name} should exist`);
  }
});

test('every personal & contact field blocks step 0', () => {
  const required = new Set(requiredByStep[0]);
  for (const field of registrationSections[0].fields) {
    assert.ok(required.has(field.name), `${field.name} should block step 0`);
    assert.ok(field.required, `${field.name} should show the required marker`);
  }
});

test('event area aliases like CTG map to the home division option', () => {
  assert.deepEqual(normalizeDivisions('CTG'), ['chattogram']);
  assert.deepEqual(normalizeDivisions('Dhaka, Chattogram'), ['dhaka', 'chattogram']);
});

test('C5: Add Member section and ID card stay optional/conditional', () => {
  for (const field of memberFields) {
    assert.ok(optional.has(field.name), `${field.name} should be optional`);
  }
  assert.ok(optional.has('wearNiqabHijab'));
  assert.ok(optional.has('healthConditions'));
});

test('C5: core identity fields remain required', () => {
  for (const name of ['fullName', 'gender', 'birthDate', 'phone', 'country', 'city', 'aboutSelf']) {
    assert.equal(optional.has(name), false, `${name} should stay required`);
  }
});

test('family and preference fields show required markers when required at submit', () => {
  for (const section of registrationSections.slice(1, 3)) {
    for (const field of section.fields) {
      if (optional.has(field.name)) {
        assert.equal(field.required, undefined, `${field.name} should stay unmarked`);
      } else {
        assert.equal(field.required, true, `${field.name} should show the required marker`);
      }
    }
  }
});
