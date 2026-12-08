import { useQuery } from "@tanstack/react-query";

import { getJson } from "./client";
import type { BlocksPage, ChainSummary, HealthResponse, OverviewResponse } from "./types";

// The status indicators poll so the top bar notices a stopped backend or an edited chain file.
const STATUS_POLL_MS = 15_000;

export const queryKeys = {
  health: ["health"] as const,
  overview: ["overview"] as const,
  chainSummary: ["chain", "summary"] as const,
  latestBlocks: (limit: number) => ["chain", "blocks", { offset: 0, limit }] as const,
};

export function useHealth() {
  return useQuery({
    queryKey: queryKeys.health,
    queryFn: ({ signal }) => getJson<HealthResponse>("/health", signal),
    refetchInterval: STATUS_POLL_MS,
    retry: false,
  });
}

export function useChainSummary() {
  return useQuery({
    queryKey: queryKeys.chainSummary,
    queryFn: ({ signal }) => getJson<ChainSummary>("/chain/summary", signal),
    refetchInterval: STATUS_POLL_MS,
    retry: false,
  });
}

export function useOverview() {
  return useQuery({
    queryKey: queryKeys.overview,
    queryFn: ({ signal }) => getJson<OverviewResponse>("/overview", signal),
  });
}

export function useLatestBlocks(limit: number) {
  return useQuery({
    queryKey: queryKeys.latestBlocks(limit),
    queryFn: ({ signal }) => getJson<BlocksPage>(`/chain/blocks?offset=0&limit=${limit}`, signal),
  });
}
