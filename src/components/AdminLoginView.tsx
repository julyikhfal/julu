import { User } from 'firebase/auth';
import { FolderKanban, LogOut, Settings, ShieldCheck } from 'lucide-react';

interface AdminLoginViewProps {
  authReady: boolean;
  user: User | null;
  isAdmin: boolean;
  isSigningIn: boolean;
  authError: string | null;
  onGoogleLogin: () => Promise<void>;
  onLogout: () => Promise<void>;
  onGoToSessions: () => void;
  onGoToPhotographerSettings: () => void;
}

export function AdminLoginView({
  authReady,
  user,
  isAdmin,
  isSigningIn,
  authError,
  onGoogleLogin,
  onLogout,
  onGoToSessions,
  onGoToPhotographerSettings,
}: AdminLoginViewProps) {
  return (
    <section className="max-w-xl mx-auto px-4 sm:px-8 py-12 sm:py-16">
      <div className="bg-white border border-[#E5E5E2] rounded-2xl p-8 sm:p-10 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#5C5C58]">Akses Pengelola Studio</p>
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#141413]">
            Login Admin Studio
          </h2>
          <p className="text-sm text-[#5C5C58] leading-relaxed">
            Gratis 100% tanpa biaya langganan. Masuk sebagai admin untuk menyimpan data sesi
            sortir foto klien ke database cloud, mengelola riwayat pesanan, dan menyimpan kontak
            tukang foto secara permanen.
          </p>
        </div>

        {!authReady ? (
          <div className="py-6 text-sm text-[#5C5C58]">Memeriksa status sesi admin...</div>
        ) : user && isAdmin ? (
          <div className="space-y-6">
            <div className="p-4 bg-[#F8F8F7] border border-[#E5E5E2] rounded-xl flex items-center gap-4">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Admin'}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full object-cover border border-[#D4D4D0] shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-[#141413] text-white flex items-center justify-center font-semibold shrink-0">
                  {(user.email || 'A')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[#141413] truncate">
                  <ShieldCheck className="w-4 h-4 text-[#15803D] shrink-0" />
                  <span className="truncate">{user.displayName || 'Admin Studio'}</span>
                </div>
                <p className="text-xs text-[#5C5C58] font-mono truncate">{user.email}</p>
                <p className="text-xs text-[#15803D] font-medium mt-0.5">
                  Admin Terverifikasi · Penyimpanan Cloud Aktif
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onGoToSessions}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors"
              >
                <FolderKanban className="w-4 h-4" />
                <span>Buka Sesi Tersimpan</span>
              </button>

              <button
                type="button"
                onClick={onGoToPhotographerSettings}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#141413] bg-white border border-[#D4D4D0] hover:bg-[#F3F3F1] rounded-lg transition-colors"
              >
                <Settings className="w-4 h-4" />
                <span>Atur Tukang Foto</span>
              </button>
            </div>

            <div className="pt-2 border-t border-[#ECECE9] flex justify-end">
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#5C5C58] hover:text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar dari Akun Admin</span>
              </button>
            </div>
          </div>
        ) : user && !isAdmin ? (
          <div className="space-y-5">
            <div className="p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-xl space-y-1.5">
              <p className="text-sm font-semibold text-[#991B1B]">
                Akses Admin Belum Terdaftar
              </p>
              <p className="text-xs text-[#7F1D1D] leading-relaxed">
                Akun <span className="font-mono font-medium">{user.email}</span> tidak memiliki
                hak akses Admin Studio. Silakan masuk menggunakan akun admin studio yang terdaftar.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onGoogleLogin}
                disabled={isSigningIn}
                className="px-4 py-2.5 text-sm font-semibold text-white bg-[#141413] hover:bg-[#2A2A28] rounded-lg transition-colors"
              >
                {isSigningIn ? 'Memproses...' : 'Ganti Akun Google'}
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="px-4 py-2.5 text-sm font-medium text-[#5C5C58] hover:text-[#141413] border border-[#D4D4D0] rounded-lg transition-colors"
              >
                Keluar
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <ul className="space-y-2 text-sm text-[#5C5C58] border-t border-b border-[#ECECE9] py-4">
              <li>1. Gratis 100% tanpa biaya langganan, watermark, atau batas jumlah foto.</li>
              <li>2. Simpan seluruh daftar foto klien &amp; nama file asli secara terstruktur di cloud.</li>
              <li>3. Pantau status sortir tiap klien (Draft, Aktif, atau Sudah Dikirim) &amp; sinkronkan kontak studio.</li>
            </ul>

            {authError && (
              <p role="alert" className="text-xs font-medium text-[#B91C1C]">
                {authError}
              </p>
            )}

            <button
              type="button"
              onClick={onGoogleLogin}
              disabled={isSigningIn}
              className="w-full flex items-center justify-center gap-3 px-5 py-3 text-sm font-medium text-[#1F1F1F] bg-white border border-[#747775] hover:bg-[#F8F9FA] active:bg-[#EFEFEF] rounded-lg transition-colors duration-150 disabled:opacity-60"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="w-5 h-5 shrink-0"
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>{isSigningIn ? 'Menghubungkan ke Google...' : 'Sign in with Google'}</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
