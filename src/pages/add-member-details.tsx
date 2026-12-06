import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { User, FileText } from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { useLanguage, type Language } from '@/lib/language';
import { getOpenEvents } from '@/lib/registration-service';
import { sanitizeTelInput } from '@/lib/field-input';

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
    representativeNote: '(মৌলিক ফির মধ্যে অন্তর্ভুক্ত)',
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
    docsHeading: 'নথি ও যাচাই',
    idCardLabel: 'অতিরিক্ত সদস্যের জাতীয় পরিচয়পত্র',
    idCardRequiredNote: '(অতিরিক্ত সদস্যের জন্য বাধ্যতামূলক)',
    idCardOptionalNote: '(ঐচ্ছিক)',
    idCardRequiredError: 'অতিরিক্ত সদস্যের আইডি কার্ড আপলোড করুন।',
    chooseFile: 'ফাইল নির্বাচন করুন',
    removeFile: 'সরান',
    fileTypeError: 'JPG, PNG বা PDF ফাইল দিন।',
    additionalFeeLabel: 'অতিরিক্ত সদস্য ফি',
    feeNote: 'এই ফি আপনার মোট রেজিস্ট্রেশন ফি-এর সাথে যোগ হবে।',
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
    docsHeading: 'Documents & Verification',
    idCardLabel: "Additional Member's ID Card",
    idCardRequiredNote: '(Required for Additional Member)',
    idCardOptionalNote: '(Optional)',
    idCardRequiredError: "Upload the additional member's ID card.",
    chooseFile: 'Choose file',
    removeFile: 'Remove',
    fileTypeError: 'Please choose a JPG, PNG, or PDF file.',
    additionalFeeLabel: 'Additional member fee',
    feeNote: 'This fee will be added to your total registration fee.',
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
  const [idCardFile, setIdCardFile] = useState<File | null>(null);
  const [additionalFee, setAdditionalFee] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getOpenEvents()
      .then((events) => {
        if (cancelled) return;
        const fee = events.find((e) => e.additional_member_fee > 0)?.additional_member_fee
          ?? events[0]?.additional_member_fee
          ?? 0;
        setAdditionalFee(fee);
      })
      .catch(() => { /* fee is informational; ignore load errors */ });
    return () => { cancelled = true; };
  }, []);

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
    // The additional member's ID card is mandatory only when registering an
    // additional member; for a representative it stays optional.
    if (registrationType === 'additional' && !idCardFile) next.idCard = text.idCardRequiredError;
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
      <div className="container-wide" style={{ padding: '34px 0 70px' }}>
        <main className="form-panel" style={{ maxWidth: 780, margin: '0 auto' }}>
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
              {registrationType === 'additional' && additionalFee > 0 && (
                <p style={{ marginTop: 10, marginBottom: 0, fontSize: '0.85rem', color: '#5d3c49', fontWeight: 600 }}>
                  {text.additionalFeeLabel}: ৳ {additionalFee}
                </p>
              )}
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
                  onChange={e => update('phone', sanitizeTelInput(e.target.value))}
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

            <div style={{ marginTop: 28, paddingTop: 20, borderTop: '1px solid #eadfe4' }}>
              <h3 style={{ color: '#5d3c49', fontWeight: 700, fontSize: '1rem', marginBottom: 12 }}>
                {text.docsHeading}
              </h3>
              <div style={{ padding: 14, border: '1px solid ' + (errors.idCard ? '#dc2626' : '#ddcbd1'), borderRadius: 9, background: '#fffdfa' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <strong style={{ color: '#5d3446', fontSize: '0.9rem' }}>{text.idCardLabel}</strong>
                  <span style={{ fontSize: '0.75rem', fontWeight: 600, color: registrationType === 'additional' ? '#b2335b' : '#84747b' }}>
                    {registrationType === 'additional' ? text.idCardRequiredNote : text.idCardOptionalNote}
                  </span>
                </div>
                {idCardFile ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <FileText size={18} color="#9b3157" />
                    <span style={{ fontSize: '0.88rem', color: '#452b36' }}>{idCardFile.name}</span>
                    <button
                      type="button"
                      onClick={() => setIdCardFile(null)}
                      style={{ marginLeft: 'auto', background: 'none', border: 0, color: '#a52246', cursor: 'pointer', fontSize: '0.85rem', textDecoration: 'underline' }}
                    >
                      {text.removeFile}
                    </button>
                  </div>
                ) : (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 14px', border: '1px solid #ddcbd1', borderRadius: 7, background: '#fff', color: '#452b36', cursor: 'pointer', fontSize: '0.9rem' }}>
                    {text.chooseFile}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,application/pdf"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        if (!f) return;
                        if (!['image/jpeg', 'image/png', 'application/pdf'].includes(f.type)) {
                          alert(text.fileTypeError);
                          return;
                        }
                        setIdCardFile(f);
                        setErrors(old => { const next = { ...old }; delete next.idCard; return next; });
                      }}
                    />
                  </label>
                )}
                {errors.idCard && (
                  <span style={{ display: 'block', marginTop: 6, fontSize: '0.8rem', color: '#a52246' }}>{errors.idCard}</span>
                )}
                {registrationType === 'additional' && additionalFee > 0 && (
                  <p style={{ margin: '10px 0 0', fontSize: '0.85rem', color: '#5d3c49' }}>
                    <strong>{text.additionalFeeLabel}:</strong> ৳ {additionalFee} — {text.feeNote}
                  </p>
                )}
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
