import type { ReactFlowInstance } from "@xyflow/react";
import { atom } from "jotai";

export const editorAtom = atom<ReactFlowInstance | null>(null);

export const editorHasManualTriggerAtom = atom(false);

export const editorIsDirtyAtom = atom(false);
