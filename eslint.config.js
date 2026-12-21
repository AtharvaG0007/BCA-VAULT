import hooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
export default [
  {
    plugins: { "react-hooks": hooks },
    files: [
      "src/**/*.{ts,tsx}",
      "api/**/*.ts",
      "supabase/functions/**/*.ts",
      "scripts/*.mjs",
    ],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { ecmaVersion: "latest", sourceType: "module" },
    },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "no-dupe-keys": "error",
      "no-dupe-else-if": "error",
      "no-unsafe-finally": "error",
      "no-constant-binary-expression": "error",
      "no-debugger": "error",
      "no-unreachable": "error",
      "no-async-promise-executor": "error",
      "no-cond-assign": "error",
      "valid-typeof": "error",
    },
  },
];
