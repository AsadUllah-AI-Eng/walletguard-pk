import { AnimatePresence, motion } from "framer-motion";
import { CircleCheck, CircleX, LoaderCircle, ShieldCheck } from "lucide-react";

import { useValidateChain } from "@/api/queries";
import { Button } from "@/components/ui/button";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Re-checks every block's hash and link on the server and shows the verdict. */
export function ValidatePanel() {
  const validate = useValidateChain();
  const result = validate.data;
  return (
    <div className="space-y-4">
      <Button onClick={() => validate.mutate()} disabled={validate.isPending}>
        {validate.isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}
        {validate.isPending ? "Validating every block…" : "Validate chain"}
      </Button>
      <div aria-live="polite">
        <AnimatePresence mode="wait">
          {validate.isError && (
            <motion.p key="error" role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm text-hold">
              {validate.error.message}
            </motion.p>
          )}
          {result && !validate.isPending && (
            <motion.div
              // A new key per submission replays the animation on every click.
              key={validate.submittedAt}
              initial={{ opacity: 0, scale: 0.96, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 22 }}
              className={cn(
                "flex items-start gap-3 rounded-2xl border p-4",
                result.valid ? "border-safe/35 bg-safe-soft" : "border-hold/40 bg-hold-soft",
              )}
            >
              <motion.span
                initial={{ scale: 0, rotate: -30 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 320, damping: 16, delay: 0.08 }}
              >
                {result.valid ? (
                  <CircleCheck className="size-7 text-safe" aria-hidden="true" />
                ) : (
                  <CircleX className="size-7 text-hold" aria-hidden="true" />
                )}
              </motion.span>
              <div className="space-y-1 text-sm">
                <p className={cn("font-semibold", result.valid ? "text-safe" : "text-hold")}>{result.message}</p>
                <p className="text-muted-foreground">
                  {formatCount(result.blocks)} blocks re-hashed · {formatCount(result.flagged_accounts)} flagged accounts ·
                  flagged set {result.replay_matches ? "rebuilds exactly from the records" : "does NOT match a replay of the records"}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
