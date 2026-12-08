import { Sparkles } from "lucide-react";
import { Link } from "react-router";

import { EmptyState } from "@/components/EmptyState";
import { SectionHeader } from "@/components/SectionHeader";
import { Button } from "@/components/ui/button";
import type { NavItem } from "@/layout/nav";

export function PlaceholderPage({ item }: { item: NavItem }) {
  return (
    <div className="space-y-6">
      <SectionHeader title={item.label} description={item.summary} />
      <EmptyState
        icon={Sparkles}
        title="Coming next"
        description="This page is part of the next build step. It will show only values computed by the backend from the model and the exported artifacts."
        action={
          <Button asChild variant="outline">
            <Link to="/">Back to Overview</Link>
          </Button>
        }
      />
    </div>
  );
}
