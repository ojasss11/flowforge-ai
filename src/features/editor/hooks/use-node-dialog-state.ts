"use client";

import { usePersistNodeData } from "@/features/editor/hooks/use-persist-node-data";
import { useCallback, useState } from "react";

export const useNodeDialogState = <T extends object>(nodeId: string) => {
  const [open, setOpen] = useState(false);
  const persistNodeData = usePersistNodeData(nodeId);

  const onOpenSettings = useCallback(() => setOpen(true), []);
  const onSubmit = useCallback(
    (values: T) => {
      persistNodeData(values);
    },
    [persistNodeData],
  );

  return { open, setOpen, onOpenSettings, onSubmit };
};
