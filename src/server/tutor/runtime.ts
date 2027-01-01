import { mockTutorReply } from "./mock";
import { currentTutorContext } from "./brief";
import { runTutorLoop, TUTOR_TOOL_DEFS, type AssistantTurn, type LoopMessage } from "./loop";
import type { TutorReply } from "./schema";
import { applyTutorTool } from "./tools";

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
  const context = currentTutorContext();
  const parsed = await runTutorLoop(
    (messages) => complete(model, messages),
    context.brief,
    (name, args) => applyTutorTool(context.read, name, args),
  );
  return {
    available: true,
    speech: parsed.speech,
    task: parsed.task ?? context.fallbackTask,
    attemptId: context.attemptId,
  };
}

async function complete(
  model: string,
  messages: LoopMessage[],
): Promise<AssistantTurn> {
  const response = await fetch(`${LM_STUDIO}/v1/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      temperature: 0.3,
      max_tokens: 800,
      messages,
      tools: TUTOR_TOOL_DEFS,
    }),
  });
  if (!response.ok) throw new Error("LM Studio request failed");
  const body = (await response.json()) as {
    choices?: { message?: AssistantTurn; finish_reason?: string }[];
  };
  const choice = body.choices?.[0];
  return {
    content: choice?.message?.content ?? "",
    tool_calls: choice?.message?.tool_calls,
    finish_reason: choice?.finish_reason ?? null,
  };
}
