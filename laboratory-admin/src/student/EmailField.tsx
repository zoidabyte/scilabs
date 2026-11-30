import React, { useState } from 'react';
import { isValidEmail, loadEmail, saveEmail } from './notify';

interface EmailFieldProps {
  /** Keeps element ids unique when the field appears on more than one tab. */
  idPrefix: string;
}

/** Optional email box. It is remembered on this phone and used to tell the student when the admin answers. */
export const EmailField: React.FC<EmailFieldProps> = ({ idPrefix }) => {
  const [email, setEmail] = useState(loadEmail);
  const [touched, setTouched] = useState(false);

  const invalid = touched && email.trim() !== '' && !isValidEmail(email);
  const hintId = `${idPrefix}-email-hint`;

  return (
    <div className="space-y-1">
      <label htmlFor={`${idPrefix}-email`} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
        Email <span className="font-normal text-slate-600 dark:text-slate-400">(optional)</span>
      </label>
      <input
        id={`${idPrefix}-email`}
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={254}
        value={email}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={hintId}
        placeholder="name@gmail.com"
        onChange={(e) => {
          setEmail(e.target.value);
          saveEmail(e.target.value);
        }}
        onBlur={() => setTouched(true)}
        className={`h-12 w-full rounded-lg border bg-white px-3 text-base text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:bg-slate-900 dark:text-slate-100 ${
          invalid ? 'border-red-500' : 'border-slate-300 dark:border-slate-700'
        }`}
      />
      <p id={hintId} className={`text-sm ${invalid ? 'text-red-700 dark:text-red-400' : 'text-slate-600 dark:text-slate-400'}`}>
        {invalid
          ? 'That email doesn’t look right. Check it, or clear the box to skip.'
          : 'We’ll email you when the admin approves or rejects this request. If you don’t see it, please check your Spam folder.'}
      </p>
    </div>
  );
};