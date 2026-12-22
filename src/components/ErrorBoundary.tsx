import React from 'react';

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Uncaught app error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-dvh items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white/95 p-6 text-center shadow-xl">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-3xl">
              😵
            </div>
            <h1 className="text-lg font-black text-stone-900">
              畫面發生預期外的錯誤
            </h1>
            <p className="mt-2 break-words rounded-xl bg-stone-50 p-3 font-mono text-xs text-rose-700">
              {this.state.error.message || String(this.state.error)}
            </p>
            <div className="mt-5 flex justify-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-2xl bg-stone-900 px-5 py-2.5 text-sm font-black text-white transition hover:bg-stone-800"
              >
                重新整理頁面
              </button>
              <button
                type="button"
                onClick={() => {
                  window.location.href = window.location.pathname;
                }}
                className="rounded-2xl border border-stone-200 bg-white px-4 py-2.5 text-sm font-bold text-stone-700 transition hover:bg-stone-50"
              >
                回到首頁
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
