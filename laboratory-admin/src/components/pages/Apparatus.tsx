import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, ArrowUp, ArrowDown, ChevronDown, Check } from 'lucide-react';
import type { EquipmentItem, EquipmentCategory, EducationLevel, JHSSubject } from '../../types';
import { InventoryRow, INVENTORY_GRID } from '../InventoryRow';
import { ReservationModal } from '../ReservationModal';
import { usePresence } from '../../hooks/usePresence';

interface ApparatusProps {
  equipment: EquipmentItem[];
  setEquipment: React.Dispatch<React.SetStateAction<EquipmentItem[]>>;
}

const PAGE_SIZE = 25;
const subjects: JHSSubject[] = ['Physics', 'Biology', 'Chemistry'];
const categoryOrder: EquipmentCategory[] = ['Equipment', 'Tools', 'Accessories', 'Services'];

/** An item counts as low on stock when this many (or fewer) are left. Change this number to suit the school. */
const LOW_STOCK_LIMIT = 2;
const isLowStock = (item: EquipmentItem) => item.total > 0 && item.available <= LOW_STOCK_LIMIT;

type CategoryFilter = 'All' | EquipmentCategory;
type SortKey = 'name' | 'category' | 'stock';
type SortDir = 'asc' | 'desc';
interface SortState {
  key: SortKey;
  dir: SortDir;
}

// Lowercase and strip punctuation so "beaker 500" matches "Beaker – 500 mL"
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ');

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

// "Stock" sorts by how much of the set is left, so scarce items surface first (ascending).
const stockRatio = (item: EquipmentItem) => (item.total > 0 ? item.available / item.total : 0);

const compareItems = (a: EquipmentItem, b: EquipmentItem, sort: SortState) => {
  let diff = 0;
  if (sort.key === 'stock') diff = stockRatio(a) - stockRatio(b);
  else if (sort.key === 'category') diff = collator.compare(a.category, b.category);
  if (diff === 0) diff = collator.compare(a.name, b.name);
  return sort.dir === 'asc' ? diff : -diff;
};

/* ---------- Small controls ---------- */

const tabBase =
  'flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium outline-none transition-[color,border-color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 active:scale-[0.96]';
const tabActive = 'border-indigo-600 text-slate-900 dark:border-indigo-400 dark:text-white';
const tabIdle =
  'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200';

interface ScopeTabProps {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}

const ScopeTab: React.FC<ScopeTabProps> = ({ label, count, active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`${tabBase} ${active ? tabActive : tabIdle}`}
  >
    {label}
    <span className="text-xs font-normal tabular-nums text-slate-500 dark:text-slate-400">{count}</span>
  </button>
);

interface CategoryChipProps {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
  /** Amber styling, used for the low-stock filter. */
  warn?: boolean;
}

// Visible height is 36px; the ::after pad stretches the tap area to 44px without changing the look.
const CategoryChip: React.FC<CategoryChipProps> = ({ label, count, active, onClick, warn = false }) => {
  const activeClass = warn
    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-400/30 dark:bg-amber-500/15 dark:text-amber-300'
    : 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-400/30 dark:bg-indigo-500/15 dark:text-indigo-300';
  const idleClass = warn
    ? 'border-amber-200 bg-white text-amber-800 hover:bg-amber-50 dark:border-amber-400/30 dark:bg-slate-900 dark:text-amber-300 dark:hover:bg-slate-800'
    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`relative inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium outline-none transition-[color,background-color,border-color,transform] duration-150 ease-out after:absolute after:inset-x-0 after:-inset-y-1 focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.96] ${
        active ? activeClass : idleClass
      }`}
    >
      {label}
      <span className="text-xs font-normal tabular-nums opacity-80">{count}</span>
    </button>
  );
};

interface SortHeaderProps {
  label: string;
  active: boolean;
  dir: SortDir;
  onClick: () => void;
  alignEnd?: boolean;
}

const SortHeader: React.FC<SortHeaderProps> = ({ label, active, dir, onClick, alignEnd = false }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={`Sort by ${label.toLowerCase()}${
      active ? `, currently ${dir === 'asc' ? 'ascending' : 'descending'}` : ''
    }`}
    className={`inline-flex h-11 items-center gap-1 text-xs font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
      alignEnd ? 'justify-self-end' : 'justify-self-start'
    } ${
      active
        ? 'text-slate-900 dark:text-slate-100'
        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
    }`}
  >
    {label}
    {/* Reserve the arrow's space so the label doesn't shift when sorting changes */}
    <span className="inline-flex size-3.5 items-center justify-center">
      {active && (dir === 'asc' ? <ArrowUp size={14} aria-hidden="true" /> : <ArrowDown size={14} aria-hidden="true" />)}
    </span>
  </button>
);

interface PagerButtonProps {
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}

const PagerButton: React.FC<PagerButtonProps> = ({ disabled, onClick, children }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className="h-11 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 outline-none transition-[color,background-color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-indigo-500 enabled:hover:bg-slate-50 enabled:active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:enabled:hover:bg-slate-800"
  >
    {children}
  </button>
);

/* ---------- Page ---------- */

export const Apparatus: React.FC<ApparatusProps> = ({ equipment, setEquipment }) => {
  const [selectedLevel, setSelectedLevel] = useState<EducationLevel>('JHS');
  const [selectedJhsSubject, setSelectedJhsSubject] = useState<JHSSubject>('Physics');
  const [category, setCategory] = useState<CategoryFilter>('All');
  const [lowOnly, setLowOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sort, setSort] = useState<SortState>({ key: 'name', dir: 'asc' });
  const [page, setPage] = useState(1);

  // Store only the id; always read the live item so the modal never shows stale stock
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedItem = equipment.find((i) => i.id === selectedId) ?? null;
  const isModalOpen = selectedItem !== null;

  // JHS laboratory pop-up
  const [isLabMenuOpen, setIsLabMenuOpen] = useState(false);
  const labMenu = usePresence(isLabMenuOpen, 160);
  const labWrapRef = useRef<HTMLDivElement>(null);
  const labTriggerRef = useRef<HTMLButtonElement>(null);
  const labItemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const searchRef = useRef<HTMLInputElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  // Close the lab pop-up when you press or tap anywhere outside it
  useEffect(() => {
    if (!isLabMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (labWrapRef.current && !labWrapRef.current.contains(e.target as Node)) {
        setIsLabMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [isLabMenuOpen]);

  // Move focus to the current lab once the pop-up has opened
  useEffect(() => {
    if (!labMenu.visible) return;
    const index = Math.max(0, subjects.indexOf(selectedJhsSubject));
    labItemRefs.current[index]?.focus();
  }, [labMenu.visible]);

  // "/" jumps to search (unless you're already typing or a modal is open)
  useEffect(() => {
    if (isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  // Everything in the chosen level / laboratory, before category and search narrow it down
  const scopeItems = useMemo(
    () =>
      equipment.filter(
        (item) =>
          item.level === selectedLevel && (selectedLevel !== 'JHS' || item.jhsSubject === selectedJhsSubject)
      ),
    [equipment, selectedLevel, selectedJhsSubject]
  );

  const categoryCounts = useMemo(() => {
    const result: Partial<Record<EquipmentCategory, number>> = {};
    for (const item of scopeItems) result[item.category] = (result[item.category] ?? 0) + 1;
    return result;
  }, [scopeItems]);

  const availableCategories = categoryOrder.filter((c) => (categoryCounts[c] ?? 0) > 0);

  // If the chosen category doesn't exist in this group, quietly fall back to All
  const activeCategory: CategoryFilter = category !== 'All' && !categoryCounts[category] ? 'All' : category;

  // Items running low in this group, and whether the "Low stock" filter should apply right now
  const lowCount = useMemo(() => scopeItems.filter(isLowStock).length, [scopeItems]);
  const activeLowOnly = lowOnly && lowCount > 0;

  const counts = useMemo(() => {
    const bySubject: Record<JHSSubject, number> = { Physics: 0, Biology: 0, Chemistry: 0 };
    let shs = 0;
    for (const item of equipment) {
      if (item.level === 'SHS') shs += 1;
      else if (item.jhsSubject) bySubject[item.jhsSubject] += 1;
    }
    return { bySubject, shs };
  }, [equipment]);

  const visibleItems = useMemo(() => {
    const tokens = normalize(searchQuery).trim().split(' ').filter(Boolean);
    return scopeItems
      .filter((item) => {
        if (activeCategory !== 'All' && item.category !== activeCategory) return false;
        if (activeLowOnly && !isLowStock(item)) return false;
        if (tokens.length === 0) return true;
        const haystack = normalize(`${item.name} ${item.id}`);
        return tokens.every((t) => haystack.includes(t));
      })
      .sort((a, b) => compareItems(a, b, sort));
  }, [scopeItems, activeCategory, activeLowOnly, searchQuery, sort]);

  // Back to page 1 whenever the result set changes
  useEffect(() => {
    setPage(1);
  }, [selectedLevel, selectedJhsSubject, activeCategory, activeLowOnly, searchQuery, sort]);

  const totalItems = visibleItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const pageItems = visibleItems.slice(startIndex, startIndex + PAGE_SIZE);
  const rangeStart = totalItems === 0 ? 0 : startIndex + 1;
  const rangeEnd = startIndex + pageItems.length;

  // Remount only when group, category, page or sort changes (not on every keystroke) so the fade replays calmly
  const listKey = `${selectedLevel}-${selectedJhsSubject}-${activeCategory}-${activeLowOnly}-${currentPage}-${sort.key}-${sort.dir}`;

  const handleSort = (key: SortKey) =>
    setSort((prev) =>
      prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }
    );

  const goToPage = (next: number) => {
    setPage(next);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    frameRef.current?.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  const handleSelectLab = (subject: JHSSubject) => {
    setSelectedLevel('JHS');
    setSelectedJhsSubject(subject);
    setIsLabMenuOpen(false);
    labTriggerRef.current?.focus();
  };

  const handleLabTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' && !isLabMenuOpen) {
      e.preventDefault();
      setIsLabMenuOpen(true);
    }
  };

  const handleLabMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      setIsLabMenuOpen(false);
      labTriggerRef.current?.focus();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = labItemRefs.current.filter((el): el is HTMLButtonElement => el !== null);
    if (items.length === 0) return;
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === 'ArrowDown' ? (current + 1) % items.length : (current - 1 + items.length) % items.length;
    items[next]?.focus();
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Escape') return;
    if (searchQuery) setSearchQuery('');
    else e.currentTarget.blur();
  };

  const handleUpdateStock = (id: string, amount: number) => {
    setEquipment((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const newAvailable = Math.max(0, Math.min(item.total, item.available + amount));
        return { ...item, available: newAvailable };
      })
    );
  };

  const trimmedQuery = searchQuery.trim();

  return (
    <section aria-label="Apparatus inventory" className="w-full max-w-5xl space-y-4">
      {/* Toolbar: level on the left, search on the right */}
      <div className="relative z-20 flex flex-col-reverse border-b border-slate-200 dark:border-slate-800 md:flex-row md:items-end md:justify-between md:gap-4">
        <div role="group" aria-label="Level" className="-mb-px flex items-end">
          {/* One JHS button that opens a laboratory pop-up */}
          <div ref={labWrapRef} className="relative">
            <button
              ref={labTriggerRef}
              type="button"
              aria-haspopup="menu"
              aria-expanded={isLabMenuOpen}
              onClick={() => setIsLabMenuOpen((open) => !open)}
              onKeyDown={handleLabTriggerKeyDown}
              className={`${tabBase} ${selectedLevel === 'JHS' ? tabActive : tabIdle}`}
            >
              JHS
              <span className="font-normal text-slate-500 dark:text-slate-400">{selectedJhsSubject}</span>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={`text-slate-500 transition-transform duration-200 ease-out dark:text-slate-400 ${
                  isLabMenuOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </button>

            {labMenu.mounted && (
              <div
                role="menu"
                aria-label="Choose laboratory"
                onKeyDown={handleLabMenuKeyDown}
                className={`absolute left-0 top-full z-40 mt-1 w-56 origin-top-left rounded-xl bg-white p-1.5 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.07)] ring-1 ring-slate-900/10 transition-[opacity,transform] duration-150 ease-out dark:bg-slate-900 dark:ring-white/10 ${
                  labMenu.visible
                    ? 'translate-y-0 scale-100 opacity-100'
                    : 'pointer-events-none -translate-y-1 scale-95 opacity-0'
                }`}
              >
                <p
                  role="presentation"
                  className="px-3 pb-1 pt-1.5 text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Laboratory
                </p>
                {subjects.map((subject, index) => {
                  const selected = selectedLevel === 'JHS' && selectedJhsSubject === subject;
                  return (
                    <button
                      key={subject}
                      ref={(el) => {
                        labItemRefs.current[index] = el;
                      }}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => handleSelectLab(subject)}
                      className={`flex min-h-11 w-full items-center justify-between rounded-md px-3 text-left text-sm outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
                        selected
                          ? 'bg-indigo-50 font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <span className="inline-flex size-4 items-center justify-center">
                          {selected && <Check size={16} aria-hidden="true" />}
                        </span>
                        {subject}
                      </span>
                      <span className="text-xs font-normal tabular-nums text-slate-500 dark:text-slate-400">
                        {counts.bySubject[subject]}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <ScopeTab
            label="SHS"
            count={counts.shs}
            active={selectedLevel === 'SHS'}
            onClick={() => {
              setSelectedLevel('SHS');
              setIsLabMenuOpen(false);
            }}
          />
        </div>

        <div className="w-full pb-3 md:w-80">
          <label htmlFor="apparatus-search" className="sr-only">
            Search apparatus
          </label>
          <div className="relative">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
            />
            <input
              id="apparatus-search"
              ref={searchRef}
              type="text"
              inputMode="search"
              autoComplete="off"
              spellCheck={false}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder="Search apparatus…"
              className="h-11 w-full rounded-xl border border-[#8895aa] bg-white pl-10 pr-11 text-sm text-slate-900 outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-slate-500 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-0 top-0 grid size-11 place-items-center rounded-xl text-slate-500 outline-none transition-colors duration-150 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 dark:text-slate-400 dark:hover:text-slate-100"
              >
                <X size={16} aria-hidden="true" />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-slate-300 px-1.5 text-xs text-slate-500 md:block dark:border-slate-600 dark:text-slate-400"
              >
                /
              </kbd>
            )}
          </div>
        </div>
      </div>

      {/* Category filter: All, Equipment, Tools, Accessories… with live counts for this group */}
      <div role="group" aria-label="Filter by category" className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-medium text-slate-500 dark:text-slate-400">Category</span>
        <CategoryChip
          label="All"
          count={scopeItems.length}
          active={activeCategory === 'All'}
          onClick={() => setCategory('All')}
        />
        {availableCategories.map((c) => (
          <CategoryChip
            key={c}
            label={c}
            count={categoryCounts[c] ?? 0}
            active={activeCategory === c}
            onClick={() => setCategory(c)}
          />
        ))}
        {lowCount > 0 && (
          <CategoryChip
            label={`Low stock (${LOW_STOCK_LIMIT} or fewer)`}
            count={lowCount}
            active={activeLowOnly}
            warn
            onClick={() => setLowOnly((on) => !on)}
          />
        )}
      </div>

      {/* List frame */}
      <div ref={frameRef} className="surface-frame scroll-mt-20 overflow-hidden">
        {/* Column header */}
        <div
          className={`${INVENTORY_GRID} h-11 items-center gap-x-4 border-b border-slate-200 bg-slate-50 px-4 md:px-5 dark:border-slate-800 dark:bg-slate-800/40`}
        >
          <SortHeader label="Item" active={sort.key === 'name'} dir={sort.dir} onClick={() => handleSort('name')} />
          <span className="hidden text-xs font-medium text-slate-500 md:block dark:text-slate-400">Tag</span>
          <div className="hidden md:block">
            <SortHeader
              label="Category"
              active={sort.key === 'category'}
              dir={sort.dir}
              onClick={() => handleSort('category')}
            />
          </div>
          <SortHeader
            label="In stock"
            alignEnd
            active={sort.key === 'stock'}
            dir={sort.dir}
            onClick={() => handleSort('stock')}
          />
          <span aria-hidden="true" />
        </div>

        {/* Rows or the empty state, both inside the frame */}
        {totalItems > 0 ? (
          <ul key={listKey} className="list-enter divide-y divide-slate-200 dark:divide-slate-800">
            {pageItems.map((item) => (
              <InventoryRow key={item.id} item={item} onClick={() => setSelectedId(item.id)} />
            ))}
          </ul>
        ) : (
          <div className="flex flex-col items-center px-6 py-16 text-center">
            <Search size={24} aria-hidden="true" className="mb-3 text-slate-500 dark:text-slate-400" />
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {trimmedQuery
                ? `No apparatus matches “${trimmedQuery}”${activeCategory !== 'All' ? ` in ${activeCategory}` : ''}`
                : 'Nothing is listed in this group yet'}
            </p>
            <p className="mt-1 max-w-xs text-sm text-slate-600 dark:text-slate-400">
              {trimmedQuery
                ? 'Check the spelling, try fewer words, or pick another category or group.'
                : 'Items added to this group will show up here.'}
            </p>
            {trimmedQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-4 h-11 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 outline-none transition-[color,background-color,transform] duration-150 ease-out hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.96] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Clear search
              </button>
            )}
          </div>
        )}

        {/* Pagination: always rendered, disabled buttons keep their labels */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 md:px-5 dark:border-slate-800">
          <p aria-live="polite" className="text-sm tabular-nums text-slate-600 dark:text-slate-400">
            {totalItems === 0 ? 'No items' : `Showing ${rangeStart}–${rangeEnd} of ${totalItems}`}
          </p>
          <div className="flex items-center gap-2">
            <PagerButton disabled={currentPage <= 1} onClick={() => goToPage(currentPage - 1)}>
              Previous
            </PagerButton>
            <span className="px-1 text-sm tabular-nums text-slate-600 dark:text-slate-400">
              Page {currentPage} of {totalPages}
            </span>
            <PagerButton disabled={currentPage >= totalPages} onClick={() => goToPage(currentPage + 1)}>
              Next
            </PagerButton>
          </div>
        </div>
      </div>

      {/* Modal: always rendered so it can animate out */}
      <ReservationModal
        item={selectedItem}
        type="equipment"
        onClose={() => setSelectedId(null)}
        onUpdateStock={handleUpdateStock}
      />
    </section>
  );
};