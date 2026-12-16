import {
  HydrationBoundary,
  QueryClient,
  QueryClientProvider,
  type DehydratedState,
} from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useState } from 'react';

export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 60 * 1000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });
}

interface ProvidersProps {
  children: ReactNode;
  queryClient?: QueryClient;
  dehydratedState?: DehydratedState | null;
}

export const Providers = ({
  children,
  queryClient: externalClient,
  dehydratedState,
}: ProvidersProps) => {
  const [internalClient] = useState(createAppQueryClient);
  const client = externalClient ?? internalClient;

  return (
    <QueryClientProvider client={client}>
      <HydrationBoundary state={dehydratedState}>{children}</HydrationBoundary>
    </QueryClientProvider>
  );
};
