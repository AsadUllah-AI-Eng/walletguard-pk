import { FlaskConical, LoaderCircle } from "lucide-react";
import { useState, type FormEvent } from "react";

import { ApiError } from "@/api/client";
import { useChainSummary, useTamperDemo } from "@/api/queries";
import type { TamperAction } from "@/api/types";
import { FormField } from "@/components/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented";
import { describedBy } from "@/lib/form";

import { TamperResult } from "./TamperResult";

// Block 1 is the first seed block: 500 FLAGGED_ACCOUNT records from the training period.
const DEFAULT_BLOCK = "1";

const ACTIONS = [
  { value: "delete", label: "Delete a record" },
  { value: "change", label: "Change a record" },
] as const satisfies readonly { value: TamperAction; label: string }[];

export function TamperPanel() {
  const [blockText, setBlockText] = useState(DEFAULT_BLOCK);
  const [action, setAction] = useState<TamperAction>("delete");
  const [inputError, setInputError] = useState<string>();
  const summary = useChainSummary();
  const tamper = useTamperDemo();
  const lastIndex = summary.data?.last_block_index;
  const apiFieldError = tamper.error instanceof ApiError ? tamper.error.fieldErrors.block_index : undefined;
  const blockError = inputError ?? apiFieldError;

  function run(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const index = Number(blockText);
    if (!/^\d+$/.test(blockText) || index < 1 || (lastIndex !== undefined && index > lastIndex)) {
      setInputError(`Choose a block from 1 to ${lastIndex ?? "the last block"} (block 0 is the genesis anchor).`);
      return;
    }
    setInputError(undefined);
    tamper.mutate({ block_index: index, action });
  }

  return (
    <div className="space-y-5">
      <form onSubmit={run} noValidate className="flex flex-wrap items-end gap-4">
        <FormField
          id="tamper-block"
          label="Block to tamper with"
          hint={`Default: block 1, the first block of flagged accounts. Range 1–${lastIndex ?? "…"}.`}
          error={blockError}
          className="w-64"
        >
          <Input
            id="tamper-block"
            inputMode="numeric"
            className="font-mono"
            value={blockText}
            onChange={(event) => setBlockText(event.target.value.replace(/[^\d]/g, ""))}
            aria-invalid={blockError ? true : undefined}
            aria-describedby={describedBy("tamper-block", blockError)}
          />
        </FormField>
        <div className="space-y-2">
          <span className="block text-sm font-medium">Edit</span>
          <SegmentedControl label="Tamper action" value={action} onValueChange={setAction} options={ACTIONS} />
        </div>
        <Button type="submit" variant="outline" disabled={tamper.isPending} className="mb-[22px]">
          {tamper.isPending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <FlaskConical aria-hidden="true" />}
          Run tamper test on a copy
        </Button>
      </form>
      {tamper.isError && !apiFieldError && (
        <p role="alert" className="text-sm text-hold">
          {tamper.error.message}
        </p>
      )}
      <div aria-live="polite">{tamper.data && <TamperResult result={tamper.data} />}</div>
    </div>
  );
}
