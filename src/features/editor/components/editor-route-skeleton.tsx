import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

const NODE_PLACEHOLDERS = [
  { left: "18%", top: "28%", wide: false },
  { left: "42%", top: "46%", wide: true },
  { left: "62%", top: "30%", wide: false },
] as const;

export const EditorRouteSkeleton = () => {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4">
        <Skeleton className="size-8 rounded-md" />
        <Skeleton className="size-8 rounded-md" />
        <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
          <Skeleton className="h-8 w-40 rounded-md" />
          <div className="flex shrink-0 gap-2">
            <Skeleton className="h-8 w-16 rounded-md" />
            <Skeleton className="h-8 w-[4.5rem] rounded-md" />
          </div>
        </div>
      </header>
      <main className="relative min-h-0 flex-1 overflow-hidden bg-background">
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            backgroundColor: "var(--background)",
            backgroundImage: "radial-gradient(var(--muted-foreground) 0.8px, transparent 0.8px)",
            backgroundSize: "20px 20px",
            opacity: 0.22,
          }}
        />
        {NODE_PLACEHOLDERS.map((node) => (
          <div
            key={`${node.left}-${node.top}`}
            className={cn(
              "absolute rounded-sm border border-muted-foreground/40 bg-card p-3 shadow-sm",
              node.wide ? "h-[4.5rem] w-48" : "h-16 w-36",
            )}
            style={{ left: node.left, top: node.top }}
          >
            <Skeleton className="mb-2 size-4 rounded-sm" />
            <Skeleton className="h-2.5 w-3/4 rounded-sm" />
          </div>
        ))}
        <div className="absolute top-4 right-4">
          <Skeleton className="size-9 rounded-md" />
        </div>
      </main>
    </div>
  );
};
