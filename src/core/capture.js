function normalizeColor(value) {
  if (typeof value !== "string") return null;
  const found = /^#([0-9a-f]{6})(?:\s*\/\s*(\d+)%)?$/i.exec(value.trim());
  if (!found) return null;
  const alpha = found[2] ? Math.max(0, Math.min(100, Number(found[2]))) : 100;
  return {
    hex: "#" + found[1].toLowerCase(),
    alpha: alpha,
    rgb: [
      parseInt(found[1].slice(0, 2), 16),
      parseInt(found[1].slice(2, 4), 16),
      parseInt(found[1].slice(4, 6), 16),
    ],
  };
}
const cssColor = (c) =>
  !c
    ? null
    : c.alpha < 100
      ? "rgba(" + c.rgb.join(", ") + ", " + c.alpha / 100 + ")"
      : c.hex;
const clean = (value) =>
  typeof value === "string"
    ? value.replace(/\s+/g, " ").trim().slice(0, 220)
    : "";
const finite = (n) => typeof n === "number" && isFinite(n);
function analyze(report) {
  const issues = [];
  if (!report || typeof report !== "object" || Array.isArray(report))
    throw Error(
      "This is not a One API report. Paste the JSON the inspector produced.",
    );
  if (report.app && report.app !== "one-api-inspector")
    issues.push("The report names a different tool. Fields may be missing.");
  const palette = report.palette || {},
    typography = report.typography || {};
  if (!report.palette && !report.typography && !report.tokens && !report.body)
    throw Error(
      "No palette, typography or tokens found. Paste the complete inspector report.",
    );
  for (const group of ["text", "surfaces", "borders", "gradients"])
    if (palette[group] && !Array.isArray(palette[group])) delete palette[group];
  return issues;
}

function buildSpec(report) {
  const palette = report.palette || {},
    type = report.typography || {},
    spacing = report.spacing || {},
    shape = report.shape || {};
  const title = clean(report.title) || "Untitled page";
  const host = clean(report.url);
  const viewport = report.viewport || {};
  const lines = [],
    add = (...rows) => lines.push(...rows);
  const list = (label, items, unit) => {
    const usable = (items || []).filter((item) => item && item.value);
    if (!usable.length) return;
    add(label + ":");
    usable.forEach((item) => {
      add("- " + item.value + (unit || "") + "  ×" + item.count);
    });
    add("");
  };
  add("# Visual identity specification", "");
  add("Source: " + title);
  if (host) add("Captured at: " + host);
  if (report.captured) add("Captured: " + report.captured);
  if (finite(viewport.width))
    add(
      "Viewport: " +
        viewport.width +
        " × " +
        viewport.height +
        " px at " +
        (viewport.dpr || 1) +
        "× pixel ratio",
    );
  if (finite(report.elements)) add("Elements measured: " + report.elements);
  add(
    "",
    "Values below are computed styles read from a live page. They describe what the page renders, not an official brand manual.",
    "",
  );

  if (report.tokens && Object.keys(report.tokens).length) {
    const vars = Object.keys(report.tokens);
    add("## Design tokens (" + vars.length + ")", "", ":root {");
    vars.forEach((key) => {
      add("  " + key + ": " + clean(report.tokens[key]) + ";");
    });
    add("}", "");
  }

  if (report.body) {
    const body = report.body;
    add("## Base text", "");
    add("- Font family: " + clean(body.family));
    add("- Size: " + clean(body.size));
    add("- Line height: " + clean(body.leading));
    add("- Color: " + clean(body.color));
    add("- Page background: " + clean(body.background), "");
  }

  const paletteGroups = [
    ["Text colors", "text"],
    ["Surface colors", "surfaces"],
    ["Border colors", "borders"],
    ["Gradients and images", "gradients"],
  ];
  let paletteCount = 0;
  for (const [label, key] of paletteGroups) {
    const items = (palette[key] || []).filter((item) => item && item.value);
    paletteCount += items.length;
    if (!items.length) continue;
    add("## " + label, "");
    items.forEach((item) => {
      add("- " + item.value + "  ×" + item.count);
    });
    add("");
  }

  if (type.families || type.sizes) {
    add("## Typography", "");
    list("Families", type.families);
    list("Sizes", type.sizes);
    list("Weights", type.weights);
    list("Line heights", type.lineHeights);
    list("Letter spacing", type.letterSpacing);
  }
  if ((report.headings || []).length) {
    add("## Heading scale", "");
    report.headings.forEach((h) => {
      add(
        "- " +
          h.tag +
          " · " +
          clean(h.size) +
          " / " +
          clean(h.leading) +
          " · weight " +
          clean(h.weight) +
          " · " +
          clean(h.family) +
          (h.color ? " · " + clean(h.color) : "") +
          (h.sample ? " — “" + clean(h.sample) + "”" : ""),
      );
    });
    add("");
  }
  if (spacing.padding || spacing.gap || spacing.contentWidth) {
    add("## Spacing and layout", "");
    list("Padding values", spacing.padding);
    list("Flex and grid gaps", spacing.gap);
    list("Max content widths", spacing.contentWidth);
  }
  if ((report.breakpoints || []).length) {
    add("## Breakpoints observed", "");
    add(report.breakpoints.map((b) => "- " + clean(b)).join("\n"), "");
  }
  if ((report.modes || []).length) {
    add("## Declared modes", "");
    add(report.modes.map((m) => "- " + clean(m)).join("\n"), "");
  }
  if (shape.radius || shape.border || shape.shadow) {
    add("## Shape and depth", "");
    list("Corner radii", shape.radius);
    list("Borders", shape.border);
    list("Shadows", shape.shadow);
  }
  if ((report.motion || []).length) {
    add("## Motion", "");
    list("Transitions", report.motion);
  }
  if ((report.buttons || []).length) {
    add("## Button treatments", "");
    report.buttons.forEach((b) => {
      const bits = [];
      if (b.sample) bits.push("“" + clean(b.sample) + "”");
      if (b.background) bits.push("background " + clean(b.background));
      if (b.color) bits.push("text " + clean(b.color));
      if (b.border && !/^0px/.test(b.border))
        bits.push("border " + clean(b.border));
      if (b.radius) bits.push("radius " + clean(b.radius));
      if (b.padding) bits.push("padding " + clean(b.padding));
      if (b.size) bits.push("size " + clean(b.size));
      if (b.weight) bits.push("weight " + clean(b.weight));
      if (b.shadow) bits.push("shadow " + clean(b.shadow));
      add("- " + bits.join(" · "));
    });
    add("");
  }
  if ((report.fields || []).length) {
    add("## Input treatments", "");
    report.fields.forEach((f) => {
      add(
        "- " +
          clean(f.tag) +
          " · background " +
          clean(f.background) +
          " · border " +
          clean(f.border) +
          " · radius " +
          clean(f.radius) +
          " · padding " +
          clean(f.padding) +
          " · size " +
          clean(f.size),
      );
    });
    add("");
  }
  if ((report.links || []).length) {
    add("## Link treatments", "");
    report.links.forEach((l) => {
      add(
        "- color " +
          clean(l.color) +
          " · " +
          clean(l.decoration) +
          " · weight " +
          clean(l.weight),
      );
    });
    add("");
  }
  if ((report.structure || []).length) {
    add("## Page structure", "");
    report.structure.forEach((s) => {
      add(
        "- " + clean(s.landmark) + (s.heading ? " → " + clean(s.heading) : ""),
      );
    });
    add("");
  }
  if ((report.contrast || []).length) {
    add("## Contrast measured", "");
    report.contrast.forEach((c) => {
      add(
        "- " +
          clean(c.role) +
          ": " +
          clean(c.foreground) +
          " on " +
          clean(c.background) +
          " = " +
          c.ratio +
          ":1 (" +
          clean(c.grade) +
          ")",
      );
    });
    add("");
  }
  if ((report.fonts || []).length) {
    add("## Font faces loaded", "");
    report.fonts.forEach((f) => {
      add("- " + clean(f));
    });
    add("");
  }
  add("## Implementation brief", "");
  add("Recreate the system described above rather than copying assets.", "");
  const texts = (palette.text || []).filter((i) => normalizeColor(i.value));
  if (texts.length)
    add("- Primary text color: " + cssColor(normalizeColor(texts[0].value)));
  const surfaces = (palette.surfaces || []).filter((i) =>
    normalizeColor(i.value),
  );
  if (surfaces.length)
    add(
      "- Page and container surfaces begin with " +
        cssColor(normalizeColor(surfaces[0].value)),
    );
  if (type.families && type.families.length)
    add("- Type stack starts with " + clean(type.families[0].value));
  if (type.sizes && type.sizes.length)
    add("- Body size reference: " + clean(type.sizes[0].value));
  if (report.headings && report.headings.length)
    add(
      "- Heading hierarchy: " +
        report.headings
          .map((h) => h.tag)
          .filter((v, i, a) => a.indexOf(v) === i)
          .join(" → "),
    );
  if (shape.radius && shape.radius.length)
    add("- Corner treatment: " + clean(shape.radius[0].value));
  if (report.breakpoints && report.breakpoints.length)
    add(
      "- Responsive steps: " +
        report.breakpoints.slice(0, 6).map(clean).join(", "),
    );
  add(
    "",
    "Keep these as references: legal use of a site’s visual language, logos, fonts and imagery depends on that site’s terms. Confirm licensing before reuse.",
    "",
  );
  return lines.join("\n");
}

export { analyze, buildSpec, clean, normalizeColor, cssColor };
