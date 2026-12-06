import { Columns2, Keyboard, LayoutGrid, List, Search } from 'lucide-react';
import { FilterTab, SortMode, ViewDensity } from '../types/photo';

interface FilterToolbarProps {
  activeFilter: FilterTab;
  onFilterChange: (filter: FilterTab) => void;
  counts: Record<FilterTab, number>;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sortMode: SortMode;
  onSortChange: (mode: SortMode) => void;
  density: ViewDensity;
  onDensityChange: (density: ViewDensity) => void;
  visibleCount: number;
  onBatchSelectVisible: () => void;
  onResetStatuses: () => void;
  onOpenShortcuts: () => void;
}

export function FilterToolbar({
  activeFilter,
  onFilterChange,
  counts,
  searchQuery,
  onSearchChange,
  sortMode,
  onSortChange,
  density,
  onDensityChange,
  visibleCount,
  onBatchSelectVisible,
  onResetStatuses,
  onOpenShortcuts,
}: FilterToolbarProps) {
  const tabs: { key: FilterTab; label: string }[] = [
    { key: 'all', label: 'Semua' },
    { key: 'selected', label: 'Semua Terpilih' },
    { key: 'print', label: 'Cetak / Album' },
    { key: 'pick', label: 'Pilihan Edit' },
    { key: 'unreviewed', label: 'Belum Disortir' },
    { key: 'skip', label: 'Dilewati' },
  ];

  return (
    <div className="bg-[#F8F8F7] border-b border-[#E5E5E2]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 py-4 space-y-3">
        {/* Row 1: Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Filter status foto"
            className="flex items-center gap-1 p-1 bg-[#ECECE9] rounded-lg overflow-x-auto max-w-full"
          >
            {tabs.map((tab) => {
              const isActive = activeFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onFilterChange(tab.key)}
                  className={`px-3 py-1.5 text-xs sm:text-[13px] font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 tabular-nums ${
                    isActive
                      ? 'bg-white text-[#141413] shadow-xs'
                      : 'text-[#5C5C58] hover:text-[#141413]'
                  }`}
                >
                  {tab.label} ({counts[tab.key]})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {visibleCount > 0 && (
              <button
                type="button"
                onClick={onBatchSelectVisible}
                className="px-3 py-2 text-xs font-medium text-[#141413] bg-white border border-[#D4D4D0] hover:bg-[#F3F3F1] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                Pilih Semua Tampil
              </button>
            )}
            {counts.selected + counts.skip > 0 && (
              <button
                type="button"
                onClick={onResetStatuses}
                className="px-3 py-2 text-xs font-medium text-[#5C5C58] hover:text-[#141413] hover:bg-[#ECECE9] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                Reset Pilihan
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Search, Sort, View Mode */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#73736E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari nama file foto (mis. DSC_0412)..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#D4D4D0] rounded-lg text-[#141413] placeholder:text-[#8A8A84] focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15"
            />
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-auto">
            <label className="flex items-center gap-2 text-xs text-[#5C5C58] whitespace-nowrap">
              <span>Urutkan</span>
              <select
                value={sortMode}
                onChange={(e) => onSortChange(e.target.value as SortMode)}
                className="px-2.5 py-2 text-xs font-medium bg-white border border-[#D4D4D0] rounded-lg text-[#141413] focus:outline-none focus:border-[#2563EB]"
              >
                <option value="name-asc">Nama File (A–Z)</option>
                <option value="name-desc">Nama File (Z–A)</option>
                <option value="status">Status Sortir</option>
              </select>
            </label>

            <div className="flex items-center gap-1 p-1 bg-[#ECECE9] rounded-lg">
              <button
                type="button"
                onClick={() => onDensityChange('large')}
                title="Grid Besar (2–3 kolom)"
                aria-label="Tampilan grid besar"
                className={`p-1.5 rounded-md transition-colors ${
                  density === 'large' ? 'bg-white text-[#141413] shadow-xs' : 'text-[#5C5C58] hover:text-[#141413]'
                }`}
              >
                <Columns2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onDensityChange('medium')}
                title="Grid Standar (4 kolom)"
                aria-label="Tampilan grid standar"
                className={`p-1.5 rounded-md transition-colors ${
                  density === 'medium' ? 'bg-white text-[#141413] shadow-xs' : 'text-[#5C5C58] hover:text-[#141413]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onDensityChange('list')}
                title="Daftar Nama File"
                aria-label="Tampilan daftar nama file"
                className={`p-1.5 rounded-md transition-colors ${
                  density === 'list' ? 'bg-white text-[#141413] shadow-xs' : 'text-[#5C5C58] hover:text-[#141413]'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenShortcuts}
              title="Pintasan keyboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#5C5C58] hover:text-[#141413] bg-white border border-[#D4D4D0] hover:bg-[#F3F3F1] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Keyboard className="w-3.5 h-3.5" />
              <span>Pintasan</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
