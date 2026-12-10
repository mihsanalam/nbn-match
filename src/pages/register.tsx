import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, AlertCircle, Check, Camera, FileText, Heart, User } from 'lucide-react';
import { SiteHeader } from '@/components/site-header';
import { useLanguage, type Language } from '@/lib/language';
import { isPhoneLengthValid, normalizePhoneForStorage } from '@/lib/candidate-phone';
import { sanitizeFieldValue, sanitizeTelInput } from '@/lib/field-input';
import {
  districtOptionsFor,
  normalizeDivisions,
  optionalAtSubmit,
  registrationLabels,
  registrationSections,
  requiredByStep,
  siblingFields,
  type RegistrationFieldDefinition,
} from '@/lib/registration-copy';
import {
  clearError,
  clearSiblingErrors,
  collectPrivateFieldNames,
  removeSiblingAt,
  serializeSiblings,
  siblingFieldKey,
  validateSiblings,
} from '@/lib/registration-siblings';
import {
  getOpenEvents,
  submitRegistration,
  uploadDocument,
  type OpenEvent,
  type RegistrationInput,
} from '@/lib/registration-service';

type Values = Record<string, string>;

// .jfif files are a JPEG variant — browsers may report them as image/jpeg
// or occasionally as image/pjpeg. Accept both, plus png and pdf.
const ACCEPTED_TYPES = ['image/jpeg', 'image/pjpeg', 'image/png', 'application/pdf'];
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const OPTIONAL_AT_SUBMIT = new Set<string>(optionalAtSubmit);

function wordCount(text: string): number {
  if (!text?.trim()) return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function Field({
  field,
  fieldName,
  idPrefix = '',
  value,
  error,
  onChange,
  language,
}: {
  field: RegistrationFieldDefinition;
  /** Storage key for value state. Defaults to field.name; sibling cards pass `name-index`. */
  fieldName?: string;
  /** Keeps DOM ids and data-testids unique when the same definition renders more than once. */
  idPrefix?: string;
  value: string;
  error?: string;
  onChange: (name: string, value: string) => void;
  language: Language;
}) {
  const text = registrationLabels[language];
  const name = fieldName ?? field.name;
  const id = `field-${idPrefix}${field.name}`;
  return (
    <div className={`field${field.full ? ' full' : ''}`}>
      <label htmlFor={id} style={{ display: 'block', marginBottom: 4 }}>
        {field.label[language]}
        {field.required && <span aria-label={text.requiredAria} />}
        {field.badge && <span className="field-badge" aria-label={field.badge}>{field.badge}</span>}
      </label>
      {field.type === 'textarea' ? (
        <>
          <textarea
            id={id}
            value={value || ''}
            placeholder={field.placeholder?.[language]}
            onChange={e => onChange(name, e.target.value)}
            aria-invalid={!!error || (field.maxWords ? wordCount(value) > field.maxWords : false)}
            aria-describedby={error ? `${id}-error` : undefined}
            data-testid={`input-${idPrefix}${field.name}`}
          />
          {field.maxWords && (
            <div style={{ fontSize: '0.8rem', textAlign: 'right', marginTop: 2, color: wordCount(value) > field.maxWords ? '#c53030' : '#75616a' }}>
              {wordCount(value)}/{field.maxWords} words
            </div>
          )}
        </>
      ) : field.type === 'select' ? (
        <select
          id={id}
          value={value || ''}
          onChange={e => onChange(name, e.target.value)}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          data-testid={`input-${idPrefix}${field.name}`}
        >
          {(field.options || []).map(option => (
            <option key={option.value} value={option.value}>{option.label[language]}</option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type={field.type || 'text'}
          inputMode={field.inputMode ?? (field.type === 'tel' ? 'tel' : undefined)}
          value={value || ''}
          placeholder={field.placeholder?.[language]}
          onChange={e => onChange(name, sanitizeFieldValue(field, e.target.value))}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          data-testid={`input-${idPrefix}${field.name}`}
        />
      )}
      {error && <span id={`${id}-error`} className="field-error" role="alert">{error}</span>}
    </div>
  );
}

/** Creates one object URL per file and revokes it on change/unmount so nothing leaks. */
function useObjectUrl(file: File | null): string | null {
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return url;
}

function LocalPreview({ file }: { file: File }) {
  const url = useObjectUrl(file);
  if (!url) return null;
  return (
    <img
      src={url}
      alt={file.name}
      draggable={false}
      style={{ width: 34, height: 34, objectFit: 'cover', borderRadius: 4 }}
    />
  );
}
function FilePicker({
  label,
  file,
  onChange,
  onRemove,
  language,
  error,
  hint,
}: {
  label: string;
  file: File | null;
  onChange: (file: File | null) => void;
  onRemove: () => void;
  language: Language;
  error?: string;
  hint?: string;
}) {
  const text = registrationLabels[language];
  return (
    <div style={{ marginTop: 12, padding: 12, border: '1px solid #ddcbd1', borderRadius: 9, background: '#fffdfa' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <FileText size={18} color="#9b3157" />
        <strong style={{ color: '#5d3446' }}>{label}</strong>
      </div>
      {hint && <p style={{ margin: '0 0 8px', fontSize: '0.8rem', color: '#75616a', lineHeight: 1.45 }}>{hint}</p>}
      {file ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {file.type.startsWith('image/') ? <LocalPreview file={file} /> : <FileText size={18} />}
          <span style={{ fontSize: '0.88rem', color: '#452b36' }}>{file.name}</span>
          <span style={{ fontSize: '0.8rem', color: '#806f76' }}>{(file.size / 1024 / 1024).toFixed(1)} MB</span>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`${text.removeFile}: ${file.name}`}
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
            accept=".jpg,.jpeg,.jfif,.png,.pdf,image/jpeg,image/pjpeg,image/png,application/pdf"
            onChange={e => {
              const f = e.target.files?.[0] ?? null;
              if (!f) return;
              if (!ACCEPTED_TYPES.includes(f.type)) {
                alert(text.fileTypeError);
                return;
              }
              if (f.size > MAX_FILE_SIZE) {
                alert(text.fileSizeError);
                return;
              }
              onChange(f);
            }}
            style={{ display: 'none' }}
          />
        </label>
      )}
      {error && <span className="field-error" role="alert" style={{ display: 'block', marginTop: 6 }}>{error}</span>}
    </div>
  );
}

/** Parse "18-40" or "30-50" or "40-60+" → { min, max } where max=Infinity for "+" */
function parseAgeRange(range: string): { min: number; max: number } | null {
  if (!range) return null;
  const trimmed = range.trim();
  // Normalize various dash characters to a single hyphen
  const normalized = trimmed.replace(/[–—−]/g, '-');
  const match = normalized.match(/^(\d+)\s*-\s*(\d+)(\+?)$/);
  if (!match) return null;
  const min = parseInt(match[1], 10);
  const max = match[3] === '+' ? Infinity : parseInt(match[2], 10);
  return { min, max };
}

/** Calculate age in years from a YYYY-MM-DD string */
function calcAge(birthDate: string): number | null {
  if (!birthDate) return null;
  const dob = new Date(birthDate);
  if (isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age;
}

function RegistrationForm() {
  const { language } = useLanguage();
  const text = registrationLabels[language];
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Values>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [idCardFile, setIdCardFile] = useState<File | null>(null);
  const [accompanyingNidFile, setAccompanyingNidFile] = useState<File | null>(null);
  const [siblings, setSiblings] = useState<Record<string, string>[]>([]);
  const [consent, setConsent] = useState(false);
  const [memberRole, setMemberRole] = useState<'representative' | 'additional' | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [senderNumber, setSenderNumber] = useState('');
  const [events, setEvents] = useState<OpenEvent[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<OpenEvent | null>(null);
  const [eventError, setEventError] = useState<string | null>(null);
  const [loadingEvent, setLoadingEvent] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'error' | 'success' } | null>(null);
  const section = registrationSections[step];
  const additionalFeeApplies = memberRole === 'additional';
  const eventDivisions = normalizeDivisions(selectedEvent?.area);
  const isBank = paymentMethod === 'dbbl';
  const hasDiscount = !!selectedEvent && selectedEvent.price > 0 && selectedEvent.discount_price > 0 && selectedEvent.discount_price < selectedEvent.price;
  const discountPercent = hasDiscount && selectedEvent
    ? Math.round((1 - selectedEvent.discount_price / selectedEvent.price) * 100)
    : 0;

  const update = (name: string, value: string) => {
    setValues(old => {
      const next = { ...old, [name]: value };
      if (name === 'city') next.district = '';
      if (name === 'presentDivision') next.presentDistrict = '';
      if (name === 'videoCallOverseas' && value !== 'yes') next.overseasCountry = '';
      return next;
    });
    setErrors(old => {
      const next = clearError(old, name);
      return name === 'videoCallOverseas' ? clearError(next, 'overseasCountry') : next;
    });
  };

  const updateSibling = (index: number, name: string, value: string) => {
    setSiblings(old => {
      const next = [...old];
      next[index] = { ...next[index], [name]: value };
      return next;
    });
    setErrors(old => clearError(old, siblingFieldKey(name, index)));
  };

  const addSibling = () => setSiblings(old => [...old, {}]);
  const removeSibling = (index: number) => {
    setSiblings(old => removeSiblingAt(old, index));
    // Removing a card shifts the remaining cards down, so the index-based
    // error keys no longer point at the right card. Drop them and let the
    // next validation run rebuild them.
    setErrors(clearSiblingErrors);
  };

  useEffect(() => {
    let cancelled = false;
    async function loadEvents() {
      try {
        const evs = await getOpenEvents();
        if (!cancelled) {
          setEvents(evs);
          // Auto-select the first event that still has capacity (or the first
          // event if all are full/unlimited so the user can still see the form).
          const first = evs.find(
            e => e.men_remaining === null || e.women_remaining === null || e.men_remaining! > 0 || e.women_remaining! > 0
          );
          setSelectedEvent(first ?? evs[0] ?? null);
        }
      } catch (err) {
        if (!cancelled) {
          setEventError(err instanceof Error && err.message ? err.message : text.eventLoadError);
        }
      } finally {
        if (!cancelled) setLoadingEvent(false);
      }
    }
    loadEvents();
    return () => { cancelled = true; };
    // Fetched once for the lifetime of the form; `text` only supplies a fallback string.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.title = `${text.titleSuffix} | NBN Match Making Event`;
  }, [text.titleSuffix]);

  type FirstError = { name: string; message: string } | null;

  const validate = (checkAll = false): { valid: boolean; firstError: FirstError } => {
    const next: Record<string, string> = {};
    let firstError: FirstError = null;

    const setFieldError = (name: string, message: string) => {
      next[name] = message;
      if (!firstError) firstError = { name, message };
    };

    // Step navigation: only critical fields block moving forward
    (requiredByStep[step] || []).forEach(name => {
      if (!values[name]?.trim()) setFieldError(name, text.requiredError);
    });

    if (checkAll) {
      // Full validation on submit: every field is required except the C5
      // exemptions (Add Member section, additional-member ID card, present
      // address, women's hijab/niqab, and conditionally-hidden health box).
      for (const section of registrationSections) {
        for (const field of section.fields) {
          if (OPTIONAL_AT_SUBMIT.has(field.name)) continue;
          const val = values[field.name];
          if (!val?.trim()) setFieldError(field.name, text.requiredError);
        }
      }
      // Add Member Details: a role and a relationship are always required.
      if (!memberRole) setFieldError('memberRole', text.memberRoleRequired);
      if (!values.memberRelation?.trim()) setFieldError('memberRelation', text.memberForError);
      // Hijab/niqab is required for women
      if (values.gender === 'woman' && !values.wearNiqabHijab?.trim()) {
        setFieldError('wearNiqabHijab', text.requiredError);
      }
    }

    if (step === 0 && values.phone && !isPhoneLengthValid(values.phone)) setFieldError('phone', text.phoneError);
    if (step === 0 && values.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email)) setFieldError('email', text.emailError);

    if ((step === 0 || checkAll) && values.birthDate && selectedEvent?.age_range) {
      const range = parseAgeRange(selectedEvent.age_range);
      const age = calcAge(values.birthDate);
      if (range && age !== null && (age < range.min || age > range.max)) {
        setFieldError('birthDate', text.ageRangeError);
      }
    }

    if ((step === 2 || checkAll) && values.videoCallOverseas === 'yes' && !values.overseasCountry?.trim()) {
      setFieldError('overseasCountry', text.requiredError);
    }

    // C6: an event may target one or more divisions. Candidates can apply only
    // when their home division is one of the divisions selected by the admin.
    if ((step === 0 || checkAll) && eventDivisions.length && values.city && !eventDivisions.includes(values.city)) {
      setFieldError('city', text.areaMismatch.replace('{area}', selectedEvent?.area ?? ''));
    }

    if (step === 1) {
      // A half-filled sibling entry is an error; a completely empty one is just an unused card.
      const sibErr = validateSiblings(siblings, text.requiredError);
      Object.assign(next, sibErr);
      if (!firstError) {
        const sibKey = Object.keys(sibErr)[0];
        if (sibKey) firstError = { name: sibKey, message: sibErr[sibKey] };
      }
    }
    if (step === 3 && values.aboutSelf && wordCount(values.aboutSelf) > 100) {
      setFieldError('aboutSelf', text.aboutSelfTooLongError);
    }
    if (step === 4) {
      if (!memberRole) setFieldError('memberRole', text.memberRoleRequired);
      if (!values.memberRelation?.trim()) setFieldError('memberRelation', text.memberForError);
    }
    setErrors(next);
    return { valid: Object.keys(next).length === 0, firstError };
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const showErrorToast = (firstError: { name: string; message: string }) => {
    setToast({ message: firstError.message, type: 'error' });
    setTimeout(() => {
      const el = document.getElementById(`field-${firstError.name}`);
      if (el) {
        (el as HTMLElement).focus?.();
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
  };

  const nextStep = () => {
    const result = validate();
    if (!result.valid && result.firstError) {
      showErrorToast(result.firstError);
      return;
    }
    setStep(Math.min(step + 1, registrationSections.length - 1));
    setSubmitError(null);
    setToast(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const submit = async () => {
    const submitResult = validate(true);
    if (!submitResult.valid && submitResult.firstError) {
      showErrorToast(submitResult.firstError);
      return;
    }
    if (!selectedEvent) {
      setSubmitError(text.registrationClosedError);
      return;
    }
    if (values.gender === 'man' && selectedEvent.men_remaining === 0) {
      setSubmitError(text.menCapacityError);
      return;
    }
    if (values.gender === 'woman' && selectedEvent.women_remaining === 0) {
      setSubmitError(text.womenCapacityError);
      return;
    }
    if (!values.gender) {
      setErrors((previous) => ({ ...previous, gender: text.requiredError }));
      setStep(0);
      setSubmitError(null);
      return;
    }

    const paymentErrors: Record<string, string> = {};
    if (paymentMethod !== 'bkash' && paymentMethod !== 'nagad' && paymentMethod !== 'dbbl') paymentErrors.paymentMethod = text.paymentMethodError;
    if (!transactionId.trim()) paymentErrors.transactionId = text.transactionIdError;
    if (!senderNumber.trim()) paymentErrors.senderNumber = text.senderNumberError;
    if (!consent) paymentErrors.consent = text.consentError;
    if (!photoFile) paymentErrors.photoRequired = text.requiredError;
    // ID card is mandatory only for an additional family member; optional for a representative
    if (additionalFeeApplies && !idCardFile) paymentErrors.idCardRequired = text.requiredError;
    if (!accompanyingNidFile) paymentErrors.accompanyingNidRequired = text.requiredError;
    if (Object.keys(paymentErrors).length > 0) {
      setErrors(old => ({ ...old, ...paymentErrors }));
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const photoPath = await uploadDocument(photoFile!);
      const idCardPath = idCardFile ? await uploadDocument(idCardFile) : null;
      const accompanyingNidPath = await uploadDocument(accompanyingNidFile!);

      const input: RegistrationInput = {
        event_id: selectedEvent.id,
        gender: values.gender,
        private_fields: collectPrivateFieldNames(siblings.length),
        phone: normalizePhoneForStorage(values.phone),
        photo_path: photoPath,
        id_card_path: idCardPath,
        accompanying_nid_path: accompanyingNidPath,
        payment_method: paymentMethod,
        transaction_id: transactionId.trim(),
        sender_number: senderNumber.trim(),
        guardian_name: values.guardianName || null,
        guardian_phone: values.guardianPhone || null,
        guardian_age: values.guardianAge ? Number(values.guardianAge) : null,
        guardian_relation: values.guardianRelation || null,
        guardian_charge:
          (values.videoCallOverseas === 'yes' ? selectedEvent?.overseas_fee ?? 0 : 0) +
          (additionalFeeApplies ? selectedEvent?.additional_member_fee ?? 0 : 0),
        father_phone: values.fatherPhone || null,
        mother_phone: values.motherPhone || null,
        form_data: {
          ...values,
          memberRole,
          // Siblings are stored under their bare field names so the admin
          // panel can read them with the regular field definitions.
          siblings: serializeSiblings(siblings),
          photo: photoFile?.name ?? null,
          idCard: idCardFile?.name ?? null,
          accompanyingNid: accompanyingNidFile?.name ?? null,
          paymentMethod,
          transactionId: transactionId.trim(),
          senderNumber: senderNumber.trim(),
        },
      };

      await submitRegistration(input);
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : '';
      const friendly = message.includes('not open')
        ? text.eventClosedError
        : message.includes('maximum number of male participants')
        ? text.menCapacityError
        : message.includes('maximum number of female participants')
        ? text.womenCapacityError
        : message.includes('maximum')
        ? text.eventFullError
        : message.includes('23505') || (err as { code?: string })?.code === '23505'
        ? text.duplicateTransactionError
        : text.submitFailedError;
      setSubmitError(friendly);
      setSubmitting(false);
    }
  };
  if (submitted) {
    return (
      <div className="form-page">
        <div className="form-top">
          <div className="container-wide">
            <span className="eyebrow">{text.brand}</span>
            <h1 style={{ fontSize: 'clamp(2rem,4vw,3rem)', color: '#55263b', margin: '8px 0' }}>
              {text.submittedTitle}
            </h1>
          </div>
        </div>
        <div className="container-wide form-layout" style={{ minHeight: '60vh', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
          <div style={{ textAlign: 'center', maxWidth: 500, padding: 40 }}>
            <Check size={48} color="#2e7d5b" style={{ marginBottom: 20 }} />
            <h2 style={{ color: '#55263b', marginBottom: 12 }}>{text.submittedHeading}</h2>
            <p style={{ color: '#75616a', lineHeight: 1.6, marginBottom: 24 }}>{text.submittedBody}</p>
            <Link to="/" className="button-outline" data-testid="link-registration-complete-home">{text.home}</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="form-page">
      {toast && (
        <div
          style={{
            position: 'fixed',
            top: 16,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 50,
            padding: '12px 20px',
            borderRadius: 10,
            background: toast.type === 'error' ? '#fdecea' : '#e7f4ea',
            color: toast.type === 'error' ? '#a52246' : '#2e7d5b',
            border: toast.type === 'error' ? '1px solid #f5c6cb' : '1px solid #b9e4c8',
            boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            fontSize: '0.95rem',
            fontWeight: 600,
            textAlign: 'center',
            minWidth: 300,
          }}
          role="alert"
        >
          {toast.message}
        </div>
      )}
      <div className="form-top">
        <div className="container-wide">
          <span className="eyebrow">{text.brand}</span>
          <h1 style={{ fontSize: 'clamp(2rem,4vw,3rem)', color: '#55263b', margin: '8px 0' }}>{text.title}</h1>
          <p style={{ color: '#75616a', margin: 0 }}>{text.intro}</p>
          {loadingEvent ? (
            <p
              style={{ marginTop: 16, padding: 14, background: '#f4f1f7', borderRadius: 9, border: '1px solid #e0d3e0', color: '#75616a', fontSize: '0.9rem' }}
              role="status"
            >
              {text.loadingEvent}
            </p>
          ) : eventError ? (
            <p
              style={{ marginTop: 16, padding: 14, background: '#f4f1f7', borderRadius: 9, border: '1px solid #e0d3e0', color: '#75616a', fontSize: '0.9rem' }}
              role="status"
            >
              {eventError}
            </p>
          ) : events.length === 0 ? (
            <p
              style={{ marginTop: 16, padding: 14, background: '#f4f1f7', borderRadius: 9, border: '1px solid #e0d3e0', color: '#75616a', fontSize: '0.9rem' }}
              role="status"
              data-testid="status-no-open-event"
            >
              {text.noOpenEvent}
            </p>
          ) : selectedEvent ? (
            <>
              {events.length > 1 && (
                <div style={{ marginTop: 12, marginBottom: 8 }}>
                  <label style={{ display: 'block', marginBottom: 6, fontSize: '0.9rem', color: '#452b36' }}>{text.eventSelectLabel}</label>
                  <select
                    value={selectedEvent?.id ?? ''}
                    onChange={e => {
                      const picked = events.find(ev => ev.id === e.target.value);
                      setSelectedEvent(picked ?? null);
                    }}
                    style={{
                      width: '100%', padding: '8px 12px', borderRadius: 7, border: '1px solid #ddcbd1',
                      background: '#fff', color: '#452b36', fontSize: '0.95rem',
                    }}
                  >
                    {events.map(ev => {
                      const full = ev.men_remaining === 0 || ev.women_remaining === 0;
                      return (
                        <option key={ev.id} value={ev.id} disabled={full}>
                          {ev.event_code} · {ev.date} {full ? ' ' + text.eventFull : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
              <div style={{ marginTop: 16, padding: 14, background: '#fffaf7', borderRadius: 9, border: '1px solid #e8d9c8' }}>
                <strong style={{ color: '#5d3446' }}>{text.eventCodeLabel}</strong> {selectedEvent.event_code}
                {selectedEvent.area && (
                  <span style={{ marginLeft: 16, color: '#75616a' }}><strong style={{ color: '#5d3446' }}>{text.areaLabel}:</strong> {selectedEvent.area}</span>
                )}
                {values.videoCallOverseas === 'yes' && selectedEvent.overseas_fee > 0 && (
                  <span style={{ marginLeft: 12, color: '#2e7d5b' }}>{text.overseasFeeLabel} {selectedEvent.overseas_fee}</span>
                )}
                {selectedEvent.age_range && (
                  <span style={{ marginLeft: 12, color: '#75616a' }}>{text.ageRangeLabel}: <strong style={{ color: '#5d3446' }}>{selectedEvent.age_range}</strong></span>
                )}
                {hasDiscount ? (
                  <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px dashed #e0c9b3', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px 16px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', padding: '4px 10px', borderRadius: 999, background: '#2e7d5b', color: '#fff', fontSize: '0.85rem', fontWeight: 700, letterSpacing: '0.02em' }}>
                      {discountPercent}% {text.discountOffLabel}
                    </span>
                    <span style={{ color: '#75616a' }}>
                      {text.originalPriceLabel} <s style={{ color: '#a52246' }}>৳ {selectedEvent.price}</s>
                    </span>
                    <span style={{ color: '#452b36' }}>
                      {text.payableLabel} <strong style={{ color: '#2e7d5b', fontSize: '1.15rem' }}>৳ {selectedEvent.discount_price}</strong>
                    </span>
                    <span style={{ color: '#2e7d5b', fontSize: '0.9rem' }}>
                      {text.youSaveLabel} ৳ {selectedEvent.price - selectedEvent.discount_price}
                    </span>
                  </div>
                ) : (
                  <div style={{ marginTop: 10, color: '#75616a' }}>
                    {text.priceLabel} <strong style={{ color: '#5d3446' }}>৳ {selectedEvent.price}</strong>
                  </div>
                )}
              </div>
            </>
          ) : (
            <p
              style={{ marginTop: 16, padding: 14, background: '#f4f1f7', borderRadius: 9, border: '1px solid #e0d3e0', color: '#75616a', fontSize: '0.9rem' }}
              role="status"
              data-testid="status-no-open-event"
            >
              {text.noOpenEvent}
            </p>
          )}
        </div>
      </div>
      <div className="container-wide form-layout">
        <aside className="form-aside" aria-label={text.progressTitle}>
          <h2 style={{ marginTop: 0 }}>{text.progressTitle}</h2>
          <ol className="progress-list">{registrationSections.map((s, i) => (
            <li key={s.title[language]} className={`${i === step ? 'current' : ''} ${i < step ? 'complete' : ''}`} aria-current={i === step ? 'step' : undefined}>
              <span className="progress-dot">{i < step ? <Check size={15} /> : i + 1}</span>
              <span>{s.title[language]}</span>
            </li>
          ))}
          </ol>
        </aside>
        <main className="form-panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 15, alignItems: 'start' }}>
            <div>
              <span className="eyebrow">{text.step} {step + 1} / {registrationSections.length}</span>
              <h2 style={{ fontSize: '1.7rem', margin: '8px 0' }}>{section.title[language]}</h2>
              <p style={{ color: '#806f76', marginTop: 0 }}>{section.subtitle[language]}</p>
            </div>
            <Heart size={22} color="#b63861" aria-hidden="true" />
          </div>
          {step < 5 && (
            <div className="form-grid">
              {section.fields
                .filter(f => !['presentDivision','presentDistrict','presentHouseRoad','presentThana','permanentVillage','permanentThana'].includes(f.name))
                .map(field => {
                  // Only show health conditions textarea when committed to fitness is No
                  if (field.name === 'healthConditions' && values.committedToFitness !== 'no') {
                    return null;
                  }
                  if (field.name === 'overseasCountry' && values.videoCallOverseas !== 'yes') {
                    return null;
                  }
                  const resolvedField = field.name === 'district'
                    ? { ...field, options: districtOptionsFor(values.city) }
                    : field.name === 'city' && eventDivisions.length
                      ? { ...field, options: (field.options ?? []).filter(o => !o.value || eventDivisions.includes(o.value)) }
                      : field;
                  return (
                    <Field
                      key={resolvedField.name}
                      field={resolvedField}
                      value={values[resolvedField.name] || ''}
                      error={errors[resolvedField.name]}
                      onChange={update}
                      language={language}
                    />
                  );
                })}
              {step === 2 && values.videoCallOverseas === 'yes' && selectedEvent && (
                <div
                  style={{
                    gridColumn: '1 / -1',
                    padding: '14px 18px',
                    borderRadius: 12,
                    background: '#e7f4ea',
                    border: '1px solid #b9e4c8',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: '#2f6b45' }}>{text.overseasChargeLabel}</div>
                    <div style={{ fontSize: '0.82rem', color: '#4b6b58', marginTop: 2 }}>{text.memberFeeNote}</div>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '1.25rem', color: '#1f7a4d', whiteSpace: 'nowrap' }}>
                    ৳ {selectedEvent.overseas_fee}
                  </div>
                </div>
              )}
              {step === 4 && (
                <div style={{ marginBottom: 24, gridColumn: '1 / -1' }}>
                  <h3 style={{ color: '#5d3c49', margin: '0 0 14px', fontSize: '1rem', fontWeight: 700 }}>
                    {text.registeringAs}
                  </h3>
                  <div className="form-grid" style={{ gap: '16px 12px' }}>
                    <div
                      role="button"
                      tabIndex={0}
                      aria-pressed={memberRole === 'representative'}
                      onClick={() => {
                        setMemberRole('representative');
                        setErrors(old => { const next = { ...old }; delete next.memberRole; return next; });
                      }}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          setMemberRole('representative');
                          setErrors(old => { const next = { ...old }; delete next.memberRole; return next; });
                        }
                      }}
                      style={{
                        border: `2px solid ${memberRole === 'representative' ? '#a82450' : '#ddcbd1'}`,
                        background: memberRole === 'representative' ? '#fffaf7' : '#fffdfa',
                        borderRadius: 12,
                        padding: 20,
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ width: 44, height: 44, borderRadius: '50%', border: '1px solid #ddcbd1', display: 'grid', placeItems: 'center', marginBottom: 12, background: '#fff' }}>
                        <Camera size={26} color="#a52246" />
                      </div>
                      <div style={{ fontWeight: 700, color: '#5d3c49', fontSize: '1.05rem', marginBottom: 6 }}>{text.representative}</div>
                      <div style={{ color: '#a52246', fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>{text.representativeSubtitle}</div>
                      <div style={{ color: '#75616a', fontSize: '0.82rem' }}>{text.representativeFee}</div>
                    </div>
                    <div
                      role="button"
                      tabIndex={0}
                      aria-pressed={memberRole === 'additional'}
                      onClick={() => {
                        setMemberRole('additional');
                        setErrors(old => { const next = { ...old }; delete next.memberRole; return next; });
                      }}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          setMemberRole('additional');
                          setErrors(old => { const next = { ...old }; delete next.memberRole; return next; });
                        }
                      }}
                      style={{
                        border: `2px solid ${memberRole === 'additional' ? '#a82450' : '#ddcbd1'}`,
                        background: memberRole === 'additional' ? '#fffaf7' : '#fffdfa',
                        borderRadius: 12,
                        padding: 20,
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        textAlign: 'center',
                      }}
                    >
                      <div style={{ width: 44, height: 44, borderRadius: '50%', border: '1px solid #ddcbd1', display: 'grid', placeItems: 'center', marginBottom: 12, background: '#fff' }}>
                        <User size={26} color="#a52246" />
                      </div>
                      <div style={{ fontWeight: 700, color: '#5d3c49', fontSize: '1.05rem', marginBottom: 6 }}>{text.additionalMember}</div>
                      <div style={{ color: '#a52246', fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>
                        {text.additionalMemberSubtitle}
                        {selectedEvent && selectedEvent.additional_member_fee > 0 ? ` — ৳ ${selectedEvent.additional_member_fee}` : ''}
                      </div>
                    </div>
                  </div>
                  {errors.memberRole && (
                    <span id="member-role-error" className="field-error" role="alert" style={{ marginTop: 8, display: 'block' }}>{errors.memberRole}</span>
                  )}
                </div>
              )}
              {step === 4 && (
                <div className="form-grid" style={{ gap: '16px 12px', marginBottom: 24, gridColumn: '1 / -1' }}>
                  <Field
                    key="field-memberAge"
                    field={{ name: 'memberAge', label: { bn: 'বয়স', en: 'Age' }, type: 'text', inputMode: 'numeric', placeholder: { bn: 'যেমন: ৫০', en: 'e.g. 50' } }}
                    value={values.memberAge || ''}
                    error={errors.memberAge}
                    onChange={update}
                    language={language}
                  />
                  <Field
                    key="field-memberRelation"
                    field={{ name: 'memberRelation', label: { bn: 'সম্পর্ক', en: 'Relationship' }, type: 'text', placeholder: { bn: 'যেমন: ভাই, বোন', en: 'e.g. Brother, Sister' } }}
                    value={values.memberRelation || ''}
                    error={errors.memberRelation}
                    onChange={update}
                    language={language}
                  />
                </div>
              )}
              {step === 4 && (
                <p style={{ color: '#75616a', fontSize: '0.86rem', lineHeight: 1.55, margin: '0 0 24px', gridColumn: '1 / -1' }}>
                  <AlertCircle size={14} color="#a52246" style={{ verticalAlign: 'middle', marginRight: 6 }} />
                  {text.ageNote}
                </p>
              )}
              {step === 4 && (
                <div style={{ gridColumn: '1 / -1', marginBottom: 16 }}>
                  <Field
                    key="field-memberAddress"
                    field={{ name: 'memberAddress', label: { bn: 'বর্তমান ঠিকানা', en: 'Present Address' }, type: 'text', badge: 'PRIVATE', placeholder: { bn: 'বাড়ি, রাস্তা, এলাকা, শহর', en: 'House, Road, Area, City' } }}
                    value={values.memberAddress || ''}
                    error={errors.memberAddress}
                    onChange={update}
                    language={language}
                  />
                </div>
              )}
              {step === 4 && (
                <div className="form-grid" style={{ gap: '16px 12px', gridColumn: '1 / -1' }}>
                  <Field
                    key="field-memberPhone"
                    field={{ name: 'memberPhone', label: { bn: 'ফোন নম্বর', en: 'Phone Number' }, type: 'tel', inputMode: 'tel', badge: 'PRIVATE', placeholder: { bn: '+৮৮০ ১XXX-XXXXXXX', en: '+880 1XXX-XXXXXXX' } }}
                    value={values.memberPhone || ''}
                    error={errors.memberPhone}
                    onChange={update}
                    language={language}
                  />
                  <Field
                    key="field-memberEmail"
                    field={{ name: 'memberEmail', label: { bn: 'ইমেইল ঠিকানা', en: 'Email Address' }, type: 'email', badge: 'PRIVATE', placeholder: { bn: 'উদাহরণ: name@email.com', en: 'example@email.com' } }}
                    value={values.memberEmail || ''}
                    error={errors.memberEmail}
                    onChange={update}
                    language={language}
                  />
                </div>
              )}
              {step === 4 && additionalFeeApplies && selectedEvent && (
                <div
                  style={{
                    marginTop: 16,
                    gridColumn: '1 / -1',
                    padding: '14px 18px',
                    borderRadius: 12,
                    background: '#e7f4ea',
                    border: '1px solid #b9e4c8',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, color: '#2f6b45' }}>{text.additionalMemberChargeLabel}</div>
                    <div style={{ fontSize: '0.82rem', color: '#4b6b58', marginTop: 2 }}>{text.memberFeeNote}</div>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: '1.25rem', color: '#1f7a4d', whiteSpace: 'nowrap' }}>
                    ৳ {selectedEvent.additional_member_fee}
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 0 && (
            <>
              <h3 style={{ color: '#5d3446', margin: '24px 0 8px', fontSize: '1rem', fontWeight: 700 }}>{text.presentAddressHeading}</h3>
              <div className="form-grid">
                {['presentDivision','presentDistrict','presentHouseRoad','presentThana'].map(name => {
                  const field = section.fields.find(f => f.name === name);
                  if (!field) return null;
                  const resolvedField = name === 'presentDistrict'
                    ? { ...field, options: districtOptionsFor(values.presentDivision) }
                    : field;
                  return (
                    <Field key={name} field={resolvedField} value={values[name] || ''} error={errors[name]} onChange={update} language={language} />
                  );
                })}
              </div>
              <h3 style={{ color: '#5d3446', margin: '24px 0 8px', fontSize: '1rem', fontWeight: 700 }}>{text.permanentAddressHeading}</h3>
              <div className="form-grid">
                {['permanentVillage','permanentThana'].map(name => {
                  const field = section.fields.find(f => f.name === name);
                  if (!field) return null;
                  return (
                    <Field key={name} field={field} value={values[name] || ''} error={errors[name]} onChange={update} language={language} />
                  );
                })}
              </div>
            </>
          )}

          {step === 1 && (
            <div className="sibling-section">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <h3 style={{ color: '#5d3446', margin: 0, fontSize: '1.1rem' }}>{text.siblingsHeading}</h3>
                <button type="button" onClick={addSibling} style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 0, color: '#b63861', cursor: 'pointer', fontWeight: 600, fontSize: '0.9rem' }}>
                  <span style={{ width: 20, height: 20, borderRadius: '50%', border: '1px solid #b63861', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem', fontWeight: 700, color: '#b63861' }}>+</span>
                  {text.addSibling}
                </button>
              </div>
              {siblings.map((sibling, index) => (
                <div key={index} className="sibling-card">
                  <div style={{ color: '#b63861', fontWeight: 700, fontSize: '0.85rem', marginBottom: 12, marginLeft: 4 }}>{text.siblingCardLabel} {index + 1}</div>
                  <div className="form-grid" style={{ gap: '16px 12px' }}>
                    {siblingFields.map(field => {
                      // Only show spouse occupation when the sibling is married
                      if (field.name === 'spouseOccupation' && sibling.siblingMaritalStatus !== 'married') {
                        return null;
                      }
                      const fieldName = `${field.name}-${index}`;
                      return (
                        <Field
                          key={fieldName}
                          field={field}
                          fieldName={fieldName}
                          idPrefix={`sibling-${index}-`}
                          value={sibling[field.name] || ''}
                          error={errors[fieldName]}
                          // The card stores values under the bare field name, so the
                          // index suffix of the storage key is stripped here.
                          onChange={(_name, val) => updateSibling(index, field.name, val)}
                          language={language}
                        />
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => removeSibling(index)}
                    aria-label={`${text.removeSibling} ${index + 1}`}
                    style={{ gridColumn: '1/-1', justifySelf: 'start', marginTop: 8, background: 'none', border: 0, color: '#a52246', cursor: 'pointer', fontSize: '0.85rem', textDecoration: 'underline' }}
                  >
                    {text.removeSibling}
                  </button>
                </div>
              ))}
            </div>
          )}
          {step === 5 && (
            <div>
              <div style={{ marginBottom: 16 }}>
                <FilePicker
                  label={text.photoLabel}
                  file={photoFile}
                  onChange={f => {
                    setPhotoFile(f);
                    if (f) setErrors(old => { const next = { ...old }; delete next.photoRequired; return next; });
                  }}
                  onRemove={() => setPhotoFile(null)}
                  language={language}
                  error={errors.photoRequired}
                />
                <FilePicker
                  label={memberRole === 'additional' ? text.additionalMemberIdCardLabel : memberRole === 'representative' ? text.representativeIdCardLabel : text.idCardLabel}
                  file={idCardFile}
                  onChange={f => {
                    setIdCardFile(f);
                    if (f) setErrors(old => { const next = { ...old }; delete next.idCardRequired; return next; });
                  }}
                  onRemove={() => setIdCardFile(null)}
                  language={language}
                  hint={text.nidBothSidesHint}
                  error={errors.idCardRequired}
                />
                <FilePicker
                  label={text.accompanyingNidLabel}
                  file={accompanyingNidFile}
                  onChange={f => {
                    setAccompanyingNidFile(f);
                    if (f) setErrors(old => { const next = { ...old }; delete next.accompanyingNidRequired; return next; });
                  }}
                  onRemove={() => setAccompanyingNidFile(null)}
                  language={language}
                  hint={text.nidBothSidesHint}
                  error={errors.accompanyingNidRequired}
                />
              </div>

              <h3 style={{ color: '#55263b', marginTop: 24, marginBottom: 12 }}>{text.paymentDetails}</h3>
              {selectedEvent && (() => {
                const extraTotal =
                  (values.videoCallOverseas === 'yes' && selectedEvent.overseas_fee > 0 ? selectedEvent.overseas_fee : 0) +
                  (additionalFeeApplies && selectedEvent.additional_member_fee > 0 ? selectedEvent.additional_member_fee : 0);
                const amountToPay = (hasDiscount ? selectedEvent.discount_price : selectedEvent.price) + extraTotal;
                return (
                <div
                  style={{
                    marginBottom: 16,
                    padding: '16px 20px',
                    borderRadius: 12,
                    background: '#e7f4ea',
                    border: '1px solid #b9e4c8',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px 16px',
                  }}
                >
                  <span style={{ color: '#2e4b3a', fontWeight: 700, fontSize: '0.95rem' }}>{text.amountToPayLabel}</span>
                  <span style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '8px 12px' }}>
                    {hasDiscount && (
                      <span style={{ color: '#6b7d72', fontSize: '0.95rem' }}>
                        {text.originalPriceLabel} <s style={{ color: '#a52246' }}>৳ {selectedEvent.price}</s>
                      </span>
                    )}
                    <strong style={{ fontSize: '2rem', lineHeight: 1, color: '#2e7d5b', fontWeight: 800 }}>
                      ৳ {amountToPay}
                    </strong>
                    {hasDiscount && (
                      <span style={{ background: '#2e7d5b', color: '#fff', padding: '3px 10px', borderRadius: 999, fontSize: '0.8rem', fontWeight: 700 }}>
                        {discountPercent}% {text.discountOffLabel}
                      </span>
                    )}
                  </span>
                </div>
                );
              })()}
              <div style={{ marginBottom: 8, fontSize: '0.85rem', color: '#75616a' }}>{text.paymentViaLabel}</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 16 }}>
                <div
                  role="radio"
                  aria-checked={paymentMethod === 'bkash'}
                  onClick={() => {
                    setPaymentMethod('bkash');
                    setErrors(old => (old.paymentMethod ? { ...old, paymentMethod: '' } : old));
                  }}
                  style={{
                    border: '2px solid ' + (paymentMethod === 'bkash' ? '#a82450' : '#ddcbd1'),
                    background: paymentMethod === 'bkash' ? '#fffaf7' : '#fffdfa',
                    borderRadius: 12,
                    padding: 14,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#5d3c49', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{text.bkashCardLabel}</div>
                  <div style={{ fontSize: '1.1rem', color: '#452b36', fontWeight: 700, fontFamily: 'monospace' }}>{text.bkashNumber}</div>
                  <div style={{ fontSize: '0.75rem', color: '#84747b' }}>{text.useSendMoney}</div>
                {paymentMethod === 'bkash' && (
                  <div style={{ width: 16, height: 16, borderRadius: '50%', border: '2px solid #a82450', background: '#a82450', display: 'flex', alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', marginLeft: 'auto' }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff' }} />
                  </div>
                )}
                </div>
                <div
                  role="radio"
                  aria-checked={paymentMethod === 'nagad'}
                  onClick={() => {
                    setPaymentMethod('nagad');
                    setErrors(old => (old.paymentMethod ? { ...old, paymentMethod: '' } : old));
                  }}
                  style={{
                    border: '2px solid ' + (paymentMethod === 'nagad' ? '#a82450' : '#ddcbd1'),
                    background: paymentMethod === 'nagad' ? '#fffaf7' : '#fffdfa',
                    borderRadius: 12,
                    padding: 14,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#5d3c49', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{text.nagadCardLabel}</div>
                  <div style={{ fontSize: '1.1rem', color: '#452b36', fontWeight: 700, fontFamily: 'monospace' }}>{text.nagadNumber}</div>
                  <div style={{ fontSize: '0.75rem', color: '#84747b' }}>{text.useSendMoney}</div>
                {paymentMethod === 'nagad' && (
                  <div style={{ width: 16, height: 16, borderRadius: '50%', border: '2px solid #a82450', background: '#a82450', display: 'flex', alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', marginLeft: 'auto' }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff' }} />
                  </div>
                )}
                </div>
                <div
                  role="radio"
                  aria-checked={paymentMethod === 'dbbl'}
                  onClick={() => {
                    setPaymentMethod('dbbl');
                    setErrors(old => (old.paymentMethod ? { ...old, paymentMethod: '' } : old));
                  }}
                  style={{
                    border: '2px solid ' + (paymentMethod === 'dbbl' ? '#a82450' : '#ddcbd1'),
                    background: paymentMethod === 'dbbl' ? '#fffaf7' : '#fffdfa',
                    borderRadius: 12,
                    padding: 14,
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ fontWeight: 700, color: '#5d3c49', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{text.dbblCardLabel}</div>
                  <div style={{ fontSize: '1.1rem', color: '#452b36', fontWeight: 700, fontFamily: 'monospace' }}>{text.dbblAccount}</div>
                  <div style={{ fontSize: '0.75rem', color: '#84747b' }}>{text.nexusPay}</div>
                {paymentMethod === 'dbbl' && (
                  <div style={{ width: 16, height: 16, borderRadius: '50%', border: '2px solid #a82450', background: '#a82450', display: 'flex', alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start', marginLeft: 'auto' }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff' }} />
                  </div>
                )}
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <div>
                  <label style={{ display: 'block', marginBottom: 6, color: '#55263b', fontWeight: 600 }}>
                    {isBank ? text.accountHolderNameLabel : text.transactionIdLabel}
                  </label>
                  <input
                    id="transaction-id"
                    type="text"
                    value={transactionId}
                    onChange={e => {
                      setTransactionId(e.target.value);
                      setErrors(old => (old.transactionId ? { ...old, transactionId: '' } : old));
                    }}
                    placeholder={isBank ? text.accountHolderNamePlaceholder : text.transactionIdPlaceholder}
                    aria-invalid={!!errors.transactionId}
                    aria-describedby={errors.transactionId ? 'transaction-id-error' : undefined}
                    style={{ width: '100%', padding: 10, borderRadius: 7, border: '1px solid ' + (errors.transactionId ? '#dc2626' : '#ddcbd1') }}
                  />
                  {errors.transactionId && <span id="transaction-id-error" className="field-error" role="alert">{errors.transactionId}</span>}
                </div>
                <div style={{ gridColumn: '1/-1' }}>
                  <label style={{ display: 'block', marginBottom: 6, color: '#55263b', fontWeight: 600 }}>
                    {isBank ? text.accountNumberLabel : text.senderNumberLabel}
                  </label>
                  <input
                    id="sender-number"
                    type="tel"
                    value={senderNumber}
                    onChange={e => {
                      setSenderNumber(sanitizeTelInput(e.target.value));
                      setErrors(old => (old.senderNumber ? { ...old, senderNumber: '' } : old));
                    }}
                    placeholder={isBank ? text.accountNumberPlaceholder : text.senderNumberPlaceholder}
                    aria-invalid={!!errors.senderNumber}
                    aria-describedby={errors.senderNumber ? 'sender-number-error' : undefined}
                    style={{ width: '100%', padding: 10, borderRadius: 7, border: '1px solid ' + (errors.senderNumber ? '#dc2626' : '#ddcbd1') }}
                  />
                  {errors.senderNumber && <span id="sender-number-error" className="field-error" role="alert">{errors.senderNumber}</span>}
                </div>
              </div>

              <div style={{ marginTop: 20, padding: 14, background: '#fffaf7', borderRadius: 9, border: '1px solid #e8d9c8' }}>
                <label style={{ display: 'flex', alignItems: 'start', gap: 10, cursor: 'pointer', fontSize: '0.9rem', lineHeight: 1.5 }}>
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={e => {
                      setConsent(e.target.checked);
                      setErrors(old => (old.consent ? { ...old, consent: '' } : old));
                    }}
                    aria-invalid={!!errors.consent}
                    aria-describedby={errors.consent ? 'consent-error' : undefined}
                    style={{ marginTop: 2 }}
                  />
                  <span>{text.consentText}</span>
                </label>
                {errors.consent && <span id="consent-error" style={{ color: '#a52246', fontSize: '0.85rem', marginTop: 6, display: 'block' }} role="alert">{errors.consent}</span>}
              </div>

              <div style={{ marginTop: 20, padding: 14, background: '#f4f1f7', borderRadius: 9, border: '1px solid #e0d3e0' }}>
                <small style={{ color: '#75616a' }}>{text.privateBucketNote}</small>
              </div>

              {selectedEvent && (() => {
                const charges: Array<{ label: string; amount: number }> = [];
                if (values.videoCallOverseas === 'yes' && selectedEvent.overseas_fee > 0) {
                  charges.push({ label: text.overseasChargeLabel, amount: selectedEvent.overseas_fee });
                }
                if (additionalFeeApplies && selectedEvent.additional_member_fee > 0) {
                  charges.push({ label: text.additionalMemberChargeLabel, amount: selectedEvent.additional_member_fee });
                }
                const basePrice = hasDiscount ? selectedEvent.discount_price : selectedEvent.price;
                const extraTotal = charges.reduce((sum, c) => sum + c.amount, 0);
                const grandTotal = basePrice + extraTotal;
                return (
                  <div style={{ marginTop: 20, padding: 14, background: '#fffaf7', borderRadius: 9, border: '1px solid #e8d9c8' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: '#452b36', marginBottom: 4 }}>
                      <span>{text.priceLabel}</span>
                      <span>৳ {basePrice}</span>
                    </div>
                    {charges.length > 0 && (
                      <>
                        <div style={{ fontWeight: 700, color: '#5d3c49', margin: '10px 0 6px' }}>{text.extraChargeLabel}</div>
                        {charges.map(c => (
                          <div key={c.label} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', color: '#452b36', marginBottom: 4 }}>
                            <span>{c.label}</span>
                            <span>{c.amount}</span>
                          </div>
                        ))}
                      </>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#a82450', fontSize: '0.95rem', marginTop: 6, borderTop: '1px solid #e8d9c8', paddingTop: 6 }}>
                      <span>{text.amountToPayLabel}</span>
                      <span>৳ {grandTotal}</span>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
          {submitError && (
            <div role="status" aria-live="polite" className="form-warning" style={{ marginTop: 20, color: '#a52246' }} data-testid="status-registration">
              {submitError}
            </div>
          )}
          <div className="form-actions">
            {step > 0 ? (
              <button
                type="button"
                className="button-outline"
                onClick={() => { setStep(step - 1); setSubmitError(null); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                data-testid="button-previous"
              >
                <ArrowLeft size={17} /> {text.previous}
              </button>
            ) : (
              <Link to="/" className="button-outline" data-testid="link-cancel-registration">
                {text.home}
              </Link>
            )}
            {step < registrationSections.length - 1 ? (
              <button type="button" className="button-primary" onClick={nextStep} disabled={submitting} data-testid="button-continue">
                {text.continue} <ArrowRight size={17} />
              </button>
            ) : (
              <button type="button" className="button-primary" onClick={submit} disabled={submitting} data-testid="button-submit-registration">
                {submitting ? text.submitting : text.submit} <ArrowRight size={17} />
              </button>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return <><SiteHeader /><RegistrationForm /></>;
}
