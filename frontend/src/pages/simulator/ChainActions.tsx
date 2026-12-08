import { BellPlus, Flag, LoaderCircle, ShieldCheck } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { ApiError } from "@/api/client";
import { useDelistReceiver, useFlagReceiver, useRecordHoldAlert } from "@/api/queries";
import type { BlockWriteResponse, ScoreRequest, ScoreResponse } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { forgetFlaggedReceiver, rememberFlaggedReceiver } from "@/lib/flaggedReceivers";
import { showToast } from "@/lib/toast";

// Written into the chain records, so an auditor can tell app-made entries from the notebook's.
const FLAG_SOURCE = "confirmed_fraud_manual_review";
const DELIST_REASON = "review_cleared";
const DELIST_APPROVED_BY = "consortium_review_panel";

interface ChainActionsProps {
  request: ScoreRequest;
  result: ScoreResponse;
  /** Re-score the same transfer, so the registry badge and decisions reflect the new block. */
  onChainChanged: () => void;
}

function toastBlockWritten(title: string, response: BlockWriteResponse): void {
  showToast({
    tone: "success",
    title,
    description: `Block #${response.block.index} written by ${response.block.validator}.`,
  });
}

function toastFailure(title: string, error: unknown): void {
  showToast({ tone: "error", title, description: error instanceof ApiError || error instanceof Error ? error.message : undefined });
}

function ActionButton({ pending, icon, children, ...props }: { pending: boolean; icon: ReactNode; children: ReactNode } & ComponentProps<typeof Button>) {
  return (
    <Button {...props} disabled={pending || props.disabled}>
      {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : icon}
      {children}
    </Button>
  );
}

export function ChainActions({ request, result, onChainChanged }: ChainActionsProps) {
  const holdAlert = useRecordHoldAlert();
  const flag = useFlagReceiver();
  const delist = useDelistReceiver();
  // The refined rule only holds what the approved rule holds, so the approved reason covers both.
  const heldBy = result.approved.decision === "HOLD" ? result.approved : result.refined.decision === "HOLD" ? result.refined : null;
  const busy = holdAlert.isPending || flag.isPending || delist.isPending;

  function recordHoldAlert(): void {
    if (!heldBy || heldBy.reason === "passed_checks") return;
    holdAlert.mutate(
      { hour: request.hour, risk: result.risk_rf, reason: heldBy.reason, amount: request.amount },
      {
        onSuccess: (response) => toastBlockWritten("Hold alert recorded on chain", response),
        onError: (error) => toastFailure("Could not record the hold alert", error),
      },
    );
  }

  function flagReceiver(): void {
    flag.mutate(
      { receiver_id: request.receiver_id, source: FLAG_SOURCE },
      {
        onSuccess: (response) => {
          rememberFlaggedReceiver(request.receiver_id);
          toastBlockWritten("Receiver flagged as confirmed fraud", response);
          onChainChanged();
        },
        onError: (error) => toastFailure("Could not flag the receiver", error),
      },
    );
  }

  function delistReceiver(): void {
    delist.mutate(
      { receiver_id: request.receiver_id, reason: DELIST_REASON, approved_by: DELIST_APPROVED_BY },
      {
        onSuccess: (response) => {
          forgetFlaggedReceiver(request.receiver_id);
          toastBlockWritten("Receiver delisted after review", response);
          onChainChanged();
        },
        onError: (error) => toastFailure("Could not delist the receiver", error),
      },
    );
  }

  return (
    <Card className="space-y-3 p-5">
      <div>
        <h3 className="text-sm font-semibold text-foreground">Write to the shared registry</h3>
        <p className="text-xs text-muted-foreground">
          Each action appends one block to the live chain. Nothing is ever deleted; a delisting is a new block.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {heldBy && (
          <ActionButton variant="outline" pending={holdAlert.isPending} disabled={busy} icon={<BellPlus aria-hidden="true" />} onClick={recordHoldAlert}>
            Record hold alert on chain
          </ActionButton>
        )}
        {result.in_registry ? (
          <ActionButton variant="outline" pending={delist.isPending} disabled={busy} icon={<ShieldCheck aria-hidden="true" />} onClick={delistReceiver}>
            Delist receiver (review cleared)
          </ActionButton>
        ) : (
          <ActionButton variant="destructive-outline" pending={flag.isPending} disabled={busy} icon={<Flag aria-hidden="true" />} onClick={flagReceiver}>
            Flag receiver as confirmed fraud
          </ActionButton>
        )}
      </div>
    </Card>
  );
}
