import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useLocation, useOutlet } from "react-router";

import { readPreference, writePreference } from "@/lib/storage";

import { findNavItem } from "./nav";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

const SIDEBAR_STORAGE_KEY = "walletguard-sidebar";

export function AppLayout() {
  const location = useLocation();
  const outlet = useOutlet();
  const [collapsed, setCollapsed] = useState(() => readPreference(SIDEBAR_STORAGE_KEY) === "collapsed");
  const title = findNavItem(location.pathname)?.label ?? "Page not found";

  useEffect(() => {
    document.title = `${title} · WalletGuard PK`;
  }, [title]);

  function toggleSidebar(): void {
    setCollapsed((current) => {
      writePreference(SIDEBAR_STORAGE_KEY, current ? "expanded" : "collapsed");
      return !current;
    });
  }

  return (
    <div className="flex min-h-screen">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Sidebar collapsed={collapsed} onToggle={toggleSidebar} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar title={title} />
        <main id="main" tabIndex={-1} className="flex-1 px-6 py-8 outline-none lg:px-8">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="mx-auto w-full max-w-[1440px]"
            >
              {outlet}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
