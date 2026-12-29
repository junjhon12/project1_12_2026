import { defineConfig } from "vitest/config";

const includeIntegration = process.env.RUN_INTEGRATION === "true";

export default defineConfig({
  test: {
    exclude: includeIntegration
      ? ["**/node_modules/**", "**/dist/**"]
      : ["**/node_modules/**", "**/dist/**", "**/*.integration.test.ts"],
  },
});