// CSS の Lint。 標準の規則に、宣言の並び（位置 → 箱 → 文字 → 見た目）をそろえる recess-order を足す。
// 1 行に 1 宣言は Prettier が整える（stylelint 16 から書式の規則は無い）。
export default {
  extends: ["stylelint-config-standard", "stylelint-config-recess-order"],
  rules: {
    "color-hex-length": "long",
    "selector-class-pattern": "^[a-z][a-z0-9]*(-[a-z0-9]+)*$",
    "no-descending-specificity": null,
  },
};
