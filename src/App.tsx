import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LegalProvider, useLegalNavigation } from './context/LegalContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/landing/LandingPage';
import { StudentLoginPage } from './components/auth/StudentLoginPage';
import { RolePortalLoginPage } from './components/auth/RolePortalLoginPage';
import { ManagementLoginPage } from './components/auth/ManagementLoginPage';
import { VerifyEmailGate } from './components/auth/VerifyEmailGate';
import { StudentDashboard } from './components/dashboards/StudentDashboard';
import { HodDashboard } from './components/dashboards/HodDashboard';
import { PrincipalDashboard } from './components/dashboards/PrincipalDashboard';
import { ManagementDashboard } from './components/dashboards/ManagementDashboard';
import { PrivacyPolicyPage } from './components/legal/PrivacyPolicyPage';
import { TermsConditionsPage } from './components/legal/TermsConditionsPage';
import { CollegeLogo } from './components/common/BrandAssets';
import { getDeniedRoleMessage } from './services/roleRegistrationService';
import {
  LoginPortalType,
  isActivePrivilegedRole,
  isHodRole,
  roleLabel,
} from './types/sjnex';
import {
  AppRoute,
  getDashboardRequiredRole,
  getLoginRoutePortal,
  getRoleDashboardRoute,
  getRoleLoginRoute,
  useAppRoute,
} from './utils/router';

const ROUTE_TITLES: Record<AppRoute, string> = {
  '/': 'BrightMove – Student Complaint Portal | St. Johns College of Engineering & Technology (Autonomous)',
  '/student-login': 'Student Login | BrightMove',
  '/student-dashboard': 'Student Dashboard | BrightMove',
  '/civil-hod-login': 'Civil HOD Login | BrightMove',
  '/civil-hod-dashboard': 'Civil HOD Dashboard | BrightMove',
  '/cai-hod-login': 'CAI HOD Login | BrightMove',
  '/cai-hod-dashboard': 'CAI HOD Dashboard | BrightMove',
  '/cse-hod-login': 'CSE HOD Login | BrightMove',
  '/cse-hod-dashboard': 'CSE HOD Dashboard | BrightMove',
  '/ece-hod-login': 'ECE HOD Login | BrightMove',
  '/ece-hod-dashboard': 'ECE HOD Dashboard | BrightMove',
  '/cse-ds-hod-login': 'CSE-DS HOD Login | BrightMove',
  '/cse-ds-hod-dashboard': 'CSE-DS HOD Dashboard | BrightMove',
  '/eee-hod-login': 'EEE HOD Login | BrightMove',
  '/eee-hod-dashboard': 'EEE HOD Dashboard | BrightMove',
  '/mechanical-hod-login': 'Mechanical HOD Login | BrightMove',
  '/mechanical-hod-dashboard': 'Mechanical HOD Dashboard | BrightMove',
  '/others-coordinator-login': 'Others Coordinator Login | BrightMove',
  '/others-coordinator-dashboard': 'Others Coordinator Dashboard | BrightMove',
  '/principal-login': 'Principal Login | BrightMove',
  '/principal-dashboard': 'Principal Dashboard | BrightMove',
  '/management-login': 'Management Login | BrightMove',
  '/management-dashboard': 'Management Dashboard | BrightMove',
};

const AppRouter: React.FC = () => {
  const {
    user,
    authReady,
    loadingProfile,
    role,
    roleSlot,
    emailVerified,
    needsEmailVerification,
    needsProfileCompletion,
    pendingPrivilegedRole,
    clearAuthError,
  } = useAuth();
  const { activeLegalPage, returnLabel, openLegalPage, closeLegalPage } = useLegalNavigation();
  const { route, navigate, replaceRoute } = useAppRoute();

  const [studentInitialMode, setStudentInitialMode] = useState<'login' | 'register'>('login');
  const [guardMessage, setGuardMessage] = useState<string | null>(null);

  const isAuthorizedForRole = (targetRole: LoginPortalType): boolean => {
    if (!user || !emailVerified || role !== targetRole) return false;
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
        if (user && !emailVerified) {
          return;
        }
        if (user && requiredDashboardRole === 'student' && needsProfileCompletion) {
          replaceRoute('/student-login');
          return;
        }
        if (isActivePrivilegedRole(requiredDashboardRole)) {
          setGuardMessage(
            user
              ? getDeniedRoleMessage(requiredDashboardRole)
              : `Please sign in on the dedicated ${roleLabel(requiredDashboardRole)} login page to continue.`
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
    emailVerified,
    route,
    user,
  ]);

  // Keep browser title synchronized with current BrightMove portal view
  useEffect(() => {
    if (activeLegalPage === 'privacy') {
      document.title = 'Privacy Policy | BrightMove – St. Johns College of Engineering & Technology (Autonomous)';
      return;
    }
    if (activeLegalPage === 'terms') {
      document.title = 'Terms & Conditions | BrightMove – St. Johns College of Engineering & Technology (Autonomous)';
      return;
    }

    document.title =
      ROUTE_TITLES[route] ?? 'BrightMove – Student Complaint Portal | St. Johns College of Engineering & Technology (Autonomous)';
  }, [route, activeLegalPage]);

  const goHome = () => {
    setGuardMessage(null);
    clearAuthError();
    navigate('/');
  };

  const renderPrimaryApp = () => {
    if (!authReady || (user && loadingProfile)) {
      return (
        <div className="min-h-screen bg-[#EBF1F9] flex flex-col items-center justify-center p-6">
          <div className="flex items-center justify-center mb-4">
            <CollegeLogo size="lg" className="shadow-sm" />
          </div>
          <p className="text-xs font-semibold text-[#2048B5]">
            St. Johns College of Engineering &amp; Technology (Autonomous)
          </p>
          <p className="text-xs text-[#334155] mt-1">
            Checking your sign-in session…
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
    const requiredDashboardRole = getDashboardRequiredRole(route);
    if (requiredDashboardRole === 'student') {
      return isAuthorizedForRole('student') ? <StudentDashboard /> : null;
    }
    if (requiredDashboardRole === 'principal') {
      return isAuthorizedForRole('principal') ? <PrincipalDashboard /> : null;
    }
    if (requiredDashboardRole === 'management') {
      return isAuthorizedForRole('management') ? <ManagementDashboard /> : null;
    }
    if (requiredDashboardRole && isHodRole(requiredDashboardRole)) {
      return isAuthorizedForRole(requiredDashboardRole) ? (
        <HodDashboard hodRole={requiredDashboardRole} />
      ) : null;
    }

    // Dedicated independent portal login pages
    const loginPortal = getLoginRoutePortal(route);
    if (loginPortal === 'student') {
      return (
        <StudentLoginPage
          initialMode={studentInitialMode}
          guardMessage={guardMessage}
          onBackToHome={goHome}
        />
      );
    }
    if (loginPortal === 'management') {
      return <ManagementLoginPage guardMessage={guardMessage} onBackToHome={goHome} />;
    }
    if (loginPortal && (isHodRole(loginPortal) || loginPortal === 'principal')) {
      return (
        <RolePortalLoginPage
          portal={loginPortal}
          guardMessage={guardMessage}
          onBackToHome={goHome}
        />
      );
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
