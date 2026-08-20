"use client";

import { useCallback, useEffect, useState } from "react";

const MUTED_KEY = "flowforge-copilot-muted";
const DISMISSED_KEY = "flowforge-copilot-dismissed";
const MESSAGES_KEY = "flowforge-copilot-messages";
const LAYOUT_MODE_KEY = "flowforge-copilot-layout-mode";

export type CopilotLayoutMode = "floating" | "docked" | "fullscreen";

const LAYOUT_MODES: CopilotLayoutMode[] = [
  "floating",
  "docked",
  "fullscreen",
];

export type CopilotMessageRole = "user" | "assistant";

export type CopilotChatMessage = {
  id: string;
  role: CopilotMessageRole;
  content: string;
  source?: "local" | "gemini" | "fallback" | "canvas-audit";
  matchedTemplateIds?: string[];
  matchedNodeTypes?: string[];
  createdAt: number;
};

const readBoolean = (key: string, fallback: boolean) => {
  if (typeof window === "undefined") {
    return fallback;
  }

  const value = window.localStorage.getItem(key);
  if (value === null) {
    return fallback;
  }

  return value === "true";
};

const readMessages = (): CopilotChatMessage[] => {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(MESSAGES_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw) as CopilotChatMessage[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const useCopilotPreferences = () => {
  const [muted, setMutedState] = useState(false);
  const [dismissed, setDismissedState] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setMutedState(readBoolean(MUTED_KEY, false));
    setDismissedState(readBoolean(DISMISSED_KEY, false));
    setHydrated(true);
  }, []);

  const setMuted = useCallback((value: boolean) => {
    setMutedState(value);
    window.localStorage.setItem(MUTED_KEY, String(value));
  }, []);

  const setDismissed = useCallback((value: boolean) => {
    setDismissedState(value);
    window.localStorage.setItem(DISMISSED_KEY, String(value));
  }, []);

  return {
    muted,
    dismissed,
    hydrated,
    setMuted,
    setDismissed,
  };
};

const readLayoutMode = (): CopilotLayoutMode => {
  if (typeof window === "undefined") {
    return "floating";
  }

  const value = window.localStorage.getItem(LAYOUT_MODE_KEY);
  if (value && LAYOUT_MODES.includes(value as CopilotLayoutMode)) {
    return value as CopilotLayoutMode;
  }

  return "floating";
};

export const useCopilotLayoutMode = () => {
  const [layoutMode, setLayoutModeState] =
    useState<CopilotLayoutMode>("floating");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setLayoutModeState(readLayoutMode());
    setHydrated(true);
  }, []);

  const setLayoutMode = useCallback((mode: CopilotLayoutMode) => {
    setLayoutModeState(mode);
    window.localStorage.setItem(LAYOUT_MODE_KEY, mode);
  }, []);

  return {
    layoutMode,
    setLayoutMode,
    hydrated,
  };
};

export const useCopilotChatHistory = () => {
  const [messages, setMessagesState] = useState<CopilotChatMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setMessagesState(readMessages());
    setHydrated(true);
  }, []);

  const setMessages = useCallback(
    (
      updater:
        | CopilotChatMessage[]
        | ((previous: CopilotChatMessage[]) => CopilotChatMessage[]),
    ) => {
      setMessagesState((previous) => {
        const next =
          typeof updater === "function" ? updater(previous) : updater;
        window.localStorage.setItem(MESSAGES_KEY, JSON.stringify(next));
        return next;
      });
    },
    [],
  );

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, [setMessages]);

  return {
    messages,
    setMessages,
    clearMessages,
    hydrated,
  };
};
