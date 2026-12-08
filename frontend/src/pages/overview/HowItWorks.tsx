import { ArrowRight, ArrowLeftRight, Blocks, FlaskConical, type LucideIcon } from "lucide-react";
import { Link } from "react-router";

import { SectionHeader } from "@/components/SectionHeader";
import { Card } from "@/components/ui/card";

interface Step {
  title: string;
  text: string;
  to: string;
  linkLabel: string;
  icon: LucideIcon;
}

const STEPS: readonly Step[] = [
  {
    title: "Score the transfer",
    text: "The Random Forest turns four features of the transfer into a fraud risk score.",
    to: "/simulator",
    linkLabel: "Open the Transfer Simulator",
    icon: ArrowLeftRight,
  },
  {
    title: "Check the shared registry",
    text: "The receiver's salted hash is looked up in the hash-chained registry that every member validates.",
    to: "/explorer",
    linkLabel: "Open the Blockchain Explorer",
    icon: Blocks,
  },
  {
    title: "Let the contract decide",
    text: "The smart contract releases the payment or holds it for review, and records why.",
    to: "/contract-lab",
    linkLabel: "Open the Smart-Contract Lab",
    icon: FlaskConical,
  },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-heading" className="space-y-4">
      <SectionHeader id="how-heading" eyebrow="How it works" title="Three checks before the money leaves" />
      <ol className="grid gap-4 lg:grid-cols-3">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          return (
            <li key={step.to}>
              <Card className="group flex h-full flex-col gap-3 p-5 transition-colors hover:border-info/30">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-xl bg-info-soft font-mono text-sm font-semibold text-info">
                    {index + 1}
                  </span>
                  <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold text-foreground">{step.title}</h3>
                <p className="flex-1 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
                <Link
                  to={step.to}
                  className="inline-flex w-fit items-center gap-1.5 rounded-md text-sm font-medium text-info underline-offset-4 hover:underline"
                >
                  {step.linkLabel}
                  <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </Card>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
