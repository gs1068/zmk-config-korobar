// Web の Lint。 型を見る規則（typescript-eslint の strict と stylistic）・React の hooks・a11y・import の並び・
// eslint の無効化コメントの書き方。 整形は Prettier に任せる（eslint-config-prettier で整形の規則を切る）。
import comments from "@eslint-community/eslint-plugin-eslint-comments/configs";
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist", "src/proto", "test-results", "playwright-report"] },
  comments.recommended,
  {
    rules: {
      // 規則を切るときは理由を書く（-- の後ろ）
      "@eslint-community/eslint-comments/require-description": "error",
      "@eslint-community/eslint-comments/no-unlimited-disable": "error",
    },
  },
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      ...tseslint.configs.strictTypeChecked,
      ...tseslint.configs.stylisticTypeChecked,
      reactHooks.configs.flat["recommended-latest"],
      reactRefresh.configs.vite,
      jsxA11y.flatConfigs.recommended,
      prettier,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: { "simple-import-sort": simpleImportSort },
    rules: {
      "simple-import-sort/imports": "error",
      "simple-import-sort/exports": "error",
      // hooks の依存を書き漏らさない（ライブラリの関数は useCallback なので並べてよい）
      "react-hooks/exhaustive-deps": "error",
      // 型の断定（as）はしない。 確かめる関数（x is T）で狭める。 as const はよい
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      // 数を文字列に埋めるのは表示で普通に使う
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      // 押したときの非同期は void で捨てる（失敗は保存の札に出す）
      "@typescript-eslint/no-misused-promises": ["error", { checksVoidReturn: { attributes: false } }],
      "@typescript-eslint/no-confusing-void-expression": ["error", { ignoreArrowShorthand: true }],
      "no-console": "error",
      eqeqeq: "error",
      complexity: ["error", 15],
      "max-lines": ["error", { max: 400, skipBlankLines: true, skipComments: true }],
      "max-depth": ["error", 4],
    },
  },
  {
    // パソコンの上で動かす道具（task test:studio）。 結果を端末に出す
    files: ["tools/**/*.{ts,mjs}"],
    languageOptions: { globals: globals.node },
    rules: { "no-console": "off" },
  },
  {
    // 設定ページの見本をブラウザで操作する試験（npm run e2e）
    files: ["e2e/**/*.ts"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["*.config.{js,ts}", "tools/**/*.mjs"],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
);
