const cssGroups = [
  ["Design tokens", /^--/],
  ["Color & surfaces", /color|background|^fill|^stroke|blend-mode|opacity/],
  [
    "Typography",
    /font|letter-spacing|word-spacing|line-height|text-|white-space|writing-mode/,
  ],
  ["Spacing", /padding|margin|gap/],
  ["Shape & depth", /border|radius|shadow|outline|filter|clip-path|mask/],
  [
    "Motion & transforms",
    /animation|transition|transform|rotate|scale|translate|easing/,
  ],
  [
    "Layout & sizing",
    /width|height|size|display|position|flex|grid|justify|align|place-|overflow|aspect-ratio|inset|^top|^left|^right|^bottom|z-index|container/,
  ],
];
export function identity(text) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(text);
  const groups = new Map(),
    conditions = new Set(),
    colors = new Map();
  let count = 0,
    rules = 0;
  function visit(list, parents = []) {
    for (const rule of list) {
      const selector =
        rule.selectorText ||
        rule.keyText ||
        rule.cssText.split("{", 1)[0].trim();
      if (/^@(media|container|supports)\b/.test(selector))
        conditions.add(selector);
      const context = [...parents, selector];
      if (rule.style) {
        rules++;
        for (const prop of rule.style) {
          if (prop === "src" || prop === "content") continue;
          const value = rule.style.getPropertyValue(prop);
          if (!value || /url\s*\(|image-set\s*\(/i.test(value)) continue;
          if (
            /^(--|.*color$|fill$|stroke$)/.test(prop) &&
            /^(#[\da-f]{3,8}|(?:rgb|hsl|oklch|lab|lch)a?\([^()]+\)|[a-z]+)$/i.test(
              value,
            ) &&
            !/^(transparent|inherit|initial|unset|currentcolor|revert)$/i.test(
              value,
            ) &&
            CSS.supports("color", value)
          )
            colors.set(value, (colors.get(value) || 0) + 1);
          const name =
            cssGroups.find(([, pattern]) => pattern.test(prop))?.[0] ||
            "Other properties";
          if (!groups.has(name)) groups.set(name, new Map());
          const group = groups.get(name),
            line =
              prop +
              ": " +
              value +
              (rule.style.getPropertyPriority(prop) ? " !important" : "") +
              ";";
          if (!group.has(line))
            group.set(line, { examples: new Set(), total: 0 });
          const entry = group.get(line);
          entry.total++;
          count++;
          if (entry.examples.size < 3) entry.examples.add(context.join(" → "));
        }
      }
      if (rule.cssRules?.length) visit(rule.cssRules, context);
    }
  }
  visit(sheet.cssRules);
  const blocks = [];
  if (conditions.size)
    blocks.push(["Responsive & conditional rules", [...conditions].join("\n")]);
  for (const name of [...cssGroups.map((g) => g[0]), "Other properties"]) {
    const group = groups.get(name);
    if (!group) continue;
    const lines = [...group]
      .sort((a, b) => b[1].total - a[1].total)
      .map(
        ([line, { examples, total }]) =>
          line + "\n  " + total + "×  " + [...examples].join(" | "),
      );
    blocks.push([name + " · " + lines.length, lines.join("\n\n")]);
  }
  if (!count)
    throw Error(
      "No usable declarations found. Include selectors, for example :root { --brand: #2157ff; }",
    );
  return {
    count,
    rules,
    blocks,
    colors: [...colors]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 24)
      .map((pair) => pair[0]),
  };
}
