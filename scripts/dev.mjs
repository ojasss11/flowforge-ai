/**
 * Cross-platform dev orchestrator: Next.js + Inngest with readable logs
 * and graceful shutdown (including Windows Ctrl+C).
 */
import { spawn } from "node:child_process";
import process from "node:process";

const isWindows = process.platform === "win32";
const children = [];
let shuttingDown = false;

const COLORS = {
  reset: "\x1b[0m",
  dim: "\x1b[2m",
  cyan: "\x1b[36m",
  magenta: "\x1b[35m",
  yellow: "\x1b[33m",
};

const tag = (name, color) => `${color}[${name}]${COLORS.reset} ${COLORS.dim}│${COLORS.reset}`;

const NOISE_PATTERNS = [
  /NO_COLOR.*FORCE_COLOR/i,
  /trace-warnings/i,
  /Debugger attached/i,
];

const isNoise = (line) => NOISE_PATTERNS.some((pattern) => pattern.test(line));

const summarizeJsonLine = (line) => {
  const trimmed = line.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) {
    return null;
  }

  try {
    const parsed = JSON.parse(trimmed);
    if (typeof parsed.msg === "string") return parsed.msg;
    if (typeof parsed.message === "string") return parsed.message;
    if (typeof parsed.event === "string" && typeof parsed.status === "string") {
      return `${parsed.event} → ${parsed.status}`;
    }
    return null;
  } catch {
    return null;
  }
};

const pipeLines = (stream, label, formatLine) => {
  let buffer = "";

  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";

    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (!line.trim() || isNoise(line)) {
        continue;
      }

      const formatted = formatLine(line.trim());
      if (formatted) {
        process.stdout.write(`${label} ${formatted}\n`);
      }
    }
  });

  stream.on("end", () => {
    const line = buffer.trim();
    if (!line || isNoise(line)) {
      return;
    }

    const formatted = formatLine(line);
    if (formatted) {
      process.stdout.write(`${label} ${formatted}\n`);
    }
  });
};

const spawnService = (name, command, args, color, formatLine = (line) => line) => {
  const label = tag(name, color);

  const child = spawn(command, args, {
    shell: isWindows,
    env: {
      ...process.env,
      INNGEST_DEV: process.env.INNGEST_DEV ?? "1",
    },
    stdio: ["inherit", "pipe", "pipe"],
    windowsHide: true,
  });

  pipeLines(child.stdout, label, formatLine);
  pipeLines(child.stderr, label, formatLine);

  children.push(child);
  return child;
};

const formatInngestLine = (line) => {
  const summarized = summarizeJsonLine(line);
  if (summarized) return summarized;

  if (line.startsWith("{") && line.endsWith("}")) {
    return null;
  }

  if (/level=debug/i.test(line)) {
    return null;
  }

  return line;
};

console.log(
  `${COLORS.cyan}FlowForge dev${COLORS.reset} — Next.js + Inngest  (Ctrl+C to stop)\n`,
);

spawnService(
  "next",
  "npx",
  ["dotenv", "-v", "INNGEST_DEV=1", "--", "next", "dev", "--turbopack"],
  COLORS.cyan,
);

spawnService(
  "inngest",
  "npx",
  [
    "inngest-cli",
    "dev",
    "-u",
    "http://localhost:3000/api/inngest",
    "--no-discovery",
    "--log-level",
    "warn",
  ],
  COLORS.magenta,
  formatInngestLine,
);

const shutdown = (signal) => {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  console.log(
    `\n${COLORS.yellow}[dev]${COLORS.reset} Shutting down gracefully (${signal})…`,
  );

  for (const child of children) {
    if (!child.pid || child.killed) {
      continue;
    }

    try {
      child.kill();
    } catch {
      // Process may already be gone.
    }
  }

  setTimeout(() => {
    process.exit(0);
  }, 1200).unref();
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

if (isWindows) {
  process.on("SIGBREAK", () => shutdown("SIGBREAK"));
}

for (const child of children) {
  child.on("exit", (code, signal) => {
    if (shuttingDown) {
      return;
    }

    if (signal) {
      shutdown(String(signal));
      return;
    }

    if (code && code !== 0) {
      console.error(
        `\n${COLORS.yellow}[dev]${COLORS.reset} A dev process exited with code ${code}. Stopping others…`,
      );
      shutdown("exit");
    }
  });
}
