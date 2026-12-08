import type { ReplayResponse, ReplayRuleKey } from "@/api/types";

export const RULES: readonly ReplayRuleKey[] = ["approved", "refined"];

export const RULE_NAME: Record<ReplayRuleKey, string> = {
  approved: "Approved rule",
  refined: "Refined rule",
};

/** Chart series colours: identity, not status. Refined takes the first slot as the proposed rule. */
export const RULE_COLOR: Record<ReplayRuleKey, string> = {
  approved: "var(--chart-2)",
  refined: "var(--chart-1)",
};

export interface RuleTotals {
  held: number;
  fraudCaught: number;
  genuineHeld: number;
}

/** The replay after `hour` test hours (0 = the registry as seeded from the training period). */
export interface ReplayFrame {
  hour: number;
  /** PaySim step of the last processed hour; the training cut-off step before the first hour. */
  step: number;
  rules: Record<ReplayRuleKey, RuleTotals>;
  blocks: number;
  blocksAdded: number;
  flaggedAccounts: number;
  accountsAdded: number;
}

export interface ReplayTimeline {
  /** frames[h] is the state after h hours; frames.length === hours + 1. */
  frames: ReplayFrame[];
  hours: number;
  firstStep: number;
  lastStep: number;
}

const ZERO: RuleTotals = { held: 0, fraudCaught: 0, genuineHeld: 0 };

/** Running totals of the notebook's hour-by-hour simulation, one frame per hour. */
export function buildTimeline(replay: ReplayResponse): ReplayTimeline {
  const { seed_blocks: seedBlocks, seed_flagged_accounts: seedAccounts } = replay.registry;
  const first = replay.hourly[0];
  const start: ReplayFrame = {
    hour: 0,
    step: first ? first.step - 1 : 0,
    rules: { approved: ZERO, refined: ZERO },
    blocks: seedBlocks,
    blocksAdded: 0,
    flaggedAccounts: seedAccounts,
    accountsAdded: 0,
  };
  const frames = [start];
  replay.hourly.forEach((hour, index) => {
    const previous = frames[index] ?? start;
    const rules = {} as Record<ReplayRuleKey, RuleTotals>;
    for (const rule of RULES) {
      rules[rule] = {
        held: previous.rules[rule].held + hour[rule].holds,
        fraudCaught: previous.rules[rule].fraudCaught + hour[rule].fraud_caught,
        genuineHeld: previous.rules[rule].genuineHeld + hour[rule].genuine_held,
      };
    }
    frames.push({
      hour: index + 1,
      step: hour.step,
      rules,
      blocks: hour.blocks,
      blocksAdded: hour.blocks - seedBlocks,
      flaggedAccounts: hour.flagged_accounts,
      accountsAdded: hour.flagged_accounts - seedAccounts,
    });
  });
  const last = replay.hourly.at(-1);
  return { frames, hours: replay.hourly.length, firstStep: first?.step ?? 0, lastStep: last?.step ?? 0 };
}

/** True when the replayed sums equal the exported full-period totals for both rules. */
export function matchesExportedTotals(final: ReplayFrame, replay: ReplayResponse): boolean {
  return RULES.every((rule) => {
    const exported = replay.setups[rule];
    const totals = final.rules[rule];
    return (
      totals.held === exported.transfers_held &&
      totals.fraudCaught === exported.fraud_caught &&
      totals.genuineHeld === exported.genuine_held
    );
  });
}

/** What the approved rule's registry-only holds add on top of the refined rule. */
export function approvedVsRefined(final: ReplayFrame): { extraFraudCaught: number; extraGenuineHeld: number } {
  return {
    extraFraudCaught: final.rules.approved.fraudCaught - final.rules.refined.fraudCaught,
    extraGenuineHeld: final.rules.approved.genuineHeld - final.rules.refined.genuineHeld,
  };
}
