import { useCallback, useEffect, useMemo, useState } from 'react';
import { Copy, ExternalLink, Link2, Plus, RefreshCw, RotateCcw, Trash2, Users } from 'lucide-react';
import { buildWhatsAppShareUrl, isPhoneLengthValid, normalizePhoneForStorage } from '@/lib/candidate-phone';
import {
  createStall,
  createVolunteer,
  deleteStall,
  deleteVolunteer,
  listStalls,
  listVolunteers,
  regenerateVolunteerLink,
  renameStall,
  resetVolunteerDevice,
  setStallOpen,
  updateVolunteer,
  volunteerLink,
  type StallRow,
  type VolunteerAdminRow,
} from './volunteers-service';

type Props = {
  eventId: string;
  eventLabel: string;
};

export default function VolunteersPanel({ eventId, eventLabel }: Props) {
  const [stalls, setStalls] = useState<StallRow[]>([]);
  const [volunteers, setVolunteers] = useState<VolunteerAdminRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newStall, setNewStall] = useState('');
  const [form, setForm] = useState({ name: '', phone: '', stallId: '' });
  const [links, setLinks] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [stallRows, volunteerRows] = await Promise.all([
        listStalls(eventId),
        listVolunteers(eventId),
      ]);
      setStalls(stallRows);
      setVolunteers(volunteerRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load volunteers.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    void load();
  }, [load]);

  const stallName = useMemo(() => {
    const map = new Map(stalls.map((stall) => [stall.id, stall.name]));
    return (stallId: string | null) => (stallId ? map.get(stallId) ?? null : null);
  }, [stalls]);

  const addStall = async () => {
    if (!newStall.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await createStall(eventId, newStall);
      setNewStall('');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the stall.');
    } finally {
      setBusy(false);
    }
  };

  const toggleStall = async (stall: StallRow) => {
    setBusy(true);
    try {
      await setStallOpen(stall.id, !stall.is_open);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the stall.');
    } finally {
      setBusy(false);
    }
  };

  const editStall = async (stall: StallRow) => {
    const name = window.prompt('Stall name', stall.name);
    if (!name || name.trim() === stall.name) return;
    setBusy(true);
    try {
      await renameStall(stall.id, name);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not rename the stall.');
    } finally {
      setBusy(false);
    }
  };

  const removeStall = async (stall: StallRow) => {
    if (!window.confirm(`Delete ${stall.name}? Volunteers assigned to it will be unassigned.`)) return;
    setBusy(true);
    try {
      await deleteStall(stall.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the stall.');
    } finally {
      setBusy(false);
    }
  };

  const addVolunteer = async () => {
    if (!form.name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const created = await createVolunteer({
        eventId,
        name: form.name,
        phone: normalizePhoneForStorage(form.phone),
        stallId: form.stallId || null,
      });
      setLinks((current) => ({ ...current, [created.id]: volunteerLink(created.token) }));
      setForm({ name: '', phone: '', stallId: '' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the volunteer.');
    } finally {
      setBusy(false);
    }
  };

  const assignStall = async (volunteer: VolunteerAdminRow, stallId: string) => {
    setBusy(true);
    setError(null);
    try {
      await updateVolunteer({
        id: volunteer.id,
        name: volunteer.name,
        phone: volunteer.phone,
        stallId: stallId || null,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not assign the stall.');
    } finally {
      setBusy(false);
    }
  };

  const newLink = async (volunteer: VolunteerAdminRow) => {
    setBusy(true);
    setError(null);
    try {
      const token = await regenerateVolunteerLink(volunteer.id);
      setLinks((current) => ({ ...current, [volunteer.id]: volunteerLink(token) }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate a new link.');
    } finally {
      setBusy(false);
    }
  };

  const resetDevice = async (volunteer: VolunteerAdminRow) => {
    if (!window.confirm(`Reset the device lock for ${volunteer.name}? Their current link will work on the next device that opens it.`)) return;
    setBusy(true);
    try {
      await resetVolunteerDevice(volunteer.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset the device.');
    } finally {
      setBusy(false);
    }
  };

  const removeVolunteer = async (volunteer: VolunteerAdminRow) => {
    if (!window.confirm(`Delete volunteer ${volunteer.name}?`)) return;
    setBusy(true);
    try {
      await deleteVolunteer(volunteer.id);
      setLinks((current) => {
        const next = { ...current };
        delete next[volunteer.id];
        return next;
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the volunteer.');
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async (id: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(id);
      window.setTimeout(() => setCopied((current) => (current === id ? null : current)), 1500);
    } catch {
      setError('Could not copy the link. Select it manually.');
    }
  };

  const openStalls = stalls.filter((stall) => stall.is_open).length;

  return (
    <section className='space-y-4'>
      <div className='flex flex-wrap items-end justify-between gap-2'>
        <div>
          <h2 className='flex items-center gap-2 text-lg font-semibold tracking-tight'>
            <Users size={18} /> Volunteers and stalls
          </h2>
          <p className='mt-0.5 text-sm text-muted-foreground'>
            Manage stalls and volunteer links for {eventLabel}. The dashboard shows only a small summary: active candidate codes, request/meeting counts, open stalls, and who is at which stall.
          </p>
        </div>
        <button
          type='button'
          onClick={() => void load()}
          disabled={loading || busy}
          className='inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-medium'
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {error ? <p className='rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive'>{error}</p> : null}
      {loading ? <p className='text-sm text-muted-foreground'>Loading volunteers...</p> : null}

      <div className='grid gap-4 lg:grid-cols-2'>
        <div className='rounded-md border border-border bg-card p-3'>
          <h3 className='mb-2 text-sm font-semibold'>Stalls ({openStalls}/{stalls.length} open)</h3>
          <div className='flex gap-2'>
            <input
              value={newStall}
              onChange={(event) => setNewStall(event.target.value)}
              placeholder='Stall name or number'
              className='w-full rounded-md border border-border bg-background px-3 py-2 text-sm'
              onKeyDown={(event) => { if (event.key === 'Enter') void addStall(); }}
            />
            <button
              type='button'
              onClick={() => void addStall()}
              disabled={busy || !newStall.trim()}
              className='inline-flex items-center gap-1 rounded-md border border-border bg-background px-3 py-2 text-sm font-medium disabled:opacity-50'
            >
              <Plus size={15} /> Add
            </button>
          </div>

          <ul className='mt-3 space-y-2'>
            {stalls.map((stall) => (
              <li key={stall.id} className='rounded-md border border-border px-3 py-2 text-sm'>
                <div className='flex flex-wrap items-center justify-between gap-2'>
                  <span className='font-medium'>{stall.name}</span>
                  <span className={`text-xs font-semibold ${stall.is_open ? 'text-emerald-700' : 'text-muted-foreground'}`}>
                    {stall.is_open ? 'Open' : 'Closed'}
                  </span>
                </div>
                <div className='mt-2 flex flex-wrap gap-1.5'>
                  <button type='button' onClick={() => void toggleStall(stall)} disabled={busy} className='rounded border border-border px-2 py-1 text-xs'>
                    {stall.is_open ? 'Close' : 'Open'}
                  </button>
                  <button type='button' onClick={() => void editStall(stall)} disabled={busy} className='rounded border border-border px-2 py-1 text-xs'>Rename</button>
                  <button type='button' onClick={() => void removeStall(stall)} disabled={busy} className='inline-flex items-center gap-1 rounded border border-destructive/40 px-2 py-1 text-xs text-destructive'>
                    <Trash2 size={12} /> Delete
                  </button>
                </div>
              </li>
            ))}
            {stalls.length === 0 && !loading ? <li className='text-sm text-muted-foreground'>No stalls yet.</li> : null}
          </ul>
        </div>

        <div className='rounded-md border border-border bg-card p-3'>
          <h3 className='mb-2 text-sm font-semibold'>Add volunteer</h3>
          <div className='space-y-2'>
            <input
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              placeholder='Volunteer name'
              className='w-full rounded-md border border-border bg-background px-3 py-2 text-sm'
            />
            <input
              value={form.phone}
              onChange={(event) => setForm((current) => ({ ...current, phone: event.target.value }))}
              placeholder='Phone (optional, for WhatsApp share)'
              inputMode='tel'
              className='w-full rounded-md border border-border bg-background px-3 py-2 text-sm'
            />
            <select
              value={form.stallId}
              onChange={(event) => setForm((current) => ({ ...current, stallId: event.target.value }))}
              className='w-full rounded-md border border-border bg-background px-3 py-2 text-sm'
            >
              <option value=''>No stall yet</option>
              {stalls.map((stall) => <option key={stall.id} value={stall.id}>{stall.name}</option>)}
            </select>
            <button
              type='button'
              onClick={() => void addVolunteer()}
              disabled={busy || !form.name.trim()}
              className='inline-flex items-center gap-1 rounded-md border border-border bg-background px-3 py-2 text-sm font-medium disabled:opacity-50'
            >
              <Plus size={15} /> Add volunteer and generate link
            </button>
          </div>
          <p className='mt-2 text-xs text-muted-foreground'>
            The link is shown once. The first device that opens it is locked to that volunteer; use Reset device if they change phones.
          </p>
        </div>
      </div>

      <div className='rounded-md border border-border bg-card p-3'>
        <h3 className='mb-2 text-sm font-semibold'>Volunteers ({volunteers.length})</h3>
        <div className='overflow-x-auto'>
          <table className='w-full text-left text-sm'>
            <thead>
              <tr className='border-b border-border text-xs uppercase tracking-wide text-muted-foreground'>
                <th className='px-2 py-2'>Name</th>
                <th className='px-2 py-2'>Phone</th>
                <th className='px-2 py-2'>Stall</th>
                <th className='px-2 py-2'>Device</th>
                <th className='px-2 py-2'>Link</th>
                <th className='px-2 py-2'>Actions</th>
              </tr>
            </thead>
            <tbody>
              {volunteers.map((volunteer) => {
                const link = links[volunteer.id];
                return (
                  <tr key={volunteer.id} className='border-b border-border/60 align-top'>
                    <td className='px-2 py-2 font-medium'>{volunteer.name}</td>
                    <td className='px-2 py-2'>{volunteer.phone ?? '-'}</td>
                    <td className='px-2 py-2'>
                      <select
                        value={volunteer.stall_id ?? ''}
                        onChange={(event) => void assignStall(volunteer, event.target.value)}
                        disabled={busy}
                        className='rounded-md border border-border bg-background px-2 py-1 text-xs'
                      >
                        <option value=''>No stall</option>
                        {stalls.map((stall) => <option key={stall.id} value={stall.id}>{stall.name}</option>)}
                      </select>
                      <div className='mt-1 text-xs text-muted-foreground'>{stallName(volunteer.stall_id) ?? 'Unassigned'}</div>
                    </td>
                    <td className='px-2 py-2 text-xs'>
                      {volunteer.claimed_at ? (
                        <span className='text-emerald-700'>Locked{volunteer.last_seen_at ? ` · seen ${new Date(volunteer.last_seen_at).toLocaleString()}` : ''}</span>
                      ) : (
                        <span className='text-muted-foreground'>Not opened yet</span>
                      )}
                    </td>
                    <td className='px-2 py-2'>
                      {link ? (
                        <div className='space-y-1'>
                          <input readOnly value={link} className='w-64 rounded border border-border bg-muted/30 px-2 py-1 text-xs' onFocus={(event) => event.currentTarget.select()} />
                          <div className='flex flex-wrap gap-1'>
                            <button type='button' onClick={() => void copyLink(volunteer.id, link)} className='inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs'>
                              <Copy size={12} /> {copied === volunteer.id ? 'Copied' : 'Copy'}
                            </button>
                            <a href={link} target='_blank' rel='noopener noreferrer' className='inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs'>
                              <ExternalLink size={12} /> Open
                            </a>
                            {isPhoneLengthValid(volunteer.phone) ? (
                              <a href={buildWhatsAppShareUrl(volunteer.phone, `Your NBN volunteer dashboard link: ${link}`)} target='_blank' rel='noopener noreferrer' className='inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs'>
                                <Link2 size={12} /> WhatsApp
                              </a>
                            ) : null}
                          </div>
                        </div>
                      ) : (
                        <span className='text-xs text-muted-foreground'>Generate a link to view it.</span>
                      )}
                    </td>
                    <td className='px-2 py-2'>
                      <div className='flex flex-wrap gap-1'>
                        <button type='button' onClick={() => void newLink(volunteer)} disabled={busy} className='inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs'>
                          <RefreshCw size={12} /> New link
                        </button>
                        {volunteer.claimed_at ? (
                          <button type='button' onClick={() => void resetDevice(volunteer)} disabled={busy} className='inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-xs'>
                            <RotateCcw size={12} /> Reset device
                          </button>
                        ) : null}
                        <button type='button' onClick={() => void removeVolunteer(volunteer)} disabled={busy} className='inline-flex items-center gap-1 rounded border border-destructive/40 px-2 py-1 text-xs text-destructive'>
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {volunteers.length === 0 && !loading ? (
                <tr><td colSpan={6} className='px-2 py-3 text-sm text-muted-foreground'>No volunteers yet.</td></tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
