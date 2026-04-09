import type { ReactNode } from "react";
import { Film, Sparkles } from "lucide-react";
import { motion } from "framer-motion";

interface ShellLayoutProps {
  children: ReactNode;
}

export function ShellLayout({ children }: ShellLayoutProps) {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur-md">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-accent p-2 text-accent-foreground">
              <Film className="size-5" />
            </div>
            <div>
              <h1 className="font-heading text-xl">Video Engine Workflow</h1>
              <p className="text-xs text-muted-foreground">Single-screen production console</p>
            </div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 rounded-full border bg-card px-3 py-2 text-xs font-medium text-muted-foreground shadow-sm"
          >
            <Sparkles className="size-4 text-primary" />
            Workflow-first layout
          </motion.div>
        </div>
      </header>
      <main className="container py-6">{children}</main>
    </div>
  );
}
