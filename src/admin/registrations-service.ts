import { supabase } from '@/lib/supabase';

export type RegistrationStatus = 'pending' | 'approved' | 'rejected' | 'banned' | 'deleted';

export interface RegistrationRow {
  id: string;
  event_id: string;
  status: RegistrationStatus;
  gender: string | null;
  candidate_code: string | null;
  transaction_id: string | null;
  admin_note: string | null;
  created_at: string;
  deleted_at: string | null;
  photo_path: string | null;
  id_card_path: string | null;
  form_data?: Record<string, unknown>;
  participant_name?: string;
}

export interface ActionResult {
  success: boolean;
  registration?: RegistrationRow;
}

export function friendlyRegError(error: unknown): string {
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : 'Unknown error';
  if (/immutable once/i.test(message)) return 'This registration cannot be changed once processed.';
  if (/candidate_code/i.test(message) && /duplicate|already exists/i.test(message)) {
    return 'This candidate ID number is already used for this event.';
  }
  if (/duplicate key|already exists/i.test(message)) return 'A registration with this transaction ID already exists.';
  return message;
}

export async function listRegistrations(filters?: {
  event_id?: string;
  status?: RegistrationStatus;
  gender?: string;
  category?: string; // 'self' | 'family'
  payment_method?: string;
}): Promise<RegistrationRow[]> {
  let query = supabase.from('registrations').select(
    'id, event_id, status, gender, candidate_code, transaction_id, payment_method, admin_note, created_at, deleted_at, photo_path, id_card_path, form_data'
  );
  if (filters?.event_id) query = query.eq('event_id', filters.event_id);
  if (filters?.status)   query = query.eq('status', filters.status);
  if (filters?.gender)   query = query.eq('gender', filters.gender);
  if (filters?.payment_method) query = query.eq('payment_method', filters.payment_method);
  // category filter: 'self' → registeringFor=self, 'family' → registeringFor=family
  if (filters?.category) query = query.eq('form_data->>registeringFor', filters.category);
  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as RegistrationRow[];
}

export async function getRegistrationCounts(): Promise<{ event_id: string; total: number; approved: number }[]> {
  const { data, error } = await supabase.rpc('event_registration_counts');
  if (error) throw error;
  return (data ?? []) as Array<{ event_id: string; total: number; approved: number }>;
}

/** Generate a 60-second signed URL for a private storage file. */
export async function getSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('registration-files')
    .createSignedUrl(path, 60);
  if (error) throw error;
  return data.signedUrl;
}

// audit_log has columns from both migrations — send all four FK columns.
async function logAudit(regId: string, action: string, reason?: string) {
  const { data: { user } } = await supabase.auth.getUser();
  const uid = user?.id ?? '';
  const { error } = await supabase.from('audit_log').insert({
    reg_id:          regId,
    registration_id: regId,
    admin_user_id:   uid,
    admin_id:        uid,
    action,
    reason: reason || null,
  });
  if (error) throw error;
}

/** Approve — uses the RPC which atomically assigns M-/F- candidate code and logs to audit_log. */
export async function approveRegistration(regId: string, _reason?: string): Promise<ActionResult> {
  const { error } = await supabase.rpc('approve_registration', { p_registration_id: regId });
  if (error) throw error;
  return { success: true };
}

export async function rejectRegistration(regId: string, reason?: string): Promise<ActionResult> {
  const { data, error } = await supabase
    .from('registrations')
    .update({ status: 'rejected', admin_note: reason || null })
    .eq('id', regId)
    .select()
    .single();
  if (error) throw error;
  await logAudit(regId, 'reject', reason);
  return { success: true, registration: data as RegistrationRow };
}

/** Ban — does NOT set deleted_at so the participant slot is NOT freed. */
export async function banRegistration(regId: string, reason?: string): Promise<ActionResult> {
  const { data, error } = await supabase
    .from('registrations')
    .update({ status: 'banned', admin_note: reason || null })
    .eq('id', regId)
    .select()
    .single();
  if (error) throw error;
  await logAudit(regId, 'ban', reason);
  return { success: true, registration: data as RegistrationRow };
}

export interface RegistrationPatch {
  candidate_code?: string | null;
  gender?: string;
  phone?: string | null;
  father_phone?: string | null;
  mother_phone?: string | null;
  guardian_name?: string | null;
  guardian_phone?: string | null;
  guardian_age?: number | null;
  guardian_relation?: string | null;
  transaction_id?: string | null;
  sender_number?: string | null;
  payment_method?: string | null;
  admin_note?: string | null;
  form_data: Record<string, unknown>;
}

/**
 * A4 — save the full candidate record (all form data plus the candidate ID
 * number). Column values are kept in sync with the editable form data so
 * candidate links, filters, and CSV exports stay correct.
 */
export async function updateRegistration(regId: string, patch: RegistrationPatch): Promise<ActionResult> {
  const { data, error } = await supabase
    .from('registrations')
    .update(patch)
    .eq('id', regId)
    .select()
    .single();
  if (error) throw error;
  await logAudit(regId, 'edit', 'Candidate data edited');
  return { success: true, registration: data as RegistrationRow };
}

/** Best-effort removal of a registration's private files from storage. */
async function removeRegistrationFiles(paths: Array<string | null | undefined>): Promise<void> {
  const files = paths.filter((path): path is string => typeof path === 'string' && path.length > 0);
  if (files.length === 0) return;
  try {
    await supabase.storage.from('registration-files').remove(files);
  } catch {
    // The database metadata is still cleared below; an orphaned file can be
    // removed manually later.
  }
}

/**
 * A5 — hard-delete the candidate's information while keeping the audit trail.
 *
 * Clears every personal field (form_data, phone, transaction, guardian and
 * parent phones, photo/ID paths), deletes the uploaded files, nulls the
 * candidate code and marks the row deleted so the participant slot is freed
 * and the same person can register again.
 */
export async function purgeRegistration(regId: string, reason?: string): Promise<ActionResult> {
  const { data: current, error: fetchError } = await supabase
    .from('registrations')
    .select('photo_path, id_card_path, accompanying_nid_path')
    .eq('id', regId)
    .maybeSingle();
  if (fetchError) throw fetchError;

  const files = (current ?? {}) as {
    photo_path?: string | null;
    id_card_path?: string | null;
    accompanying_nid_path?: string | null;
  };
  await removeRegistrationFiles([files.photo_path, files.id_card_path, files.accompanying_nid_path]);

  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('registrations')
    .update({
      status: 'deleted',
      deleted_at: new Date().toISOString(),
      deleted_reason: reason || null,
      deleted_by: user?.id ?? null,
      form_data: {},
      phone: null,
      photo_path: null,
      id_card_path: null,
      accompanying_nid_path: null,
      transaction_id: null,
      sender_number: null,
      payment_method: null,
      guardian_name: null,
      guardian_phone: null,
      guardian_age: null,
      guardian_relation: null,
      guardian_charge: 0,
      father_phone: null,
      mother_phone: null,
      candidate_code: null,
      admin_note: reason || null,
    })
    .eq('id', regId)
    .select()
    .single();
  if (error) throw error;
  await logAudit(regId, 'purge', reason);
  return { success: true, registration: data as RegistrationRow };
}

/** Delete now purges the candidate's data and files. */
export async function deleteRegistration(regId: string, reason?: string): Promise<ActionResult> {
  return purgeRegistration(regId, reason);
}

export async function editRegistrationNote(regId: string, note: string): Promise<ActionResult> {
  const { data, error } = await supabase
    .from('registrations')
    .update({ admin_note: note })
    .eq('id', regId)
    .select()
    .single();
  if (error) throw error;
  return { success: true, registration: data as RegistrationRow };
}
