import { useMemo, useState } from 'react';
import {
  memberFields,
  registrationLabels,
  registrationSections,
  siblingFields,
  type RegistrationFieldDefinition,
} from '@/lib/registration-copy';
import { useLanguage, type Language } from '@/lib/language';
import { normalizePhoneForStorage } from '@/lib/candidate-phone';
import { fieldInputMode, sanitizeFieldValue } from '@/lib/field-input';
import {
  friendlyRegError,
  updateRegistration,
  type RegistrationRow,
} from './registrations-service';

type Values = Record<string, string>;

const inputClass =
  'w-full rounded-lg border border-input bg-background px-3 py-2 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-primary';

const toStr = (value: unknown): string =>
  value === undefined || value === null ? '' : String(value);

function FieldInput({
  field,
  value,
  language,
  onChange,
}: {
  field: RegistrationFieldDefinition;
  value: string;
  language: Language;
  onChange: (name: string, value: string) => void;
}) {
  const label = field.label[language];
  const wrapper = field.full ? 'sm:col-span-2' : '';
  const options = field.options ?? [];
  const hasOption = options.some((option) => option.value === value);

  return (
    <label className={`block ${wrapper}`}>
      <span className='mb-1 block text-xs font-medium text-muted-foreground'>{label}</span>
      {field.type === 'select' ? (
        <select
          className={inputClass}
          value={value}
          onChange={(event) => onChange(field.name, event.target.value)}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label[language]}
            </option>
          ))}
          {value !== '' && !hasOption && <option value={value}>{value}</option>}
        </select>
      ) : field.type === 'textarea' ? (
        <textarea
          className={inputClass}
          rows={3}
          value={value}
          onChange={(event) => onChange(field.name, event.target.value)}
        />
      ) : (
        <input
          className={inputClass}
          type={
            field.type === 'tel' ? 'tel'
            : field.type === 'email' ? 'email'
            : field.type === 'date' ? 'date'
            : 'text'
          }
          inputMode={fieldInputMode(field)}
          value={value}
          onChange={(event) => onChange(field.name, sanitizeFieldValue(field, event.target.value))}
        />
      )}
    </label>
  );
}

interface RegistrationEditProps {
  registration: RegistrationRow;
  open: boolean;
  onClose: () => void;
  onSaved: (registration: RegistrationRow) => void;
}

export function RegistrationEdit({ registration, open, onClose, onSaved }: RegistrationEditProps) {
  const { language } = useLanguage();
  const labels = registrationLabels[language];
  const fd = useMemo(
    () => (registration.form_data ?? {}) as Record<string, unknown>,
    [registration.form_data],
  );

  const allFields = useMemo(
    () => [...registrationSections.flatMap((section) => section.fields), ...memberFields],
    [],
  );

  const [values, setValues] = useState<Values>(() => {
    const initial: Values = {};
    for (const field of allFields) initial[field.name] = toStr(fd[field.name]);
    initial.paymentMethod = toStr(fd.paymentMethod);
    initial.transactionId = toStr(fd.transactionId) || registration.transaction_id || '';
    initial.senderNumber = toStr(fd.senderNumber);
    initial.memberRole = toStr(fd.memberRole);
    return initial;
  });

  const [siblings, setSiblings] = useState<Values[]>(() => {
    const raw = fd.siblings;
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((entry): entry is Record<string, unknown> => !!entry && typeof entry === 'object')
      .map((entry) => {
        const sibling: Values = {};
        for (const field of siblingFields) sibling[field.name] = toStr(entry[field.name]);
        return sibling;
      });
  });

  const [candidateCode, setCandidateCode] = useState(registration.candidate_code ?? '');
  const [adminNote, setAdminNote] = useState(registration.admin_note ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const setField = (name: string, value: string) =>
    setValues((previous) => ({ ...previous, [name]: value }));

  const setSiblingField = (index: number, name: string, value: string) =>
    setSiblings((previous) =>
      previous.map((sibling, i) => (i === index ? { ...sibling, [name]: value } : sibling)),
    );

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const cleanedSiblings = siblings
        .map((sibling) => {
          const cleaned: Values = {};
          for (const field of siblingFields) cleaned[field.name] = (sibling[field.name] ?? '').trim();
          return cleaned;
        })
        .filter((sibling) => Object.values(sibling).some((value) => value !== ''));

      const nextFormData: Record<string, unknown> = {
        ...fd,
        ...values,
        siblings: cleanedSiblings,
        paymentMethod: values.paymentMethod,
        transactionId: values.transactionId,
        senderNumber: values.senderNumber,
      };

      const result = await updateRegistration(registration.id, {
        candidate_code: candidateCode.trim() || null,
        gender: values.gender || registration.gender || 'other',
        phone: normalizePhoneForStorage(values.phone),
        father_phone: values.fatherPhone?.trim() || null,
        mother_phone: values.motherPhone?.trim() || null,
        guardian_name: values.guardianName?.trim() || null,
        guardian_phone: values.guardianPhone?.trim() || null,
        guardian_age: values.guardianAge?.trim() ? Number(values.guardianAge) : null,
        guardian_relation: values.guardianRelation?.trim() || null,
        transaction_id: values.transactionId?.trim() || null,
        sender_number: values.senderNumber?.trim() || null,
        payment_method: values.paymentMethod?.trim() || null,
        admin_note: adminNote.trim() || null,
        form_data: nextFormData,
      });

      onSaved(
        result.registration ?? {
          ...registration,
          candidate_code: candidateCode.trim() || null,
          admin_note: adminNote.trim() || null,
          form_data: nextFormData,
        },
      );
    } catch (err) {
      setError(friendlyRegError(err));
    } finally {
      setSaving(false);
    }
  };

  const isBank = values.paymentMethod === 'dbbl';

  return (
    <div className='fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4'>
      <div className='fixed inset-0 bg-black/60 backdrop-blur-xs' onClick={onClose} />
      <div
        className='relative flex w-full max-w-4xl flex-col h-[94vh] sm:h-auto sm:max-h-[90vh] overflow-hidden rounded-t-2xl sm:rounded-2xl border border-border bg-card shadow-2xl'
        onClick={(event) => event.stopPropagation()}
      >
        <div className='flex items-start justify-between gap-4 border-b border-border px-4 py-3 sm:px-6 sm:py-4'>
          <div>
            <h2 className='text-base font-bold text-foreground'>Edit Registration</h2>
            <div className='mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground'>
              {registration.candidate_code && (
                <span className='font-mono font-bold text-foreground'>{registration.candidate_code}</span>
              )}
              <span className='capitalize'>{registration.gender ?? ''}</span>
              <span className='rounded-full border border-border px-2 py-0.5 capitalize'>{registration.status}</span>
            </div>
          </div>
          <button
            type='button'
            onClick={onClose}
            className='rounded-lg border border-border p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground'
            aria-label='Close'
          >
            <span className='icon' style={{ fontSize: 18 }}>close</span>
          </button>
        </div>

        <div className='flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6'>
          <div className='rounded-lg border border-border bg-muted/20 p-3'>
            <label className='block'>
              <span className='mb-1 block text-xs font-medium text-muted-foreground'>
                Candidate ID number
              </span>
              <input
                className={inputClass}
                value={candidateCode}
                onChange={(event) => setCandidateCode(event.target.value)}
                placeholder='e.g. M-001 / F-014'
              />
            </label>
            <p className='mt-1 text-xs text-muted-foreground'>
              Must be unique within the event. Leave blank to remove the code.
            </p>
          </div>

          {registrationSections.map((section, index) =>
            section.fields.length === 0 ? null : (
              <div key={`section-${index}`}>
                <h3 className='mb-2 border-b border-border pb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground'>
                  {section.title[language]}
                </h3>
                <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                  {section.fields.map((field) => (
                    <FieldInput
                      key={field.name}
                      field={field}
                      value={values[field.name] ?? ''}
                      language={language}
                      onChange={setField}
                    />
                  ))}
                </div>
              </div>
            ),
          )}

          <div>
            <h3 className='mb-2 border-b border-border pb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground'>
              Member details
            </h3>
            <label className='mb-3 block sm:max-w-xs'>
              <span className='mb-1 block text-xs font-medium text-muted-foreground'>
                {labels.registeringAs}
              </span>
              <select
                className={inputClass}
                value={values.memberRole ?? ''}
                onChange={(event) => setField('memberRole', event.target.value)}
              >
                <option value=''>{labels.selectOption}</option>
                <option value='representative'>{labels.representative}</option>
                <option value='additional'>{labels.additionalMember}</option>
              </select>
            </label>
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              {memberFields.map((field) => (
                <FieldInput
                  key={field.name}
                  field={field}
                  value={values[field.name] ?? ''}
                  language={language}
                  onChange={setField}
                />
              ))}
            </div>
          </div>

          <div>
            <div className='mb-2 flex items-center justify-between border-b border-border pb-1.5'>
              <h3 className='text-xs font-semibold uppercase tracking-wide text-muted-foreground'>
                Siblings
              </h3>
              <button
                type='button'
                onClick={() => setSiblings((previous) => [...previous, {}])}
                className='rounded border border-border px-2 py-0.5 text-xs hover:bg-muted'
              >
                + Add sibling
              </button>
            </div>
            {siblings.length === 0 ? (
              <p className='text-xs text-muted-foreground'>No siblings added.</p>
            ) : (
              <div className='space-y-3'>
                {siblings.map((sibling, index) => (
                  <div key={index} className='rounded-lg border border-border/60 bg-muted/20 p-3'>
                    <div className='mb-2 flex items-center justify-between'>
                      <span className='text-xs font-medium text-muted-foreground'>Sibling {index + 1}</span>
                      <button
                        type='button'
                        onClick={() => setSiblings((previous) => previous.filter((_, i) => i !== index))}
                        className='text-xs text-destructive underline'
                      >
                        Remove
                      </button>
                    </div>
                    <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                      {siblingFields.map((field) => (
                        <FieldInput
                          key={field.name}
                          field={field}
                          value={sibling[field.name] ?? ''}
                          language={language}
                          onChange={(name, value) => setSiblingField(index, name, value)}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className='mb-2 border-b border-border pb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground'>
              Payment
            </h3>
            <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
              <label className='block'>
                <span className='mb-1 block text-xs font-medium text-muted-foreground'>{labels.paymentMethodLabel}</span>
                <select
                  className={inputClass}
                  value={values.paymentMethod ?? ''}
                  onChange={(event) => setField('paymentMethod', event.target.value)}
                >
                  <option value=''>{labels.selectOption}</option>
                  <option value='bkash'>bKash</option>
                  <option value='nagad'>Nagad</option>
                  <option value='dbbl'>DBBL / Nexus</option>
                </select>
              </label>
              <label className='block'>
                <span className='mb-1 block text-xs font-medium text-muted-foreground'>
                  {isBank ? labels.accountHolderNameLabel : labels.transactionIdLabel}
                </span>
                <input
                  className={inputClass}
                  value={values.transactionId ?? ''}
                  onChange={(event) => setField('transactionId', event.target.value)}
                />
              </label>
              <label className='block'>
                <span className='mb-1 block text-xs font-medium text-muted-foreground'>
                  {isBank ? labels.accountNumberLabel : labels.senderNumberLabel}
                </span>
                <input
                  className={inputClass}
                  value={values.senderNumber ?? ''}
                  onChange={(event) => setField('senderNumber', event.target.value)}
                />
              </label>
            </div>
          </div>

          <label className='block'>
            <span className='mb-1 block text-xs font-medium text-muted-foreground'>Admin note</span>
            <textarea
              className={inputClass}
              rows={3}
              value={adminNote}
              onChange={(event) => setAdminNote(event.target.value)}
              placeholder='Optional internal note…'
            />
          </label>
        </div>

        <div className='flex flex-wrap items-center justify-between gap-2.5 border-t border-border px-4 py-3 sm:px-6 sm:py-4'>
          <p className='text-xs text-destructive'>{error}</p>
          <div className='flex items-center gap-2'>
            <button
              type='button'
              onClick={onClose}
              disabled={saving}
              className='rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50'
            >
              Cancel
            </button>
            <button
              type='button'
              onClick={() => void save()}
              disabled={saving}
              className='rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50'
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
