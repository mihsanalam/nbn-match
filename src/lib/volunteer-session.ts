const FUNCTIONS_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;
const ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

export const VOLUNTEER_TOKEN_KEY = 'nbn-volunteer-token';
export const VOLUNTEER_DEVICE_KEY = 'nbn-volunteer-device';

export type VolunteerStall = {
  id: string;
  name: string;
  is_open: boolean;
  volunteers: string[];
};

export type VolunteerRow = {
  name: string;
  stall_name: string | null;
  claimed: boolean;
  last_seen_at: string | null;
};

export type VolunteerSummary = {
  ok: true;
  event: { event_code: string; date: string | null };
  me: { name: string; stall_id: string | null; stall_name: string | null };
  counts: {
    active_candidates: number;
    sent_requests: number;
    accepted_meetings: number;
    open_stalls: number;
    total_stalls: number;
    volunteers: number;
    volunteers_claimed: number;
  };
  stalls: VolunteerStall[];
  volunteers: VolunteerRow[];
  active_candidates: string[];
};

export const VOLUNTEER_ERROR_MESSAGES: Record<string, string> = {
  invalid_link: 'This volunteer link is not valid. Please contact the admin for a new link.',
  device_mismatch: 'This link is already active on another device. Please contact the admin to reset it.',
  device_invalid: 'This device could not be verified. Please contact the admin.',
  session_invalid: 'Connection problem. Please refresh and try again.',
  network_error: 'Connection problem. Please check your internet and try again.',
};

export function volunteerErrorText(code: string | null | undefined): string {
  if (!code) return '';
  return VOLUNTEER_ERROR_MESSAGES[code] ?? 'Something went wrong. Please contact the admin.';
}

/** A random id stored on this browser. It is what binds the link to one device. */
export function getOrCreateDeviceId(): string {
  try {
    const saved = localStorage.getItem(VOLUNTEER_DEVICE_KEY);
    if (saved) return saved;
    const created = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(VOLUNTEER_DEVICE_KEY, created);
    return created;
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}

export function readStoredVolunteerToken(): string | null {
  try {
    return localStorage.getItem(VOLUNTEER_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function storeVolunteerToken(token: string): void {
  try {
    localStorage.setItem(VOLUNTEER_TOKEN_KEY, token);
  } catch {
    // Storage unavailable; the token still works for this visit.
  }
}

export function clearVolunteerToken(): void {
  try {
    localStorage.removeItem(VOLUNTEER_TOKEN_KEY);
  } catch {
    // Nothing to clear.
  }
}

async function callVolunteerFunction<T>(fn: string, token: string, deviceId: string): Promise<T> {
  const response = await fetch(`${FUNCTIONS_URL}/${fn}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': ANON_KEY,
      'Authorization': `Bearer ${ANON_KEY}`,
    },
    body: JSON.stringify({ token, device_id: deviceId }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const code = typeof payload?.error === 'string' ? payload.error : 'session_invalid';
    throw new Error(code);
  }
  return payload as T;
}

export function openVolunteerDashboard(token: string, deviceId: string): Promise<VolunteerSummary> {
  return callVolunteerFunction<VolunteerSummary>('volunteer-open', token, deviceId);
}

export function fetchVolunteerSummary(token: string, deviceId: string): Promise<VolunteerSummary> {
  return callVolunteerFunction<VolunteerSummary>('volunteer-summary', token, deviceId);
}
