import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { parseValidationIssues } from "@/api/client";
import type { ScoreRequest } from "@/api/types";
import { renderWithProviders } from "@/test/render";

import { TransferForm } from "../TransferForm";
import { formatAmountInput, transferFieldErrors, validateTransfer, type TransferField, type TransferFormValues } from "../transferValues";

const VALID: TransferFormValues = { type: "TRANSFER", amount: "1,500,000", hour: 3, receiverId: "C1910355487", receiverHistory: "0" };

function Harness({
  initial = VALID,
  onSubmit,
  serverErrors,
}: {
  initial?: TransferFormValues;
  onSubmit: (request: ScoreRequest) => void;
  serverErrors?: Partial<Record<TransferField, string>>;
}) {
  const [values, setValues] = useState(initial);
  return <TransferForm values={values} onChange={setValues} onSubmit={onSubmit} serverErrors={serverErrors} />;
}

describe("validateTransfer", () => {
  it("turns valid input into the API request", () => {
    expect(validateTransfer(VALID)).toEqual({
      errors: {},
      request: { type: "TRANSFER", amount: 1_500_000, hour: 3, receiver_id: "C1910355487", receiver_history: 0 },
    });
  });

  it("rejects an amount that is not greater than 0, like the API", () => {
    expect(validateTransfer({ ...VALID, amount: "0" }).errors.amount).toMatch(/greater than 0/);
    expect(validateTransfer({ ...VALID, amount: "0.00" }).errors.amount).toMatch(/greater than 0/);
    expect(validateTransfer({ ...VALID, amount: "" }).errors.amount).toMatch(/Enter an amount/);
    expect(validateTransfer({ ...VALID, amount: "0.01" }).errors.amount).toBeUndefined();
  });

  it("checks hour, receiver ID and history bounds", () => {
    expect(validateTransfer({ ...VALID, hour: 24 }).errors.hour).toBeDefined();
    expect(validateTransfer({ ...VALID, receiverId: "   " }).errors.receiver_id).toBeDefined();
    expect(validateTransfer({ ...VALID, receiverId: "C".repeat(129) }).errors.receiver_id).toBeDefined();
    expect(validateTransfer({ ...VALID, receiverHistory: "" }).errors.receiver_history).toBeDefined();
    expect(validateTransfer({ ...VALID, receiverHistory: "1000000001" }).errors.receiver_history).toBeDefined();
    expect(validateTransfer({ ...VALID, receiverId: "  C1  " }).request?.receiver_id).toBe("C1");
  });
});

describe("formatAmountInput", () => {
  it.each([
    ["1500000", "1,500,000"],
    ["1,500,000.567", "1,500,000.56"],
    ["25 000 units", "25,000"],
    ["007", "7"],
    [".5", "0.5"],
    ["1.2.3", "1.23"],
    ["", ""],
  ])("formats %j as %j", (raw, expected) => {
    expect(formatAmountInput(raw)).toBe(expected);
  });
});

describe("TransferForm", () => {
  it("labels the amount as PaySim units, with no currency symbol", () => {
    renderWithProviders(<Harness onSubmit={vi.fn()} />);
    expect(screen.getByLabelText("Amount (PaySim units)")).toHaveValue("1,500,000");
    expect(screen.queryByText(/\bRs\b|PKR|₨/)).toBeNull();
  });

  it("shows errors next to the fields and does not submit invalid input", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithProviders(<Harness onSubmit={onSubmit} />);

    await user.clear(screen.getByLabelText("Amount (PaySim units)"));
    await user.type(screen.getByLabelText("Amount (PaySim units)"), "0");
    await user.clear(screen.getByLabelText("Receiver account ID"));
    await user.click(screen.getByRole("button", { name: "Score transfer" }));

    expect(onSubmit).not.toHaveBeenCalled();
    const amount = screen.getByLabelText("Amount (PaySim units)");
    expect(amount).toHaveAttribute("aria-invalid", "true");
    expect(amount).toHaveAccessibleDescription("The amount must be greater than 0.");
    expect(screen.getByLabelText("Receiver account ID")).toHaveAccessibleDescription("Enter the receiver's account ID.");
    // Untouched valid fields carry no error.
    expect(screen.getByLabelText("Receiver history count")).not.toHaveAttribute("aria-invalid");
  });

  it("clears an error as soon as the field is fixed", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness initial={{ ...VALID, amount: "" }} onSubmit={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Score transfer" }));
    expect(screen.getByText("Enter an amount.")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Amount (PaySim units)"), "250000");
    expect(screen.queryByText("Enter an amount.")).toBeNull();
    expect(screen.getByLabelText("Amount (PaySim units)")).toHaveValue("250,000");
  });

  it("submits the parsed request when everything is valid", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    renderWithProviders(<Harness onSubmit={onSubmit} />);
    await user.click(screen.getByRole("radio", { name: "CASH_OUT" }));
    await user.click(screen.getByRole("button", { name: "Score transfer" }));
    expect(onSubmit).toHaveBeenCalledWith({
      type: "CASH_OUT", amount: 1_500_000, hour: 3, receiver_id: "C1910355487", receiver_history: 0,
    });
  });

  it("shows the API's own validation errors next to the matching fields", () => {
    const { fieldErrors } = parseValidationIssues([
      { loc: ["body", "receiver_history"], msg: "Input should be less than or equal to 1000000000", type: "less_than_equal" },
      { loc: ["body", "amount"], msg: "Input should be greater than 0", type: "greater_than" },
    ]);
    renderWithProviders(<Harness onSubmit={vi.fn()} serverErrors={transferFieldErrors(fieldErrors)} />);
    expect(screen.getByLabelText("Receiver history count")).toHaveAccessibleDescription(
      "Input should be less than or equal to 1000000000",
    );
    expect(screen.getByLabelText("Amount (PaySim units)")).toHaveAccessibleDescription("Input should be greater than 0");
  });
});

describe("parseValidationIssues", () => {
  it("keeps body-level errors in the message and strips pydantic's prefix", () => {
    const parsed = parseValidationIssues([{ loc: ["body"], msg: "Value error, give exactly one of `step` or `hour`" }]);
    expect(parsed).toEqual({ message: "give exactly one of `step` or `hour`", fieldErrors: {} });
  });
});
