import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { getJson, postJson } from "./client";
import type {
  AccountTrail,
  BlocksPage,
  BlockWriteResponse,
  ChainSummary,
  CurvesResponse,
  DelistRequest,
  FeatureTiersResponse,
  FlagRequest,
  HealthResponse,
  HoldAlertRequest,
  MetricsResponse,
  OverviewResponse,
  ReplayResponse,
  RulesLabResponse,
  ScoreRequest,
  ScoreResponse,
  TamperDemoRequest,
  TamperDemoResponse,
  ValidationResponse,
} from "./types";

// The status indicators poll so the top bar notices a stopped backend or an edited chain file.
const STATUS_POLL_MS = 15_000;

export const queryKeys = {
  health: ["health"] as const,
  overview: ["overview"] as const,
  /** Prefix of every query that reads the live chain; invalidated after each write. */
  chain: ["chain"] as const,
  chainSummary: ["chain", "summary"] as const,
  latestBlocks: (limit: number) => ["chain", "blocks", { offset: 0, limit }] as const,
  blocksPage: (offset: number, limit: number) => ["chain", "blocks", { offset, limit }] as const,
  account: (query: string) => ["chain", "account", query] as const,
  metrics: ["metrics"] as const,
  curves: ["curves"] as const,
  featureTiers: ["feature-tiers"] as const,
  replay: ["replay"] as const,
  rulesLab: (riskThreshold: number, registryMinRisk: number) => ["rules-lab", riskThreshold, registryMinRisk] as const,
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

// Exported research artifacts: fixed while the app runs, so they never go stale.
function useArtifact<T>(queryKey: readonly string[], path: string) {
  return useQuery({
    queryKey,
    queryFn: ({ signal }) => getJson<T>(path, signal),
    staleTime: Infinity,
  });
}

export const useMetrics = () => useArtifact<MetricsResponse>(queryKeys.metrics, "/metrics");
export const useCurves = () => useArtifact<CurvesResponse>(queryKeys.curves, "/curves");
export const useFeatureTiers = () => useArtifact<FeatureTiersResponse>(queryKeys.featureTiers, "/feature-tiers");
export const useReplay = () => useArtifact<ReplayResponse>(queryKeys.replay, "/replay");

export function useLatestBlocks(limit: number) {
  return useQuery({
    queryKey: queryKeys.latestBlocks(limit),
    queryFn: ({ signal }) => getJson<BlocksPage>(`/chain/blocks?offset=0&limit=${limit}`, signal),
  });
}

export function useBlocksPage(offset: number, limit: number) {
  return useQuery({
    queryKey: queryKeys.blocksPage(offset, limit),
    queryFn: ({ signal }) => getJson<BlocksPage>(`/chain/blocks?offset=${offset}&limit=${limit}`, signal),
    // Keep the current page on screen while the next one loads, so the table does not jump.
    placeholderData: keepPreviousData,
  });
}

export function useRulesLab(riskThreshold: number, registryMinRisk: number) {
  return useQuery({
    queryKey: queryKeys.rulesLab(riskThreshold, registryMinRisk),
    queryFn: ({ signal }) =>
      getJson<RulesLabResponse>(
        `/rules/lab?risk_threshold=${riskThreshold}&registry_min_risk=${registryMinRisk}`,
        signal,
      ),
    placeholderData: keepPreviousData,
    // A given pair of thresholds always gives the same totals.
    staleTime: Infinity,
  });
}

/** Account lookup; only runs once there is something to look up. */
export function useAccountTrail(query: string) {
  return useQuery({
    queryKey: queryKeys.account(query),
    queryFn: ({ signal }) => getJson<AccountTrail>(`/chain/account/${encodeURIComponent(query)}`, signal),
    enabled: query.length > 0,
    staleTime: 0,
  });
}

/** Look up one receiver without caching; used to confirm a receiver is still flagged right now. */
export function fetchAccountTrail(receiverIdOrHash: string): Promise<AccountTrail> {
  return getJson<AccountTrail>(`/chain/account/${encodeURIComponent(receiverIdOrHash)}`);
}

// ------------------------------------------------------------------ writes and actions

/** After any chain write: the top-bar badge, explorer tables and overview must re-read the chain. */
export function refreshChainViews(client: QueryClient): Promise<void> {
  return Promise.all([
    client.invalidateQueries({ queryKey: queryKeys.chain }),
    client.invalidateQueries({ queryKey: queryKeys.health }),
    client.invalidateQueries({ queryKey: queryKeys.overview }),
  ]).then(() => undefined);
}

export function useScoreTransfer() {
  return useMutation({
    mutationFn: (body: ScoreRequest) => postJson<ScoreResponse>("/score", body),
  });
}

function useChainWrite<TBody>(path: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: TBody) => postJson<BlockWriteResponse>(path, body),
    onSuccess: () => refreshChainViews(client),
  });
}

export const useRecordHoldAlert = () => useChainWrite<HoldAlertRequest>("/chain/hold-alert");
export const useFlagReceiver = () => useChainWrite<FlagRequest>("/chain/flag");
export const useDelistReceiver = () => useChainWrite<DelistRequest>("/chain/delist");

export function useValidateChain() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => getJson<ValidationResponse>("/chain/validate"),
    // Validation re-checks every block, so the cached summary may now be out of date.
    onSuccess: () => client.invalidateQueries({ queryKey: queryKeys.chainSummary }),
  });
}

export function useTamperDemo() {
  return useMutation({
    mutationFn: (body: TamperDemoRequest) => postJson<TamperDemoResponse>("/chain/tamper-demo", body),
  });
}

export function useResetChain() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => postJson<ChainSummary>("/chain/reset", { confirm: true }),
    onSuccess: () => refreshChainViews(client),
  });
}
