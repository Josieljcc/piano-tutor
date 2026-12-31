import type { ProposedTask } from "./schema";
import { runTutorTool, TUTOR_TOOLS } from "./tools";

export type TutorToolDef = {
  type: "function";
  function: {
    name: (typeof TUTOR_TOOLS)[number];
    description: string;
    parameters: Record<string, unknown>;
  };
};

export type LoopMessage =
  | {
      role: "system" | "user" | "assistant";
      content: string;
      tool_calls?: ToolCall[];
    }
  | { role: "tool"; tool_call_id: string; content: string };

export type ToolCall = {
  id: string;
  function: { name: string; arguments: string };
};

export type AssistantTurn = {
  content?: string | null;
  tool_calls?: ToolCall[];
  finish_reason?: string | null;
};

export const TUTOR_TOOL_DEFS: TutorToolDef[] = [
  tool("get_last_attempt", "Read the last judged attempt."),
  tool("get_weak_spots", "Read notes the judge did not mark correct."),
  tool("get_progress", "Read lesson and slice progress."),
  tool("list_allowed_tasks", "List closed tasks the app can open."),
  {
    type: "function",
    function: {
      name: "propose_task",
      description: "Propose one closed task from list_allowed_tasks.",
      parameters: {
        type: "object",
        properties: {
          kind: {
            type: "string",
            enum: ["pitch_drill", "bar_loop", "change_hand", "slow_tempo"],
          },
          midi: { type: "integer" },
          sliceId: { type: "string" },
          fromBar: { type: "integer" },
          toBar: { type: "integer" },
          hand: { type: "string", enum: ["rh", "lh", "both"] },
          tempoBpm: { type: "integer" },
        },
        required: ["kind"],
      },
    },
  },
];

const MAX_TURNS = 6;
const SPEAK_NOW =
  "Speak now in two short sentences. Name the judge marks and ask one question.";

export async function runTutorLoop(
  complete: (messages: LoopMessage[]) => Promise<AssistantTurn>,
): Promise<{ speech: string; task: ProposedTask | null }> {
  const messages: LoopMessage[] = [
    {
      role: "system",
      content:
        "You are a calm piano tutor. Speak English after the phrase. Never grade notes. Do not invent music theory. Use only the tool results. Call the tools you need. Then name the judge marks, ask one question about that phrase, and propose a closed task only through propose_task.",
    },
    {
      role: "user",
      content: "The phrase is finished. Use the tools, then speak to the player.",
    },
  ];
  let proposed: ProposedTask | null = null;
  let usedTools = false;
  for (let turn = 0; turn < MAX_TURNS; turn += 1) {
    const reply = await complete(messages);
    const calls = reply.tool_calls ?? [];
    if (calls.length > 0) {
      usedTools = true;
      messages.push({
        role: "assistant",
        content: reply.content ?? "",
        tool_calls: calls,
      });
      for (const call of calls) {
        const result = runCall(call);
        if (call.function.name === "propose_task") {
          const accepted = acceptedTask(result);
          if (accepted) proposed = accepted;
        }
        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify(result),
        });
      }
      continue;
    }
    const speech = reply.content?.trim() ?? "";
    if (!usedTools || !speech || reply.finish_reason === "length") {
      messages.push({ role: "user", content: SPEAK_NOW });
      continue;
    }
    return { speech, task: proposed };
  }
  return {
    speech: "Play the phrase again when you are ready.",
    task: proposed,
  };
}

function tool(
  name: (typeof TUTOR_TOOLS)[number],
  description: string,
): TutorToolDef {
  return {
    type: "function",
    function: {
      name,
      description,
      parameters: { type: "object", properties: {} },
    },
  };
}

function runCall(call: ToolCall): unknown {
  const raw = call.function.arguments.trim();
  if (!raw) return runTutorTool(call.function.name, {});
  try {
    return runTutorTool(call.function.name, JSON.parse(raw) as unknown);
  } catch {
    return { error: "Task rejected. Use a closed template." };
  }
}

function acceptedTask(result: unknown): ProposedTask | null {
  if (!result || typeof result !== "object" || "error" in result) return null;
  return result as ProposedTask;
}
