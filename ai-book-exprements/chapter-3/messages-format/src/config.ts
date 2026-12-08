import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

export interface AgentConfig {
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
  try {
    const raw = await readFile(configPath, "utf-8");
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as AgentConfig;
    }
    return {};
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return {};
    }
    throw error;
  }
}
