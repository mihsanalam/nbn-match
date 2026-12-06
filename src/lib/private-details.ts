import { isPhoneLengthValid, normalizePhoneDigits } from './candidate-phone.ts';

export const PRIVATE_DETAILS_WHATSAPP = '8801895663064';

export type PrivateDetailsRequest = {
  eventIdNumber: string;
  yourEventId: string;
  name: string;
  phone: string;
  requestedId: string;
};

export type PrivateDetailsErrors = Partial<Record<keyof PrivateDetailsRequest, string>>;

export const emptyPrivateDetailsRequest: PrivateDetailsRequest = {
  eventIdNumber: '',
  yourEventId: '',
  name: '',
  phone: '',
  requestedId: '',
};

export function validatePrivateDetailsRequest(input: PrivateDetailsRequest): PrivateDetailsErrors {
  const errors: PrivateDetailsErrors = {};

  if (!input.eventIdNumber.trim()) errors.eventIdNumber = 'Event ID number is required.';
  if (!input.yourEventId.trim()) errors.yourEventId = 'Your event ID is required.';
  if (input.name.trim().length < 2) errors.name = 'Please enter your full name.';
  if (!isPhoneLengthValid(input.phone)) errors.phone = 'Enter a valid phone number (10-15 digits).';
  if (!input.requestedId.trim()) errors.requestedId = 'Requested ID number is required.';

  return errors;
}

export function buildPrivateDetailsMessage(input: PrivateDetailsRequest): string {
  return [
    'NBN private details request',
    `Event ID Number: ${input.eventIdNumber.trim()}`,
    `Your Event ID: ${input.yourEventId.trim()}`,
    `Name: ${input.name.trim()}`,
    `Phone: ${normalizePhoneDigits(input.phone)}`,
    `Requested ID Number: ${input.requestedId.trim()}`,
  ].join('\n');
}

/**
 * The request is not stored in our database. It opens WhatsApp so the team can
 * verify the event and meeting, share the private details manually, and then
 * discard the message.
 */
export function buildPrivateDetailsWhatsAppUrl(
  input: PrivateDetailsRequest,
  recipient: string = PRIVATE_DETAILS_WHATSAPP
): string {
  const number = normalizePhoneDigits(recipient) || PRIVATE_DETAILS_WHATSAPP;
  return `https://wa.me/${number}?text=${encodeURIComponent(buildPrivateDetailsMessage(input))}`;
}
