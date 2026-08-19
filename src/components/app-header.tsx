"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

const workspaceNav = [
  { title: "Workflows", href: "/workflows" },
  { title: "Credentials", href: "/credentials" },
  { title: "Executions", href: "/executions" },
] as const;

const getWorkspaceTitle = (pathname: string) => {
  const match = workspaceNav.find((item) => pathname.startsWith(item.href));
  return match?.title ?? "Workspace";
};

export const AppHeader = () => {
  const pathname = usePathname();
  const title = getWorkspaceTitle(pathname);

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-background px-4">
      <SidebarTrigger />
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{title}</p>
          <p className="hidden truncate text-xs text-muted-foreground sm:block">
            Nodebase
          </p>
        </div>
        <nav className="ml-auto hidden items-center gap-1 md:flex">
          {workspaceNav.map((item) => {
            const isActive = pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm transition-colors",
                  isActive
                    ? "bg-accent font-medium text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                )}
              >
                {item.title}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
};
