export type ProfileCardRow = { label: string; value: string };

export type ProfileCardInput = {
  serial?: number | null;
  event_code?: string | null;
  profile?: Record<string, unknown> | null;
};

export type ProfileCardData = {
  serial: number | null;
  eventCode: string | null;
  name: string | null;
  rows: ProfileCardRow[];
};

const textValue = (value: unknown): string | null => {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text === '' ? null : text;
};

/**
 * A8 — build the profile card in the client's fixed order:
 * SL, Event ID, Photo (rendered separately), Name, DOB, Height, Weight,
 * Profession, Home District.
 */
export function buildProfileCard(input: ProfileCardInput): ProfileCardData {
  const profile = input.profile ?? {};
  const rows: ProfileCardRow[] = [];
  const push = (label: string, value: unknown) => {
    const text = textValue(value);
    if (text !== null) rows.push({ label, value: text });
  };

  push('Date of birth', profile.birthDate);
  push('Height', profile.height);
  push('Weight', profile.weight);
  push('Profession', profile.profession);
  push('Home District', profile.city);

  return {
    serial: typeof input.serial === 'number' ? input.serial : null,
    eventCode: textValue(input.event_code),
    name: textValue(profile.fullName),
    rows,
  };
}
