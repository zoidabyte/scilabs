import React, { useState, useEffect, useRef } from 'react';
import { Search, Filter, ChevronDown, Check, X } from 'lucide-react';
import type { EquipmentItem, EquipmentCategory, EducationLevel, JHSSubject } from '../../types';
import { InventoryCard } from '../InventoryCard';
import { ReservationModal } from '../ReservationModal';

interface ApparatusProps {
  equipment: EquipmentItem[];
  setEquipment: React.Dispatch<React.SetStateAction<EquipmentItem[]>>;
}

export const Apparatus: React.FC<ApparatusProps> = ({ equipment, setEquipment }) => {
  const [activeCategory, setActiveCategory] = useState<EquipmentCategory>('Equipment');
  const [selectedLevel, setSelectedLevel] = useState<EducationLevel>('JHS');
  const [selectedJhsSubject, setSelectedJhsSubject] = useState<JHSSubject>('Physics');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<EquipmentItem | null>(null);
  
  // Custom Dropdown State
  const [isSubjectDropdownOpen, setIsSubjectDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const categories: EquipmentCategory[] = ['Equipment', 'Tools', 'Accessories', 'Services'];
  const subjects: JHSSubject[] = ['Physics', 'Biology', 'Chemistry'];

  // Handle clicking outside the custom dropdown to close it
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsSubjectDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredItems = equipment.filter((item) => {
    const matchesCategory = item.category === activeCategory;
    const matchesLevel = item.level === selectedLevel;
    const matchesSubject = selectedLevel === 'JHS' ? item.jhsSubject === selectedJhsSubject : true;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || item.id.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesLevel && matchesSubject && matchesSearch;
  });

  const handleUpdateStock = (id: string, amount: number) => {
    setEquipment(prev => prev.map(item => {
      if (item.id === id) {
        const newAvailable = Math.max(0, Math.min(item.total, item.available + amount));
        return { ...item, available: newAvailable };
      }
      return item;
    }));
  };

  // Helper to find the index for the sliding tab animation
  const activeCategoryIndex = categories.indexOf(activeCategory);

  return (
    <div className="space-y-6">
      {/* Top Controls: Category Tabs & Search */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-200/50 dark:border-slate-800/50 pb-5">
        
        {/* Animated Segmented Tabs (Matches reference image_106496.png conceptually) */}
        <div className="relative flex items-center p-1.5 bg-slate-200/50 dark:bg-slate-800/40 backdrop-blur-md rounded-2xl w-full md:w-auto overflow-hidden">
          {/* The sliding active pill indicator */}
          <div 
            className="absolute top-1.5 bottom-1.5 w-[calc(25%-0.375rem)] bg-indigo-600 rounded-xl shadow-md shadow-indigo-500/25 transition-transform duration-300 ease-smooth"
            style={{ transform: `translateX(${activeCategoryIndex * 100}%)` }}
          />
          
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`relative z-10 flex-1 md:w-28 py-2 text-xs font-semibold transition-colors duration-300 ease-smooth ${
                activeCategory === cat
                  ? 'text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Interactive Search Bar */}
        <div className="relative w-full md:w-72 group">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-indigo-500 transition-colors duration-300" />
          <input
            type="text"
            placeholder="Search apparatus..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-10 py-2.5 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md border border-slate-200 dark:border-slate-800 rounded-xl text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-500/50 focus:ring-4 focus:ring-indigo-500/10 transition-all duration-300 shadow-sm"
          />
          {searchQuery && (
            <button 
              onClick={() => setSearchQuery('')} 
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Filter Bar: Level & Custom Subject Dropdown */}
      <div className="inline-flex flex-wrap items-center gap-3 glass px-3 py-2 rounded-2xl">
        
        {/* Animated JHS/SHS Toggle */}
        <div className="relative flex items-center bg-slate-100/50 dark:bg-slate-800/50 p-1 rounded-xl w-32">
           <div 
            className={`absolute top-1 bottom-1 w-[calc(50%-0.25rem)] bg-white dark:bg-slate-700 rounded-lg shadow-sm transition-transform duration-300 ease-smooth ${
              selectedLevel === 'SHS' ? 'translate-x-full' : 'translate-x-0'
            }`}
          />
          <button
            onClick={() => setSelectedLevel('JHS')}
            className={`relative z-10 flex-1 py-1.5 text-xs font-bold transition-colors duration-300 ${
              selectedLevel === 'JHS' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            JHS
          </button>
          <button
            onClick={() => setSelectedLevel('SHS')}
            className={`relative z-10 flex-1 py-1.5 text-xs font-bold transition-colors duration-300 ${
              selectedLevel === 'SHS' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }`}
          >
            SHS
          </button>
        </div>

        {/* Custom Subject Dropdown (Only shows if JHS) */}
        {selectedLevel === 'JHS' && (
          <>
            <div className="w-px h-6 bg-slate-200 dark:bg-slate-800 mx-1" />
            
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setIsSubjectDropdownOpen(!isSubjectDropdownOpen)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors duration-200"
              >
                <Filter size={14} className="text-indigo-500" />
                {selectedJhsSubject}
                <ChevronDown size={14} className={`text-slate-400 transition-transform duration-300 ${isSubjectDropdownOpen ? 'rotate-180' : 'rotate-0'}`} />
              </button>

              {/* Dropdown Menu Portal */}
              {isSubjectDropdownOpen && (
                <div className="absolute top-full left-0 mt-2 w-48 glass rounded-xl p-1.5 z-50 animate-dropdown-open origin-top">
                  {subjects.map((subject) => (
                    <button
                      key={subject}
                      onClick={() => {
                        setSelectedJhsSubject(subject);
                        setIsSubjectDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors duration-150 ${
                        selectedJhsSubject === subject 
                          ? 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400' 
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      {subject}
                      {selectedJhsSubject === subject && <Check size={14} className="text-indigo-600 dark:text-indigo-400" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Grid Display */}
      {/* We use a key tied to filters so the staggered animation re-triggers cleanly when content changes */}
      <div key={`${activeCategory}-${selectedLevel}-${selectedJhsSubject}-${searchQuery}`}>
        {filteredItems.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredItems.map((item, index) => (
              <InventoryCard 
                key={item.id} 
                item={item} 
                index={index} 
                onClick={() => setSelectedItem(item)} 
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

      {/* Modal */}
      {selectedItem && (
        <ReservationModal
          item={selectedItem}
          type="equipment"
          onClose={() => setSelectedItem(null)}
          onUpdateStock={handleUpdateStock}
        />
      )}
    </div>
  );
};