"use client";

import { useReactFlow } from "@xyflow/react";
import { useSetAtom } from "jotai";
import { useCallback } from "react";
import { editorIsDirtyAtom } from "@/features/editor/store/atoms";

export const usePersistNodeData = (nodeId: string) => {
  const { updateNodeData } = useReactFlow();
  const setDirty = useSetAtom(editorIsDirtyAtom);

  return useCallback(
    (data: object) => {
      updateNodeData(nodeId, data);
      setDirty(true);
    },
    [nodeId, setDirty, updateNodeData],
  );
};
