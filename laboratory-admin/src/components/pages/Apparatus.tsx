import React, { useState, useEffect, useRef } from 'react';
import { Search, Filter, ChevronDown, Check, X } from 'lucide-react';
import type { EquipmentItem, EducationLevel, JHSSubject } from '../../types';
import { InventoryCard } from '../InventoryCard';
import { ReservationModal } from '../ReservationModal';
import { usePresence } from '../../hooks/usePresence';

interface ApparatusProps {
  equipment: EquipmentItem[];
  setEquipment: React.Dispatch<React.SetStateAction<EquipmentItem[]>>;
}

// Lowercase and strip punctuation so "beaker 500" matches "Beaker – 500 mL"
const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ');

const subjects: JHSSubject[] = ['Physics', 'Biology', 'Chemistry'];

export const Apparatus: React.FC<ApparatusProps> = ({ equipment, setEquipment }) => {
  const [selectedLevel, setSelectedLevel] = useState<EducationLevel>('JHS');
  const [selectedJhsSubject, setSelectedJhsSubject] = useState<JHSSubject>('Physics');
  const [searchQuery, setSearchQuery] = useState('');

  // Store only the id; always read the live item so the modal never shows stale stock
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selectedItem = equipment.find((i) => i.id === selectedId) ?? null;

  const [isSubjectDropdownOpen, setIsSubjectDropdownOpen] = useState(false);
  const subjectMenu = usePresence(isSubjectDropdownOpen, 200);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsSubjectDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const tokens = normalize(searchQuery).trim().split(' ').filter(Boolean);

  const filteredItems = equipment.filter((item) => {
    const matchesLevel = item.level === selectedLevel;
    const matchesSubject = selectedLevel === 'JHS' ? item.jhsSubject === selectedJhsSubject : true;
    const haystack = normalize(`${item.name} ${item.id}`);
    const matchesSearch = tokens.every((t) => haystack.includes(t));
    return matchesLevel && matchesSubject && matchesSearch;
  });

  const handleUpdateStock = (id: string, amount: number) => {
    setEquipment((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const newAvailable = Math.max(0, Math.min(item.total, item.available + amount));
        return { ...item, available: newAvailable };
      })
    );
  };

  return (
    <div className="space-y-6">
      {/* Upper Control Bar */}
      <div className="relative z-30 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 border-b border-slate-200/50 dark:border-slate-800/50 pb-5">
        {/* Filter Bar */}
        <div className="inline-flex items-center gap-4 bg-white/85 dark:bg-slate-900/85 border border-slate-200/60 dark:border-slate-700/50 px-4 py-2.5 rounded-2xl shadow-sm w-fit">
          {/* JHS / SHS Toggle */}
          <div className="relative flex items-center bg-slate-100/50 dark:bg-slate-800/50 p-1.5 rounded-xl w-40">
            <div
              className={`absolute top-1.5 bottom-1.5 w-[calc(50%-0.375rem)] bg-white dark:bg-slate-700 rounded-lg shadow-sm transition-transform duration-300 ease-smooth ${
                selectedLevel === 'SHS' ? 'translate-x-full' : 'translate-x-0'
              }`}
            />
            <button
              onClick={() => setSelectedLevel('JHS')}
              className={`relative z-10 flex-1 py-2 text-sm font-bold transition-colors duration-300 ${
                selectedLevel === 'JHS'
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              JHS
            </button>
            <button
              onClick={() => setSelectedLevel('SHS')}
              className={`relative z-10 flex-1 py-2 text-sm font-bold transition-colors duration-300 ${
                selectedLevel === 'SHS'
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              SHS
            </button>
          </div>

          {/* Subject Dropdown (JHS only) */}
          {selectedLevel === 'JHS' && (
            <>
              <div className="w-px h-7 bg-slate-200 dark:bg-slate-800" />

              <div className="relative z-50" ref={dropdownRef}>
                <button
                  onClick={() => setIsSubjectDropdownOpen(!isSubjectDropdownOpen)}
                  aria-haspopup="listbox"
                  aria-expanded={isSubjectDropdownOpen}
                  className="flex items-center gap-2.5 px-4 py-2 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 border border-slate-200/60 dark:border-slate-700/60 active:scale-[0.97] transition-all duration-200"
                >
                  <Filter size={16} className="text-indigo-500" />
                  {selectedJhsSubject}
                  <ChevronDown
                    size={16}
                    className={`text-slate-400 transition-transform duration-300 ease-smooth ${
                      isSubjectDropdownOpen ? 'rotate-180' : 'rotate-0'
                    }`}
                  />
                </button>

                {subjectMenu.mounted && (
                  <div
                    className={`absolute top-full left-0 mt-2 w-52 bg-white dark:bg-slate-900 rounded-xl p-2 z-50 shadow-xl border border-slate-200 dark:border-slate-700 origin-top transition-all duration-200 ease-smooth ${
                      subjectMenu.visible
                        ? 'opacity-100 translate-y-0 scale-100'
                        : 'opacity-0 -translate-y-1 scale-95 pointer-events-none'
                    }`}
                  >
                    {subjects.map((subject) => (
                      <button
                        key={subject}
                        onClick={() => {
                          setSelectedJhsSubject(subject);
                          setIsSubjectDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 ${
                          selectedJhsSubject === subject
                            ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {subject}
                        {selectedJhsSubject === subject && (
                          <Check size={16} className="text-indigo-600 dark:text-indigo-400" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Search Bar */}
        <div className="relative w-full md:w-80 group">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors duration-300"
          />
          <input
            type="text"
            placeholder="Search apparatus..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-10 py-3 bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500/50 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300 shadow-sm"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Grid Display */}
      <div className="relative z-10">
        {filteredItems.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredItems.map((item, index) => (
              <InventoryCard
                key={item.id}
                item={item}
                index={index}
                onClick={() => setSelectedId(item.id)}
              />
            ))}
          </div>
        ) : (
          <div className="py-20 flex flex-col items-center justify-center text-center animate-fade-in-up">
            <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800/50 rounded-2xl flex items-center justify-center mb-4 text-slate-400">
              <Search size={28} />
            </div>
            <h3 className="text-slate-800 dark:text-slate-200 font-bold text-sm mb-1">No apparatus found</h3>
            <p className="text-slate-500 dark:text-slate-400 text-xs max-w-[250px]">
              We couldn't find anything matching your current filters and search criteria.
            </p>
          </div>
        )}
      </div>

      {/* Modal: always rendered so it can animate out */}
      <ReservationModal
        item={selectedItem}
        type="equipment"
        onClose={() => setSelectedId(null)}
        onUpdateStock={handleUpdateStock}
      />
    </div>
  );
};