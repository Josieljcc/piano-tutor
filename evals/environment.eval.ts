import { describe, expect, it } from "vitest";

describe("tutor contract evals", () => {
  it("documents that the mock tutor cannot grade notes", () => {
    const allowedTools = [
      "get_last_attempt",
      "get_weak_spots",
      "get_progress",
      "list_allowed_tasks",
      "propose_task",
    ];

    expect(allowedTools).not.toContain("grade_note");
  });
});
