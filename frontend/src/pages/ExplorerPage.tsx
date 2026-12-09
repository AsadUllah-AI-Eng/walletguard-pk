import { useState, type ReactNode } from "react";

import type { BlockOut } from "@/api/types";
import { SectionHeader } from "@/components/SectionHeader";
import { Card } from "@/components/ui/card";

import { AccountLookup } from "./explorer/AccountLookup";
import { BlockDrawer } from "./explorer/BlockDrawer";
import { BlockTable } from "./explorer/BlockTable";
import { ChainStrip } from "./explorer/ChainStrip";
import { ChainSummaryCards } from "./explorer/ChainSummaryCards";
import { DangerZone } from "./explorer/DangerZone";
import { TamperPanel } from "./explorer/TamperPanel";
import { ValidatePanel } from "./explorer/ValidatePanel";

function Section({ id, title, description, children }: { id: string; title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <SectionHeader id={id} title={title} description={description} />
      {children}
    </section>
  );
}

export function ExplorerPage() {
  const [selected, setSelected] = useState<BlockOut | null>(null);

  return (
    <div className="space-y-10">
      <div className="space-y-6">
        <SectionHeader
          title="Blockchain Explorer"
          description="Browse the shared fraud registry block by block, verify the hash chain, look up an account's audit trail and see how tampering is caught."
        />
        <ChainSummaryCards />
      </div>

      <Section
        id="chain-strip"
        title="Latest blocks"
        description="Each block stores the hash of the block before it. A green arrow means the link was checked here and matches."
      >
        <ChainStrip onSelect={setSelected} />
      </Section>

      <Section id="all-blocks" title="All blocks" description="Newest first. Select a row to see every field and its records.">
        <Card className="p-5">
          <BlockTable onSelect={setSelected} />
        </Card>
      </Section>

      <div className="grid gap-10 xl:grid-cols-2">
        <Section id="validate" title="Validate chain" description="Re-hash every block and check every link on the server.">
          <Card className="p-5">
            <ValidatePanel />
          </Card>
        </Section>
        <Section id="lookup" title="Account lookup" description="Current registry status and the full audit trail of one receiver.">
          <Card className="p-5">
            <AccountLookup />
          </Card>
        </Section>
      </div>

      <Section
        id="tamper"
        title="Tamper test"
        description="Edit one block of a copy of the chain and watch validation catch it. The real chain is never touched."
      >
        <Card className="p-5">
          <TamperPanel />
        </Card>
      </Section>

      <Section id="danger" title="Danger zone">
        <DangerZone />
      </Section>

      <BlockDrawer block={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
