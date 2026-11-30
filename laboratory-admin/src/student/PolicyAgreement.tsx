import React from 'react';
import { POLICY_AGREE_LABEL, POLICY_CLAUSES, POLICY_TITLE } from './policy';
import { card } from './ui';

export const POLICY_CHECKBOX_ID = 'borrow-policy';

interface PolicyAgreementProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Show the "you must agree" message */
  error?: boolean;
}

/** The borrowing policy and a required "I agree" checkbox, shown on the review screen before sending. */
export const PolicyAgreement: React.FC<PolicyAgreementProps> = ({ checked, onChange, error }) => (
  <section aria-label={POLICY_TITLE} className={`${card} space-y-3`}>
    <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">{POLICY_TITLE}</h2>

    <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-600 dark:text-slate-400">
      {POLICY_CLAUSES.map((clause) => (
        <li key={clause}>{clause}</li>
      ))}
    </ol>

    <label htmlFor={POLICY_CHECKBOX_ID} className="flex cursor-pointer items-start gap-3 pt-1">
      <input
        id={POLICY_CHECKBOX_ID}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${POLICY_CHECKBOX_ID}-error` : undefined}
        className="mt-0.5 size-5 shrink-0 accent-indigo-600"
      />
      <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{POLICY_AGREE_LABEL}</span>
    </label>

    {error && (
      <p id={`${POLICY_CHECKBOX_ID}-error`} className="text-sm text-rose-700 dark:text-rose-400">
        Please agree to the policy to send your request.
      </p>
    )}
  </section>
);