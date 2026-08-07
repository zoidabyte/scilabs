import React, { useState } from 'react';
import { Search, Filter } from 'lucide-react';
import { EquipmentItem, EquipmentCategory, EducationLevel, JHSSubject } from '../types';
import { InventoryCard } from '../components/InventoryCard';
import { ReservationModal } from '../components/ReservationModal';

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

  const categories: EquipmentCategory[] = ['Equipment', 'Tools', 'Accessories', 'Services'];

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

  return (
    <div className="space-y-6">
      {/* Category Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-2 bg-slate-200/60 dark:bg-slate-800/60 p-1.5 rounded-2xl">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                activeCategory === cat
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Search Bar */}
        <div className="relative w-full sm:w-64">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search apparatus..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-indigo-500 transition"
          />
        </div>
      </div>

      {/* Level & Subject Selector */}
      <div className="flex items-center gap-4 bg-white/60 dark:bg-slate-900/60 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800/80">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSelectedLevel('JHS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              selectedLevel === 'JHS' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300' : 'text-slate-500'
            }`}
          >
            JHS
          </button>
          <button
            onClick={() => setSelectedLevel('SHS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              selectedLevel === 'SHS' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300' : 'text-slate-500'
            }`}
          >
            SHS
          </button>
        </div>

        {selectedLevel === 'JHS' && (
          <div className="flex items-center gap-2 pl-4 border-l border-slate-200 dark:border-slate-800">
            <Filter size={14} className="text-slate-400" />
            <select
              value={selectedJhsSubject}
              onChange={(e) => setSelectedJhsSubject(e.target.value as JHSSubject)}
              className="bg-transparent text-xs font-semibold text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer"
            >
              <option value="Physics">Physics</option>
              <option value="Biology">Biology</option>
              <option value="Chemistry">Chemistry</option>
            </select>
          </div>
        )}
      </div>

      {/* Grid Display */}
      {filteredItems.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredItems.map((item) => (
            <InventoryCard 
              key={item.id} 
              item={item} 
              onClick={() => setSelectedItem(item)} 
            />
          ))}
        </div>
      ) : (
        <div className="py-12 text-center text-slate-400 text-xs">
          No apparatus found matching your criteria.
        </div>
      )}

      {/* Modal */}
      <ReservationModal
        item={selectedItem}
        type="equipment"
        onClose={() => setSelectedItem(null)}
        onUpdateStock={handleUpdateStock}
      />
    </div>
  );
};