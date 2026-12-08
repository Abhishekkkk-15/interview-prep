import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";

export class JsonMemory {
  private filePath: string;
  private messages: ChatCompletionMessageParam[] = [];

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  async switchFile(filePath: string): Promise<void> {
    this.filePath = filePath;
    await this.load();
  }

  async load(): Promise<void> {
    try {
      const raw = await readFile(this.filePath, "utf-8");
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        this.messages = parsed as ChatCompletionMessageParam[];
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        this.messages = [];
        return;
      }
      throw error;
    }
  }

  async save(): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, JSON.stringify(this.messages, null, 2), "utf-8");
  }

  getMessages(): ChatCompletionMessageParam[] {
    return this.messages;
  }

  async append(message: ChatCompletionMessageParam): Promise<void> {
    this.messages.push(message);
    await this.save();
  }

  async clear(): Promise<void> {
    this.messages = [];
    await this.save();
  }
}
