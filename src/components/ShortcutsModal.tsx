import { useEffect } from 'react';
import { X } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const shortcuts = [
    { key: 'P / 1', label: 'Tandai foto sebagai Pilihan Edit' },
    { key: 'F / 2', label: 'Tandai foto sebagai Prioritas Cetak / Album' },
    { key: 'X / 3', label: 'Tandai foto sebagai Dilewati' },
    { key: '0 / U', label: 'Kembalikan status menjadi Belum Disortir' },
    { key: '← / →', label: 'Pindah ke foto sebelumnya atau berikutnya' },
    { key: 'Spasi / Enter', label: 'Buka foto dalam mode Layar Penuh' },
    { key: 'Esc', label: 'Tutup pratinjau atau jendela dialog' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pintasan keyboard"
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-[#E5E5E2] rounded-2xl w-full max-w-md overflow-hidden shadow-xl"
      >
        <div className="px-6 py-4 border-b border-[#E5E5E2] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#141413]">
            Pintasan Keyboard Sortir Cepat
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pintasan"
            className="p-1.5 text-[#5C5C58] hover:text-[#141413] hover:bg-[#F3F3F1] rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-3">
          {shortcuts.map((item) => (
            <div key={item.key} className="flex items-center justify-between gap-4 text-sm">
              <span className="text-[#5C5C58]">{item.label}</span>
              <kbd className="px-2.5 py-1 text-xs font-mono font-medium text-[#141413] bg-[#F8F8F7] border border-[#D4D4D0] rounded-md whitespace-nowrap">
                {item.key}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
