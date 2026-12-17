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
        <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2E8F0] rounded-xl p-8 shadow-sm">
            <div className="flex items-center gap-3 text-[#DC2626] mb-4">
              <ShieldAlert className="w-6 h-6 shrink-0" />
              <h1 className="text-lg font-bold text-[#0B1F3A]">Security or Data Access Notice</h1>
            </div>
            <p className="text-sm text-[#64748B] leading-relaxed mb-4">
              BrightMove encountered a protected operation error. If this was a database authorization check, verify that your email is verified and your account has the required institutional role.
            </p>
            <div className="bg-[#F4F7FB] border border-[#E2E8F0] rounded-lg p-3 text-xs font-mono text-[#172B4D] break-words mb-6">
              {friendlyDetail}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#174EA6] text-white text-sm font-semibold hover:bg-[#132B4F] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
