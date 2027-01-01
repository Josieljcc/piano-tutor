import { tutorSpeakNow, tutorSystemPrompt } from "./prompt";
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
      description:
        "Propose one closed task. Copy every field from an allowed task, including midi, sliceId, bars, hand, or tempoBpm.",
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

export async function runTutorLoop(
  complete: (messages: LoopMessage[]) => Promise<AssistantTurn>,
  brief: string,
  fallbackTask: ProposedTask | null = null,
): Promise<{ speech: string; task: ProposedTask | null }> {
  const messages: LoopMessage[] = [
    {
      role: "system",
      content: tutorSystemPrompt(),
    },
    {
      role: "user",
      content: `The phrase is finished. Facts from the judge:\n${brief}\nPropose a task if one is allowed, then speak to the player.`,
    },
  ];
  let proposed: ProposedTask | null = null;
  for (let turn = 0; turn < MAX_TURNS; turn += 1) {
    const reply = await complete(messages);
    const calls = reply.tool_calls ?? [];
    if (calls.length > 0) {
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
    if (!speech || reply.finish_reason === "length") {
      messages.push({ role: "user", content: tutorSpeakNow() });
      continue;
    }
    return { speech, task: proposed ?? fallbackTask };
  }
  return {
    speech: "Play the phrase again when you are ready.",
    task: proposed ?? fallbackTask,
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
