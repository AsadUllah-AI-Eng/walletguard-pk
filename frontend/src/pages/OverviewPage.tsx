import { useOverview } from "@/api/queries";
import { ErrorState } from "@/components/ErrorState";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";

import { ArchitectureDiagram } from "./overview/ArchitectureDiagram";
import { Hero } from "./overview/Hero";
import { HowItWorks } from "./overview/HowItWorks";
import { KpiGrid } from "./overview/KpiGrid";
import { ResultsFooter } from "./overview/ResultsFooter";

export function OverviewPage() {
  const overview = useOverview();

  if (overview.isPending) {
    return (
      <div className="space-y-8">
        <LoadingSkeleton variant="panel" count={3} label="Loading overview" />
        <LoadingSkeleton variant="cards" count={4} label="Loading results" />
      </div>
    );
  }

  if (overview.isError) {
    return (
      <ErrorState
        title="Could not load the overview"
        error={overview.error}
        onRetry={() => void overview.refetch()}
        retrying={overview.isFetching}
      />
    );
  }

  return (
    <div className="space-y-10">
      <Hero liveChain={overview.data.live_chain} />
      <KpiGrid overview={overview.data} />
      <ArchitectureDiagram overview={overview.data} />
      <HowItWorks />
      <ResultsFooter overview={overview.data} />
    </div>
  );
}
