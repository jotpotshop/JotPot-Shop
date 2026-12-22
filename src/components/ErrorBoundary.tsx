import React from 'react';
import { AlertCircle, RefreshCw, Home } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || '',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('JotPotShop runtime error caught by ErrorBoundary:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#faf9f7] text-[#111827] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#e6e3dd] p-7 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 border border-rose-100 text-[#881337] flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h1 className="font-editorial text-xl font-bold text-[#111827]">
              একটি সাময়িক সমস্যা দেখা দিয়েছে
            </h1>
            <p className="text-sm text-gray-600 leading-relaxed">
              অনুগ্রহ করে পেজটি রিলোড করুন অথবা হোমপেজে ফিরে যান। আপনার শপিং ব্যাগের তথ্য সুরক্ষিত রয়েছে।
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] bg-[#881337] hover:bg-[#6d0f2c] text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>পেজ রিলোড করুন</span>
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[44px] bg-[#faf9f7] hover:bg-gray-100 border border-[#e6e3dd] text-[#111827] text-xs font-semibold rounded-xl cursor-pointer transition-colors"
            >
              <Home className="w-4 h-4" />
              <span>হোমপেজে যান</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
