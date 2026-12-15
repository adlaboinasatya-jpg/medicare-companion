import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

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

  componentDidCatch(): void {
    // Keep error handling silent to avoid leaking stack traces to users
  }

  handleReload = () => {
    window.location.reload();
  };

  handleSafeReset = () => {
    try {
      localStorage.removeItem('carepluse-app-v1');
      localStorage.removeItem('dosevani-app-v1');
      localStorage.removeItem('medicare-companion-app-v3');
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F7F8F7] p-6 text-[#142426]">
          <div className="w-full max-w-md rounded-3xl border border-[#DCE5E4] bg-white p-7 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FEF2F2] text-[#DC2626]">
              <ShieldAlert className="h-7 w-7" />
            </div>
            <h1 className="mt-4 text-xl font-extrabold">
              CAREPLUSE Recovered Safely
            </h1>
            <p className="mt-2 text-sm font-medium text-[#526468]">
              An unexpected display issue occurred. Your medicine reminders are safe — tap below to refresh the screen.
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={this.handleReload}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0B5D60] py-3.5 text-sm font-extrabold text-white hover:bg-[#084547] cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Reload App</span>
              </button>
              <button
                type="button"
                onClick={this.handleSafeReset}
                className="w-full rounded-2xl border border-[#D4DFDE] bg-white py-3 text-xs font-bold text-[#526468] hover:bg-[#F4F7F7] cursor-pointer"
              >
                Clear Local Cache &amp; Restart
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
