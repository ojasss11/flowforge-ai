"use client";

import { NodeType } from "@/generated/prisma";
import { useReactFlow } from "@xyflow/react";
import { useMemo, useState, type ComponentProps } from "react";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const TRIGGER_VARS: Partial<Record<NodeType, string[]>> = {
  [NodeType.GOOGLE_FORM_TRIGGER]: [
    "googleForm.respondentEmail",
    "googleForm.responses",
    "json googleForm.responses",
  ],
  [NodeType.STRIPE_TRIGGER]: ["stripe.eventType", "json stripe"],
};

const collectVariables = (
  nodes: ReturnType<ReturnType<typeof useReactFlow>["getNodes"]>,
  excludeId?: string,
) => {
  const variables = new Set<string>();

  for (const node of nodes) {
    if (node.id === excludeId) {
      continue;
    }

    const data = node.data as { variableName?: unknown };
    if (typeof data.variableName === "string" && data.variableName.trim()) {
      const name = data.variableName.trim();
      variables.add(name);
      variables.add(`${name}.text`);
      variables.add(`json ${name}`);
    }

    const extras = node.type ? TRIGGER_VARS[node.type as NodeType] : undefined;
    extras?.forEach((item) => variables.add(item));
  }

  return [...variables].sort((a, b) => a.localeCompare(b));
};

const activeToken = (value: string, caret: number) => {
  const before = value.slice(0, caret);
  const start = before.lastIndexOf("{{");
  if (start === -1) {
    return null;
  }

  const token = before.slice(start + 2);
  if (token.includes("}}")) {
    return null;
  }

  return { start: start + 2, query: token.trim() };
};

type TemplateTextareaProps = ComponentProps<typeof Textarea> & {
  excludeNodeId?: string;
};

export const TemplateTextarea = ({
  excludeNodeId,
  className,
  onChange,
  onKeyDown,
  value,
  ...props
}: TemplateTextareaProps) => {
  const { getNodes } = useReactFlow();
  const [caret, setCaret] = useState(0);
  const [open, setOpen] = useState(false);

  const text = typeof value === "string" ? value : "";
  const token = activeToken(text, caret);
  const variables = useMemo(
    () => collectVariables(getNodes(), excludeNodeId),
    [excludeNodeId, getNodes, text, open],
  );

  const matches = token
    ? variables.filter((item) =>
        item.toLowerCase().includes(token.query.toLowerCase()),
      )
    : [];

  const showList = open && Boolean(token) && matches.length > 0;

  const insert = (variable: string) => {
    if (!token) {
      return;
    }

    const next = `${text.slice(0, token.start)}${variable}}}${text.slice(caret)}`;
    const event = {
      target: { value: next },
    } as React.ChangeEvent<HTMLTextAreaElement>;

    onChange?.(event);
    setOpen(false);
  };

  return (
    <div className="relative">
      <Textarea
        {...props}
        value={value}
        className={cn(className)}
        onChange={(event) => {
          setCaret(event.target.selectionStart ?? event.target.value.length);
          setOpen(true);
          onChange?.(event);
        }}
        onSelect={(event) => {
          setCaret(event.currentTarget.selectionStart ?? 0);
        }}
        onKeyDown={(event) => {
          if (showList && event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            setOpen(false);
            return;
          }

          if (showList && event.key === "Enter" && matches[0]) {
            event.preventDefault();
            insert(matches[0]);
            return;
          }

          onKeyDown?.(event);
        }}
        onBlur={() => {
          window.setTimeout(() => setOpen(false), 120);
        }}
      />
      {showList ? (
        <ul
          className="absolute z-50 mt-1 max-h-40 w-full overflow-auto rounded-md border bg-popover p-1 text-xs shadow-md"
          role="listbox"
        >
          {matches.map((item) => (
            <li key={item}>
              <button
                type="button"
                className="flex w-full rounded-sm px-2 py-1.5 text-left font-mono hover:bg-accent"
                onMouseDown={(event) => {
                  event.preventDefault();
                  insert(item);
                }}
              >
                {`{{${item}}}`}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};
