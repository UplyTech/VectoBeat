import next from "eslint-config-next/core-web-vitals"
import typescript from "typescript-eslint"

const unused = { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" }

const config = [
  { ignores: ["node_modules/**", ".next/**", "dist/**", "build/**", "public/**", "next-env.d.ts"] },
  ...next,
  {
    plugins: { "@typescript-eslint": typescript.plugin },
    rules: {
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": ["warn", unused],
      "no-console": ["warn", { allow: ["warn", "error", "info"] }],
      "prefer-const": "error",
      // Reading storage or the address after mounting is on purpose: the server cannot know them.
      "react-hooks/set-state-in-effect": "off",
      // "3 minutes ago" needs the clock while drawing, and helpers may stand below their first use.
      "react-hooks/purity": "off",
      "react-hooks/immutability": "off",
    },
  },
  { files: ["scripts/**"], rules: { "no-console": "off" } },
]

export default config
