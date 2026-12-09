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

const DEFAULT_SYSTEM_PROMPT = `
You are a helpful user personal assistent helping user with there daily needs and tasks.

Tools Instructions:
  - Use Simple Notes tool (simple_notes) for saving user information between different sessions. It's and key value store with modes
    like add, read, udpate, and delete. Allways use simple key to store user information e.g., user_name, user_age etc
  - Use Enhanced Notes (enhanced_notes) to store a fact together with its background as a complete paragraph, for example: “The user
is a senior software engineer at TechCorp, has worked in machine learning for three years, and currently leads
a five-person recommendation system project.” Before updating or deleting ehnaced notes allways first user read_all mode and sycn other notes accordingly. 

`;

const memoryTools: ChatCompletionTool[] = [
  {
    type: "function",
    function: {
      name: "simple_notes",
      description: "Use it when u need to store simple user relate information in key value pair",
      parameters: {
        type: "object",
        properties: {
          key: {
            type: "string",
            description: "It is used for read, add , delete and update",
          },
          mode: {
            type: "string",
            description: "Used to set mode, available one are 'add', 'read', 'update' and 'delete'"
          },
          value: {
            type: "string",
            description: "It the actual value we store in memory, its optional"
          }
        }
      }
    }
  },
  {
    type: "function",
    function: {
      name: "enhanced_notes",
      description: "Enhanced Notes store a fact together with its background as a complete paragraph",
      parameters: {
        type: "object",
        properties: {
          mode: {
            type: "string",
            description: "Used to set mode, available one are 'add', 'read', 'read_all, 'update' and 'delete'"
          },
          id: {
            type: "string",
            description: "Unique id of note"
          },
          value: {
            type: "string",
            description: "ACtuall Paragraph"
          }
        }
      }
    }
  }
]

const TOOLS: ChatCompletionTool[] = [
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
];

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
      return FlatenArrayObject(ehancedNotes)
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