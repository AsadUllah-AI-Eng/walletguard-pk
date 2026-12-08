import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { TamperDemoResponse } from "@/api/types";
import { renderWithProviders } from "@/test/render";

import { TamperResult } from "../TamperResult";

const STORED = "9cd0b5f9a8b83ba3eeef0b5ea1732151068a2c4fba652098040800bc4b4d0c04";
const RECOMPUTED = "74cd495e34538c176fb12af03fd43eb0f0e68a6be321040a375a5b2b068b8c69";

// Shaped like POST /api/chain/tamper-demo with the default request (block 1, delete).
const DELETE_RESULT: TamperDemoResponse = {
  block_index: 1,
  action: "delete",
  record_index: 0,
  record_before: { type: "FLAGGED_ACCOUNT", account_hash: "e65dfc96".padEnd(64, "0"), source: "confirmed_fraud_training_period" },
  record_after: null,
  before: { valid: true, message: "Chain is valid", broken_block_index: null },
  after: { valid: false, message: "Block 1: contents were changed (hash mismatch)", broken_block_index: 1 },
  broken_block_index: 1,
  evidence: { stored_hash: STORED, recomputed_hash: RECOMPUTED, next_block_index: 2, next_block_previous_hash: STORED },
  live_chain: { valid: true, message: "Chain is valid", broken_block_index: null, blocks: 429 },
};

describe("TamperResult", () => {
  it("shows the chain valid before and invalid after, with the validator's message", () => {
    renderWithProviders(<TamperResult result={DELETE_RESULT} />);
    const before = screen.getByTestId("validity-before");
    const after = screen.getByTestId("validity-after");
    expect(within(before).getByText("Valid")).toBeInTheDocument();
    expect(within(after).getByText("Invalid")).toBeInTheDocument();
    expect(within(after).getByText("Block 1: contents were changed (hash mismatch)")).toBeInTheDocument();
  });

  it("names the block that breaks and what was edited", () => {
    renderWithProviders(<TamperResult result={DELETE_RESULT} />);
    expect(screen.getByRole("heading", { name: "Block 1 breaks" })).toBeInTheDocument();
    expect(screen.getByText("Deleted record 0 (FLAGGED_ACCOUNT) from block 1.")).toBeInTheDocument();
    expect(screen.getByText("(deleted)")).toBeInTheDocument();
  });

  it("explains why: the stored hash differs from the recomputed one", () => {
    renderWithProviders(<TamperResult result={DELETE_RESULT} />);
    expect(screen.getByLabelText(`Stored hash: ${STORED}`)).toBeInTheDocument();
    expect(screen.getByLabelText(`Recomputed hash: ${RECOMPUTED}`)).toBeInTheDocument();
    expect(screen.getByText(/The hashes differ/)).toBeInTheDocument();
    expect(screen.getByText("Block 2 still points to")).toBeInTheDocument();
    expect(screen.getByLabelText(`Next block's previous hash: ${STORED}`)).toBeInTheDocument();
  });

  it("says clearly that it ran on a copy and the real chain is unchanged", () => {
    renderWithProviders(<TamperResult result={DELETE_RESULT} />);
    expect(screen.getByRole("note")).toHaveTextContent(
      "This test ran on a copy of the chain. The real chain is unchanged: still valid, 429 blocks.",
    );
  });

  it("shows the edited record for a change and omits the next-block row for the last block", () => {
    const changed: TamperDemoResponse = {
      ...DELETE_RESULT,
      action: "change",
      block_index: 428,
      record_before: { type: "HOLD_ALERT", step: 743, risk: 0.9931, reason: "high_model_risk", amount: 1500000 },
      record_after: { type: "HOLD_ALERT", step: 743, risk: 0, reason: "high_model_risk", amount: 1500000 },
      after: { valid: false, message: "Block 428: contents were changed (hash mismatch)", broken_block_index: 428 },
      broken_block_index: 428,
      evidence: { stored_hash: STORED, recomputed_hash: RECOMPUTED, next_block_index: null, next_block_previous_hash: null },
    };
    renderWithProviders(<TamperResult result={changed} />);
    expect(screen.getByText("Changed record 0 (HOLD_ALERT) in block 428.")).toBeInTheDocument();
    expect(screen.getByText(/"risk": 0,/)).toBeInTheDocument();
    expect(screen.queryByText(/still points to/)).toBeNull();
  });

  it("does not hide it when the real chain is itself invalid", () => {
    const liveInvalid: TamperDemoResponse = {
      ...DELETE_RESULT,
      live_chain: { valid: false, message: "Block 7: link to block 6 is broken", broken_block_index: 7, blocks: 431 },
    };
    renderWithProviders(<TamperResult result={liveInvalid} />);
    expect(screen.getByRole("note")).toHaveTextContent("the real chain (431 blocks) is itself currently invalid: Block 7");
  });
});
