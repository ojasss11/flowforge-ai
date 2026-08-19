"use client";

import { createId } from "@paralleldrive/cuid2";
import { useReactFlow } from "@xyflow/react";
import { useSetAtom } from "jotai";
import { useCallback } from "react";
import { editorIsDirtyAtom } from "@/features/editor/store/atoms";
import { NodeType } from "@/generated/prisma";

export const useRemoveCanvasNode = (nodeId: string) => {
  const { setNodes, setEdges } = useReactFlow();
  const setDirty = useSetAtom(editorIsDirtyAtom);

  return useCallback(() => {
    setNodes((currentNodes) => {
      const remaining = currentNodes.filter((node) => node.id !== nodeId);

      if (remaining.length > 0) {
        return remaining;
      }

      return [
        {
          id: createId(),
          type: NodeType.INITIAL,
          position: { x: 0, y: 0 },
          data: {},
        },
      ];
    });

    setEdges((currentEdges) =>
      currentEdges.filter(
        (edge) => edge.source !== nodeId && edge.target !== nodeId,
      ),
    );

    setDirty(true);
  }, [nodeId, setDirty, setEdges, setNodes]);
};
