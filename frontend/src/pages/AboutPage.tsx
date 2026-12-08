import { BookOpen, FlaskConical, Scale, ShieldCheck, TriangleAlert, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { useHealth } from "@/api/queries";
import type { HealthResponse } from "@/api/types";
import { ErrorState } from "@/components/ErrorState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";
import { SectionHeader } from "@/components/SectionHeader";
import { Card } from "@/components/ui/card";

import { LIMITATIONS, PROBLEM, PROJECT, RESPONSIBLE_USE, STAKEHOLDERS, THEORY } from "./about/content";

// Display names for the keys of versions.json; unknown keys are shown as they are.
const VERSION_LABEL: Record<string, string> = {
  python: "Python",
  scikit_learn: "scikit-learn",
  numpy: "NumPy",
  pandas: "pandas",
  joblib: "joblib",
  platform: "Platform",
  run_date: "Export run",
};

function Section({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <Card className="space-y-4 p-6">
      <h2 className="flex items-center gap-2.5 text-base font-semibold text-foreground">
        <span className="grid size-8 place-items-center rounded-lg bg-info-soft text-info">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        {title}
      </h2>
      {children}
    </Card>
  );
}

function ProjectCard() {
  const facts: [string, string][] = [
    ["Author", `${PROJECT.author} (${PROJECT.studentId})`],
    ["Programme", PROJECT.programme],
    ["School", PROJECT.school],
    ["Course", PROJECT.course],
    ["Instructor", PROJECT.instructor],
    ["Date", PROJECT.date],
  ];
  return (
    <Card className="space-y-5 border-info/30 p-6 sm:p-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-info">Research article</p>
        <h2 className="max-w-4xl text-xl leading-snug font-semibold tracking-tight text-foreground">{PROJECT.title}</h2>
      </div>
      <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-sm font-medium text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function ItemList({ items }: { items: readonly { title: string; body: string }[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.title} className="rounded-xl border border-border p-4">
          <p className="text-sm font-medium text-foreground">{item.title}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
        </li>
      ))}
    </ul>
  );
}

function StakeholderTable() {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Stakeholders: their role, what they gain and what concerns them</caption>
        <thead>
          <tr>
            {["Stakeholder", "Role", "Gain", "Concern"].map((column) => (
              <th key={column} scope="col" className="border-b border-border px-3 py-2.5 text-left text-xs font-medium text-muted-foreground">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {STAKEHOLDERS.map((stakeholder) => (
            <tr key={stakeholder.name} className="align-top">
              <th scope="row" className="border-b border-border px-3 py-3 text-left font-medium whitespace-nowrap text-foreground">
                {stakeholder.name}
              </th>
              <td className="border-b border-border px-3 py-3 text-muted-foreground">{stakeholder.role}</td>
              <td className="border-b border-border px-3 py-3 text-foreground/90">{stakeholder.gain}</td>
              <td className="border-b border-border px-3 py-3 text-foreground/90">{stakeholder.concern}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function versionRows(health: HealthResponse): [string, string][] {
  const versions = Object.entries(health.versions).map(([key, value]): [string, string] => [VERSION_LABEL[key] ?? key, String(value)]);
  const seeds = health.model_seeds;
  const seedText =
    seeds.random_forest === null && seeds.logistic_regression === null
      ? "unavailable (models not loaded)"
      : `${seeds.random_forest ?? "—"} (Random Forest), ${seeds.logistic_regression ?? "—"} (Logistic Regression)`;
  return [...versions, ["random_state", seedText], ["App version", health.app_version]];
}

function Reproducibility() {
  const health = useHealth();
  return (
    <Section icon={FlaskConical} title="Reproducibility">
      <p className="text-sm leading-relaxed text-muted-foreground">
        The models and results come from a script port of notebook v5 (the source of truth), run with a fixed random seed.
        scikit-learn is pinned because other versions grow slightly different trees from the same seed. Automated tests check
        the exported artifacts and the backend API against the numbers in the research article.
      </p>
      {health.isPending ? (
        <LoadingSkeleton variant="lines" count={4} label="Loading versions" />
      ) : health.isError ? (
        <ErrorState title="Could not load the versions" error={health.error} onRetry={() => void health.refetch()} retrying={health.isFetching} />
      ) : (
        <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
          {versionRows(health.data).map(([label, value]) => (
            <div key={label} className="flex items-baseline justify-between gap-3 border-b border-border py-1.5">
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="text-right font-mono text-sm break-all text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="text-xs text-muted-foreground">Versions and seeds are read from the exported artifacts and the loaded models.</p>
    </Section>
  );
}

export function AboutPage() {
  return (
    <div className="space-y-6">
      <SectionHeader title="About and responsible use" description="The research behind this demo, who it affects, and what it can and cannot show." />
      <ProjectCard />
      <div className="grid gap-6 lg:grid-cols-2">
        <Section icon={BookOpen} title="The problem">
          <div className="space-y-2 text-sm leading-relaxed text-foreground/90">
            {PROBLEM.map((sentence) => (
              <p key={sentence}>{sentence}</p>
            ))}
          </div>
        </Section>
        <Section icon={ShieldCheck} title="Theory">
          <p className="text-sm leading-relaxed text-foreground/90">{THEORY}</p>
        </Section>
      </div>
      <Section icon={Users} title="Stakeholders">
        <StakeholderTable />
      </Section>
      <div className="grid gap-6 lg:grid-cols-2">
        <Section icon={Scale} title="Responsible use">
          <ItemList items={RESPONSIBLE_USE} />
        </Section>
        <Section icon={TriangleAlert} title="Limitations">
          <ItemList items={LIMITATIONS} />
        </Section>
      </div>
      <Reproducibility />
    </div>
  );
}
