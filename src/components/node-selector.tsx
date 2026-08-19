"use client";

import { createId } from "@paralleldrive/cuid2";
import { useReactFlow } from "@xyflow/react";
import { SearchIcon } from "lucide-react";
import { useCallback, useMemo, useState, memo } from "react";
import { toast } from "sonner";
import { useSetAtom } from "jotai";
import { editorIsDirtyAtom } from "@/features/editor/store/atoms";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  NODE_CATEGORIES,
  type NodeCatalogItem,
  type NodeCategory,
  getNodesByCategory,
  nodeCatalogList,
} from "@/config/node-catalog";
import { NodeType } from "@/generated/prisma";
import { cn } from "@/lib/utils";

interface NodeSelectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

const NodeIcon = ({
  item,
  className,
}: {
  item: NodeCatalogItem;
  className?: string;
}) => {
  const Icon = item.icon;

  if (typeof Icon === "string") {
    return (
      <img
        src={Icon}
        alt=""
        className={cn("size-5 object-contain rounded-sm", className)}
      />
    );
  }

  return <Icon className={cn("size-5", className)} />;
};

const NodeOptionButton = ({
  item,
  onSelect,
}: {
  item: NodeCatalogItem;
  onSelect: (item: NodeCatalogItem) => void;
}) => {
  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className="flex w-full items-center gap-4 rounded-md border-l-2 border-transparent px-4 py-3 text-left hover:border-l-primary hover:bg-accent/50"
    >
      <NodeIcon item={item} />
      <div className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{item.label}</span>
        <span className="block text-xs text-muted-foreground">
          {item.description}
        </span>
      </div>
    </button>
  );
};

const matchesQuery = (item: NodeCatalogItem, query: string) => {
  const haystack = `${item.label} ${item.description} ${item.type}`.toLowerCase();
  return haystack.includes(query);
};

export const NodeSelector = memo(function NodeSelector({
  open,
  onOpenChange,
  children,
}: NodeSelectorProps) {
  const { setNodes, getNodes, screenToFlowPosition } = useReactFlow();
  const setDirty = useSetAtom(editorIsDirtyAtom);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<NodeCategory>("triggers");

  const normalizedQuery = query.trim().toLowerCase();

  const filteredByCategory = useMemo(() => {
    const nodes = getNodesByCategory(category);
    if (!normalizedQuery) {
      return nodes;
    }
    return nodes.filter((item) => matchesQuery(item, normalizedQuery));
  }, [category, normalizedQuery]);

  const searchResults = useMemo(() => {
    if (!normalizedQuery) {
      return [];
    }
    return nodeCatalogList.filter((item) => matchesQuery(item, normalizedQuery));
  }, [normalizedQuery]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setQuery("");
        setCategory("triggers");
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange],
  );

  const handleNodeSelect = useCallback(
    (selection: NodeCatalogItem) => {
      if (selection.type === NodeType.MANUAL_TRIGGER) {
        const hasManualTrigger = getNodes().some(
          (node) => node.type === NodeType.MANUAL_TRIGGER,
        );

        if (hasManualTrigger) {
          toast.error("Only one manual trigger is allowed per workflow");
          return;
        }
      }

      setNodes((nodes) => {
        const hasInitialTrigger = nodes.some(
          (node) => node.type === NodeType.INITIAL,
        );

        const flowPosition = screenToFlowPosition({
          x: window.innerWidth / 2 + (Math.random() - 0.5) * 200,
          y: window.innerHeight / 2 + (Math.random() - 0.5) * 200,
        });

        const newNode = {
          id: createId(),
          data: {},
          position: flowPosition,
          type: selection.type,
        };

        if (hasInitialTrigger) {
          return [newNode];
        }

        return [...nodes, newNode];
      });

      setQuery("");
      setCategory("triggers");
      setDirty(true);
      onOpenChange(false);
    },
    [getNodes, onOpenChange, screenToFlowPosition, setDirty, setNodes],
  );

  return (
    <Sheet open={open} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>{children}</SheetTrigger>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b px-6 py-4">
          <SheetTitle>Add a node</SheetTitle>
          <SheetDescription>
            Choose a trigger, AI model, or action to add to the canvas.
          </SheetDescription>
        </SheetHeader>

        <div className="px-6 py-3">
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search nodes..."
              className="pl-8"
              aria-label="Search nodes"
            />
          </div>
        </div>

        {normalizedQuery ? (
          <ScrollArea className="flex-1">
            <div className="px-2 pb-4">
              {searchResults.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted-foreground">
                  No nodes match “{query.trim()}”.
                </p>
              ) : (
                searchResults.map((item) => (
                  <NodeOptionButton
                    key={item.type}
                    item={item}
                    onSelect={handleNodeSelect}
                  />
                ))
              )}
            </div>
          </ScrollArea>
        ) : (
          <Tabs
            value={category}
            onValueChange={(value) => setCategory(value as NodeCategory)}
            className="flex min-h-0 flex-1 flex-col gap-0"
          >
            <TabsList className="mx-6 grid h-auto w-auto grid-cols-3">
              {NODE_CATEGORIES.map((item) => (
                <TabsTrigger key={item.id} value={item.id} className="text-xs sm:text-sm">
                  {item.label}
                </TabsTrigger>
              ))}
            </TabsList>
            {NODE_CATEGORIES.map((item) => (
              <TabsContent
                key={item.id}
                value={item.id}
                className="mt-0 min-h-0 flex-1"
              >
                <ScrollArea className="h-full">
                  <div className="px-2 pb-4">
                    {(item.id === category ? filteredByCategory : getNodesByCategory(item.id)).map(
                      (node) => (
                        <NodeOptionButton
                          key={node.type}
                          item={node}
                          onSelect={handleNodeSelect}
                        />
                      ),
                    )}
                  </div>
                </ScrollArea>
              </TabsContent>
            ))}
          </Tabs>
        )}
      </SheetContent>
    </Sheet>
  );
});
