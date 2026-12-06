import assert from 'node:assert/strict';
import test from 'node:test';

import {
  memberFields,
  optionalAtSubmit,
  registrationSections,
} from '../src/lib/registration-copy.ts';

const optional = new Set<string>(optionalAtSubmit);
const sectionFields = registrationSections.flatMap((section) =>
  section.fields.map((field) => field.name),
);

test('C5: present-address options are optional, permanent address stays required', () => {
  for (const name of ['presentHouseRoad', 'presentThana', 'presentDivision']) {
    assert.ok(optional.has(name), `${name} should be optional`);
    assert.ok(sectionFields.includes(name), `${name} should exist`);
  }
  for (const name of ['permanentVillage', 'permanentThana']) {
    assert.equal(optional.has(name), false, `${name} should stay required`);
  }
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
