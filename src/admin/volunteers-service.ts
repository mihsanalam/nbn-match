import { supabase } from '@/lib/supabase';

export type StallRow = {
  id: string;
  event_id: string;
  name: string;
  is_open: boolean;
  sort_order: number;
  created_at: string;
};

export type VolunteerAdminRow = {
  id: string;
  event_id: string;
  name: string;
  phone: string | null;
  stall_id: string | null;
  claimed_at: string | null;
  device_hash: string | null;
  last_seen_at: string | null;
  revoked_at: string | null;
  created_at: string;
  event_stalls: { name: string } | { name: string }[] | null;
};

export async function listStalls(eventId: string): Promise<StallRow[]> {
  const { data, error } = await supabase
    .from('event_stalls')
    .select('id, event_id, name, is_open, sort_order, created_at')
    .eq('event_id', eventId)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as StallRow[];
}

export async function createStall(eventId: string, name: string): Promise<StallRow> {
  const { data, error } = await supabase
    .from('event_stalls')
    .insert({ event_id: eventId, name: name.trim() })
    .select('id, event_id, name, is_open, sort_order, created_at')
    .single();
  if (error) throw error;
  return data as StallRow;
}

export async function setStallOpen(stallId: string, isOpen: boolean): Promise<void> {
  const { error } = await supabase.from('event_stalls').update({ is_open: isOpen }).eq('id', stallId);
  if (error) throw error;
}

export async function renameStall(stallId: string, name: string): Promise<void> {
  const { error } = await supabase.from('event_stalls').update({ name: name.trim() }).eq('id', stallId);
  if (error) throw error;
}

export async function deleteStall(stallId: string): Promise<void> {
  const { error } = await supabase.from('event_stalls').delete().eq('id', stallId);
  if (error) throw error;
}

export async function listVolunteers(eventId: string): Promise<VolunteerAdminRow[]> {
  const { data, error } = await supabase
    .from('event_volunteers')
    .select('id, event_id, name, phone, stall_id, claimed_at, device_hash, last_seen_at, revoked_at, created_at, event_stalls(name)')
    .eq('event_id', eventId)
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as VolunteerAdminRow[];
}

export async function createVolunteer(input: {
  eventId: string;
  name: string;
  phone: string | null;
  stallId: string | null;
}): Promise<{ id: string; token: string }> {
  const { data, error } = await supabase.rpc('admin_create_volunteer', {
    p_event_id: input.eventId,
    p_name: input.name,
    p_phone: input.phone,
    p_stall_id: input.stallId,
  });
  if (error) throw error;
  return data as { id: string; token: string };
}

export async function updateVolunteer(input: {
  id: string;
  name: string;
  phone: string | null;
  stallId: string | null;
}): Promise<void> {
  const { error } = await supabase.rpc('admin_update_volunteer', {
    p_id: input.id,
    p_name: input.name,
    p_phone: input.phone,
    p_stall_id: input.stallId,
  });
  if (error) throw error;
}

export async function regenerateVolunteerLink(id: string): Promise<string> {
  const { data, error } = await supabase.rpc('admin_regenerate_volunteer_link', { p_id: id });
  if (error) throw error;
  return data as string;
}

export async function resetVolunteerDevice(id: string): Promise<void> {
  const { error } = await supabase.rpc('admin_reset_volunteer_device', { p_id: id });
  if (error) throw error;
}

export async function deleteVolunteer(id: string): Promise<void> {
  const { error } = await supabase.rpc('admin_delete_volunteer', { p_id: id });
  if (error) throw error;
}

export function volunteerLink(token: string): string {
  return `${window.location.origin}/volunteer/${token}`;
}
