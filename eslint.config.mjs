import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [".next/**", "node_modules/**", "next-env.d.ts", "prototype/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },

  // lib/core must stay pure: no React, Next, Node, or server imports.
  {
    files: ["src/lib/core/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "react", message: "lib/core must be pure — no React." },
            { name: "next", message: "lib/core must be pure — no Next." },
          ],
          patterns: [
            { group: ["node:*", "fs", "path", "os"], message: "lib/core must be pure — no Node I/O." },
            { group: ["next/*"], message: "lib/core must be pure — no Next." },
            { group: ["@/server", "@/server/*"], message: "lib/core must not import server code." },
            { group: ["@/app", "@/app/*", "@/components", "@/components/*", "@/hooks", "@/hooks/*"], message: "lib/core must not import UI code." },
          ],
        },
      ],
    },
  },

  // UI must not import server-only code into the client bundle.
  {
    files: ["src/components/**/*.{ts,tsx}", "src/hooks/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["@/server", "@/server/*"], message: "UI must not import server code — call /api instead." },
            { group: ["node:*", "fs", "path", "os"], message: "UI must not import Node modules." },
          ],
        },
      ],
    },
  },
);
