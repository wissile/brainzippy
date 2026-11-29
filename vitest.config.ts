import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // css.include: the public site inlines its stylesheets via `?raw` imports (src/site/build.tsx, styles.ts); without
  // this, Vitest replaces them with empty strings and the prerender tests would check pages with no CSS.
  test: { include: ["tests/unit/**/*.test.{ts,tsx}"], environment: "jsdom", css: { include: [/src\/site\/.*\.css/] } },
});
