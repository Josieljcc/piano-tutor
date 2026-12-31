import { parseProposedTask, type ProposedTask } from "./schema";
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
  | { role: "system" | "user" | "assistant"; content: string; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; content: string };

export type ToolCall = {
  id: string;
  function: { name: string; arguments: string };
};

export type AssistantTurn = {
  content?: string | null;
  tool_calls?: ToolCall[];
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
        const args = parseArgs(call.function.arguments);
        const result = runTutorTool(call.function.name, args);
        if (call.function.name === "propose_task") {
          const accepted = parseProposedTask(
            result && typeof result === "object" && !("error" in result)
              ? result
              : null,
          );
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
    return {
      speech: spoken(reply.content),
      task: proposed ?? taskFromSpeech(reply.content),
    };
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

function parseArgs(raw: string): unknown {
  if (!raw.trim()) return {};
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return {};
  }
}

function spoken(content: string | null | undefined): string {
  const text = content?.trim() ?? "";
  if (!text) return "Play the phrase again when you are ready.";
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      const row = JSON.parse(text.slice(start, end + 1)) as { speech?: unknown };
      if (typeof row.speech === "string" && row.speech.trim()) {
        return row.speech.trim();
      }
    } catch {
      return text;
    }
  }
  return text;
}

function taskFromSpeech(content: string | null | undefined): ProposedTask | null {
  const text = content ?? "";
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const row = JSON.parse(text.slice(start, end + 1)) as { task?: unknown };
    if (row.task == null) return null;
    const accepted = runTutorTool("propose_task", row.task);
    return parseProposedTask(
      accepted && typeof accepted === "object" && !("error" in accepted)
        ? accepted
        : null,
    );
  } catch {
    return null;
  }
}
