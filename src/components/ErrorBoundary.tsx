import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#070f24] text-[#f8fafc]">
          <div className="max-w-md w-full rounded-2xl border border-[#f4c86a]/30 bg-[#122247] p-7 text-center">
            <h1 className="text-xl font-bold mb-2" style={{ fontFamily: 'var(--font-display)' }}>
              Щось пішло не так
            </h1>
            <p className="text-sm text-[#d5e0f4] mb-5">
              Виникла тимчасова помилка під час завантаження. Спробуйте оновити сторінку.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#d93848] text-white font-bold text-sm hover:bg-[#c02b3a]"
            >
              Оновити сторінку
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
