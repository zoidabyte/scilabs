import React from 'react';
import { POLICIES, type PolicyKind } from './policy';
import { card } from './ui';

/** Kept so BorrowTab's import keeps working */
export const POLICY_CHECKBOX_ID = POLICIES.borrow.checkboxId;
export const LAB_POLICY_CHECKBOX_ID = POLICIES.lab.checkboxId;

interface PolicyAgreementProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Show the "you must agree" message */
  error?: boolean;
  /** Which policy to show. Defaults to the borrowing policy. */
  kind?: PolicyKind;
}

/** A policy and a required "I agree" checkbox, shown on the review screen before sending. */
export const PolicyAgreement: React.FC<PolicyAgreementProps> = ({ checked, onChange, error, kind = 'borrow' }) => {
  const policy = POLICIES[kind];
  const id = policy.checkboxId;

  return (
    <section aria-label={policy.title} className={`${card} space-y-3`}>
      <h2 className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">{policy.title}</h2>

      <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-600 dark:text-slate-400">
        {policy.clauses.map((clause) => (
          <li key={clause}>{clause}</li>
        ))}
      </ol>

      <label htmlFor={id} className="flex cursor-pointer items-start gap-3 pt-1">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className="mt-0.5 size-5 shrink-0 accent-indigo-600"
        />
        <span className="text-sm font-medium text-slate-900 dark:text-slate-100">{policy.agreeLabel}</span>
      </label>

      {error && (
        <p id={`${id}-error`} className="text-sm text-rose-700 dark:text-rose-400">
          Please agree to the policy to send your request.
        </p>
      )}
    </section>
  );
};