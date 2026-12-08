import { render, type RenderOptions } from "@testing-library/react";
import { MotionConfig } from "framer-motion";
import type { ReactElement, ReactNode } from "react";

import { TooltipProvider } from "@/components/ui/tooltip";

interface Options extends Omit<RenderOptions, "wrapper"> {
  /** "always" makes animations finish instantly so assertions see final values. */
  reducedMotion?: "always" | "never";
}

export function renderWithProviders(ui: ReactElement, { reducedMotion = "always", ...options }: Options = {}) {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <MotionConfig reducedMotion={reducedMotion}>
        <TooltipProvider>{children}</TooltipProvider>
      </MotionConfig>
    );
  }
  return render(ui, { wrapper: Wrapper, ...options });
}
