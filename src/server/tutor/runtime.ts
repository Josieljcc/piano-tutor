import { mockTutorReply } from "./mock";
import type { TutorReply } from "./schema";
import { proposeTask, runTutorTool } from "./tools";

const LM_STUDIO = "http://localhost:1234";

export async function tutorReply(): Promise<TutorReply> {
  if (process.env.TUTOR_MOCK === "1") return mockTutorReply();
  try {
    const model = await pickModel();
    if (!model) return unavailable();
    return await liveTutor(model);
  } catch {
    return unavailable();
  }
}

function unavailable(): TutorReply {
  return {
    available: false,
    speech: "The tutor model is unavailable. Practice still works.",
    task: null,
    attemptId: null,
  };
}

async function pickModel(): Promise<string | null> {
  const response = await fetch(`${LM_STUDIO}/v1/models`);
  if (!response.ok) return null;
  const body = (await response.json()) as { data?: { id?: string }[] };
  const ids = (body.data ?? []).map((item) => item.id ?? "").filter(Boolean);
  return (
    ids.find((id) => /qwen/i.test(id) && /(^|[^0-9])4b/i.test(id)) ??
    ids.find((id) => /(^|[^0-9])4b/i.test(id) && !/embed/i.test(id) && !/laya/i.test(id)) ??
    null
  );
}

async function liveTutor(model: string): Promise<TutorReply> {
  const facts = {
    last_attempt: runTutorTool("get_last_attempt", {}),
    weak_spots: runTutorTool("get_weak_spots", {}),
    allowed_tasks: runTutorTool("list_allowed_tasks", {}),
  };
  const response = await fetch(`${LM_STUDIO}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      messages: [
        {
          role: "system",
          content:
            "You are a calm piano tutor. Speak English after the phrase. Never grade notes. Use only the given judge JSON. Reply with JSON: {\"speech\": string, \"task\": object|null}. task must be one closed template: pitch_drill, bar_loop, change_hand, or slow_tempo.",
        },
        {
          role: "user",
          content: JSON.stringify(facts),
        },
      ],
    }),
  });
  if (!response.ok) throw new Error("LM Studio request failed");
  const body = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = body.choices?.[0]?.message?.content ?? "";
  const parsed = parseModelJson(text);
  const last = runTutorTool("get_last_attempt", {}) as { id?: string } | null;
  return {
    available: true,
    speech: parsed.speech,
    task: parsed.task,
    attemptId: last?.id ?? null,
  };
}

function parseModelJson(text: string): { speech: string; task: TutorReply["task"] } {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) {
    return { speech: text.trim() || "Play the phrase again when you are ready.", task: null };
  }
  try {
    const row = JSON.parse(text.slice(start, end + 1)) as {
      speech?: unknown;
      task?: unknown;
    };
    const accepted = row.task == null ? null : proposeTask(row.task);
    return {
      speech:
        typeof row.speech === "string" && row.speech.trim()
          ? row.speech.trim()
          : "Play the phrase again when you are ready.",
      task: accepted && !("error" in accepted) ? accepted : null,
    };
  } catch {
    return { speech: "Play the phrase again when you are ready.", task: null };
  }
}
