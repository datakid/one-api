import {
  createResolver,
  decodePointer,
  isObject,
  list,
  readOperations,
  serverUrl,
} from "./contract.mjs";

const RESERVED = [
  "ApiError",
  "Array",
  "Blob",
  "BodyInit",
  "ClientOptions",
  "Date",
  "Error",
  "FormData",
  "Function",
  "Headers",
  "Map",
  "Number",
  "Object",
  "Promise",
  "Record",
  "Request",
  "RequestInput",
  "Response",
  "Set",
  "String",
  "Boolean",
  "Symbol",
  "URLSearchParams",
];
const isJson = (type) => /[/+]json$/.test(type) || type === "*/*";
const property = (name) =>
  /^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name);

function pascal(text) {
  const name = String(text)
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join("");
  return /^[A-Za-z]/.test(name) ? name : "Type" + name;
}

function unique(name, used) {
  let next = name;
  for (let i = 2; used.has(next); i++) next = name + i;
  used.add(next);
  return next;
}

function pickMedia(content) {
  const types = Object.keys(content);
  return types.find(isJson) || types[0];
}

const CLIENT_START = `export type ClientOptions = {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof fetch;
};

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, body: unknown) {
    super("Request failed with status " + status);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

type RequestInput = {
  path?: object;
  query?: object;
  headers?: object;
  body?: unknown;
};

export function createClient(options: ClientOptions = {}) {
  const baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\\/+$/, "");
  const send = options.fetch ?? fetch;

  async function request<T>(
    method: string,
    path: string,
    input: RequestInput = {},
    mediaType?: string,
  ): Promise<T> {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(input.query ?? {})) {
      for (const item of Array.isArray(value) ? value : [value])
        if (item !== undefined && item !== null) query.append(key, String(item));
    }
    const headers = new Headers(options.headers);
    for (const [key, value] of Object.entries(input.headers ?? {}))
      if (value !== undefined) headers.set(key, String(value));
    let body: BodyInit | undefined;
    if (input.body !== undefined && mediaType) {
      if (!mediaType.startsWith("multipart/"))
        headers.set("Content-Type", mediaType);
      if (/[/+]json$/.test(mediaType)) body = JSON.stringify(input.body);
      else if (mediaType === "application/x-www-form-urlencoded")
        body = new URLSearchParams(
          Object.entries(input.body as object).map(([key, value]) => [
            key,
            String(value),
          ]),
        );
      else body = input.body as BodyInit;
    }
    const search = query.toString();
    const response = await send(baseUrl + path + (search ? "?" + search : ""), {
      method,
      headers,
      body,
    });
    const text = await response.text();
    const json = /[/+]json/.test(response.headers.get("content-type") ?? "");
    const data = text ? (json ? JSON.parse(text) : text) : undefined;
    if (!response.ok) throw new ApiError(response.status, data);
    return data as T;
  }

  return {
`;

export function typescriptClient(doc) {
  const { operations } = readOperations(doc);
  const resolve = createResolver(doc);
  const schemas =
    (doc.swagger !== undefined ? doc.definitions : doc.components?.schemas) ||
    {};
  const used = new Set(RESERVED);
  const names = new Map(
    Object.keys(schemas).map((key) => {
      const name = pascal(key);
      return [
        key,
        unique(RESERVED.includes(name) ? name + "Model" : name, used),
      ];
    }),
  );

  function typeOf(raw, indent = "", depth = 0) {
    if (typeof raw?.$ref === "string") {
      const found = /^#\/(?:components\/schemas|definitions)\/([^/]+)$/.exec(
        raw.$ref,
      );
      const name = found && names.get(decodePointer(found[1]));
      if (name) return name;
    }
    const node = resolve(raw);
    if (!isObject(node) || depth > 12) return "unknown";
    const literal = (value) =>
      value !== null && typeof value === "object"
        ? "unknown"
        : JSON.stringify(value);
    const nullable = (type) =>
      node.nullable === true && !/\bnull$/.test(type) ? type + " | null" : type;
    if (node.const !== undefined) return literal(node.const);
    if (list(node.enum).length)
      return nullable([...new Set(node.enum.map(literal))].join(" | "));

    const own = shape(node, indent, depth);
    const parts = list(node.allOf).map(
      (item) => "(" + typeOf(item, indent, depth + 1) + ")",
    );
    const union = list(node.oneOf ?? node.anyOf).map((item) =>
      typeOf(item, indent, depth + 1),
    );
    if (union.length) parts.push("(" + [...new Set(union)].join(" | ") + ")");
    if (!parts.length) return nullable(own);
    if (isObject(node.properties)) parts.push(own);
    return nullable(parts.join(" & "));
  }

  function shape(node, indent, depth) {
    const types = [].concat(
      node.type ?? (node.properties ? "object" : node.items ? "array" : []),
    );
    if (!types.length) return "unknown";
    return types
      .map((type) => {
        if (type === "string") return node.format === "binary" ? "Blob" : type;
        if (type === "file") return "Blob";
        if (type === "integer" || type === "number") return "number";
        if (type === "boolean" || type === "null") return type;
        if (type === "array")
          return "Array<" + typeOf(node.items, indent, depth + 1) + ">";
        if (type !== "object") return "unknown";
        const entries = Object.entries(
          isObject(node.properties) ? node.properties : {},
        );
        const extra = node.additionalProperties;
        if (!entries.length)
          return (
            "Record<string, " +
            (isObject(extra) ? typeOf(extra, indent, depth + 1) : "unknown") +
            ">"
          );
        const required = list(node.required);
        const rows = entries.map(
          ([key, value]) =>
            `${indent}  ${property(key)}${required.includes(key) ? "" : "?"}: ${typeOf(value, indent + "  ", depth + 1)};`,
        );
        return (
          "{\n" +
          rows.join("\n") +
          "\n" +
          indent +
          "}" +
          (extra === true || isObject(extra) ? " & Record<string, unknown>" : "")
        );
      })
      .join(" | ");
  }

  const models = Object.entries(schemas).map(
    ([key, schema]) => `export type ${names.get(key)} = ${typeOf(schema)};`,
  );
  const methods = new Set();
  const calls = operations.map((op) => {
    const base = pascal(op.operationId || op.method.toLowerCase() + op.route);
    const name = unique(base[0].toLowerCase() + base.slice(1), methods);
    const fields = [];
    let needsInput = false;
    for (const [location, label] of [
      ["path", "path"],
      ["query", "query"],
      ["header", "headers"],
    ]) {
      const params = [...op.params.values()].filter((p) => p.in === location);
      if (!params.length) continue;
      const required = params.some((p) => p.required);
      if (required) needsInput = true;
      fields.push(
        `${label}${required ? "" : "?"}: { ${params
          .map(
            (p) =>
              `${property(p.name)}${p.required ? "" : "?"}: ${typeOf(p.schema, "      ")}`,
          )
          .join("; ")} }`,
      );
    }
    const media = op.body && pickMedia(op.body.content);
    if (media) {
      if (op.body.required) needsInput = true;
      const type = media.startsWith("multipart/")
        ? "FormData"
        : isJson(media) || media === "application/x-www-form-urlencoded"
          ? typeOf(op.body.content[media], "      ")
          : "BodyInit";
      fields.push(`body${op.body.required ? "" : "?"}: ${type}`);
    }
    const results = [...op.responses].filter(([status]) =>
      /^2/.test(status),
    );
    if (!results.length && op.responses.has("DEFAULT"))
      results.push(["DEFAULT", op.responses.get("DEFAULT")]);
    const outputs = results.map(([, response]) => {
      const type = pickMedia(response.content);
      if (!type) return "void";
      return isJson(type) ? typeOf(response.content[type], "    ") : "string";
    });
    const output = [...new Set(outputs)].join(" | ") || "unknown";
    const declared = new Set(
      [...op.params.values()].filter((p) => p.in === "path").map((p) => p.name),
    );
    const path = op.route
      .split(/(\{[^}]+\})/)
      .map((part) => {
        const key = /^\{([^}]+)\}$/.exec(part)?.[1];
        return key && declared.has(key)
          ? "${encodeURIComponent(String(input.path[" +
              JSON.stringify(key) +
              "]))}"
          : part.replace(/[\\`]|\$\{/g, "\\$&");
      })
      .join("");
    const signature = fields.length
      ? `input: {\n      ${fields.join(";\n      ")};\n    }${needsInput ? "" : " = {}"}`
      : "";
    const args = [JSON.stringify(op.method), "`" + path + "`"];
    if (fields.length) args.push("input");
    if (media)
      args.push(JSON.stringify(media === "*/*" ? "application/json" : media));
    return `    ${name}: (${signature}) =>\n      request<${output}>(${args.join(", ")}),`;
  });
  return (
    `const DEFAULT_BASE_URL = ${JSON.stringify(serverUrl(doc))};\n\n` +
    models.join("\n\n") +
    (models.length ? "\n\n" : "") +
    CLIENT_START +
    calls.join("\n") +
    "\n  };\n}\n"
  );
}

export function sample(raw, resolve, depth = 0) {
  const node = resolve(raw);
  if (!isObject(node) || depth > 6) return null;
  if (node.example !== undefined) return node.example;
  if (list(node.examples).length) return node.examples[0];
  if (node.default !== undefined) return node.default;
  if (node.const !== undefined) return node.const;
  if (list(node.enum).length) return node.enum[0];
  if (list(node.allOf).length) {
    const parts = [...node.allOf, { ...node, allOf: undefined }]
      .map((item) => sample(item, resolve, depth + 1))
      .filter(isObject);
    return Object.assign({}, ...parts);
  }
  const variant = list(node.oneOf ?? node.anyOf)[0];
  if (variant) return sample(variant, resolve, depth + 1);
  const type = [].concat(node.type ?? []).find((item) => item !== "null");
  if (type === "object" || node.properties)
    return Object.fromEntries(
      Object.entries(node.properties || {})
        .filter(([, value]) => !resolve(value)?.readOnly)
        .map(([key, value]) => [key, sample(value, resolve, depth + 1)]),
    );
  if (type === "array" || node.items)
    return [sample(node.items, resolve, depth + 1)];
  if (type === "integer" || type === "number") return node.minimum ?? 1;
  if (type === "boolean") return true;
  if (type !== "string") return null;
  return (
    {
      date: "2025-01-31",
      "date-time": "2025-01-31T09:30:00Z",
      email: "person@example.com",
      uuid: "00000000-0000-4000-8000-000000000000",
      uri: "https://example.com",
    }[node.format] || "string"
  );
}

function postmanAuth(security) {
  const scheme = security[0]?.[0]?.scheme;
  if (!scheme) return { type: "noauth" };
  const pair = (key, value) => ({ key, value, type: "string" });
  if (scheme.type === "apiKey" && scheme.in !== "cookie")
    return {
      type: "apikey",
      apikey: [
        pair("key", scheme.name),
        pair("value", "{{apiKey}}"),
        pair("in", scheme.in),
      ],
    };
  if (
    scheme.type === "basic" ||
    String(scheme.scheme).toLowerCase() === "basic"
  )
    return {
      type: "basic",
      basic: [
        pair("username", "{{username}}"),
        pair("password", "{{password}}"),
      ],
    };
  return { type: "bearer", bearer: [pair("token", "{{token}}")] };
}

export function postmanCollection(doc) {
  const { operations, resolve } = readOperations(doc);
  const text = (value) =>
    value === null || value === undefined
      ? ""
      : typeof value === "object"
        ? JSON.stringify(value)
        : String(value);
  const folders = new Map();
  for (const op of operations) {
    const params = [...op.params.values()];
    const field = (param) => ({
      key: param.name,
      value: text(sample(param.schema, resolve)),
      disabled: !param.required,
    });
    const variable = [];
    const path = op.route
      .slice(1)
      .split("/")
      .map((part) => {
        const name = /^\{([^}]+)\}$/.exec(part)?.[1];
        if (!name) return part.replace(/\{([^}]+)\}/g, "{{$1}}");
        const param = params.find((p) => p.in === "path" && p.name === name);
        variable.push({
          key: name,
          value: text(param && sample(param.schema, resolve)),
        });
        return ":" + name;
      });
    const query = params.filter((p) => p.in === "query").map(field);
    const active = query.filter((item) => !item.disabled);
    const request = {
      method: op.method,
      header: params.filter((p) => p.in === "header").map(field),
      auth: postmanAuth(op.security),
      url: {
        raw:
          "{{baseUrl}}/" +
          path.join("/") +
          (active.length
            ? "?" +
              active.map((item) => item.key + "=" + item.value).join("&")
            : ""),
        host: ["{{baseUrl}}"],
        path,
        query,
        variable,
      },
    };
    const media = op.body && pickMedia(op.body.content);
    if (media) {
      const value = sample(op.body.content[media], resolve);
      const fields = Object.entries(isObject(value) ? value : {}).map(
        ([key, item]) => ({ key, value: text(item), type: "text" }),
      );
      if (media.startsWith("multipart/"))
        request.body = { mode: "formdata", formdata: fields };
      else if (media === "application/x-www-form-urlencoded")
        request.body = { mode: "urlencoded", urlencoded: fields };
      else {
        request.header.push({
          key: "Content-Type",
          value: media === "*/*" ? "application/json" : media,
        });
        request.body = {
          mode: "raw",
          raw: isJson(media) ? JSON.stringify(value, null, 2) : text(value),
        };
      }
    }
    const folder = op.route.split("/")[1] || "root";
    if (!folders.has(folder)) folders.set(folder, []);
    folders.get(folder).push({ name: op.summary || op.key, request });
  }
  return {
    info: {
      name: String(doc.info?.title || "Imported API"),
      schema:
        "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    item: [...folders].map(([name, item]) => ({ name, item })),
    variable: [
      { key: "baseUrl", value: serverUrl(doc) },
      ...["token", "apiKey", "username", "password"].map((key) => ({
        key,
        value: "",
      })),
    ],
  };
}
