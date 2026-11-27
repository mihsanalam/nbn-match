import { useState } from 'react';
import { Link } from 'react-router-dom';
import { User, Mail, Phone, MapPin } from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { useLanguage, type Language } from '@/lib/language';

type AddMemberValues = {
  registrationType: 'representative' | 'additional';
  age: string;
  relationship: string;
  address: string;
  phone: string;
  email: string;
};

const copy = {
  bn: {
    brand: 'NBN Match Making Event',
    title: 'সদস্যের বিবরণ যোগ করুন',
    intro: 'অতিরিক্ত সদস্যের তথ্য পূরণ করুন।',
    registeringAs: 'তিনি কে হিসেবে নিবন্ধন করছেন?',
    representative: 'প্রতিনিধি',
    representativeSub: '(শুধুমাত্র বিদেশগামীদের জন্য)',
    representativeNote: '(মৌলিক ফি 중에 অন্তর্ভুক্ত)',
    additionalMember: 'অতিরিক্ত সদস্য',
    additionalMemberSub: '(অতিরিক্ত ফি প্রয়োগ হয়)',
    ageLabel: 'বয়স',
    agePlaceholder: 'যেমন: ৫০',
    ageNote: '৫০-এর বেশি বয়স হতে হবে পরিবারের সদস্যের জন্য। (প্রতিনিধির জন্য প্রযোজ্য নয়।)',
    relationshipLabel: 'সম্পর্ক',
    relationshipPlaceholder: 'যেমন: ভাই, বোন',
    addressLabel: 'বর্তমান ঠিকানা',
    addressPlaceholder: 'বাড়ি, রাস্তা, এলাকা, শহর',
    phoneLabel: 'ফোন নম্বর',
    phonePlaceholder: '+৮৮০ ১XXX-XXXXXXX',
    emailLabel: 'ইমেইল ঠিকানা',
    emailPlaceholder: 'উদাহরণ@example.com',
    requiredError: 'এই তথ্যটি পূরণ করা আবশ্যক।',
    emailError: 'একটি সঠিক ইমেইল ঠিকানা লিখুন।',
    private: 'প্রাইভেট',
    back: 'ফর্মে ফিরে যান',
    submit: 'জমা দিন',
    submitting: 'জমা হচ্ছে...',
    titleSuffix: 'সদস্যের বিবরণ',
  },
  en: {
    brand: 'NBN Match Making Event',
    title: 'Add Member Details',
    intro: 'Fill in the additional member details.',
    registeringAs: 'HE / SHE IS REGISTERING AS',
    representative: 'Representative',
    representativeSub: '(ONLY FOR OVERSEAS)',
    representativeNote: '(Included in base fee)',
    additionalMember: 'Additional Member',
    additionalMemberSub: '(Additional fee applies)',
    ageLabel: 'AGE',
    agePlaceholder: 'e.g. 50',
    ageNote: 'Age must be over 50 for non-parent members. (Not applicable for Representative).',
    relationshipLabel: 'RELATIONSHIP',
    relationshipPlaceholder: 'e.g. Brother, Sister',
    addressLabel: 'PRESENT ADDRESS',
    addressPlaceholder: 'House, Road, Area, City',
    phoneLabel: 'PHONE NUMBER',
    phonePlaceholder: '+880 1XXX-XXXXXXX',
    emailLabel: 'EMAIL ADDRESS',
    emailPlaceholder: 'example@email.com',
    requiredError: 'This field is required.',
    emailError: 'Enter a valid email address.',
    private: 'PRIVATE',
    back: 'Back to form',
    submit: 'Submit',
    submitting: 'Submitting...',
    titleSuffix: 'Add Member Details',
  },
} satisfies Record<Language, Record<string, string>>;

function PrivateBadge({ language }: { language: Language }) {
  const t = copy[language];
  return <span className="field-badge">{t.private}</span>;
}

function borderColor(err: boolean): string {
  return err ? '#dc2626' : '#ddcbd1';
}

export default function AddMemberDetailsPage() {
  const { language } = useLanguage();
  const text = copy[language];
  const [registrationType, setRegistrationType] = useState<'representative' | 'additional'>('representative');
  const [values, setValues] = useState<AddMemberValues>({
    registrationType: 'representative',
    age: '',
    relationship: '',
    address: '',
    phone: '',
    email: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const repSelected = registrationType === 'representative';
  const repButtonStyle = {
    border: '2px solid ' + (repSelected ? '#a82450' : '#ddcbd1'),
    background: repSelected ? '#fffaf7' : '#fffdfa',
    color: repSelected ? '#a82450' : '#452b36',
    borderRadius: 12,
    padding: 20,
    cursor: 'pointer' as const,
    fontWeight: 600,
    fontSize: '1.05rem',
    transition: 'all .2s ease',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 6,
    alignItems: 'flex-start' as const,
  };
  const addSelected = registrationType === 'additional';
  const addButtonStyle = {
    border: '2px solid ' + (addSelected ? '#a82450' : '#ddcbd1'),
    background: addSelected ? '#fffaf7' : '#fffdfa',
    color: addSelected ? '#a82450' : '#452b36',
    borderRadius: 12,
    padding: 20,
    cursor: 'pointer' as const,
    fontWeight: 600,
    fontSize: '1.05rem',
    transition: 'all .2s ease',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 6,
    alignItems: 'flex-start' as const,
  };

  const update = (name: keyof AddMemberValues, value: string) => {
    setValues(old => ({ ...old, [name]: value }));
    setErrors(old => { const next = { ...old }; delete next[name]; return next; });
  };

  const validate = () => {
    const next: Record<string, string> = {};
    if (!values.age.trim()) next.age = text.requiredError;
    if (!values.relationship.trim()) next.relationship = text.requiredError;
    if (!values.address.trim()) next.address = text.requiredError;
    if (!values.phone.trim()) next.phone = text.requiredError;
    if (!values.email.trim()) next.email = text.requiredError;
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email)) next.email = text.emailError;
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setTimeout(() => {
      setSubmitting(false);
      alert('সদস্যের বিবরণ জমা হয়েছে।');
    }, 800);
  };

  const ageBorder = borderColor(!!errors.age);
  const relBorder = borderColor(!!errors.relationship);
  const addrBorder = borderColor(!!errors.address);
  const phoneBorder = borderColor(!!errors.phone);
  const emailBorder = borderColor(!!errors.email);

  const inputStyle = (bc: string) => ({
    width: '100%',
    border: '1px solid ' + bc,
    borderRadius: 9,
    padding: '12px 13px',
    background: '#fffdfa',
    color: '#452b36',
    minHeight: 46,
  });

  const errorSpan = (msg: string | undefined) =>
    msg ? <span style={{ fontSize: '0.8rem', color: '#a52246', marginTop: 4 }}>{msg}</span> : null;

  return (
    <div className="form-page">
      <div className="form-top">
        <div className="container-wide">
          <span className="eyebrow">{text.brand}</span>
          <h1 style={{ fontSize: 'clamp(2rem,4vw,3rem)', color: '#55263b', margin: '8px 0' }}>{text.title}</h1>
          <p style={{ color: '#75616a', margin: 0 }}>{text.intro}</p>
        </div>
      </div>
      <div className="container-wide form-layout">
        <main className="form-panel">
          <form onSubmit={handleSubmit} noValidate>
            <div style={{ marginBottom: 28 }}>
              <h3 style={{ color: '#5d3c49', fontWeight: 700, fontSize: '1rem', marginBottom: 14 }}>{text.registeringAs}</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={repSelected}
                  onClick={() => setRegistrationType('representative')}
                  style={repButtonStyle}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <User size={20} />
                    <span>{text.representative}</span>
                  </div>
                  <span style={{ fontSize: '0.78rem', color: '#b2335b', fontWeight: 600 }}>{text.representativeSub}</span>
                  <span style={{ fontSize: '0.8rem', color: '#84747b', marginTop: 4 }}>{text.representativeNote}</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={addSelected}
                  onClick={() => setRegistrationType('additional')}
                  style={addButtonStyle}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <User size={20} />
                    <span>{text.additionalMember}</span>
                  </div>
                  <span style={{ fontSize: '0.78rem', color: '#b2335b', fontWeight: 600 }}>{text.additionalMemberSub}</span>
                </button>
              </div>
            </div>

            <div className="form-grid" style={{ marginBottom: 24 }}>
              <div className="field">
                <label style={{ display: 'block', marginBottom: 4, color: '#5d3c49', fontWeight: 700, fontSize: '0.88rem' }}>{text.ageLabel}</label>
                <input
                  type="number"
                  value={values.age}
                  onChange={e => update('age', e.target.value)}
                  placeholder={text.agePlaceholder}
                  aria-invalid={!!errors.age}
                  style={inputStyle(ageBorder)}
                />
                {errorSpan(errors.age)}
              </div>
              <div className="field">
                <label style={{ display: 'block', marginBottom: 4, color: '#5d3c49', fontWeight: 700, fontSize: '0.88rem' }}>{text.relationshipLabel}</label>
                <input
                  type="text"
                  value={values.relationship}
                  onChange={e => update('relationship', e.target.value)}
                  placeholder={text.relationshipPlaceholder}
                  aria-invalid={!!errors.relationship}
                  style={inputStyle(relBorder)}
                />
                {errorSpan(errors.relationship)}
              </div>
            </div>

            <div style={{ marginTop: 8, marginBottom: 16, padding: 12, background: '#f4f1f7', borderRadius: 9, border: '1px solid #e0d3e0', color: '#75616a', fontSize: '0.85rem', lineHeight: 1.6 }}>
              {text.ageNote}
            </div>

            <div style={{ marginBottom: 24 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <label style={{ display: 'block', margin: 0, color: '#5d3c49', fontWeight: 700, fontSize: '0.88rem' }}>{text.addressLabel}</label>
                <PrivateBadge language={language} />
              </div>
              <input
                type="text"
                value={values.address}
                onChange={e => update('address', e.target.value)}
                placeholder={text.addressPlaceholder}
                aria-invalid={!!errors.address}
                style={inputStyle(addrBorder)}
              />
              {errorSpan(errors.address)}
            </div>

            <div className="form-grid">
              <div className="field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <label style={{ display: 'block', margin: 0, color: '#5d3c49', fontWeight: 700, fontSize: '0.88rem' }}>{text.phoneLabel}</label>
                  <PrivateBadge language={language} />
                </div>
                <input
                  type="tel"
                  value={values.phone}
                  onChange={e => update('phone', e.target.value)}
                  placeholder={text.phonePlaceholder}
                  aria-invalid={!!errors.phone}
                  style={inputStyle(phoneBorder)}
                />
                {errorSpan(errors.phone)}
              </div>
              <div className="field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <label style={{ display: 'block', margin: 0, color: '#5d3c49', fontWeight: 700, fontSize: '0.88rem' }}>{text.emailLabel}</label>
                  <PrivateBadge language={language} />
                </div>
                <input
                  type="email"
                  value={values.email}
                  onChange={e => update('email', e.target.value)}
                  placeholder={text.emailPlaceholder}
                  aria-invalid={!!errors.email}
                  style={inputStyle(emailBorder)}
                />
                {errorSpan(errors.email)}
              </div>
            </div>

            <div className="form-actions" style={{ marginTop: 32 }}>
              <Link to="/register" className="button-outline">
                <span style={{ marginRight: 6 }}>←</span> {text.back}
              </Link>
              <button type="submit" className="button-primary" disabled={submitting}>
                {submitting ? text.submitting : text.submit}
              </button>
            </div>
          </form>
        </main>
      </div>
    </div>
  );
}
