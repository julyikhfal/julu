import { ActiveSection } from '../types/photo';

interface TopBarProps {
  activeSection: ActiveSection;
  onSelectSection: (section: ActiveSection) => void;
  onOpenSendModal: () => void;
  selectedCount: number;
  isAdmin: boolean;
  savedSessionCount: number;
}

export function TopBar({
  activeSection,
  onSelectSection,
  onOpenSendModal,
  selectedCount,
  isAdmin,
  savedSessionCount,
}: TopBarProps) {
  const navLinkClass = (isActive: boolean) =>
    `text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
      isActive
        ? 'text-[#141413] border-[#2563EB]'
        : 'text-[#5C5C58] border-transparent hover:text-[#141413] hover:border-[#D4D4D0]'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-[#F8F8F7]/95 backdrop-blur-sm border-b border-[#E5E5E2]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element wordmark */}
        <button
          type="button"
          onClick={() => onSelectSection('gallery')}
          className="text-xl font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2563EB]"
        >
          RonaSort
        </button>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-7">
          <button
            type="button"
            onClick={() => onSelectSection('gallery')}
            className={navLinkClass(activeSection === 'gallery')}
          >
            Galeri Sortir
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('list')}
            className={navLinkClass(activeSection === 'list')}
          >
            Daftar File
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('sessions')}
            className={`${navLinkClass(activeSection === 'sessions')} tabular-nums`}
          >
            Sesi Tersimpan{isAdmin && savedSessionCount > 0 ? ` (${savedSessionCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => onSelectSection('admin')}
            className={navLinkClass(activeSection === 'admin')}
          >
            {isAdmin ? 'Admin Studio' : 'Login Admin'}
          </button>
        </nav>

        {/* Zone 3: 1 primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenSendModal}
            className="px-4 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] active:bg-[#1E40AF] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            Kirim ke Tukang Foto{selectedCount > 0 ? ` (${selectedCount})` : ''}
          </button>
        </div>
      </div>

      {/* Mobile compact secondary nav row only below md */}
      <nav
        aria-label="Navigasi seluler"
        className="md:hidden flex items-center gap-5 px-4 py-2 border-t border-[#ECECE9] overflow-x-auto"
      >
        <button
          type="button"
          onClick={() => onSelectSection('gallery')}
          className={navLinkClass(activeSection === 'gallery')}
        >
          Galeri Sortir
        </button>
        <button
          type="button"
          onClick={() => onSelectSection('list')}
          className={navLinkClass(activeSection === 'list')}
        >
          Daftar File
        </button>
        <button
          type="button"
          onClick={() => onSelectSection('sessions')}
          className={`${navLinkClass(activeSection === 'sessions')} tabular-nums`}
        >
          Sesi Tersimpan{isAdmin && savedSessionCount > 0 ? ` (${savedSessionCount})` : ''}
        </button>
        <button
          type="button"
          onClick={() => onSelectSection('admin')}
          className={navLinkClass(activeSection === 'admin')}
        >
          {isAdmin ? 'Admin Studio' : 'Login Admin'}
        </button>
      </nav>
    </header>
  );
}
