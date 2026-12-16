import { useEffect } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import type { DehydratedState } from '@tanstack/react-query';

import { Providers } from './providers';
import { AppRouter } from './router';
import { useAuthStore } from '@/store/authStore';
import { syncPreferredClientLanguage } from '@/libs/i18n';
import '@/styles/globals.css';

interface AppProps {
  dehydratedState?: DehydratedState | null;
}

function App({ dehydratedState }: AppProps) {
  useEffect(() => {
    // Sync client-only state (auth tokens; and saved language on unprefixed private routes only)
    useAuthStore.getState().syncFromStorage();
    syncPreferredClientLanguage();
  }, []);

  return (
    <>
      <Providers dehydratedState={dehydratedState}>
        <AppRouter />
      </Providers>

      <Analytics />
      <SpeedInsights />
    </>
  );
}

export default App;
