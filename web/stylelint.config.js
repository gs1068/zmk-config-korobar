export default {
  extends: ["stylelint-config-standard", "stylelint-config-recess-order"],
  rules: {
    "color-hex-length": "long",
    "selector-class-pattern": "^[a-z][a-z0-9]*(-[a-z0-9]+)*$",
    "no-descending-specificity": null,
  },
};
