import React, { Component, ErrorInfo, ReactNode } from 'react';
import { ShieldAlert, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('BrightMove ErrorBoundary caught error:', error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      let friendlyDetail = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed && parsed.error && parsed.operationType) {
          friendlyDetail = `Database ${parsed.operationType} on ${parsed.path || 'record'} was blocked: ${parsed.error}`;
        }
      } catch {
        // Not a JSON FirestoreErrorInfo string
      }

      return (
        <div className="min-h-screen bg-[#EBF1F9] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#D4E0F0] rounded-2xl overflow-hidden shadow-lg">
            <div className="h-1.5 bg-[linear-gradient(to_right,#D92D43,#D97324,#D4A900)]" />
            <div className="p-8">
              <div className="flex items-center gap-3 text-[#D92D43] mb-4">
                <div className="w-10 h-10 rounded-xl bg-[#D92D43]/10 border border-[#D92D43]/25 flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <h1 className="text-lg font-bold text-[#1E293B]">Security or Data Access Notice</h1>
              </div>
              <p className="text-sm text-[#334155] leading-relaxed mb-4">
                BrightMove encountered a protected operation error. If this was a database authorization check, verify that your email is verified and your account has the required institutional role.
              </p>
              <div className="bg-[#D92D43]/6 border border-[#D92D43]/20 rounded-xl p-3 text-xs font-mono text-[#9E1D2F] break-words mb-6">
                {friendlyDetail}
              </div>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[linear-gradient(135deg,#2857CC,#D92E7A)] text-white text-sm font-semibold hover:opacity-90 shadow-sm transition-all cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reload Application
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
