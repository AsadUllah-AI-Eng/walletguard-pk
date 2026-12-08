import { ApiStatus, ChainStatusBadge } from "./StatusIndicators";
import { ThemeToggle } from "./ThemeToggle";

export function TopBar({ title }: { title: string }) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-border bg-background/70 px-6 backdrop-blur-xl lg:px-8">
      <h1 className="truncate text-lg font-semibold tracking-tight text-foreground">{title}</h1>
      <div className="flex items-center gap-2">
        <ApiStatus />
        <ChainStatusBadge />
        <ThemeToggle />
      </div>
    </header>
  );
}
