import assert from 'node:assert/strict';
import test from 'node:test';

import {
  sanitizeFieldValue,
  sanitizeTelInput,
  toAsciiDigits,
} from '../src/lib/field-input.ts';
import {
  registrationSections,
  type RegistrationFieldDefinition,
} from '../src/lib/registration-copy.ts';

const fields = registrationSections.flatMap((section) => section.fields);
const field = (name: string): RegistrationFieldDefinition => {
  const found = fields.find((candidate) => candidate.name === name);
  assert.ok(found, `missing field definition: ${name}`);
  return found;
};

test('toAsciiDigits converts Bangla numerals to ASCII', () => {
  assert.equal(toAsciiDigits('০১৭১২৩৪৫৬৭৮৯'), '017123456789');
  assert.equal(toAsciiDigits('৫′৭″'), "5′7″");
});

test('sanitizeTelInput keeps digits and separators but drops letters', () => {
  assert.equal(sanitizeTelInput('abc017-123 45'), '017-123 45');
  assert.equal(sanitizeTelInput('+880 (17) 123'), '+880 (17) 123');
  assert.equal(sanitizeTelInput('০১৭১২৩৪৫৬৭৮৯'), '017123456789');
});

test('numeric fields reject letters as they are typed', () => {
  assert.equal(sanitizeFieldValue(field('height'), "5'7\"abc"), "5'7\"");
  assert.equal(sanitizeFieldValue(field('height'), '৫′৭″'), '5′7″');
  assert.equal(sanitizeFieldValue(field('weight'), '7a0.5'), '70.5');
  assert.equal(sanitizeFieldValue(field('monthlySalary'), '50,000tk'), '50,000');
  assert.equal(sanitizeFieldValue(field('preferredAge'), '25-32 years'), '25-32 ');
});

test('free-text fields still accept letters', () => {
  assert.equal(sanitizeFieldValue(field('fullName'), 'Md Mihsan'), 'Md Mihsan');
});

test('B3: height/weight stay together before children; marital status lives in family section', () => {
  const order = fields.map((candidate) => candidate.name);
  const height = order.indexOf('height');
  const weight = order.indexOf('weight');
  const children = order.indexOf('children');
  const marital = order.indexOf('maritalStatus');
  assert.ok(height < weight && weight < children && children < marital);
});

test('B3: location address fields come before professional info', () => {
  const order = fields.map((candidate) => candidate.name);
  const profession = order.indexOf('profession');
  const present = order.indexOf('presentHouseRoad');
  const permanent = order.indexOf('permanentVillage');
  assert.ok(present < profession && permanent < profession);
});

test('B6: only one permanent-address division is not duplicated', () => {
  const divisions = fields.filter((candidate) => candidate.name.endsWith('Division') || candidate.name === 'city');
  assert.deepEqual(
    divisions.map((candidate) => candidate.name),
    ['city', 'presentDivision'],
  );
  assert.equal(fields.some((candidate) => candidate.name === 'permanentDivision'), false);
});
