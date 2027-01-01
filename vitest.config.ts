import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

const store = resolve(import.meta.dirname, "data", "vitest.db");
rmSync(store, { force: true });

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    env: {
      PIANO_TUTOR_STORE: store,
    },
  },
});
