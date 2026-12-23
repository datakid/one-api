const METHODS = [
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "head",
  "options",
  "trace",
];
const RANK = { breaking: 0, review: 1, safe: 2 };
const LIMITS = {
  maxLength: 1,
  maximum: 1,
  maxItems: 1,
  maxProperties: 1,
  minLength: -1,
  minimum: -1,
  minItems: -1,
  minProperties: -1,
};
const MERGED = [
  "enum",
  "const",
  "items",
  "format",
  "pattern",
  "default",
  "additionalProperties",
  ...Object.keys(LIMITS),
];

export const isObject = (value) =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);
export const list = (value) => (Array.isArray(value) ? value : []);

export function decodePointer(part) {
  let text = part;
  try {
    text = decodeURIComponent(part);
  } catch {}
  return text.replace(/~1/g, "/").replace(/~0/g, "~");
}

export function createResolver(doc) {
  return function resolve(node) {
    for (let i = 0; node?.$ref && i < 12; i++) {
      if (typeof node.$ref !== "string" || !node.$ref.startsWith("#/"))
        return null;
      node = node.$ref
        .slice(2)
        .split("/")
        .reduce((current, part) => {
          const key = decodePointer(part);
          return current &&
            typeof current === "object" &&
            Object.hasOwn(current, key)
            ? current[key]
            : null;
        }, doc);
    }
    return node?.$ref ? null : (node ?? null);
  };
}

function signature(name, scheme) {
  if (!scheme) return name;
  if (scheme.type === "basic") return "http basic";
  if (scheme.type === "http")
    return "http " + String(scheme.scheme).toLowerCase();
  if (scheme.type === "apiKey")
    return "API key in " + scheme.in + " " + scheme.name;
  return scheme.type || name;
}

export function readOperations(doc) {
  const version = String(doc?.openapi ?? doc?.swagger ?? "");
  if (!/^(3\.\d+(\.\d+)?|2(\.0)?)$/.test(version) || !isObject(doc.paths))
    throw Error("Choose an OpenAPI 3.x or Swagger 2.0 document with paths.");
  const resolve = createResolver(doc);
  const swagger = doc.swagger !== undefined;
  const schemes =
    (swagger ? doc.securityDefinitions : doc.components?.securitySchemes) || {};
  const operations = [];
  let unresolved = 0;
  for (const [route, raw] of Object.entries(doc.paths)) {
    if (!route.startsWith("/")) continue;
    const path = resolve(raw);
    if (!isObject(path)) {
      unresolved++;
      continue;
    }
    const slots = [...route.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]);
    for (const method of METHODS) {
      const op = path[method];
      if (!isObject(op)) continue;
      const params = new Map();
      const form = new Map();
      let body = null;
      const media = (own, shared) => {
        const types = list(own ?? shared);
        return types.length ? types : ["application/json"];
      };
      const consumes = media(op.consumes, doc.consumes);
      const produces = media(op.produces, doc.produces);
      const spread = (types, schema) =>
        Object.fromEntries(types.map((type) => [mediaKey(type), schema]));
      for (const entry of [...list(path.parameters), ...list(op.parameters)]) {
        const param = resolve(entry);
        if (!isObject(param)) {
          unresolved++;
          continue;
        }
        const name = String(param.name);
        if (swagger && param.in === "body") {
          body = {
            required: Boolean(param.required),
            content: spread(consumes, param.schema || {}),
          };
        } else if (swagger && param.in === "formData") {
          form.set(name, param);
        } else {
          if (
            param.in === "header" &&
            /^(accept|content-type|authorization)$/i.test(name)
          )
            continue;
          const key =
            param.in === "path"
              ? "path:" + slots.indexOf(name)
              : param.in +
                ":" +
                (param.in === "header" ? name.toLowerCase() : name);
          params.set(key, {
            name,
            in: param.in,
            required: Boolean(param.required) || param.in === "path",
            schema: swagger
              ? param
              : (param.schema ??
                Object.values(param.content || {})[0]?.schema ??
                {}),
          });
        }
      }
      if (form.size) {
        const multipart =
          consumes.some((type) => type.startsWith("multipart/")) ||
          [...form.values()].some((param) => param.type === "file");
        const required = [...form]
          .filter(([, param]) => param.required === true)
          .map(([name]) => name);
        body = {
          required: required.length > 0,
          content: {
            [multipart
              ? "multipart/form-data"
              : "application/x-www-form-urlencoded"]: {
              type: "object",
              properties: Object.fromEntries(form),
              required,
            },
          },
        };
      }
      const readContent = (content) =>
        Object.fromEntries(
          Object.entries(content || {}).map(([type, value]) => [
            mediaKey(type),
            value?.schema,
          ]),
        );
      if (!swagger && op.requestBody) {
        const source = resolve(op.requestBody);
        if (isObject(source))
          body = {
            required: Boolean(source.required),
            content: readContent(source.content),
          };
        else unresolved++;
      }
      const responses = new Map();
      for (const [status, entry] of Object.entries(op.responses || {})) {
        if (status.startsWith("x-")) continue;
        const response = resolve(entry);
        if (!isObject(response)) {
          unresolved++;
          continue;
        }
        responses.set(status.toUpperCase(), {
          content: swagger
            ? response.schema
              ? spread(produces, response.schema)
              : {}
            : readContent(response.content),
        });
      }
      const groups = list(op.security ?? doc.security);
      const security = (groups.length ? groups : [{}]).map((group) =>
        Object.entries(group || {}).map(([name, scopes]) => {
          const scheme = resolve(schemes[name]);
          return {
            name,
            scheme,
            signature: signature(name, scheme),
            scopes: list(scopes),
          };
        }),
      );
      operations.push({
        key: method.toUpperCase() + " " + route,
        method: method.toUpperCase(),
        route,
        operationId: op.operationId,
        summary: op.summary || op.operationId || "",
        deprecated: Boolean(op.deprecated),
        params,
        body,
        responses,
        security,
      });
    }
  }
  if (!operations.length)
    throw Error(
      "No local HTTP operations found. External references are not fetched.",
    );
  return { operations, unresolved, resolve };
}

function mediaKey(type) {
  return type.split(";")[0].trim().toLowerCase();
}

export function serverUrl(doc) {
  if (doc.swagger !== undefined)
    return doc.host
      ? (list(doc.schemes)[0] || "https") + "://" + doc.host + basePath(doc)
      : basePath(doc);
  const server = list(doc.servers)[0];
  return String(server?.url || "")
    .replace(/\{([^}]+)\}/g, (all, key) =>
      String(server.variables?.[key]?.default ?? all),
    )
    .replace(/\/+$/, "");
}

function basePath(doc) {
  const path =
    doc.swagger !== undefined
      ? String(doc.basePath || "")
      : serverUrl(doc).replace(/^[a-z][a-z\d+.-]*:\/\/[^/]+/i, "");
  return path.replace(/\/+$/, "");
}

function view(raw, resolve, depth = 0) {
  const resolved = resolve(raw);
  const node = resolved === true ? {} : resolved;
  if (!isObject(node)) return null;
  const out = {
    ...node,
    properties: { ...(isObject(node.properties) ? node.properties : {}) },
    required: [...list(node.required)],
  };
  let types = [].concat(node.type ?? []);
  let variants = list(node.oneOf ?? node.anyOf);
  let nullable = node.nullable === true || types.includes("null");
  for (const part of list(node.allOf)) {
    const merged = depth < 10 ? view(part, resolve, depth + 1) : null;
    if (!merged) {
      out.partial = true;
      continue;
    }
    if (merged.partial) out.partial = true;
    out.properties = { ...merged.properties, ...out.properties };
    out.required.push(...merged.required);
    for (const key of MERGED)
      if (out[key] === undefined && merged[key] !== undefined)
        out[key] = merged[key];
    if (!types.length) types = [...merged.types];
    if (!variants.length) variants = merged.variants;
    if (merged.nullable) nullable = true;
  }
  const real = variants.filter((item) => resolve(item)?.type !== "null");
  if (real.length < variants.length) nullable = true;
  if (real.length === 1 && !Object.keys(out.properties).length && depth < 10) {
    const only = view(real[0], resolve, depth + 1);
    if (only) return { ...only, nullable: nullable || only.nullable };
  }
  types = types.filter((type) => type !== "null");
  if (!types.length && Object.keys(out.properties).length) types = ["object"];
  if (!types.length && out.items) types = ["array"];
  const values =
    out.const !== undefined
      ? [out.const]
      : Array.isArray(out.enum)
        ? out.enum
        : null;
  return {
    ...out,
    types: new Set(types),
    variants: real,
    nullable,
    values:
      values &&
      new Set(values.filter((v) => v !== null).map((v) => JSON.stringify(v))),
  };
}

const describe = (types) => [...types].join(" or ") || "any type";

function variantMap(variants, resolve) {
  return new Map(
    variants.map((item, i) => [
      item?.$ref
        ? decodePointer(String(item.$ref).split("/").pop())
        : resolve(item)?.title || "option " + (i + 1),
      item,
    ]),
  );
}

export function diffContracts(before, after) {
  const left = readOperations(before);
  const right = readOperations(after);
  const findings = [];
  let unresolved = left.unresolved + right.unresolved;

  const index = (operations) =>
    new Map(
      operations.map((op) => [
        op.method + " " + op.route.replace(/\{[^}]*\}/g, "{}"),
        op,
      ]),
    );
  const oldOps = index(left.operations);
  const newOps = index(right.operations);

  const oldBase = basePath(before);
  const newBase = basePath(after);
  if (oldBase !== newBase)
    findings.push({
      level: "review",
      operation: "API",
      where: "server",
      message: `Base path changed from ${oldBase || "/"} to ${newBase || "/"}`,
    });

  function compareOperation(a, b) {
    const add = (level, where, message) =>
      findings.push({ level, operation: b.key, where, message });
    const visited = { request: new Map(), response: new Map() };

    function compareSchema(rawA, rawB, direction, where) {
      if (rawA == null && rawB == null) return;
      if (rawA == null || rawB == null) {
        add(
          "review",
          where,
          rawA == null
            ? "A schema was added where none was declared"
            : "The schema was removed, so this shape is no longer documented",
        );
        return;
      }
      const nodeA = left.resolve(rawA);
      const nodeB = right.resolve(rawB);
      const from = view(rawA, left.resolve);
      const to = view(rawB, right.resolve);
      if (!from || !to) {
        unresolved++;
        return;
      }
      if (from.partial || to.partial) unresolved++;
      const seen = visited[direction];
      if (!seen.has(nodeA)) seen.set(nodeA, new Set());
      if (seen.get(nodeA).has(nodeB)) return;
      seen.get(nodeA).add(nodeB);
      const request = direction === "request";

      if (from.variants.length || to.variants.length) {
        if (!from.variants.length || !to.variants.length) {
          add("review", where, "Changed between a single schema and a union");
          return;
        }
        const oldVariants = variantMap(from.variants, left.resolve);
        const newVariants = variantMap(to.variants, right.resolve);
        for (const [name, item] of oldVariants) {
          if (newVariants.has(name))
            compareSchema(item, newVariants.get(name), direction, where);
          else
            add(
              request ? "breaking" : "safe",
              where,
              `Union variant ${name} was removed`,
            );
        }
        for (const name of newVariants.keys())
          if (!oldVariants.has(name))
            add(
              request ? "safe" : "review",
              where,
              `Union variant ${name} was added`,
            );
      }

      if (from.types.size && to.types.size) {
        const [source, target] = request ? [from, to] : [to, from];
        const lost = [...source.types].filter(
          (type) =>
            !target.types.has(type) &&
            !(type === "integer" && target.types.has("number")),
        );
        if (lost.length)
          add(
            "breaking",
            where,
            `Type changed from ${describe(from.types)} to ${describe(to.types)}`,
          );
        if (lost.length === source.types.size) return;
      } else if (from.types.size !== to.types.size) {
        add(
          "review",
          where,
          `Type changed from ${describe(from.types)} to ${describe(to.types)}`,
        );
      }

      const known = (side) => side.types.size || side.variants.length;
      if (known(from) && known(to) && from.nullable !== to.nullable) {
        if (request)
          add(
            from.nullable ? "breaking" : "safe",
            where,
            from.nullable ? "No longer accepts null" : "Now accepts null",
          );
        else
          add(
            to.nullable ? "breaking" : "safe",
            where,
            to.nullable ? "Can now be null" : "Is no longer null",
          );
      }

      if (from.values && to.values) {
        const removed = [...from.values].filter((v) => !to.values.has(v));
        const added = [...to.values].filter((v) => !from.values.has(v));
        if (removed.length)
          add(
            request ? "breaking" : "safe",
            where,
            "Enum values removed: " + removed.join(", "),
          );
        if (added.length)
          add(
            request ? "safe" : "review",
            where,
            "Enum values added: " + added.join(", "),
          );
      } else if (to.values) {
        add(
          request ? "breaking" : "safe",
          where,
          "Values are now limited to " + [...to.values].join(", "),
        );
      } else if (from.values) {
        add(
          request ? "safe" : "review",
          where,
          "Values are no longer limited to a fixed list",
        );
      }

      if (from.format && to.format && from.format !== to.format)
        add(
          "review",
          where,
          `Format changed from ${from.format} to ${to.format}`,
        );

      if (request) {
        for (const [limit, sign] of Object.entries(LIMITS)) {
          const next = to[limit];
          const previous = from[limit];
          if (typeof next !== "number") continue;
          if (typeof previous !== "number") {
            if (sign < 0 && limit !== "minimum" && next <= 0) continue;
            add("breaking", where, `New limit: ${limit} ${next}`);
          } else if (sign > 0 ? next < previous : next > previous) {
            add(
              "breaking",
              where,
              `${limit} tightened from ${previous} to ${next}`,
            );
          }
        }
        if (to.pattern && to.pattern !== from.pattern)
          add("review", where, "Validation pattern changed to " + to.pattern);
        if (
          from.default !== undefined &&
          JSON.stringify(from.default) !== JSON.stringify(to.default)
        )
          add(
            "review",
            where,
            `Default changed from ${JSON.stringify(from.default)} to ${JSON.stringify(to.default) ?? "none"}`,
          );
      }

      const closed = to.additionalProperties === false;
      if (request && closed && from.additionalProperties !== false)
        add("breaking", where, "Unknown properties are now rejected");

      const visible = (side, resolve) =>
        new Map(
          Object.entries(side.properties).filter(([, prop]) => {
            const value = resolve(prop);
            return !(request ? value?.readOnly : value?.writeOnly);
          }),
        );
      const oldProps = visible(from, left.resolve);
      const newProps = visible(to, right.resolve);
      for (const [name, prop] of oldProps) {
        const at = where + "." + name;
        const wasRequired = from.required.includes(name);
        const isRequired = to.required.includes(name);
        if (!newProps.has(name)) {
          if (request)
            add(
              closed ? "breaking" : "review",
              at,
              closed
                ? "Property removed and unknown properties are rejected"
                : "Property removed, so values clients send may be ignored",
            );
          else
            add(
              wasRequired ? "breaking" : "review",
              at,
              wasRequired
                ? "Guaranteed property removed"
                : "Optional property removed",
            );
          continue;
        }
        if (request && !wasRequired && isRequired)
          add("breaking", at, "Property is now required");
        if (request && wasRequired && !isRequired)
          add("safe", at, "Property is now optional");
        if (!request && wasRequired && !isRequired)
          add("breaking", at, "Property is no longer guaranteed");
        compareSchema(prop, newProps.get(name), direction, at);
      }
      for (const name of newProps.keys()) {
        if (oldProps.has(name)) continue;
        const required = request && to.required.includes(name);
        add(
          required ? "breaking" : "safe",
          where + "." + name,
          required ? "New required property" : "New property",
        );
      }
      if (from.items && to.items)
        compareSchema(from.items, to.items, direction, where + "[]");
      if (
        isObject(from.additionalProperties) &&
        isObject(to.additionalProperties)
      )
        compareSchema(
          from.additionalProperties,
          to.additionalProperties,
          direction,
          where + ".*",
        );
    }

    if (!a.deprecated && b.deprecated)
      add("safe", "operation", "Marked as deprecated");
    if (a.operationId && b.operationId && a.operationId !== b.operationId)
      add(
        "review",
        "operation",
        `operationId changed from ${a.operationId} to ${b.operationId}, which renames generated SDK methods`,
      );

    for (const [key, param] of a.params) {
      const next = b.params.get(key);
      const where = param.in + " parameter " + param.name;
      if (!next) {
        if (param.in !== "path")
          add("review", where, "Parameter removed, so it may be ignored");
        continue;
      }
      if (!param.required && next.required)
        add("breaking", where, "Parameter is now required");
      if (param.required && !next.required)
        add("safe", where, "Parameter is now optional");
      compareSchema(param.schema, next.schema, "request", where);
    }
    for (const [key, param] of b.params) {
      if (a.params.has(key) || param.in === "path") continue;
      add(
        param.required ? "breaking" : "safe",
        param.in + " parameter " + param.name,
        param.required ? "New required parameter" : "New optional parameter",
      );
    }

    if (!a.body && b.body)
      add(
        b.body.required ? "breaking" : "safe",
        "request body",
        b.body.required
          ? "A request body is now required"
          : "An optional request body was added",
      );
    else if (a.body && !b.body)
      add("review", "request body", "Request body removed");
    else if (a.body && b.body) {
      if (!a.body.required && b.body.required)
        add("breaking", "request body", "Request body is now required");
      for (const type of Object.keys(a.body.content)) {
        if (!Object.hasOwn(b.body.content, type))
          add("breaking", "request body", `No longer accepts ${type}`);
        else
          compareSchema(
            a.body.content[type],
            b.body.content[type],
            "request",
            "request body",
          );
      }
      for (const type of Object.keys(b.body.content))
        if (!Object.hasOwn(a.body.content, type))
          add("safe", "request body", `Now accepts ${type}`);
    }

    for (const [status, response] of a.responses) {
      const where = "response " + status;
      const next = b.responses.get(status);
      if (!next) {
        add(
          status.startsWith("2") ? "breaking" : "review",
          where,
          "Response removed",
        );
        continue;
      }
      for (const type of Object.keys(response.content)) {
        if (!Object.hasOwn(next.content, type))
          add("breaking", where, `No longer returns ${type}`);
        else
          compareSchema(
            response.content[type],
            next.content[type],
            "response",
            where,
          );
      }
      for (const type of Object.keys(next.content))
        if (!Object.hasOwn(response.content, type))
          add("safe", where, `Can now return ${type}`);
    }
    for (const status of b.responses.keys())
      if (!a.responses.has(status))
        add(
          status.startsWith("2") ? "review" : "safe",
          "response " + status,
          "New response status",
        );

    const atoms = (group) =>
      group.flatMap((item) => [
        item.signature,
        ...item.scopes.map((scope) => item.signature + " scope " + scope),
      ]);
    for (const group of a.security) {
      const held = new Set(atoms(group));
      if (
        !b.security.some((option) => atoms(option).every((x) => held.has(x)))
      )
        add(
          "breaking",
          "access",
          `${[...held].join(" + ") || "Anonymous access"} is no longer enough. Now requires ${b.security
            .map((option) => atoms(option).join(" + "))
            .join(" or ")}`,
        );
    }
  }

  for (const [key, op] of oldOps) {
    const next = newOps.get(key);
    if (next) compareOperation(op, next);
    else
      findings.push({
        level: "breaking",
        operation: op.key,
        where: "operation",
        message: op.deprecated
          ? "Deprecated operation removed"
          : "Operation removed without being deprecated first",
      });
  }
  for (const [key, op] of newOps)
    if (!oldOps.has(key))
      findings.push({
        level: "safe",
        operation: op.key,
        where: "operation",
        message: "New operation",
      });

  findings.sort((x, y) => RANK[x.level] - RANK[y.level]);
  const counts = { breaking: 0, review: 0, safe: 0 };
  for (const item of findings) counts[item.level]++;
  const bump = counts.breaking ? "major" : findings.length ? "minor" : "patch";
  const versions = [before, after].map((doc) =>
    String(doc.info?.version ?? "unversioned"),
  );
  return {
    title: String(after.info?.title || "Imported API"),
    versions,
    operations: [oldOps.size, newOps.size],
    findings,
    counts,
    bump,
    versionWarning: versionWarning(versions, bump),
    unresolved,
  };
}

function versionWarning([before, after], bump) {
  const [a, b] = [before, after].map((v) =>
    /^v?(\d+)\.(\d+)(?:\.(\d+))?/.exec(v)?.slice(1).map((n) => Number(n || 0)),
  );
  if (!a || !b || bump === "patch") return "";
  const major = b[0] > a[0];
  const minor = major || (b[0] === a[0] && b[1] > a[1]);
  const enough = bump === "major" && a[0] > 0 ? major : minor;
  return enough
    ? ""
    : `Version ${before} → ${after} is too small for these changes.`;
}

export function contractMarkdown(result) {
  const { counts } = result;
  const lines = [
    `# ${result.title} contract check`,
    "",
    `**${counts.breaking} breaking · ${counts.review} to review · ${counts.safe} safe**`,
    "",
    `Suggested version bump: **${result.bump}** (${result.versions.join(" → ")})`,
  ];
  if (result.versionWarning) lines.push("", result.versionWarning);
  if (result.unresolved)
    lines.push(
      "",
      `${result.unresolved} references could not be resolved locally and were not checked.`,
    );
  for (const [level, label] of [
    ["breaking", "Breaking"],
    ["review", "Needs review"],
    ["safe", "Safe"],
  ]) {
    const items = result.findings.filter((item) => item.level === level);
    if (!items.length) continue;
    lines.push("", "## " + label, "");
    for (const item of items)
      lines.push(`- \`${item.operation}\` ${item.where}: ${item.message}`);
  }
  if (!result.findings.length) lines.push("", "No contract changes found.");
  return lines.join("\n") + "\n";
}
