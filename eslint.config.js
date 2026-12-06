import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

/* The two limits the page is held to: no file over 400 lines, no function over 60.
   When something outgrows them, it gets split, not exempted. */
const SIZE_LIMITS = {
  "max-lines": ["error", {max: 400, skipBlankLines: true, skipComments: true}],
  "max-lines-per-function": ["error", {max: 60, skipBlankLines: true, skipComments: true, IIFEs: true}],
};

export default tseslint.config(
  {ignores: ["node_modules/**", "index.html", "src/legacy/**"]},
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ["**/*.ts", "**/*.mjs", "**/*.js"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {...globals.browser},
    },
    rules: {
      ...SIZE_LIMITS,
      "max-depth": ["error", 4],
      "max-params": ["error", 5],
      complexity: ["error", 16],
      eqeqeq: ["error", "smart"],
      "no-var": "error",
      "prefer-const": "error",
      "object-shorthand": ["error", "properties"],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": ["error", {prefer: "type-imports"}],
    },
  },
  {
    files: ["scripts/**/*.mjs", "scripts/**/*.ts", "check.ts"],
    languageOptions: {globals: {...globals.node}},
  },
);
