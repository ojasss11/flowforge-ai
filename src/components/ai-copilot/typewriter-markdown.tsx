"use client";

import { useEffect, useState } from "react";
import { CopilotMarkdown } from "./copilot-markdown";
import { cn } from "@/lib/utils";

const TYPEWRITER_MS_PER_CHAR = 8;
const TYPEWRITER_MAX_MS = 1800;

export const TypewriterMarkdown = ({
  content,
  animate,
  className,
}: {
  content: string;
  animate: boolean;
  className?: string;
}) => {
  const [visibleLength, setVisibleLength] = useState(
    animate ? 0 : content.length,
  );
  const [done, setDone] = useState(!animate);

  useEffect(() => {
    if (!animate) {
      setVisibleLength(content.length);
      setDone(true);
      return;
    }

    setVisibleLength(0);
    setDone(false);

    const step = Math.max(
      1,
      Math.ceil(content.length / (TYPEWRITER_MAX_MS / TYPEWRITER_MS_PER_CHAR)),
    );

    const interval = window.setInterval(() => {
      setVisibleLength((previous) => {
        const next = Math.min(content.length, previous + step);
        if (next >= content.length) {
          window.clearInterval(interval);
          setDone(true);
        }
        return next;
      });
    }, TYPEWRITER_MS_PER_CHAR);

    return () => window.clearInterval(interval);
  }, [animate, content]);

  const visible = content.slice(0, visibleLength);

  return (
    <div
      className={cn(
        "relative transition-opacity duration-300",
        !done && "after:ml-0.5 after:inline-block after:h-3.5 after:w-[2px] after:animate-pulse after:bg-primary/70 after:align-middle after:content-['']",
        className,
      )}
    >
      <CopilotMarkdown content={visible || " "} />
    </div>
  );
};
