/**
 * useEcosystem — React binding for the apiGateway store.
 * Uses `useSyncExternalStore` so every portal re-renders exactly
 * when shared state changes (cross-portal live sync for free).
 */

import { useSyncExternalStore } from 'react';
import { apiGateway, ApiGateway } from '@/services/apiGateway';
import type { EcosystemState } from '@/services/apiGateway';

export function useEcosystem(gateway: ApiGateway = apiGateway): EcosystemState {
  return useSyncExternalStore(gateway.subscribe, gateway.getState, gateway.getState);
}
