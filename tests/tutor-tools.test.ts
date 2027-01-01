import { describe, expect, it } from "vitest";
import { allowedTasks } from "../src/server/tutor/tasks";
import { applyTutorTool } from "../src/server/tutor/tools";
import type { TutorAttempt } from "../src/server/tutor/judged";

const judged: TutorAttempt = {
  id: "ode-rh-1",
  kind: "slice",
  title: "Right hand · phrase 1",
  score: 0.5,
  passed: false,
  notes: [
    {
      midi: 64,
      name: "E4",
      startBeat: 0,
      measure: 0,
      status: "wrong",
    },
    {
      midi: 64,
      name: "E4",
      startBeat: 1,
      measure: 0,
      status: "correct",
    },
  ],
  fromBar: 1,
  toBar: 2,
  tempoBpm: 60,
};

describe("tutor tools", () => {
  it("keeps missing and unreadable last attempts distinct", () => {
    expect(applyTutorTool({ state: "missing" }, "get_last_attempt", {})).toEqual({
      state: "missing",
    });
    expect(
      applyTutorTool(
        { state: "unreadable", id: "ode-rh-1" },
        "get_last_attempt",
        {},
      ),
    ).toEqual({ state: "unreadable", id: "ode-rh-1" });
    expect(
      applyTutorTool({ state: "missing" }, "get_weak_spots", {}),
    ).toEqual({ state: "missing" });
    expect(
      applyTutorTool(
        { state: "unreadable", id: "ode-rh-1" },
        "list_allowed_tasks",
        {},
      ),
    ).toEqual({ state: "unreadable", id: "ode-rh-1" });
  });

  it("rejects propose_task unless the last attempt is judged", () => {
    expect(
      applyTutorTool(
        { state: "missing" },
        "propose_task",
        { kind: "pitch_drill", midi: 60 },
      ),
    ).toEqual({ error: "No judged attempt is saved yet." });
    expect(
      applyTutorTool(
        { state: "unreadable", id: "ode-rh-1" },
        "propose_task",
        { kind: "pitch_drill", midi: 60 },
      ),
    ).toEqual({ error: "The last judged attempt could not be read." });
  });

  it("lists allowed tasks from the judged attempt", () => {
    const tasks = allowedTasks(judged, {
      "treble-clef": true,
      "ode-rh-1": true,
    }, {});
    expect(tasks[0]).toEqual({ kind: "pitch_drill", midi: 64 });
    expect(tasks.some((task) => task.kind === "bar_loop")).toBe(true);
    expect(tasks.some((task) => task.kind === "slow_tempo")).toBe(true);
  });
});
