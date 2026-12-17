import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { LegalPageType } from '../types/sjnex';

interface LegalContextValue {
  activeLegalPage: LegalPageType | null;
  returnLabel: string;
  openLegalPage: (page: LegalPageType, returnLabel?: string) => void;
  closeLegalPage: () => void;
}

const LegalContext = createContext<LegalContextValue | null>(null);

function detectLegalPageFromLocation(): LegalPageType | null {
  if (typeof window === 'undefined') return null;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (path === '/privacy-policy' || hash === '#privacy-policy') return 'privacy';
  if (path === '/terms-and-conditions' || hash === '#terms-and-conditions') return 'terms';
  return null;
}

export function useLegalNavigation(): LegalContextValue {
  const ctx = useContext(LegalContext);
  if (!ctx) {
    throw new Error('useLegalNavigation must be used inside LegalProvider');
  }
  return ctx;
}

export const LegalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeLegalPage, setActiveLegalPage] = useState<LegalPageType | null>(() =>
    detectLegalPageFromLocation()
  );
  const [returnLabel, setReturnLabel] = useState<string>('Return to BrightMove Portal');

  useEffect(() => {
    const handleRouteChange = () => {
      setActiveLegalPage(detectLegalPageFromLocation());
    };
    window.addEventListener('popstate', handleRouteChange);
    window.addEventListener('hashchange', handleRouteChange);
    return () => {
      window.removeEventListener('popstate', handleRouteChange);
      window.removeEventListener('hashchange', handleRouteChange);
    };
  }, []);

  const openLegalPage = useCallback((page: LegalPageType, label?: string) => {
    setActiveLegalPage(page);
    if (label) {
      setReturnLabel(label);
    }
    const targetHash = page === 'privacy' ? '#privacy-policy' : '#terms-and-conditions';
    try {
      if (window.location.hash !== targetHash) {
        window.history.pushState(
          { legalPage: page },
          '',
          `${window.location.pathname}${window.location.search}${targetHash}`
        );
      }
    } catch {
      // Ignore history API restrictions in embedded frames
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const closeLegalPage = useCallback(() => {
    setActiveLegalPage(null);
    try {
      const cleanPath =
        window.location.pathname === '/privacy-policy' ||
        window.location.pathname === '/terms-and-conditions'
          ? '/'
          : window.location.pathname;
      if (
        window.location.hash === '#privacy-policy' ||
        window.location.hash === '#terms-and-conditions' ||
        cleanPath !== window.location.pathname
      ) {
        window.history.pushState({}, '', `${cleanPath}${window.location.search}`);
      }
    } catch {
      // Ignore history API restrictions in embedded frames
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <LegalContext.Provider
      value={{
        activeLegalPage,
        returnLabel,
        openLegalPage,
        closeLegalPage,
      }}
    >
      {children}
    </LegalContext.Provider>
  );
};
