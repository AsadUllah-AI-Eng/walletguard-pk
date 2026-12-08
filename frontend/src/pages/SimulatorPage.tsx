import { ArrowLeftRight, Info, LoaderCircle, Moon, ShieldAlert, Wallet, type LucideIcon } from "lucide-react";
import { useState } from "react";

import { ApiError } from "@/api/client";
import { fetchAccountTrail, useScoreTransfer } from "@/api/queries";
import type { ScoreRequest, ScoreResponse } from "@/api/types";
import { EmptyState } from "@/components/EmptyState";
import { ErrorState } from "@/components/ErrorState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { SectionHeader } from "@/components/SectionHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { forgetFlaggedReceiver, getFlaggedReceivers, rememberFlaggedReceiver, useFlaggedReceivers } from "@/lib/flaggedReceivers";

import { ChainActions } from "./simulator/ChainActions";
import { FIXED_PRESETS, flaggedPresetValues, INITIAL_VALUES, type FixedPreset } from "./simulator/presets";
import { ScoreResult } from "./simulator/ScoreResult";
import { TransferForm } from "./simulator/TransferForm";
import { transferFieldErrors, validateTransfer, type TransferFormValues } from "./simulator/transferValues";

const PRESET_ICON: Record<FixedPreset["id"], LucideIcon> = { genuine: Wallet, night: Moon };

interface Scored {
  request: ScoreRequest;
  result: ScoreResponse;
}

type FlaggedPresetState = { status: "idle" } | { status: "checking" } | { status: "none" } | { status: "error"; message: string };

/** First remembered receiver that the live chain still lists as flagged; stale ones are forgotten. */
async function findLiveFlaggedReceiver(): Promise<string | null> {
  for (const receiverId of getFlaggedReceivers()) {
    const trail = await fetchAccountTrail(receiverId);
    if (trail.in_registry) return receiverId;
    forgetFlaggedReceiver(receiverId);
  }
  return null;
}

export function SimulatorPage() {
  const [values, setValues] = useState<TransferFormValues>(INITIAL_VALUES);
  const [scored, setScored] = useState<Scored | null>(null);
  const [flaggedPreset, setFlaggedPreset] = useState<FlaggedPresetState>({ status: "idle" });
  const knownFlagged = useFlaggedReceivers();
  const score = useScoreTransfer();

  const apiError = score.error instanceof ApiError ? score.error : null;
  const serverErrors = apiError ? transferFieldErrors(apiError.fieldErrors) : {};
  const hasFieldErrors = Object.keys(serverErrors).length > 0;
  // Network and server failures replace the result panel; field errors stay next to the fields.
  const requestFailed = score.isError && !hasFieldErrors;

  function submit(request: ScoreRequest): void {
    score.mutate(request, {
      onSuccess: (result) => {
        setScored({ request, result });
        // A receiver the live chain confirms as flagged can feed the flagged-account preset.
        if (result.in_registry) rememberFlaggedReceiver(request.receiver_id);
        else forgetFlaggedReceiver(request.receiver_id);
      },
    });
  }

  function changeValues(next: TransferFormValues): void {
    setValues(next);
    // Old server errors describe the old input; drop them once the user edits.
    if (score.isError) score.reset();
  }

  function applyPreset(next: TransferFormValues): void {
    changeValues(next);
    const { request } = validateTransfer(next);
    if (request) submit(request);
  }

  async function applyFlaggedPreset(): Promise<void> {
    setFlaggedPreset({ status: "checking" });
    try {
      const receiverId = await findLiveFlaggedReceiver();
      if (receiverId === null) {
        setFlaggedPreset({ status: "none" });
        return;
      }
      setFlaggedPreset({ status: "idle" });
      applyPreset(flaggedPresetValues(receiverId));
    } catch (error) {
      setFlaggedPreset({ status: "error", message: error instanceof Error ? error.message : "Registry lookup failed." });
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Transfer Simulator"
        description="Score one transfer with the trained models, look its receiver up in the shared registry and see what both contract rules decide."
      />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="space-y-3 p-5">
            <h2 className="text-sm font-semibold text-foreground">Presets</h2>
            <div className="grid gap-2">
              {FIXED_PRESETS.map((preset) => {
                const Icon = PRESET_ICON[preset.id];
                return (
                  <Button
                    key={preset.id}
                    variant="outline"
                    className="h-auto justify-start py-2.5 text-left whitespace-normal"
                    onClick={() => applyPreset(preset.values)}
                    disabled={score.isPending}
                  >
                    <Icon className="text-info" aria-hidden="true" />
                    <span>
                      <span className="block font-medium">{preset.label}</span>
                      <span className="block text-xs font-normal text-muted-foreground">{preset.description}</span>
                    </span>
                  </Button>
                );
              })}
              <Button
                variant="outline"
                className="h-auto justify-start py-2.5 text-left whitespace-normal"
                onClick={() => void applyFlaggedPreset()}
                disabled={score.isPending || flaggedPreset.status === "checking"}
              >
                {flaggedPreset.status === "checking" ? (
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="text-hold" aria-hidden="true" />
                )}
                <span>
                  <span className="block font-medium">Payment to a flagged account</span>
                  <span className="block text-xs font-normal text-muted-foreground">
                    {knownFlagged.length > 0
                      ? "Uses a receiver you flagged here, after re-checking it on the live chain."
                      : "Needs a receiver you have flagged on the live chain first."}
                  </span>
                </span>
              </Button>
            </div>
            {flaggedPreset.status === "none" && (
              <p role="status" className="flex items-start gap-2 rounded-xl bg-info-soft px-3 py-2 text-xs leading-relaxed text-foreground/90">
                <Info className="mt-0.5 size-3.5 shrink-0 text-info" aria-hidden="true" />
                No receiver flagged from this tab is still in the registry. The registry holds only salted hashes, so
                the app cannot pick a flagged ID for you: score a transfer, press “Flag receiver as confirmed fraud”,
                then use this preset.
              </p>
            )}
            {flaggedPreset.status === "error" && (
              <p role="alert" className="text-xs text-hold">
                {flaggedPreset.message}
              </p>
            )}
          </Card>

          <Card className="p-5">
            <TransferForm
              values={values}
              onChange={changeValues}
              onSubmit={submit}
              serverErrors={serverErrors}
              serverMessage={hasFieldErrors ? apiError?.message : undefined}
              submitting={score.isPending}
            />
          </Card>
        </div>

        <section aria-label="Result" aria-live="polite" aria-busy={score.isPending} className="space-y-4">
          {score.isPending && !scored ? (
            <LoadingSkeleton variant="panel" count={4} label="Scoring transfer" />
          ) : requestFailed ? (
            <ErrorState title="Could not score this transfer" error={score.error} />
          ) : scored ? (
            <div className={score.isPending ? "opacity-60 transition-opacity" : "transition-opacity"}>
              <div className="space-y-4">
                <ScoreResult result={scored.result} />
                <ChainActions request={scored.request} result={scored.result} onChainChanged={() => submit(scored.request)} />
              </div>
            </div>
          ) : (
            <EmptyState
              icon={ArrowLeftRight}
              title="No transfer scored yet"
              description="Pick a preset or fill in the form and press “Score transfer”. Both risk scores, the registry lookup and the contract decisions will appear here."
            />
          )}
        </section>
      </div>
    </div>
  );
}
