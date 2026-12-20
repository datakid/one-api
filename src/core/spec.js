import { clean } from "./capture";
export function readSpec(doc) {
  const version = doc?.openapi || doc?.swagger;
  if (!/^(3\.\d+\.\d+|2\.0)$/.test(version) || !doc.paths)
    throw Error("Choose an OpenAPI 3.x or Swagger 2.0 document with paths.");
  function resolve(node) {
    for (let i = 0; node?.$ref && i < 8; i++) {
      if (!node.$ref.startsWith("#/")) return null;
      node = node.$ref
        .slice(2)
        .split("/")
        .reduce((obj, k) => {
          const key = k.replace(/~1/g, "/").replace(/~0/g, "~");
          return obj && Object.hasOwn(obj, key) ? obj[key] : null;
        }, doc);
    }
    return node?.$ref ? null : node;
  }
  const list = (v) => (Array.isArray(v) ? v : []);
  const blocks = [];
  let size = 0,
    skipped = 0;
  for (const [route, raw] of Object.entries(doc.paths)) {
    if (!route.startsWith("/")) continue;
    const path = resolve(raw);
    if (!path) {
      skipped++;
      continue;
    }
    for (const method of [
      "get",
      "post",
      "put",
      "patch",
      "delete",
      "head",
      "options",
      "trace",
    ]) {
      const op = path[method];
      if (!op) continue;
      const heading = method.toUpperCase() + " " + route;
      const lines = [
        heading,
        clean(op.summary || op.operationId || op.description),
      ];
      const params = new Map();
      for (const entry of [...list(path.parameters), ...list(op.parameters)]) {
        const p = resolve(entry);
        if (!p) {
          lines.push("Unresolved parameter reference");
          continue;
        }
        const schema = resolve(p.schema) || p;
        params.set(
          p.in + ": " + p.name,
          (schema.type || "unspecified type") +
            (p.required || p.in === "path" ? " · required" : " · optional"),
        );
      }
      for (const [key, value] of params) lines.push(key + " · " + value);
      if (op.requestBody) {
        const body = resolve(op.requestBody);
        lines.push(
          body
            ? "Body" +
                (body.required ? " (required)" : "") +
                ": " +
                Object.keys(body.content || {}).join(", ")
            : "Unresolved request body",
        );
      }
      const security = op.security ?? doc.security;
      lines.push(
        "Access: " +
          (list(security)
            .map((group) => Object.keys(group).join(" + ") || "anonymous")
            .join(" or ") || "no requirement declared"),
      );
      for (const [status, response] of Object.entries(op.responses || {}))
        lines.push(
          status +
            " · " +
            (clean(resolve(response)?.description) || "No local description"),
        );
      const text = lines.filter(Boolean).join("\n");
      size += text.length;
      if (size > 4000000 || blocks.length >= 2500)
        throw Error(
          "Use a smaller spec with up to 2,500 operations and 4 million output characters.",
        );
      blocks.push([heading, text]);
    }
  }
  if (!blocks.length)
    throw Error(
      "No local HTTP operations found. External references are not fetched.",
    );
  return {
    title: clean(doc.info?.title) || "Imported API",
    version,
    skipped,
    blocks,
  };
}
