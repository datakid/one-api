const kind = (value) =>
  value === null ? "null" : Array.isArray(value) ? "array" : typeof value;

function shape(values, indent, depth) {
  if (!values.length || depth > 20) return "unknown";
  const types = new Set();
  const objects = [];
  const arrays = [];
  for (const value of values) {
    const type = kind(value);
    if (type === "object") objects.push(value);
    else if (type === "array") arrays.push(value);
    else types.add(type);
  }
  const out = [];
  if (objects.length) {
    const fields = new Map();
    for (const object of objects)
      for (const [key, value] of Object.entries(object)) {
        if (!fields.has(key)) fields.set(key, []);
        fields.get(key).push(value);
      }
    const all = [...fields.values()].flat();
    const uniform = new Set(all.map(kind)).size === 1;
    if (!fields.size) out.push("Record<string, unknown>");
    else if (fields.size > 40 && uniform)
      out.push("Record<string, " + shape(all, indent, depth + 1) + ">");
    else
      out.push(
        "{\n" +
          [...fields]
            .map(
              ([key, items]) =>
                indent +
                "  " +
                (/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)) +
                (items.length < objects.length ? "?" : "") +
                ": " +
                shape(items, indent + "  ", depth + 1) +
                ";",
            )
            .join("\n") +
          "\n" +
          indent +
          "}",
      );
  }
  if (arrays.length)
    out.push("Array<" + shape(arrays.flat(), indent, depth + 1) + ">");
  const nullable = types.delete("null");
  out.push(...types);
  if (nullable) out.push("null");
  return out.join(" | ");
}

export function inferType(value, name = "ApiResponse") {
  return `export type ${name} = ${shape([value], "", 0)};\n`;
}
