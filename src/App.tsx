import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LegalProvider, useLegalNavigation } from './context/LegalContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/landing/LandingPage';
import { AuthPortal } from './components/auth/AuthPortal';
import { StudentDashboard } from './components/dashboards/StudentDashboard';
import { Admin1Dashboard } from './components/dashboards/Admin1Dashboard';
import { Admin2Dashboard } from './components/dashboards/Admin2Dashboard';
import { ManagementDashboard } from './components/dashboards/ManagementDashboard';
import { PrivacyPolicyPage } from './components/legal/PrivacyPolicyPage';
import { TermsConditionsPage } from './components/legal/TermsConditionsPage';
import { CollegeLogo } from './components/common/BrandAssets';
import { LoginPortalType } from './types/sjnex';

const AppRouter: React.FC = () => {
  const {
    user,
    authReady,
    loadingProfile,
    role,
    needsEmailVerification,
    needsProfileCompletion,
    authError,
    logout,
  } = useAuth();
  const { activeLegalPage, returnLabel, openLegalPage, closeLegalPage } = useLegalNavigation();

  const [showAuth, setShowAuth] = useState(false);
  const [authPortal, setAuthPortal] = useState<LoginPortalType>('student');
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');

  const renderPrimaryApp = () => {
    if (!authReady || (user && loadingProfile)) {
      return (
        <div className="min-h-screen bg-[#F1F5F9] flex flex-col items-center justify-center p-6">
          <CollegeLogo size="lg" className="mb-4 shadow-md" />
          <p className="text-lg font-extrabold text-[#172554] tracking-tight">SJNEX</p>
          <p className="text-xs text-slate-500 mt-1">Verifying institutional session &amp; permissions…</p>
        </div>
      );
    }

    // Signed in but requires email verification or first-time student profile completion
    if (user && (needsEmailVerification || needsProfileCompletion)) {
      return (
        <AuthPortal
          initialPortal={authPortal}
          initialMode={authMode}
          onBackToLanding={() => {
            void logout();
            setShowAuth(false);
          }}
        />
      );
    }

    // Signed in with valid verified role -> route strictly to dedicated role dashboard
    if (user && role) {
      switch (role) {
        case 'student':
          return <StudentDashboard />;
        case 'admin1':
          return <Admin1Dashboard />;
        case 'admin2':
          return <Admin2Dashboard />;
        case 'management':
          return <ManagementDashboard />;
      }
    }

    // Signed in but deactivated or blocked by auth error
    if (user && authError) {
      return (
        <AuthPortal
          initialPortal={authPortal}
          initialMode="login"
          onBackToLanding={() => {
            void logout();
            setShowAuth(false);
          }}
        />
      );
    }

    // Unauthenticated views
    if (showAuth) {
      return (
        <AuthPortal
          initialPortal={authPortal}
          initialMode={authMode}
          onBackToLanding={() => setShowAuth(false)}
        />
      );
    }

    return (
      <LandingPage
        onOpenAuth={(portal, mode = 'login') => {
          setAuthPortal(portal);
          setAuthMode(mode);
          setShowAuth(true);
        }}
      />
    );
  };

  return (
    <>
      {activeLegalPage === 'privacy' && (
        <PrivacyPolicyPage
          returnLabel={returnLabel}
          onBack={closeLegalPage}
          onSwitchToTerms={() => openLegalPage('terms')}
        />
      )}
      {activeLegalPage === 'terms' && (
        <TermsConditionsPage
          returnLabel={returnLabel}
          onBack={closeLegalPage}
          onSwitchToPrivacy={() => openLegalPage('privacy')}
        />
      )}
      <div className={activeLegalPage ? 'hidden' : undefined}>{renderPrimaryApp()}</div>
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <LegalProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </LegalProvider>
    </ErrorBoundary>
  );
}
