import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, Building2, Clock, RefreshCw, Users, UserCheck, XCircle } from 'lucide-react';
import { useLanguage, type Language } from '@/lib/language';
import {
  clearVolunteerToken,
  fetchVolunteerSummary,
  getOrCreateDeviceId,
  openVolunteerDashboard,
  readStoredVolunteerToken,
  storeVolunteerToken,
  volunteerErrorText,
  type VolunteerSummary,
} from '@/lib/volunteer-session';

const copy = {
  bn: {
    brand: 'NBN Match Making Event',
    title: 'ভলান্টিয়ার ড্যাশবোর্ড',
    event: 'ইভেন্ট',
    myStall: 'আপনার স্টল',
    noStall: 'স্টল এখনো নির্ধারণ করা হয়নি',
    deviceNote: 'এই লিংকটি এই ডিভাইসে সংরক্ষিত হয়েছে। অন্য ডিভাইস থেকে খুললে অ্যাডমিনের সাহায্য নিন।',
    loading: 'ড্যাশবোর্ড লোড হচ্ছে...',
    refresh: 'রিফ্রেশ',
    activeCandidates: 'অ্যাক্টিভ প্রার্থী',
    sentRequests: 'পাঠানো অনুরোধ',
    acceptedMeetings: 'কনফার্মড মিটিং',
    openStalls: 'খোলা স্টল',
    stallsTitle: 'স্টল',
    stallsEmpty: 'এখনো কোনো স্টল তৈরি হয়নি।',
    volunteersTitle: 'ভলান্টিয়ার অবস্থান',
    volunteersEmpty: 'এখনো কোনো ভলান্টিয়ার নেই।',
    open: 'খোলা',
    closed: 'বন্ধ',
    noVolunteer: 'কোনো ভলান্টিয়ার নেই',
    online: 'লগইন করা',
    offline: 'লগইন করেনি',
    activeTitle: 'অ্যাক্টিভ প্রার্থী কোড',
    activeEmpty: 'এখনো কেউ অনুরোধ পাঠায়নি।',
    contactAdmin: 'সমস্যা হলে অ্যাডমিনের সাথে যোগাযোগ করুন: +8801895663064',
    backHome: 'হোমে ফিরে যান',
  },
  en: {
    brand: 'NBN Match Making Event',
    title: 'Volunteer dashboard',
    event: 'Event',
    myStall: 'Your stall',
    noStall: 'No stall assigned yet',
    deviceNote: 'This link is saved on this device. If you need to use another device, contact the admin.',
    loading: 'Loading dashboard...',
    refresh: 'Refresh',
    activeCandidates: 'Active candidates',
    sentRequests: 'Sent requests',
    acceptedMeetings: 'Confirmed meetings',
    openStalls: 'Open stalls',
    stallsTitle: 'Stalls',
    stallsEmpty: 'No stalls created yet.',
    volunteersTitle: 'Volunteer locations',
    volunteersEmpty: 'No volunteers yet.',
    open: 'Open',
    closed: 'Closed',
    noVolunteer: 'No volunteer',
    online: 'Logged in',
    offline: 'Not logged in',
    activeTitle: 'Active candidate codes',
    activeEmpty: 'No requests sent yet.',
    contactAdmin: 'If you need help, contact the admin: +8801895663064',
    backHome: 'Back to home',
  },
} satisfies Record<Language, Record<string, string>>;

function timeAgo(value: string | null, language: Language): string {
  if (!value) return '';
  const diff = Date.now() - Date.parse(value);
  if (!Number.isFinite(diff) || diff < 0) return '';
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return language === 'bn' ? 'এখন' : 'just now';
  if (minutes < 60) return language === 'bn' ? `${minutes} মিনিট আগে` : `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return language === 'bn' ? `${hours} ঘণ্টা আগে` : `${hours}h ago`;
  return language === 'bn' ? `${Math.floor(hours / 24)} দিন আগে` : `${Math.floor(hours / 24)}d ago`;
}

export default function VolunteerPage() {
  const { language } = useLanguage();
  const text = copy[language];
  const { token: routeToken } = useParams<{ token?: string }>();
  const navigate = useNavigate();
  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const [token, setToken] = useState<string | null>(() => routeToken ?? readStoredVolunteerToken());
  const [data, setData] = useState<VolunteerSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setError('invalid_link');
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);

    openVolunteerDashboard(token, deviceId)
      .then((summary) => {
        if (!active) return;
        storeVolunteerToken(token);
        setData(summary);
        if (routeToken) navigate('/volunteer', { replace: true });
      })
      .catch((err) => {
        if (!active) return;
        const code = err instanceof Error ? err.message : 'session_invalid';
        setError(code);
        if (code === 'device_mismatch' || code === 'invalid_link' || code === 'revoked') {
          clearVolunteerToken();
          setData(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [token, deviceId, navigate, routeToken]);

  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(() => {
      fetchVolunteerSummary(token, deviceId)
        .then((summary) => { setData(summary); setError(null); })
        .catch((err) => {
          const code = err instanceof Error ? err.message : 'session_invalid';
          if (code === 'device_mismatch' || code === 'invalid_link' || code === 'revoked') {
            clearVolunteerToken();
            setData(null);
            setError(code);
          }
        });
    }, 20_000);
    return () => window.clearInterval(timer);
  }, [token, deviceId]);

  const refresh = () => {
    if (!token) return;
    setLoading(true);
    fetchVolunteerSummary(token, deviceId)
      .then((summary) => { setData(summary); setError(null); })
      .catch((err) => setError(err instanceof Error ? err.message : 'session_invalid'))
      .finally(() => setLoading(false));
  };

  const counts = data?.counts;
  const cards = counts ? [
    { label: text.activeCandidates, value: counts.active_candidates, icon: Users },
    { label: text.sentRequests, value: counts.sent_requests, icon: Clock },
    { label: text.acceptedMeetings, value: counts.accepted_meetings, icon: BadgeCheck },
    { label: text.openStalls, value: `${counts.open_stalls}/${counts.total_stalls}`, icon: Building2 },
  ] : [];

  return (
    <div style={{ minHeight: '100vh', background: '#fdf5f7', color: '#270d15', fontFamily: 'system-ui, sans-serif' }}>
      <header style={{ background: '#fff', borderBottom: '1px solid #efd2da', padding: '14px 18px' }}>
        <div style={{ maxWidth: 980, margin: '0 auto', display: 'flex', alignItems: 'center', gap: 12 }}>
          <img src='/images/nbn-logo.jpeg' alt={text.brand} style={{ width: 48, height: 44, objectFit: 'contain' }} />
          <div>
            <strong style={{ display: 'block', color: '#55263b' }}>{text.brand}</strong>
            <span style={{ fontSize: 13, color: '#8a747d' }}>{text.title}</span>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: 980, margin: '0 auto', padding: '20px 18px 48px' }}>
        {loading && !data ? (
          <p role='status' style={{ marginTop: 48, textAlign: 'center', color: '#75616a' }}>{text.loading}</p>
        ) : error && !data ? (
          <section style={{ marginTop: 32, background: '#fff', border: '1px solid #efd2da', borderRadius: 16, padding: '28px 22px', textAlign: 'center' }}>
            <XCircle size={38} color='#b91c1c' style={{ margin: '0 auto' }} aria-hidden='true' />
            <h1 style={{ fontSize: '1.3rem', color: '#55263b', margin: '12px 0 8px' }}>{volunteerErrorText(error)}</h1>
            <p style={{ color: '#75616a' }}>{text.contactAdmin}</p>
            <button type='button' className='button-outline' onClick={() => { clearVolunteerToken(); navigate('/'); }}>{text.backHome}</button>
          </section>
        ) : data ? (
          <>
            <section style={{ display: 'flex', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <div>
                <span style={{ fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#a34b6b', fontWeight: 700 }}>{text.event}</span>
                <h1 style={{ margin: '4px 0', color: '#55263b' }}>{data.event.event_code}</h1>
                <p style={{ margin: 0, color: '#75616a' }}>
                  {data.me.name} · {text.myStall}: <strong>{data.me.stall_name ?? text.noStall}</strong>
                </p>
              </div>
              <button type='button' onClick={refresh} disabled={loading} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 8, border: '1px solid #ddcbd1', background: '#fff', color: '#55263b', cursor: 'pointer' }}>
                <RefreshCw size={15} /> {text.refresh}
              </button>
            </section>

            <p style={{ margin: '8px 0 18px', fontSize: 12, color: '#8a747d' }}>{text.deviceNote}</p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
              {cards.map(({ label, value, icon: Icon }) => (
                <div key={label} style={{ background: '#fff', border: '1px solid #efd2da', borderRadius: 12, padding: '14px 16px' }}>
                  <Icon size={18} color='#a34b6b' aria-hidden='true' />
                  <div style={{ fontSize: 24, fontWeight: 800, color: '#55263b', marginTop: 6 }}>{value}</div>
                  <div style={{ fontSize: 13, color: '#75616a' }}>{label}</div>
                </div>
              ))}
            </div>

            <section style={{ marginTop: 22 }}>
              <h2 style={{ fontSize: '1.05rem', color: '#55263b' }}>{text.stallsTitle}</h2>
              {data.stalls.length === 0 ? <p style={{ color: '#75616a' }}>{text.stallsEmpty}</p> : (
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10 }}>
                  {data.stalls.map((stall) => (
                    <li key={stall.id} style={{ background: '#fff', border: '1px solid #efd2da', borderRadius: 12, padding: '12px 14px', display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                      <div>
                        <strong style={{ color: '#452b36' }}>{stall.name}</strong>
                        <div style={{ fontSize: 13, color: '#75616a', marginTop: 2 }}>
                          {stall.volunteers.length > 0 ? stall.volunteers.join(', ') : text.noVolunteer}
                        </div>
                      </div>
                      <span style={{
                        alignSelf: 'center', fontSize: 12, fontWeight: 700, padding: '4px 10px', borderRadius: 999,
                        background: stall.is_open ? '#e7f4ea' : '#fbeaf0',
                        color: stall.is_open ? '#1f8a5b' : '#a34b6b',
                      }}>
                        {stall.is_open ? text.open : text.closed}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section style={{ marginTop: 22 }}>
              <h2 style={{ fontSize: '1.05rem', color: '#55263b' }}>{text.volunteersTitle}</h2>
              {data.volunteers.length === 0 ? <p style={{ color: '#75616a' }}>{text.volunteersEmpty}</p> : (
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
                  {data.volunteers.map((volunteer) => (
                    <li key={`${volunteer.name}-${volunteer.stall_name ?? 'none'}`} style={{ background: '#fff', border: '1px solid #efd2da', borderRadius: 10, padding: '10px 14px', display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: '#452b36' }}>
                        <UserCheck size={15} /> {volunteer.name}
                        <span style={{ color: '#8a747d', fontSize: 13 }}>· {volunteer.stall_name ?? text.noStall}</span>
                      </span>
                      <span style={{ fontSize: 12, color: volunteer.claimed ? '#1f8a5b' : '#8a747d' }}>
                        {volunteer.claimed ? `${text.online}${volunteer.last_seen_at ? ` · ${timeAgo(volunteer.last_seen_at, language)}` : ''}` : text.offline}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section style={{ marginTop: 22 }}>
              <h2 style={{ fontSize: '1.05rem', color: '#55263b' }}>{text.activeTitle}</h2>
              {data.active_candidates.length === 0 ? <p style={{ color: '#75616a' }}>{text.activeEmpty}</p> : (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {data.active_candidates.map((code) => (
                    <span key={code} style={{ background: '#fff', border: '1px solid #efd2da', borderRadius: 999, padding: '5px 12px', fontSize: 13, color: '#55263b', fontWeight: 600 }}>{code}</span>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
