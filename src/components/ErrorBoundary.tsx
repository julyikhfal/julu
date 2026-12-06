import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Terjadi kesalahan pada aplikasi.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught app error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F8F7] text-[#141413] flex items-center justify-center p-6">
          <div className="bg-white border border-[#E5E5E2] rounded-2xl p-8 max-w-md w-full space-y-4">
            <h1 className="font-serif text-2xl font-semibold text-[#141413]">
              Terjadi Kendala Sementara
            </h1>
            <p className="text-sm text-[#5C5C58] leading-relaxed">
              Sistem mengalami gangguan saat memproses data. Silakan muat ulang halaman untuk
              melanjutkan.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-[#141413] hover:bg-[#2A2A28] rounded-lg transition-colors"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
