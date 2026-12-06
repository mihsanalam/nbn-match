import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildPrivateDetailsMessage,
  buildPrivateDetailsWhatsAppUrl,
  emptyPrivateDetailsRequest,
  validatePrivateDetailsRequest,
} from '../src/lib/private-details.ts';

const valid = {
  eventIdNumber: '126101',
  yourEventId: 'M-1024',
  name: 'Ayesha Rahman',
  phone: '+880 1712-345678',
  requestedId: 'M-2048',
};

test('A6: every request field is required', () => {
  const errors = validatePrivateDetailsRequest(emptyPrivateDetailsRequest);
  assert.deepEqual(Object.keys(errors).sort(), [
    'eventIdNumber',
    'name',
    'phone',
    'requestedId',
    'yourEventId',
  ]);
});

test('A6: a complete request passes validation', () => {
  assert.deepEqual(validatePrivateDetailsRequest(valid), {});
});

test('A6: phone must have 10-15 digits', () => {
  assert.ok(validatePrivateDetailsRequest({ ...valid, phone: '12345' }).phone);
  assert.ok(validatePrivateDetailsRequest({ ...valid, phone: '1234567890123456' }).phone);
});

test('A6: the WhatsApp message carries every field', () => {
  const message = buildPrivateDetailsMessage(valid);
  assert.match(message, /Event ID Number: 126101/);
  assert.match(message, /Your Event ID: M-1024/);
  assert.match(message, /Name: Ayesha Rahman/);
  assert.match(message, /Phone: 8801712345678/);
  assert.match(message, /Requested ID Number: M-2048/);
});

test('A6: the request opens WhatsApp without writing to the database', () => {
  const url = buildPrivateDetailsWhatsAppUrl(valid);
  assert.ok(url.startsWith('https://wa.me/8801895663064?text='));
  assert.ok(url.includes(encodeURIComponent('Requested ID Number: M-2048')));
});
