import { CircleAlert, LoaderCircle, Send } from "lucide-react";
import { useState, type FormEvent } from "react";

import type { ScoreRequest, TransferType } from "@/api/types";
import { FormField } from "@/components/FormField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { describedBy } from "@/lib/form";

import { formatAmountInput, formatHour, validateTransfer, type TransferField, type TransferFormValues } from "./transferValues";

const TYPE_OPTIONS = [
  { value: "TRANSFER", label: "TRANSFER" },
  { value: "CASH_OUT", label: "CASH_OUT" },
] as const satisfies readonly { value: TransferType; label: string }[];

interface TransferFormProps {
  values: TransferFormValues;
  onChange: (values: TransferFormValues) => void;
  /** Called only with a request that passed the same checks the API applies. */
  onSubmit: (request: ScoreRequest) => void;
  /** Field errors returned by the API (HTTP 422), keyed by API field name. */
  serverErrors?: Partial<Record<TransferField, string>>;
  /** A request-level error from the API that belongs to no single field. */
  serverMessage?: string;
  submitting?: boolean;
}

export function TransferForm({ values, onChange, onSubmit, serverErrors = {}, serverMessage, submitting = false }: TransferFormProps) {
  // Errors appear after the first submit attempt, then update live as the user fixes them.
  const [attempted, setAttempted] = useState(false);
  const clientErrors = attempted ? validateTransfer(values).errors : {};
  const errors: Partial<Record<TransferField, string>> = { ...serverErrors, ...clientErrors };

  function update<K extends keyof TransferFormValues>(key: K, value: TransferFormValues[K]): void {
    onChange({ ...values, [key]: value });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setAttempted(true);
    const { request } = validateTransfer(values);
    if (request) onSubmit(request);
  }

  return (
    <form noValidate onSubmit={handleSubmit} aria-label="Transfer details" className="space-y-5">
      <FormField id="transfer-type" label="Transfer type" error={errors.type}>
        <SegmentedControl
          id="transfer-type"
          label="Transfer type"
          value={values.type}
          onValueChange={(type) => update("type", type)}
          options={TYPE_OPTIONS}
        />
      </FormField>

      <FormField id="amount" label="Amount" hint="Scored as entered, in the dataset's amount units." error={errors.amount}>
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-muted-foreground" aria-hidden="true">
            Rs
          </span>
          <Input
            id="amount"
            inputMode="decimal"
            autoComplete="off"
            className="pl-10 font-mono tabular-nums"
            value={values.amount}
            onChange={(event) => update("amount", formatAmountInput(event.target.value))}
            aria-invalid={errors.amount ? true : undefined}
            aria-describedby={describedBy("amount", errors.amount)}
          />
        </div>
      </FormField>

      <FormField
        id="hour"
        label="Hour of day"
        labelAside={<span className="font-mono text-sm tabular-nums text-foreground">{formatHour(values.hour)}</span>}
        hint="0–23, the model's hour_of_day feature (PaySim step % 24)."
        error={errors.hour}
      >
        <Slider
          id="hour"
          thumbLabel="Hour of day"
          min={0}
          max={23}
          step={1}
          value={[values.hour]}
          onValueChange={([hour = values.hour]) => update("hour", hour)}
          aria-describedby={describedBy("hour", errors.hour)}
        />
      </FormField>

      <FormField
        id="receiver-id"
        label="Receiver account ID"
        hint="Hashed with the consortium salt before the registry lookup; the ID itself is never stored."
        error={errors.receiver_id}
      >
        <Input
          id="receiver-id"
          autoComplete="off"
          spellCheck={false}
          className="font-mono"
          placeholder="e.g. C1910355487"
          value={values.receiverId}
          onChange={(event) => update("receiverId", event.target.value)}
          aria-invalid={errors.receiver_id ? true : undefined}
          aria-describedby={describedBy("receiver-id", errors.receiver_id)}
        />
      </FormField>

      <FormField
        id="receiver-history"
        label="Receiver history count"
        hint="How many transfers this receiver got before this one (0 = a new receiver)."
        error={errors.receiver_history}
      >
        <Input
          id="receiver-history"
          inputMode="numeric"
          autoComplete="off"
          className="font-mono tabular-nums"
          value={values.receiverHistory}
          onChange={(event) => update("receiverHistory", event.target.value.replace(/[^\d]/g, ""))}
          aria-invalid={errors.receiver_history ? true : undefined}
          aria-describedby={describedBy("receiver-history", errors.receiver_history)}
        />
      </FormField>

      {serverMessage && (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-hold/30 bg-hold-soft px-3 py-2 text-sm text-hold">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {serverMessage}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
        {submitting ? "Scoring…" : "Score transfer"}
      </Button>
    </form>
  );
}
