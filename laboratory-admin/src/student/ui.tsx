import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  DETAIL_FIELD_ORDER,
  GRADES,
  type DetailsErrors,
  type DetailsInput,
} from './logic';
import type { RequestStatus } from './types';

/* ---------- Shared styles (16px text in inputs so iPhones don't zoom in on focus) ---------- */

export const inputClass =
  'h-12 w-full rounded-xl border border-[#8895aa] bg-white px-4 text-base text-slate-900 outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-slate-500 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 aria-[invalid=true]:border-rose-600 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400 dark:aria-[invalid=true]:border-rose-400';

export const btnPrimary =
  'inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 text-base font-medium text-white outline-none transition-[background-color,transform] duration-150 ease-out hover:bg-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-slate-950';

export const btnSecondary =
  'inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-base font-medium text-slate-800 outline-none transition-[color,background-color,transform] duration-150 ease-out hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-indigo-500 enabled:active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800';

export const card = 'surface-frame p-4';

/* ---------- Small pieces ---------- */

const statusTone: Record<RequestStatus, string> = {
  Pending: 'text-amber-700 dark:text-amber-400',
  Approved: 'text-emerald-700 dark:text-emerald-400',
  Rejected: 'text-rose-700 dark:text-rose-400',
};

/** Dot + word, so status never depends on colour alone. */
export const StatusLabel: React.FC<{ status: RequestStatus }> = ({ status }) => (
  <span className={`inline-flex items-center gap-1.5 text-sm font-medium ${statusTone[status]}`}>
    <span className="size-2 rounded-full bg-current" aria-hidden="true" />
    {status}
  </span>
);

/** Shown while requests are only kept on the phone. */
export const TestModeNotice: React.FC = () => (
  <p
    role="note"
    className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:ring-amber-400/30"
  >
    Test mode: requests are saved on this phone only. They have not been sent to the lab yet.
  </p>
);

/** Native radio inside a styled label: works with a keyboard and screen readers for free. */
interface RadioChipProps {
  name: string;
  value: string;
  checked: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  onChange: () => void;
  className?: string;
  /** Classes for the outer label (use for scroll-snap and shrink in a scrolling row). */
  wrapperClassName?: string;
  children: React.ReactNode;
}

export const RadioChip: React.FC<RadioChipProps> = ({
  name,
  value,
  checked,
  disabled = false,
  ariaLabel,
  onChange,
  className = '',
  wrapperClassName = '',
  children,
}) => (
  <label className={`relative block ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'} ${wrapperClassName}`}>
    <input
      type="radio"
      name={name}
      value={value}
      checked={checked}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={onChange}
      className="peer sr-only"
    />
    <span
      className={`flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-center text-base text-slate-800 transition-[color,background-color,border-color,transform] duration-150 ease-out peer-checked:border-indigo-600 peer-checked:bg-indigo-50 peer-checked:text-indigo-800 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500 peer-enabled:active:scale-[0.97] peer-disabled:bg-slate-100 peer-disabled:text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:peer-checked:border-indigo-400 dark:peer-checked:bg-indigo-500/15 dark:peer-checked:text-indigo-200 dark:peer-disabled:bg-slate-800 dark:peer-disabled:text-slate-500 ${className}`}
    >
      {children}
    </span>
  </label>
);

/* ---------- Amount stepper: Add, or - [number] + ---------- */

interface StepperProps {
  name: string;
  qty: number;
  max: number;
  addDisabled?: boolean;
  onChange: (qty: number) => void;
}

const stepperButton =
  'grid size-11 place-items-center rounded-lg border border-slate-300 bg-white text-slate-800 outline-none transition-[color,background-color,transform] duration-150 ease-out hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-indigo-500 enabled:active:scale-[0.92] disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800';

export const Stepper: React.FC<StepperProps> = ({ name, qty, max, addDisabled = false, onChange }) => {
  // While the box is empty or says 0, keep what was typed and apply it when the field loses focus.
  const [draft, setDraft] = useState<string | null>(null);

  if (qty === 0) {
    return (
      <button
        type="button"
        disabled={addDisabled}
        onClick={() => onChange(1)}
        aria-label={`Add ${name}`}
        className="h-11 min-w-[4.5rem] rounded-lg border border-indigo-600 px-4 text-base font-medium text-indigo-700 outline-none transition-[background-color,transform] duration-150 ease-out hover:bg-indigo-50 focus-visible:ring-2 focus-visible:ring-indigo-500 enabled:active:scale-[0.96] disabled:cursor-not-allowed disabled:border-slate-300 disabled:text-slate-500 dark:border-indigo-400 dark:text-indigo-300 dark:hover:bg-indigo-500/10 dark:disabled:border-slate-600 dark:disabled:text-slate-500"
      >
        Add
      </button>
    );
  }

  // Amounts of 1 or more apply as you type. Safari on iPhone doesn't blur the box when you tap a
  // button, so waiting for "blur" could send the old number. Empty and 0 wait until you leave the box.
  const handleType = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 4);
    const parsed = Number.parseInt(digits, 10);
    if (digits === '' || parsed === 0) {
      setDraft(digits);
      return;
    }
    onChange(Math.min(max, parsed));
    setDraft(null);
  };

  const commit = () => {
    if (draft === null) return;
    const parsed = Number.parseInt(draft, 10);
    onChange(Number.isNaN(parsed) ? qty : Math.min(max, Math.max(0, parsed)));
    setDraft(null);
  };

  return (
    <div role="group" aria-label={`Amount of ${name}`} className="inline-flex items-center gap-1">
      <button type="button" onClick={() => onChange(qty - 1)} aria-label={`One less ${name}`} className={stepperButton}>
        <Minus size={18} aria-hidden="true" />
      </button>
      <input
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={`${name}, amount`}
        value={draft ?? String(qty)}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => handleType(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        className="h-11 w-14 rounded-lg border border-[#8895aa] bg-white text-center text-base tabular-nums text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100"
      />
      <button
        type="button"
        onClick={() => onChange(qty + 1)}
        disabled={qty >= max}
        aria-label={`One more ${name}`}
        className={stepperButton}
      >
        <Plus size={18} aria-hidden="true" />
      </button>
    </div>
  );
};

/* ---------- Name / grade / section / purpose, used by both request forms ---------- */

interface FieldProps {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}

const Field: React.FC<FieldProps> = ({ id, label, error, children }) => (
  <div className="space-y-2">
    <label htmlFor={id} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
      {label}
    </label>
    {children}
    {error && (
      <p id={`${id}-error`} className="text-sm text-rose-700 dark:text-rose-400">
        {error}
      </p>
    )}
  </div>
);

interface DetailsFieldsProps {
  /** Keeps ids unique when two forms exist on the page. */
  idPrefix: string;
  value: DetailsInput;
  errors: DetailsErrors;
  /** True after the student has tried to send, so every problem shows at once. */
  attempted: boolean;
  onChange: (patch: Partial<DetailsInput>) => void;
}

/** Moves keyboard focus to the first field that needs fixing. */
export const focusFirstError = (idPrefix: string, errors: DetailsErrors) => {
  const first = DETAIL_FIELD_ORDER.find((field) => errors[field]);
  if (first) document.getElementById(`${idPrefix}-${first}`)?.focus();
};

export const DetailsFields: React.FC<DetailsFieldsProps> = ({ idPrefix, value, errors, attempted, onChange }) => {
  // Errors appear when you leave a field (or after a send attempt) and disappear as soon as it is fixed.
  const [touched, setTouched] = useState<Partial<Record<keyof DetailsInput, boolean>>>({});
  const touch = (field: keyof DetailsInput) => setTouched((t) => ({ ...t, [field]: true }));
  const shown = (field: keyof DetailsInput) => ((attempted || touched[field]) && errors[field] ? errors[field] : undefined);

  const control = (field: keyof DetailsInput) => ({
    id: `${idPrefix}-${field}`,
    'aria-invalid': shown(field) ? (true as const) : undefined,
    'aria-describedby': shown(field) ? `${idPrefix}-${field}-error` : undefined,
    onBlur: () => touch(field),
  });

  return (
    <div className="space-y-4">
      <Field id={`${idPrefix}-name`} label="Full name" error={shown('name')}>
        <input
          {...control('name')}
          type="text"
          autoComplete="name"
          enterKeyHint="next"
          maxLength={100}
          value={value.name}
          onChange={(e) => onChange({ name: e.target.value })}
          className={inputClass}
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field id={`${idPrefix}-grade`} label="Grade" error={shown('grade')}>
          <select
            {...control('grade')}
            value={value.grade}
            onChange={(e) => onChange({ grade: e.target.value })}
            className={inputClass}
          >
            <option value="">Choose…</option>
            {GRADES.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </Field>
        <Field id={`${idPrefix}-section`} label="Section" error={shown('section')}>
          <input
            {...control('section')}
            type="text"
            autoComplete="off"
            enterKeyHint="next"
            maxLength={50}
            value={value.section}
            onChange={(e) => onChange({ section: e.target.value })}
            className={inputClass}
          />
        </Field>
      </div>

      <Field id={`${idPrefix}-purpose`} label="What is it for?" error={shown('purpose')}>
        <textarea
          {...control('purpose')}
          rows={3}
          maxLength={300}
          value={value.purpose}
          onChange={(e) => onChange({ purpose: e.target.value })}
          className={`${inputClass} h-auto min-h-24 py-3 leading-snug`}
        />
      </Field>
    </div>
  );
};