import "dotenv/config";

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

export interface AgentConfig {
  apiKey?: string;
  model?: string;
  maxSteps?: number;
  systemPrompt?: string;
  baseURL?: string;
}

export const AGENT_DIR = resolve("agent");
export const CONFIG_PATH = resolve(AGENT_DIR, "config.json");

export async function loadConfig(
  configPath: string = CONFIG_PATH,
): Promise<AgentConfig> {
  let fileConfig: AgentConfig = {};
  try {
    const raw = await readFile(configPath, "utf-8");
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      fileConfig = parsed as AgentConfig;
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }

  return {
    ...fileConfig,
    ...(process.env.OPENAI_API_KEY ? { apiKey: process.env.OPENAI_API_KEY } : {}),
    ...(process.env.OPENAI_MODEL ? { model: process.env.OPENAI_MODEL } : {}),
    ...(process.env.OPENAI_BASE_URL ? { baseURL: process.env.OPENAI_BASE_URL } : {}),
  };
}
