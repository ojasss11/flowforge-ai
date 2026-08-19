"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import {
  ReactFlow,
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
  type Node,
  type Edge,
  type NodeChange,
  type EdgeChange,
  type Connection,
  Background,
  Controls,
  MiniMap,
  Panel,
  type ReactFlowInstance,
} from "@xyflow/react";
import { useSuspenseWorkflow } from "@/features/workflows/hooks/use-workflows";
import { EditorRouteSkeleton } from "./editor-route-skeleton";

import "@xyflow/react/dist/style.css";
import { nodeComponents } from "@/config/node-components";
import { AddNodeButton } from "./add-node-button";
import { CanvasTemplateStarter } from "./canvas-template-starter";
import { useSetAtom } from "jotai";
import { editorAtom, editorHasManualTriggerAtom, editorIsDirtyAtom } from "../store/atoms";
import { NodeType } from "@/generated/prisma";

const SNAP_GRID: [number, number] = [10, 10];
const FIT_VIEW_OPTIONS = { padding: 0.2, maxZoom: 1, duration: 0 } as const;
const PRO_OPTIONS = { hideAttribution: true } as const;

export const EditorLoading = () => {
  return <EditorRouteSkeleton />;
};

export { EditorError } from "./editor-error";

export const Editor = ({ workflowId }: { workflowId: string }) => {
  const { data: workflow } = useSuspenseWorkflow(workflowId);

  const setEditor = useSetAtom(editorAtom);
  const setHasManualTrigger = useSetAtom(editorHasManualTriggerAtom);
  const setDirty = useSetAtom(editorIsDirtyAtom);

  const [nodes, setNodes] = useState<Node[]>(workflow.nodes);
  const [edges, setEdges] = useState<Edge[]>(workflow.edges);
  const [deferChrome, setDeferChrome] = useState(false);
  const [onlyVisible, setOnlyVisible] = useState(false);
  const editorReady = useRef(false);

  const handleInit = useCallback(
    (instance: ReactFlowInstance) => {
      setEditor(instance);
      if (editorReady.current) {
        return;
      }
      editorReady.current = true;
      requestAnimationFrame(() => {
        setOnlyVisible(true);
        setDeferChrome(true);
      });
    },
    [setEditor],
  );

  useEffect(() => {
    setHasManualTrigger(
      nodes.some((node) => node.type === NodeType.MANUAL_TRIGGER),
    );
  }, [nodes, setHasManualTrigger]);

  useEffect(() => {
    return () => {
      setHasManualTrigger(false);
      setDirty(false);
    };
  }, [setHasManualTrigger, setDirty]);

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => {
      setNodes((nodesSnapshot) => applyNodeChanges(changes, nodesSnapshot));
      if (
        changes.some(
          (change) =>
            change.type === "replace" ||
            change.type === "add" ||
            change.type === "remove" ||
            (change.type === "position" && change.dragging === false),
        )
      ) {
        setDirty(true);
      }
    },
    [setDirty],
  );
  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => {
      setEdges((edgesSnapshot) => applyEdgeChanges(changes, edgesSnapshot));
      if (
        changes.some(
          (change) => change.type === "remove" || change.type === "add",
        )
      ) {
        setDirty(true);
      }
    },
    [setDirty],
  );
  const onConnect = useCallback(
    (params: Connection) => {
      setEdges((edgesSnapshot) => addEdge(params, edgesSnapshot));
      setDirty(true);
    },
    [setDirty],
  );

  const isBlankCanvas =
    nodes.length === 0 ||
    (nodes.length === 1 && nodes[0]?.type === NodeType.INITIAL);

  return (
    <div className="size-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeComponents}
        onInit={handleInit}
        fitView
        fitViewOptions={FIT_VIEW_OPTIONS}
        minZoom={0.2}
        maxZoom={1.5}
        onlyRenderVisibleElements={onlyVisible}
        elevateNodesOnSelect={false}
        snapGrid={SNAP_GRID}
        snapToGrid
        panOnScroll
        panOnDrag={false}
        selectionOnDrag
        proOptions={PRO_OPTIONS}
      >
        <Background />
        {deferChrome ? (
          <>
            <Controls showInteractive={false} />
            <MiniMap pannable={false} zoomable={false} />
          </>
        ) : null}
        <Panel position="top-right">
          <AddNodeButton />
        </Panel>
        {isBlankCanvas ? (
          <Panel position="top-center">
            <CanvasTemplateStarter />
          </Panel>
        ) : null}
      </ReactFlow>
    </div>
  );
};
