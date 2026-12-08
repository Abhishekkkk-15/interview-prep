import "dotenv/config";

import { randomUUID } from "node:crypto";
import { readdir } from "node:fs/promises";
import { resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

import OpenAI from "openai";

import { ReActAgent } from "./agent.ts";
import { AGENT_DIR, loadConfig } from "./config.ts";
import { JsonMemory } from "./memory.ts";

function getSessionPath(sessionId: string): string {
  return resolve(AGENT_DIR, sessionId, "messages.json");
}

function isValidSessionId(sessionId: string): boolean {
  return /^[a-zA-Z0-9_-]+$/.test(sessionId);
}

async function listSessions(): Promise<string[]> {
  try {
    const entries = await readdir(AGENT_DIR, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

async function main(): Promise<void> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("Missing OPENAI_API_KEY environment variable.");
    process.exit(1);
  }

  const config = await loadConfig();
  let sessionId = randomUUID().slice(0, 8);
  const model = process.env.OPENAI_MODEL ?? config.model ?? "gpt-4o-mini";
  const baseURL = process.env.OPENAI_BASE_URL ?? config.baseURL;

  const memory = new JsonMemory(getSessionPath(sessionId));
  await memory.load();

  const client = new OpenAI({
    apiKey,
    ...(baseURL ? { baseURL } : {}),
  });

  const agent = new ReActAgent(client, memory, {
    model,
    ...(config.maxSteps !== undefined ? { maxSteps: config.maxSteps } : {}),
    ...(config.systemPrompt !== undefined
      ? { systemPrompt: config.systemPrompt }
      : {}),
  });

  const rl = createInterface({ input, output });
  console.log(`ReAct Agent CLI (model: ${model}, session: ${sessionId})`);
  console.log("Commands: /resume [session_id], /clear, /history, /exit\n");

  try {
    while (true) {
      const line = (await rl.question("> ")).trim();
      if (!line) continue;

      if (line === "/exit" || line === "/quit") {
        break;
      }

      if (line === "/resume" || line.startsWith("/resume ")) {
        const targetId = line.slice("/resume".length).trim();
        if (!targetId) {
          const sessions = await listSessions();
          if (sessions.length === 0) {
            console.log("No saved sessions found.\n");
          } else {
            console.log("Saved sessions:");
            for (const id of sessions) {
              const marker = id === sessionId ? " (current)" : "";
              console.log(`- ${id}${marker}`);
            }
            console.log();
          }
          continue;
        }

        if (!isValidSessionId(targetId)) {
          console.log(
            "Invalid session ID. Use only letters, numbers, '-' and '_'.\n",
          );
          continue;
        }

        sessionId = targetId;
        await memory.switchFile(getSessionPath(sessionId));
        console.log(
          `Resumed session "${sessionId}" (${memory.getMessages().length} messages).\n`,
        );
        continue;
      }

      if (line === "/clear") {
        await memory.clear();
        console.log("Memory cleared.\n");
        continue;
      }

      if (line === "/history") {
        const messages = memory.getMessages();
        console.log(`Stored messages: ${messages.length}\n`);
        continue;
      }

      try {
        const reply = await agent.run(line);
        console.log(`\n${reply}\n`);
      } catch (error) {
        console.error(
          `\nError: ${error instanceof Error ? error.message : String(error)}\n`,
        );
      }
    }
  } finally {
    rl.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
