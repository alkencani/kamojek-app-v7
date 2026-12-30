import React from 'react';
import { RotateCcw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error('KamOjek UI recovered from error:', error);
  }

  handleRecoverToGuest = () => {
    try {
      const rawUser = localStorage.getItem('kamoj_v3_user');
      const parsed = rawUser ? JSON.parse(rawUser) : {};
      localStorage.setItem(
        'kamoj_v3_user',
        JSON.stringify({
          ...(parsed && typeof parsed === 'object' ? parsed : {}),
          name: '',
          email: '',
          phone: '',
          rating: 5.0,
          tripCount: 0,
          hasPasskey: false,
          onboardingDone: true,
          loggedIn: false,
        })
      );
    } catch {
      try {
        localStorage.removeItem('kamoj_v3_user');
      } catch {
        // Ignore storage errors
      }
    }
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 bg-[#141414] text-white flex items-center justify-center p-6">
          <div className="w-full max-w-[360px] rounded-3xl bg-[#1E1E1E] border border-white/12 p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-[#2E1417] border border-[#E51E2B]/40 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6 text-[#E51E2B]" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-lg font-extrabold text-white">Tampilan perlu dipulihkan</h1>
              <p className="text-xs text-white/70 leading-relaxed">
                Sesi sementara mengalami gangguan ringan. Ketuk tombol di bawah untuk kembali ke mode tamu KamOjek tanpa menutup aplikasi.
              </p>
            </div>
            <button
              type="button"
              onClick={this.handleRecoverToGuest}
              className="w-full min-h-[48px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors kamoj-keep-white"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Kembali ke Mode Tamu</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
