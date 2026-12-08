import { CircleAlert, CircleCheck, Info, X, type LucideIcon } from "lucide-react";
import { Toast } from "radix-ui";

import { dismissToast, useToasts, type ToastTone } from "@/lib/toast";
import { cn } from "@/lib/utils";

const TONE: Record<ToastTone, { icon: LucideIcon; className: string }> = {
  success: { icon: CircleCheck, className: "text-safe" },
  error: { icon: CircleAlert, className: "text-hold" },
  info: { icon: Info, className: "text-info" },
};

const DURATION_MS = 6000;

export function Toaster() {
  const toasts = useToasts();
  return (
    <Toast.Provider duration={DURATION_MS} swipeDirection="right">
      {toasts.map((toast) => {
        const { icon: Icon, className } = TONE[toast.tone];
        return (
          <Toast.Root
            key={toast.id}
            type={toast.tone === "error" ? "foreground" : "background"}
            onOpenChange={(open) => {
              if (!open) dismissToast(toast.id);
            }}
            className={cn(
              "flex items-start gap-3 rounded-2xl border border-border bg-popover p-4 shadow-2xl",
              "data-[state=open]:animate-in data-[state=open]:slide-in-from-right data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
              toast.tone === "error" && "border-hold/40",
            )}
          >
            <Icon className={cn("mt-0.5 size-5 shrink-0", className)} aria-hidden="true" />
            <div className="min-w-0 flex-1 space-y-1">
              <Toast.Title className="text-sm font-semibold text-foreground">{toast.title}</Toast.Title>
              {toast.description && (
                <Toast.Description className="text-xs leading-relaxed text-muted-foreground">{toast.description}</Toast.Description>
              )}
            </div>
            <Toast.Close aria-label="Dismiss" className="grid size-6 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
              <X className="size-3.5" aria-hidden="true" />
            </Toast.Close>
          </Toast.Root>
        );
      })}
      <Toast.Viewport className="fixed right-0 bottom-0 z-[60] flex w-full max-w-sm flex-col gap-2 p-4 outline-none" />
    </Toast.Provider>
  );
}
