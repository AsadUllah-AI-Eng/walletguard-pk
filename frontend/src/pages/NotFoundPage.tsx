import { Compass } from "lucide-react";
import { Link } from "react-router";

import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      description="This address is not part of WalletGuard PK."
      action={
        <Button asChild variant="outline">
          <Link to="/">Go to Overview</Link>
        </Button>
      }
    />
  );
}
