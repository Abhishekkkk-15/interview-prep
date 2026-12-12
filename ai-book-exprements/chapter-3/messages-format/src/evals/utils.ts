import { join, resolve } from "node:path";
import type { memoryTools } from "../agent.ts";
import { jsonRead, type TOperation } from "../tools/memory.ts";
import { readdir, rm } from 'node:fs/promises';
import { AGENT_DIR } from "../config.ts";

type TTools = (typeof memoryTools)[number]["function"]["name"]


type TSessionDataset = {
    id: string,
    level: number,
    sessions: string[][],
    expected_memory: { simple_notes: Record<string, string>, enhanced_notes_contains: string[] },
    final_question: string,
    reference_answer: string,
    exprected_tool_calls: { tool: TTools, mode: TOperation, key: string }[],
    cleanup: boolean,
    passK: number
};

export async function loadSessionDataset(): Promise<TSessionDataset> {
    let s = await jsonRead<TSessionDataset>("/mnt/data/projects/interview-prep/ai-book-exprements/chapter-3/messages-format/src/evals/session-dataset.json");
    return s
}

export async function rmCurrentSessionData(sessions?: string[]) {
    try {
        const entries = await readdir(AGENT_DIR, { withFileTypes: true });

        const deletePromises = entries
            .filter((entry) => entry.isDirectory())
            .map((folder) =>
                rm(join(AGENT_DIR, folder.name), { recursive: true, force: true })
            );

        await Promise.all(deletePromises);
        await rm(AGENT_DIR + "/simple_note.json", { force: true });
        await rm(AGENT_DIR + "/enhanced_note.json", { force: true });
    } catch (error) {
        throw Error(`[Error] Unable to remove file ${error}`)
    }
}