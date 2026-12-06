import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, MessageCircle, ShieldCheck } from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { useLanguage, type Language } from '@/lib/language';
import { sanitizeTelInput } from '@/lib/field-input';
import {
  buildPrivateDetailsWhatsAppUrl,
  emptyPrivateDetailsRequest,
  PRIVATE_DETAILS_WHATSAPP,
  type PrivateDetailsErrors,
  type PrivateDetailsRequest,
  validatePrivateDetailsRequest,
} from '@/lib/private-details';

const copy = {
  bn: {
    title: 'ব্যক্তিগত তথ্যের অনুরোধ',
    intro: 'আপনি যদি সাম্প্রতিক কোনো NBN ইভেন্টে অংশ নিয়ে থাকেন এবং অন্য প্রার্থীর সাথে অফিসিয়াল মিটিং হয়ে থাকে, তাহলে নিচের ফর্মটি পূরণ করে অনুরোধ পাঠাতে পারেন।',
    criteriaTitle: 'আবেদন গ্রহণযোগ্য হবে যদি',
    criteria: 'Your application will be accepted if you have attended an NBN Event within the last 2 months and had an official meeting with the other candidate.',
    formTitle: 'অনুরোধের তথ্য দিন',
    eventIdNumber: 'Event ID Number',
    yourEventId: 'Your Event ID',
    name: 'আপনার নাম',
    phone: 'আপনার ফোন নম্বর',
    requestedId: 'Requested ID Number',
    eventIdNumberPlaceholder: 'যেমন: 126101',
    yourEventIdPlaceholder: 'আপনার ইভেন্ট আইডি',
    namePlaceholder: 'পূর্ণ নাম',
    phonePlaceholder: '+880 1XXX-XXXXXXX',
    requestedIdPlaceholder: 'যে ব্যক্তির তথ্য চাইছেন তার আইডি',
    submit: 'WhatsApp-এ অনুরোধ পাঠান',
    submitting: 'অনুগ্রহ করে অপেক্ষা করুন...',
    privacyNote: 'এই ফর্মের তথ্য আমাদের ওয়েবসাইটে সংরক্ষণ করা হয় না। এটি সরাসরি WhatsApp খুলবে, যাতে আমাদের টিম যাচাই করে প্রয়োজনে তথ্য শেয়ার করতে পারে।',
    requiredNote: 'সব ঘর পূরণ করুন।',
    successTitle: 'অনুরোধ প্রস্তুত হয়েছে',
    successBody: 'WhatsApp-এ বার্তাটি পাঠানোর পর আমাদের টিম যাচাই করে আপনার সাথে যোগাযোগ করবে। কোনো তথ্য আমাদের ডাটাবেসে রাখা হয়নি।',
    openWhatsApp: 'আবার WhatsApp খুলুন',
    back: 'হোমে ফিরে যান',
    errorIntro: 'অনুগ্রহ করে ঘরগুলো আবার দেখুন।',
  },
  en: {
    title: 'Request private details',
    intro: 'If you attended a recent NBN event and had an official meeting with the other candidate, fill in the form below to send a request.',
    criteriaTitle: 'Applications are accepted if',
    criteria: 'Your application will be accepted if you have attended an NBN Event within the last 2 months and had an official meeting with the other candidate.',
    formTitle: 'Your request details',
    eventIdNumber: 'Event ID Number',
    yourEventId: 'Your Event ID',
    name: 'Your Name',
    phone: 'Your Phone Number',
    requestedId: 'Requested ID Number',
    eventIdNumberPlaceholder: 'e.g. 126101',
    yourEventIdPlaceholder: 'Your event ID',
    namePlaceholder: 'Full name',
    phonePlaceholder: '+880 1XXX-XXXXXXX',
    requestedIdPlaceholder: 'ID of the person you are requesting',
    submit: 'Send request via WhatsApp',
    submitting: 'Please wait...',
    privacyNote: 'This form is not saved on our website. It opens WhatsApp so our team can verify the request and share the details manually.',
    requiredNote: 'All fields are required.',
    successTitle: 'Your request is ready',
    successBody: 'After you send the WhatsApp message, our team will verify it and contact you. Nothing was stored in our database.',
    openWhatsApp: 'Open WhatsApp again',
    back: 'Back to home',
    errorIntro: 'Please check the fields below.',
  },
} satisfies Record<Language, Record<string, string>>;

type FieldName = keyof PrivateDetailsRequest;

const fieldOrder: FieldName[] = ['eventIdNumber', 'yourEventId', 'name', 'phone', 'requestedId'];

const inputStyle = (invalid: boolean) => ({
  width: '100%',
  padding: '10px 12px',
  borderRadius: 8,
  border: `1px solid ${invalid ? '#dc2626' : '#ddcbd1'}`,
  background: '#fff',
  color: '#452b36',
  fontSize: '0.92rem',
  fontFamily: 'inherit',
});

export default function RequestPrivateDetailsPage() {
  const { language } = useLanguage();
  const text = copy[language];
  const [values, setValues] = useState<PrivateDetailsRequest>(emptyPrivateDetailsRequest);
  const [errors, setErrors] = useState<PrivateDetailsErrors>({});
  const [submittedUrl, setSubmittedUrl] = useState<string | null>(null);

  const recipient = (import.meta.env.VITE_PRIVATE_DETAILS_WHATSAPP as string | undefined)
    || PRIVATE_DETAILS_WHATSAPP;

  const update = (field: FieldName, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors = validatePrivateDetailsRequest(values);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const url = buildPrivateDetailsWhatsAppUrl(values, recipient);
    setSubmittedUrl(url);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className='form-page'>
      <SiteHeader />
      <main className='container-wide' style={{ minHeight: '70vh', padding: '40px 20px 64px' }}>
        <section style={{ maxWidth: 720, margin: '0 auto' }}>
          <span className='eyebrow'>NBN Match Making Event</span>
          <h1 style={{ color: '#55263b', margin: '10px 0 8px' }}>{text.title}</h1>
          <p style={{ color: '#75616a', lineHeight: 1.7, marginTop: 0 }}>{text.intro}</p>

          <div style={{ marginTop: 20, padding: '16px 18px', background: '#fff4f7', border: '1px solid #efd2da', borderRadius: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#8d2148', fontWeight: 700 }}>
              <ShieldCheck size={18} aria-hidden='true' />
              {text.criteriaTitle}
            </div>
            <p style={{ margin: '8px 0 0', color: '#5d3c49', lineHeight: 1.6 }}>{text.criteria}</p>
          </div>

          {submittedUrl ? (
            <section style={{ marginTop: 24, background: '#fffdfa', border: '1px solid #e8d9c8', borderRadius: 16, padding: '32px 24px', textAlign: 'center' }}>
              <CheckCircle2 size={40} color='#1f8a5b' style={{ margin: '0 auto' }} aria-hidden='true' />
              <h2 style={{ color: '#55263b', margin: '12px 0 8px' }}>{text.successTitle}</h2>
              <p style={{ color: '#75616a', lineHeight: 1.7, marginTop: 0 }}>{text.successBody}</p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginTop: 20 }}>
                <a className='button-primary' href={submittedUrl} target='_blank' rel='noopener noreferrer' data-testid='link-reopen-private-request'>
                  <MessageCircle size={17} /> {text.openWhatsApp}
                </a>
                <Link className='button-outline' to='/' data-testid='link-private-request-home'>
                  <ArrowLeft size={17} /> {text.back}
                </Link>
              </div>
            </section>
          ) : (
            <form onSubmit={submit} noValidate style={{ marginTop: 24, background: '#fffdfa', border: '1px solid #e8d9c8', borderRadius: 16, padding: '24px 22px' }}>
              <h2 style={{ color: '#55263b', margin: '0 0 4px', fontSize: '1.25rem' }}>{text.formTitle}</h2>
              <p style={{ color: '#8a747d', fontSize: '0.85rem', margin: '0 0 18px' }}>{text.requiredNote}</p>

              <div className='form-grid'>
                {fieldOrder.map((field) => {
                  const label = text[field];
                  const placeholder = (text as Record<string, string>)[`${field}Placeholder`];
                  const invalid = Boolean(errors[field]);
                  return (
                    <div className='field' key={field}>
                      <label htmlFor={`private-${field}`} style={{ display: 'block', marginBottom: 4, color: '#5d3c49', fontWeight: 700, fontSize: '0.88rem' }}>
                        {label}
                      </label>
                      <input
                        id={`private-${field}`}
                        name={field}
                        type={field === 'phone' ? 'tel' : 'text'}
                        inputMode={field === 'phone' ? 'tel' : undefined}
                        autoComplete={field === 'phone' ? 'tel' : field === 'name' ? 'name' : 'off'}
                        value={values[field]}
                        placeholder={placeholder}
                        aria-invalid={invalid}
                        onChange={(event) => update(field, field === 'phone' ? sanitizeTelInput(event.target.value) : event.target.value)}
                        style={inputStyle(invalid)}
                        data-testid={`input-private-${field}`}
                      />
                      {invalid && (
                        <span role='alert' style={{ display: 'block', marginTop: 4, color: '#b91c1c', fontSize: '0.8rem' }}>
                          {errors[field]}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <p style={{ margin: '16px 0 0', padding: 12, background: '#f4f1f7', borderRadius: 9, border: '1px solid #e0d3e0', color: '#6b5961', fontSize: '0.82rem', lineHeight: 1.6 }}>
                {text.privacyNote}
              </p>

              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginTop: 20 }}>
                <button className='button-primary' type='submit' data-testid='button-submit-private-request'>
                  <MessageCircle size={17} /> {text.submit}
                </button>
                <Link className='button-outline' to='/'>
                  <ArrowLeft size={17} /> {text.back}
                </Link>
              </div>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
