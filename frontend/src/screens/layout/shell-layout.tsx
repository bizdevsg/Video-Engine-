import { Link, useLocation } from "wouter";
import { Film, FolderKanban, LayoutDashboard } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/shared/lib/utils";

interface ShellLayoutProps {
  children: React.ReactNode;
}

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/library", label: "Prompt Library", icon: FolderKanban },
];

export function ShellLayout({ children }: ShellLayoutProps) {
  const [location] = useLocation();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b bg-background/85 backdrop-blur-md">
        <div className="container flex h-16 items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-accent p-2 text-accent-foreground">
              <Film className="size-5" />
            </div>
            <div>
              <h1 className="font-heading text-xl">Video Engine UI</h1>
              <p className="text-xs text-muted-foreground">React 18 + Vite 7</p>
            </div>
          </div>

          <nav className="flex items-center gap-2">
            {navItems.map((item) => {
              const active = location === item.href;
              const Icon = item.icon;

              return (
                <Link key={item.href} href={item.href} className="relative">
                  <span
                    className={cn(
                      "inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition",
                      active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon className="size-4" />
                    {item.label}
                  </span>
                  {active && (
                    <motion.span
                      layoutId="active-nav"
                      className="absolute inset-0 -z-10 rounded-md bg-secondary"
                      transition={{ type: "spring", bounce: 0.25, duration: 0.5 }}
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="container py-8">{children}</main>
    </div>
  );
}
