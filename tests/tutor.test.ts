import { describe, expect, it } from "vitest";
import { taskHref } from "../src/lib/taskHref";
import { parseProposedTask } from "../src/server/tutor/schema";
import { proposeTask, runTutorTool } from "../src/server/tutor/tools";

describe("tutor locks", () => {
  it("accepts only closed task templates", () => {
    expect(parseProposedTask({ kind: "pitch_drill", midi: 60 })).toEqual({
      kind: "pitch_drill",
      midi: 60,
    });
    expect(parseProposedTask({ kind: "free_text", text: "play louder" })).toBeNull();
    expect(proposeTask({ kind: "jsx", code: "<div />" })).toEqual({
      error: "Task rejected. Use a closed template.",
    });
  });

  it("opens existing practice pages for closed tasks", () => {
    expect(taskHref({ kind: "pitch_drill", midi: 60 }, "middle-c")).toBe("/drill/60");
    expect(
      taskHref(
        { kind: "bar_loop", sliceId: "ode-full", fromBar: 3, toBar: 4 },
        "ode-full",
      ),
    ).toBe("/slice/ode-full?fromBar=3&toBar=4");
    expect(taskHref({ kind: "change_hand", hand: "lh" }, "ode-rh-3")).toBe(
      "/slice/ode-lh-3",
    );
    expect(taskHref({ kind: "slow_tempo", tempoBpm: 52 }, "ode-rh-1")).toBe(
      "/slice/ode-rh-1?tempo=52",
    );
  });

  it("rejects unknown tools", () => {
    expect(runTutorTool("grade_note", { midi: 60 })).toEqual({
      error: "Unknown tool.",
    });
  });
});
