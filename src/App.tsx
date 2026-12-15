import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LegalProvider, useLegalNavigation } from './context/LegalContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/landing/LandingPage';
import { StudentLoginPage } from './components/auth/StudentLoginPage';
import { Admin1LoginPage } from './components/auth/Admin1LoginPage';
import { Admin2LoginPage } from './components/auth/Admin2LoginPage';
import { ManagementLoginPage } from './components/auth/ManagementLoginPage';
import { VerifyEmailGate } from './components/auth/VerifyEmailGate';
import { StudentDashboard } from './components/dashboards/StudentDashboard';
import { Admin1Dashboard } from './components/dashboards/Admin1Dashboard';
import { Admin2Dashboard } from './components/dashboards/Admin2Dashboard';
import { ManagementDashboard } from './components/dashboards/ManagementDashboard';
import { PrivacyPolicyPage } from './components/legal/PrivacyPolicyPage';
import { TermsConditionsPage } from './components/legal/TermsConditionsPage';
import { CollegeLogo } from './components/common/BrandAssets';
import { getDeniedRoleMessage } from './services/roleRegistrationService';
import {
  getDashboardRequiredRole,
  getLoginRoutePortal,
  getRoleDashboardRoute,
  getRoleLoginRoute,
  useAppRoute,
} from './utils/router';

const AppRouter: React.FC = () => {
  const {
    user,
    authReady,
    loadingProfile,
    role,
    roleSlot,
    needsEmailVerification,
    needsProfileCompletion,
    pendingPrivilegedRole,
    clearAuthError,
  } = useAuth();
  const { activeLegalPage, returnLabel, openLegalPage, closeLegalPage } = useLegalNavigation();
  const { route, navigate, replaceRoute } = useAppRoute();

  const [studentInitialMode, setStudentInitialMode] = useState<'login' | 'register'>('login');
  const [guardMessage, setGuardMessage] = useState<string | null>(null);

  const isPrivilegedRole = (r: string | null): r is 'admin1' | 'admin2' | 'management' =>
    r === 'admin1' || r === 'admin2' || r === 'management';

  const isAuthorizedForRole = (targetRole: 'student' | 'admin1' | 'admin2' | 'management'): boolean => {
    if (!user || !user.emailVerified || role !== targetRole) return false;
    if (targetRole === 'student') {
      return !needsProfileCompletion;
    }
    return Boolean(roleSlot && roleSlot.role === targetRole && roleSlot.activeUid === user.uid);
  };

  // Enforce strict URL route guards & post-login dashboard redirects
  useEffect(() => {
    if (!authReady || (user && loadingProfile)) return;

    const requiredDashboardRole = getDashboardRequiredRole(route);
    if (requiredDashboardRole) {
      if (!isAuthorizedForRole(requiredDashboardRole)) {
        if (user && !user.emailVerified) {
          return;
        }
        if (user && requiredDashboardRole === 'student' && needsProfileCompletion) {
          replaceRoute('/student-login');
          return;
        }
        if (isPrivilegedRole(requiredDashboardRole)) {
          setGuardMessage(
            user
              ? getDeniedRoleMessage(requiredDashboardRole)
              : `Please sign in on the dedicated ${requiredDashboardRole.toUpperCase()} login page to continue.`
          );
        } else {
          setGuardMessage(
            user
              ? 'This account is not authorized for the Student Dashboard. Please sign in with a Student account.'
              : 'Please sign in to access the Student Dashboard.'
          );
        }
        replaceRoute(getRoleLoginRoute(requiredDashboardRole));
      }
      return;
    }

    const loginPortal = getLoginRoutePortal(route);
    if (loginPortal && isAuthorizedForRole(loginPortal)) {
      setGuardMessage(null);
      replaceRoute(getRoleDashboardRoute(loginPortal));
    }
  }, [
    authReady,
    loadingProfile,
    needsProfileCompletion,
    replaceRoute,
    role,
    roleSlot,
    route,
    user,
  ]);

  const goHome = () => {
    setGuardMessage(null);
    clearAuthError();
    navigate('/');
  };

  const renderPrimaryApp = () => {
    if (!authReady || (user && loadingProfile)) {
      return (
        <div className="min-h-screen bg-[#F1F5F9] flex flex-col items-center justify-center p-6">
          <CollegeLogo size="lg" className="mb-4 shadow-md" />
          <p className="text-lg font-extrabold text-[#172554] tracking-tight">SJNEX</p>
          <p className="text-xs text-slate-500 mt-1">
            Verifying Firebase UID &amp; institutional role permissions…
          </p>
        </div>
      );
    }

    // Email verification gate (applies before any dashboard access)
    if (user && needsEmailVerification) {
      const portalHint =
        pendingPrivilegedRole ?? getLoginRoutePortal(route) ?? getDashboardRequiredRole(route) ?? 'student';
      return <VerifyEmailGate portal={portalHint} />;
    }

    // Protected dashboard routes — strictly verified by UID + Firestore role + singleton roleSlot
    if (route === '/student-dashboard') {
      return isAuthorizedForRole('student') ? <StudentDashboard /> : null;
    }
    if (route === '/admin1-dashboard') {
      return isAuthorizedForRole('admin1') ? <Admin1Dashboard /> : null;
    }
    if (route === '/admin2-dashboard') {
      return isAuthorizedForRole('admin2') ? <Admin2Dashboard /> : null;
    }
    if (route === '/management-dashboard') {
      return isAuthorizedForRole('management') ? <ManagementDashboard /> : null;
    }

    // Four completely separate, independent login pages
    if (route === '/student-login') {
      return (
        <StudentLoginPage
          initialMode={studentInitialMode}
          guardMessage={guardMessage}
          onBackToHome={goHome}
        />
      );
    }
    if (route === '/admin1-login') {
      return <Admin1LoginPage guardMessage={guardMessage} onBackToHome={goHome} />;
    }
    if (route === '/admin2-login') {
      return <Admin2LoginPage guardMessage={guardMessage} onBackToHome={goHome} />;
    }
    if (route === '/management-login') {
      return <ManagementLoginPage guardMessage={guardMessage} onBackToHome={goHome} />;
    }

    // Public Institutional Home Page (/)
    return (
      <LandingPage
        onOpenAuth={(portal, mode = 'login') => {
          setGuardMessage(null);
          clearAuthError();
          if (portal === 'student') {
            setStudentInitialMode(mode);
          }
          navigate(getRoleLoginRoute(portal));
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
