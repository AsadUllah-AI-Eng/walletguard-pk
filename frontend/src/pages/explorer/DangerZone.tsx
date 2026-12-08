import { LoaderCircle, RotateCcw, TriangleAlert } from "lucide-react";

import { useResetChain } from "@/api/queries";
import { AlertDialog, AlertDialogContent, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatCount } from "@/lib/format";
import { showToast } from "@/lib/toast";

export function DangerZone() {
  const reset = useResetChain();

  function confirmReset(): void {
    reset.mutate(undefined, {
      onSuccess: (summary) =>
        showToast({
          tone: "success",
          title: "Demo chain reset",
          description: `Restored the notebook's end-of-simulation chain: ${formatCount(summary.blocks)} blocks, ${formatCount(summary.flagged_accounts)} flagged accounts.`,
        }),
      onError: (error) => showToast({ tone: "error", title: "Could not reset the chain", description: error.message }),
    });
  }

  return (
    <Card className="flex flex-wrap items-center justify-between gap-4 border-hold/40 p-5">
      <div className="flex items-start gap-3">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-hold" aria-hidden="true" />
        <div>
          <h3 className="text-sm font-semibold text-foreground">Reset demo chain</h3>
          <p className="text-xs text-muted-foreground">
            Discards every block added in the app and restores the chain exported from the notebook simulation.
          </p>
        </div>
      </div>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="destructive-outline" disabled={reset.isPending}>
            {reset.isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <RotateCcw aria-hidden="true" />}
            Reset demo chain
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent
          title="Reset the demo chain?"
          description="Every hold alert, flag and delisting added in this app will be discarded, and the chain returns to the notebook's end-of-simulation state. This cannot be undone."
          confirmLabel="Reset chain"
          onConfirm={confirmReset}
        />
      </AlertDialog>
    </Card>
  );
}
