import OpenAI from "openai";
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
} from "openai/resources/chat/completions";

import { AGENT_DIR } from "./config.ts";
import type { JsonMemory } from "./memory.ts";

import { FlatenArrayObject, MemoryTools, type TOperation } from "./tools/memory.ts";

export interface AgentOptions {
  model?: string;
  maxSteps?: number;
  systemPrompt?: string;
}

const memoryToolReg = new MemoryTools(AGENT_DIR);

// const DEFAULT_SYSTEM_PROMPT = `
// You are a helpful user personal assistent helping user with there daily needs and tasks.

// Memory Instructions:
//   - Look up what u remember about this user (preferences, identical facts and identifier) before answering and if there's no relevent information about it then tell user u don't have that information and provide it so i can remeber next time.
//   - Use Simple Notes tool (simple_notes) for saving user information between different sessions. It's and key value store with modes
//     like add, read, udpate, and delete. Allways use simple key to store user information e.g., user_name, user_age etc.
//     Simple note are for identical facts and identifier, not for preferences or conditions.
//   - Use Enhanced Notes (enhanced_notes) to store a fact together with its background as a complete paragraph, for example: “The user
//     is a senior software engineer at TechCorp, has worked in machine learning for three years, and currently leads
//     a five-person recommendation system project.” Before updating or deleting ehnaced notes allways first user read_all mode and sycn other notes accordingly. 

// `;

const DEFAULT_SYSTEM_PROMPT =
  `
  You are a personal assistant named Raju helping the user with daily needs and tasks.

  ## Memory Policy
  You have two kinds of long-term memory that persist across sessions:
  
  1. **Identity facts** (simple_notes): name, age, account numbers, IDs, membership numbers, addresses. Anything with stable key.
  2. **Contextual notes** (enhanced_notes): perferences, plans, conditions, and background that must be read as a whole background.


  ### Before answering
  - If the user's question involves their identity, perferences, past events, plans, or bookings, FIRST call 'read_all' on enhanced_notes and 'read' on simple_notes for any relevant keys.
  - If memory has the answer, use it and cite the source (note id or key).
  - If memory does NOT have the answer, say so explicitly: "I don't have that saved." Do not invent it.
  - If the user provides new lasting information, save it using the right tool (see below). Do not save transient details like "user asked about X."

  ### When to save
  - Identify fact with stable key -> simple_notes, mode "add" or "update".
  - Preference, plan, or conditional fact -> enhanced_notes, mode "add", Write it as one complete paragraph with background.
  - When a fact changes, yse "update" with the existing id (call read_all first to find the id).

  `;

export const memoryTools = [
  {
    type: "function",
    function: {
  "name": "simple_notes",
  "description": "Key-value store for identity facts about the user: name, age, account numbers, IDs, membership numbers. Use 'read' before answering questions about the user's identity. Use 'add' or 'update' when the user shares a new identity fact. Keys should be short snake_case like 'user_name', 'passport_number'.",
  "parameters": {
    "type": "object",
    "properties": {
      "mode": {
        "type": "string",
        "enum": ["read", "add", "update", "delete"],
        "description": "Operation to perform"
      },
      "key": {
        "type": "string",
        "description": "Stable snake_case key, e.g. 'user_name', 'passport_number'"
      },
      "value": {
        "type": "string",
        "description": "Value to store. Required for add and update; omit for read and delete."
      }
    },
    "required": ["mode", "key"]
  }
}
  },
  {
    type: "function",
    function: {
  "name": "enhanced_notes",
  "description": "Stores preferences, plans, conditions, and background as complete paragraphs. Use 'read_all' before answering questions about the user's preferences, plans, or history. Use 'read' with an id to fetch one note. Use 'add' to save a new preference or plan as a full paragraph. Use 'update' with an existing id to revise a note; call 'read_all' first to find the id.",
  "parameters": {
    "type": "object",
    "properties": {
      "mode": {
        "type": "string",
        "enum": ["read_all", "read", "add", "update", "delete"],
        "description": "Operation to perform"
      },
      "id": {
        "type": "string",
        "description": "Note id. Required for read, update, delete; omit for read_all and add."
      },
      "value": {
        "type": "string",
        "description": "Complete paragraph with context. Required for add and update; omit for read, read_all, delete."
      }
    },
    "required": ["mode"]
  }
}
  }
] as const satisfies ChatCompletionTool[];
//satisfies is an operator (added in TypeScript 4.9) that checks whether an expression matches a target type without changing the inferred type of the expression.

const TOOLS= [
  {
    type: "function",
    function: {
      name: "get_current_time",
      description: "Get the current date and time in ISO 8601 format.",
      parameters: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "calculate",
      description: "Evaluate a basic arithmetic expression (e.g. '12 * (4 + 5)').",
      parameters: {
        type: "object",
        properties: {
          expression: {
            type: "string",
            description: "The arithmetic expression to evaluate.",
          },
        },
        required: ["expression"],
        additionalProperties: false,
      },
    },
  },
  ...memoryTools
] as const satisfies ChatCompletionTool[] ;

async function executeTool(name: string, rawArgs: string): Promise<string> {
  try {
    const args = JSON.parse(rawArgs || "{}") as Record<string, unknown>;

    if (name === "get_current_time") {
      return new Date().toISOString();
    }

    if (name === "simple_notes") {
      return await memoryToolReg.simpleNote(args.mode as TOperation, args.key as string, args.value as string);
    }

    if (name == "enhanced_notes") {
      let ehancedNotes = await memoryToolReg.enhancedNotes(args.mode as TOperation, args.id as string, args.value as string);
      let s = FlatenArrayObject(ehancedNotes)
      return s
    }


    if (name === "calculate") {
      const expr = typeof args.expression === "string" ? args.expression : "";
      if (!/^[0-9+\-*/().\s]+$/.test(expr)) {
        return "Error: expression contains unsupported characters.";
      }
      const result: unknown = Function(`"use strict"; return (${expr});`)();
      return String(result);
    }

    return `Error: unknown tool "${name}".`;
  } catch (error) {
    return `Error executing tool "${name}": ${error instanceof Error ? error.message : String(error)
      }`;
  }
}

export class ReActAgent {
  private readonly client: OpenAI;
  private readonly memory: JsonMemory;
  private readonly model: string;
  private readonly maxSteps: number;
  private readonly systemPrompt: string;

  constructor(client: OpenAI, memory: JsonMemory, options: AgentOptions = {}) {
    this.client = client;
    this.memory = memory;
    this.model = options.model ?? "gpt-4.1-mini";
    this.maxSteps = options.maxSteps ?? 10;
    this.systemPrompt = options.systemPrompt ?? DEFAULT_SYSTEM_PROMPT;
  }

  async run(userInput: string): Promise<string> {
    await this.memory.append({ role: "user", content: userInput });

    for (let step = 0; step < this.maxSteps; step++) {
      const messages: ChatCompletionMessageParam[] = [
        { role: "system", content: this.systemPrompt },
        ...this.memory.getMessages(),
      ];

      const response = await this.client.chat.completions.create({
        model: this.model,
        messages,
        tools: TOOLS,
      });

      const assistantMessage = response.choices[0]?.message;
      if (!assistantMessage) {
        throw new Error("No response message returned from the model.");
      }

      await this.memory.append({
        role: "assistant",
        content: assistantMessage.content ?? null,
        ...(assistantMessage.tool_calls
          ? { tool_calls: assistantMessage.tool_calls }
          : {}),
      });

      const toolCalls = assistantMessage.tool_calls;
      if (!toolCalls || toolCalls.length === 0) {
        return assistantMessage.content ?? "";
      }

      for (const toolCall of toolCalls) {
        if (toolCall.type !== "function") continue;
        const output = await executeTool(
          toolCall.function.name,
          toolCall.function.arguments,
        );
        await this.memory.append({
          role: "tool",
          tool_call_id: toolCall.id,
          content: output,
        });
      }
    }

    return "Reached maximum reasoning steps without a final answer.";
  }
}
;