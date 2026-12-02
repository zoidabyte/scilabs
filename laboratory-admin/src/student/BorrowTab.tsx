import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { usePresence } from '../hooks/usePresence';
import type { EquipmentItem } from '../types';
import { formatDayShort, fromDateKey, toDateKey } from '../utils/schedule';
import { SYNC_ENABLED, type Basket } from './hooks';
import {
  MAX_BASKET_ITEMS,
  newRequestId,
  validateDetails,
  validateNeededOn,
  type DetailsInput,
} from './logic';
import { useBookingSettings } from '../lib/bookingSettings';
import { EmailField } from './EmailField';
import { db } from './firebase';
import { isValidEmail, loadEmail } from './notify';
import { playSfx } from '../lib/sfx';
import { PolicyAgreement, POLICY_CHECKBOX_ID } from './PolicyAgreement';
import { policyAcceptance } from './policy';
import type { BorrowRequest, RequestedItem, StudentProfile } from './types';
import {
  DetailsFields,
  RadioChip,
  Stepper,
  TestModeNotice,
  btnPrimary,
  btnSecondary,
  card,
  focusFirstError,
  inputClass,
} from './ui';

type Scope = 'Physics' | 'Biology' | 'Chemistry' | 'SHS';
const SCOPES: Scope[] = ['Physics', 'Biology', 'Chemistry', 'SHS'];

// Lowercase and strip punctuation so "beaker 500" matches "Beaker – 500 mL"
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

const validateReturnBy = (returnBy: string, neededOn: string, maxLoanDays: number): string => {
  if (!DATE_KEY.test(returnBy)) return 'Choose the date you will return it.';
  if (DATE_KEY.test(neededOn)) {
    if (returnBy < neededOn) return 'The return date can’t be before the date you need it.';
    const start = fromDateKey(neededOn);
    const latest = toDateKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + maxLoanDays));
    if (returnBy > latest) return `Apparatus can be kept for up to ${maxLoanDays} days.`;
  }
  return '';
};

interface BorrowTabProps {
  equipment: EquipmentItem[];
  basket: Basket;
  basketItems: RequestedItem[];
  profile: StudentProfile;
  onProfileChange: (patch: Partial<StudentProfile>) => void;
  onSubmit: (request: BorrowRequest, student: StudentProfile) => void;
  onViewRequests: () => void;
}

type View = 'browse' | 'review' | 'done';

export const BorrowTab: React.FC<BorrowTabProps> = ({
  equipment,
  basket,
  basketItems,
  profile,
  onProfileChange,
  onSubmit,
  onViewRequests,
}) => {
  const todayKey = toDateKey(new Date());
  const { settings } = useBookingSettings(db);

  const [view, setView] = useState<View>('browse');
  const [scope, setScope] = useState<Scope>('Physics');
  const [query, setQuery] = useState('');
  const [purpose, setPurpose] = useState('');
  const [neededOn, setNeededOn] = useState(todayKey);
  const [returnBy, setReturnBy] = useState(todayKey);
  const [agreed, setAgreed] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [submitted, setSubmitted] = useState<BorrowRequest | null>(null);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  // On each new screen: back to the top and move focus to its heading (screen readers announce it)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    headingRef.current?.focus();
  }, [view]);

  const bar = usePresence(view === 'browse' && basket.count > 0, 180);
  const lastCount = useRef(0);
  if (basket.count > 0) lastCount.current = basket.count;
  const barCount = basket.count > 0 ? basket.count : lastCount.current;

  const items = useMemo(() => {
    const tokens = normalize(query).trim().split(' ').filter(Boolean);
    return equipment
      .filter((item) => {
        const inScope = scope === 'SHS' ? item.level === 'SHS' : item.level === 'JHS' && item.jhsSubject === scope;
        if (!inScope) return false;
        if (tokens.length === 0) return true;
        const haystack = normalize(`${item.name} ${item.id}`);
        return tokens.every((t) => haystack.includes(t));
      })
      .sort((a, b) => collator.compare(a.name, b.name));
  }, [equipment, scope, query]);

  const maxByName = (id: string) => equipment.find((e) => e.id === id)?.available ?? 0;
  const atLimit = basket.count >= MAX_BASKET_ITEMS;

  const details: DetailsInput = { ...profile, purpose };
  const errors = validateDetails(details);
  const neededOnError = validateNeededOn(neededOn, todayKey);
  const returnByError = validateReturnBy(returnBy, neededOn, settings.maxLoanDays);

  // Same-day return is the default; moving "needed on" later pulls the return date along with it
  const handleNeededOnChange = (value: string) => {
    setNeededOn(value);
    if (DATE_KEY.test(value) && returnBy < value) setReturnBy(value);
  };

  const handleDetailsChange = (patch: Partial<DetailsInput>) => {
    const { purpose: nextPurpose, ...rest } = patch;
    if (Object.keys(rest).length > 0) onProfileChange(rest);
    if (nextPurpose !== undefined) setPurpose(nextPurpose);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAttempted(true);
    if (Object.keys(errors).length > 0) {
      focusFirstError('borrow', errors);
      playSfx('error');
      return;
    }
    if (neededOnError) {
      document.getElementById('borrow-needed-on')?.focus();
      playSfx('error');
      return;
    }
    if (returnByError) {
      document.getElementById('borrow-return-by')?.focus();
      playSfx('error');
      return;
    }
    if (!isValidEmail(loadEmail())) {
      document.getElementById('borrow-email')?.focus();
      playSfx('error');
      return;
    }
    if (!agreed) {
      document.getElementById(POLICY_CHECKBOX_ID)?.focus();
      playSfx('error');
      return;
    }
    if (basketItems.length === 0) {
      playSfx('error');
      return;
    }

    const student: StudentProfile = {
      name: profile.name.trim(),
      grade: profile.grade,
      section: profile.section.trim(),
    };
    const request: BorrowRequest = {
      kind: 'borrow',
      id: newRequestId(),
      createdAt: new Date().toISOString(),
      status: 'Pending',
      student,
      purpose: purpose.trim(),
      items: basketItems,
      neededOn,
      returnBy,
      policyAccepted: policyAcceptance(),
    };
    onSubmit(request, student);
    playSfx('success');
    setSubmitted(request);
    setView('done');
  };

  const startAnother = () => {
    setSubmitted(null);
    setPurpose('');
    setAgreed(false);
    setAttempted(false);
    setView('browse');
  };

  /* ---------- Done ---------- */
  if (view === 'done' && submitted) {
    return (
      <div className="space-y-5">
        <div className="grid size-14 place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
          <Check size={28} aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">
            {SYNC_ENABLED ? 'Request sent' : 'Request saved'}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400">
            Reference <span className="font-mono text-slate-900 dark:text-slate-100">{submitted.id}</span>
          </p>
        </div>

        <section aria-label="Your request" className={`${card} space-y-3`}>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Needed on {formatDayShort(submitted.neededOn)}
            {submitted.returnBy ? ` · Return by ${formatDayShort(submitted.returnBy)}` : ''}
          </p>
          <ul className="space-y-1">
            {submitted.items.map((i) => (
              <li key={i.id} className="flex justify-between gap-3 text-base text-slate-900 dark:text-slate-100">
                <span className="min-w-0">{i.name}</span>
                <span className="shrink-0 tabular-nums text-slate-600 dark:text-slate-400">× {i.qty}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-slate-600 dark:text-slate-400">{submitted.purpose}</p>
        </section>

        {!SYNC_ENABLED && <TestModeNotice />}

        <div className="grid gap-3">
          <button type="button" onClick={onViewRequests} className={btnPrimary}>
            View my requests
          </button>
          <button type="button" onClick={startAnother} className={btnSecondary}>
            Make another request
          </button>
        </div>
      </div>
    );
  }

  /* ---------- Review ---------- */
  if (view === 'review') {
    return (
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <button
          type="button"
          onClick={() => setView('browse')}
          className="-ml-2 inline-flex h-11 items-center gap-1 rounded-lg px-2 text-base font-medium text-indigo-700 outline-none hover:bg-indigo-50 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
        >
          <ChevronLeft size={20} aria-hidden="true" />
          Back to apparatus
        </button>

        <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">
          Review your request
        </h1>

        {basketItems.length === 0 ? (
          <section className={`${card} space-y-3 text-center`}>
            <p className="text-base font-medium text-slate-900 dark:text-slate-100">Your list is empty</p>
            <p className="text-sm text-slate-600 dark:text-slate-400">Add the apparatus you need first.</p>
            <button type="button" onClick={() => setView('browse')} className={btnPrimary}>
              Choose apparatus
            </button>
          </section>
        ) : (
          <>
            <section aria-label="Apparatus you chose" className="surface-frame">
              <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                {basketItems.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="min-w-0 text-base font-medium text-slate-900 dark:text-slate-100">{item.name}</span>
                    <Stepper
                      name={item.name}
                      qty={item.qty}
                      max={maxByName(item.id)}
                      onChange={(qty) => basket.setQty(item.id, qty, maxByName(item.id))}
                    />
                  </li>
                ))}
              </ul>
            </section>

            <section aria-label="Your details" className={`${card} space-y-4`}>
              <div className="space-y-2">
                <label htmlFor="borrow-needed-on" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Needed on
                </label>
                <input
                  id="borrow-needed-on"
                  type="date"
                  min={todayKey}
                  value={neededOn}
                  onChange={(e) => handleNeededOnChange(e.target.value)}
                  aria-invalid={attempted && neededOnError ? true : undefined}
                  aria-describedby={attempted && neededOnError ? 'borrow-needed-on-error' : undefined}
                  className={inputClass}
                />
                {attempted && neededOnError && (
                  <p id="borrow-needed-on-error" className="text-sm text-rose-700 dark:text-rose-400">
                    {neededOnError}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <label htmlFor="borrow-return-by" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Return by
                </label>
                <input
                  id="borrow-return-by"
                  type="date"
                  min={neededOn}
                  value={returnBy}
                  onChange={(e) => setReturnBy(e.target.value)}
                  aria-invalid={attempted && returnByError ? true : undefined}
                  aria-describedby="borrow-return-by-help"
                  className={inputClass}
                />
                <p id="borrow-return-by-help" className="text-sm text-slate-600 dark:text-slate-400">
                  The day you will bring it back to the laboratory. Late returns are reported to the admin.
                </p>
                {attempted && returnByError && (
                  <p className="text-sm text-rose-700 dark:text-rose-400">{returnByError}</p>
                )}
              </div>

              <DetailsFields
                idPrefix="borrow"
                value={details}
                errors={errors}
                attempted={attempted}
                onChange={handleDetailsChange}
              />

              <EmailField
                idPrefix="borrow"
                showError={attempted}
                hint="We’ll email you when the admin answers, and remind you before the apparatus is due back. If you don’t see it, please check your Spam folder."
              />
            </section>

            <PolicyAgreement checked={agreed} onChange={setAgreed} error={attempted && !agreed} />

            <button type="submit" className={btnPrimary}>
              Send request
            </button>
          </>
        )}
      </form>
    );
  }

  /* ---------- Browse ---------- */
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">
          Borrow apparatus
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400">
          Pick what you need, then review and send your request.
        </p>
      </div>

      {/* Search and group stay in view while you scroll the list */}
      <div className="sticky top-14 z-10 -mx-4 space-y-3 bg-slate-50/95 px-4 pb-3 pt-1 dark:bg-slate-950/95">
        <div className="relative">
          <label htmlFor="borrow-search" className="sr-only">
            Search apparatus
          </label>
          <Search
            size={18}
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
          />
          <input
            id="borrow-search"
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apparatus…"
            className={`${inputClass} pl-11 pr-12`}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-0 top-0 grid size-12 place-items-center rounded-xl text-slate-600 outline-none hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-400 dark:hover:text-slate-100"
            >
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </div>

        <div role="radiogroup" aria-label="Laboratory group" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {SCOPES.map((s) => (
            <RadioChip
              key={s}
              name="borrow-scope"
              value={s}
              checked={scope === s}
              onChange={() => setScope(s)}
              wrapperClassName="shrink-0"
              className="px-5"
            >
              {s}
            </RadioChip>
          ))}
        </div>
      </div>

      {atLimit && (
        <p role="status" className="text-sm text-slate-600 dark:text-slate-400">
          You can request up to {MAX_BASKET_ITEMS} different items at a time.
        </p>
      )}

      {items.length > 0 ? (
        <ul aria-label="Apparatus" className="surface-frame divide-y divide-slate-200 dark:divide-slate-800">
          {items.map((item) => {
            const qty = basket.qtyById[item.id] ?? 0;
            const none = item.available === 0;
            return (
              <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="line-clamp-2 break-words text-base font-medium text-slate-900 dark:text-slate-100">
                    {item.name}
                  </p>
                  <p
                    className={`text-sm ${
                      none ? 'font-medium text-rose-700 dark:text-rose-400' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {none ? 'None left' : `${item.available} available`}
                  </p>
                </div>
                {!none && (
                  <Stepper
                    name={item.name}
                    qty={qty}
                    max={item.available}
                    addDisabled={atLimit}
                    onChange={(next) => basket.setQty(item.id, next, item.available)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <section className={`${card} space-y-1 py-10 text-center`}>
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            {query.trim() ? `Nothing matches “${query.trim()}”` : 'Nothing listed here yet'}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {query.trim() ? 'Check the spelling, try fewer words, or pick another group.' : 'Try another group.'}
          </p>
        </section>
      )}

      <p aria-live="polite" className="text-center text-sm tabular-nums text-slate-600 dark:text-slate-400">
        {items.length} {items.length === 1 ? 'item' : 'items'}
      </p>

      {/* Review bar, above the tab bar, only when something is chosen */}
      {bar.mounted && (
        <div
          className={`fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] z-20 px-4 pb-3 transition-[opacity,transform] duration-200 ease-out ${
            bar.visible ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-2 opacity-0'
          }`}
        >
          <div className="mx-auto max-w-md">
            <button type="button" onClick={() => setView('review')} className={`${btnPrimary} justify-between shadow-lg`}>
              <span>Review request</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                {barCount} {barCount === 1 ? 'item' : 'items'}
                <ChevronRight size={18} aria-hidden="true" />
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};