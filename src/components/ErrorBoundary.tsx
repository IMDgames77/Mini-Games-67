import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'حدث خطأ غير متوقع' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <div
        dir="rtl"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1528] p-6 text-white"
      >
        <div className="w-full max-w-md rounded-2xl border-2 border-[#4fc3f7] bg-[#13294b] p-6 text-center shadow-2xl">
          <h2 className="mb-2 text-2xl font-black text-[#ffd54f]">تعذّر متابعة الجلسة</h2>
          <p className="mb-5 text-sm font-bold text-slate-200 break-words">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="cursor-pointer rounded-xl border-2 border-black bg-[#1ed760] px-6 py-2.5 text-base font-black text-slate-950 shadow-[0_4px_0_#075921] active:translate-y-1"
          >
            إعادة تحميل اللعبة
          </button>
        </div>
      </div>
    );
  }
}
