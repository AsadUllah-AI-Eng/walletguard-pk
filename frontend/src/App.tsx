import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { BrowserRouter, Route, Routes } from "react-router";

import { TooltipProvider } from "@/components/ui/tooltip";
import { AppLayout } from "@/layout/AppLayout";
import { NAV_ITEMS } from "@/layout/nav";
import { ThemeProvider } from "@/lib/theme";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { OverviewPage } from "@/pages/OverviewPage";
import { PlaceholderPage } from "@/pages/PlaceholderPage";

const queryClient = new QueryClient({
  defaultOptions: {
    // The artifacts behind most endpoints never change while the app runs.
    queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        {/* "user": animations follow the OS prefers-reduced-motion setting. */}
        <MotionConfig reducedMotion="user">
          <TooltipProvider>
            <BrowserRouter>
              <Routes>
                <Route element={<AppLayout />}>
                  <Route index element={<OverviewPage />} />
                  {NAV_ITEMS.filter((item) => item.path !== "/").map((item) => (
                    <Route key={item.path} path={item.path.slice(1)} element={<PlaceholderPage item={item} />} />
                  ))}
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
              </Routes>
            </BrowserRouter>
          </TooltipProvider>
        </MotionConfig>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
