import { beforeAll, describe, expect, it } from "vitest";
import { saveLastAttempt } from "../src/server/store";
import { TUTOR_TOOL_DEFS, runTutorLoop } from "../src/server/tutor/loop";
import { TUTOR_TOOLS } from "../src/server/tutor/tools";

const BRIEF = [
  "Middle C lesson",
  "Passed: no",
  "Score: 50 percent on time",
  "Allowed tasks: {\"kind\":\"pitch_drill\",\"midi\":60}",
].join("\n");

describe("tutor tool loop", () => {
  beforeAll(() => {
    saveLastAttempt({
      id: "middle-c",
      kind: "lesson",
      results: ["correct", "late", "wrong", "correct"],
      score: 0.5,
      passed: false,
      expected: [60, 60, 60, 60],
    });
  });

  it("sends the injected judge facts in the first tutor prompt", async () => {
    let firstUser = "";
    await runTutorLoop(async (messages) => {
      const user = messages.find((message) => message.role === "user");
      if (user && "content" in user) firstUser = user.content;
      return { content: "Play the missed notes again. Ready?" };
    }, BRIEF);
    expect(firstUser).toContain("Facts from the judge:");
    expect(firstUser).toContain("Allowed tasks:");
    expect(firstUser).toContain("Middle C lesson");
    expect(firstUser).toBe(
      [
        "The phrase is finished. Facts from the judge:",
        BRIEF,
        "Propose a task if one is allowed, then speak to the player.",
      ].join("\n"),
    );
  });

  it("exposes only the closed tutor tools", () => {
    expect(TUTOR_TOOL_DEFS.map((tool) => tool.function.name)).toEqual([
      ...TUTOR_TOOLS,
    ]);
    expect(JSON.stringify(TUTOR_TOOL_DEFS)).not.toContain("grade_note");
  });

  it("runs a tool call, then keeps the spoken question and proposed task", async () => {
    const turns = [
      {
        tool_calls: [
          {
            id: "call-1",
            function: { name: "get_last_attempt", arguments: "{}" },
          },
        ],
      },
      {
        tool_calls: [
          {
            id: "call-2",
            function: {
              name: "propose_task",
              arguments: JSON.stringify({ kind: "pitch_drill", midi: 60 }),
            },
          },
        ],
      },
      {
        content:
          "The judge marked Middle C late. Which finger felt late on Middle C?",
      },
    ];
    let index = 0;
    const reply = await runTutorLoop(
      async () => turns[index++] ?? { content: "" },
      BRIEF,
    );
    expect(reply.speech).toContain("?");
    expect(reply.task).toEqual({ kind: "pitch_drill", midi: 60 });
  });

  it("ignores a task hidden in spoken JSON", async () => {
    const turns = [
      {
        tool_calls: [
          {
            id: "call-1",
            function: { name: "get_last_attempt", arguments: "{}" },
          },
        ],
      },
      {
        content:
          '{"speech":"Ready?","task":{"kind":"pitch_drill","midi":60}}',
      },
    ];
    let index = 0;
    const reply = await runTutorLoop(
      async () => turns[index++] ?? { content: "" },
      BRIEF,
    );
    expect(reply.speech).toContain("Ready?");
    expect(reply.task).toBeNull();
  });

  it("keeps speech that uses the judge facts without a tool call", async () => {
    const reply = await runTutorLoop(async () => ({
      content: "Two Middle C notes were wrong. Try the Middle C drill.",
    }), BRIEF);
    expect(reply.speech).toBe(
      "Two Middle C notes were wrong. Try the Middle C drill.",
    );
  });


  it("asks the model to speak after an empty truncated turn", async () => {
    const turns = [
      {
        tool_calls: [
          {
            id: "call-1",
            function: { name: "get_last_attempt", arguments: "{}" },
          },
        ],
      },
      { content: "", finish_reason: "length" },
      { content: "Every note was correct. What felt easiest?" },
    ];
    let index = 0;
    const reply = await runTutorLoop(
      async () => turns[index++] ?? { content: "" },
      BRIEF,
    );
    expect(reply.speech).toBe("Every note was correct. What felt easiest?");
  });

  it("rejects a grading tool inside the loop", async () => {
    const turns = [
      {
        tool_calls: [
          {
            id: "call-1",
            function: { name: "grade_note", arguments: "{}" },
          },
        ],
      },
      { content: "Play the phrase again when you are ready." },
    ];
    let index = 0;
    const seen: string[] = [];
    await runTutorLoop(async (messages) => {
      const last = messages[messages.length - 1];
      if (last && "content" in last && typeof last.content === "string") {
        seen.push(last.content);
      }
      return turns[index++] ?? { content: "" };
    }, BRIEF);
    expect(seen.some((text) => text.includes("Unknown tool."))).toBe(true);
  });
});
