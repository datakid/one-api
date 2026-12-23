import test from "node:test";
import assert from "node:assert/strict";
import { contractMarkdown, diffContracts } from "../src/core/contract.mjs";
import { postmanCollection, typescriptClient } from "../src/core/export.mjs";
import { inferType } from "../src/core/infer.mjs";

const json = (schema) => ({ content: { "application/json": { schema } } });
const spec = (operation, extra = {}) => ({
  openapi: "3.0.3",
  info: { title: "Pets", version: "1.0.0" },
  paths: { "/pets": { post: operation } },
  ...extra,
});
const body = (schema) => ({
  requestBody: { required: true, ...json(schema) },
  responses: { 200: { description: "ok" } },
});
const reply = (schema) => ({
  responses: { 200: { description: "ok", ...json(schema) } },
});
const found = (a, b) =>
  diffContracts(a, b).findings.map((f) => f.level + "|" + f.message);

test("identical specs have no findings", () => {
  const doc = spec(reply({ type: "string" }));
  const result = diffContracts(doc, structuredClone(doc));
  assert.equal(result.findings.length, 0);
  assert.equal(result.bump, "patch");
});

test("required input is breaking and optional input is safe", () => {
  const before = spec(body({ type: "object", properties: {} }));
  const after = spec(
    body({
      type: "object",
      required: ["name"],
      properties: { name: { type: "string" }, tag: { type: "string" } },
    }),
  );
  assert.deepEqual(found(before, after), [
    "breaking|New required property",
    "safe|New property",
  ]);
});

test("the same enum change depends on direction", () => {
  const small = { type: "string", enum: ["a"] };
  const large = { type: "string", enum: ["a", "b"] };
  assert.deepEqual(found(spec(body(small)), spec(body(large))), [
    'safe|Enum values added: "b"',
  ]);
  assert.deepEqual(found(spec(reply(small)), spec(reply(large))), [
    'review|Enum values added: "b"',
  ]);
  assert.deepEqual(found(spec(body(large)), spec(body(small))), [
    'breaking|Enum values removed: "b"',
  ]);
});

test("widening integer to number breaks responses only", () => {
  const a = { type: "integer" };
  const b = { type: "number" };
  assert.equal(found(spec(body(a)), spec(body(b))).length, 0);
  assert.match(found(spec(reply(a)), spec(reply(b)))[0], /^breaking/);
});

test("nullable styles from 3.0 and 3.1 are equivalent", () => {
  const a = spec(reply({ type: "string", nullable: true }));
  const b = spec(reply({ anyOf: [{ type: "string" }, { type: "null" }] }));
  const c = spec(reply({ type: ["string", "null"] }));
  assert.equal(found(a, b).length, 0);
  assert.equal(found(b, c).length, 0);
  assert.deepEqual(found(spec(reply({ type: "string" })), c), [
    "breaking|Can now be null",
  ]);
});

test("renaming a path parameter is not a removed operation", () => {
  const doc = (name) => ({
    openapi: "3.1.0",
    paths: {
      [`/pets/{${name}}`]: {
        get: {
          parameters: [
            { name, in: "path", required: true, schema: { type: "string" } },
          ],
          responses: { 200: { description: "ok" } },
        },
      },
    },
  });
  assert.equal(found(doc("id"), doc("petId")).length, 0);
});

test("recursive schemas finish and report nested changes", () => {
  const doc = (type) =>
    spec(reply({ $ref: "#/components/schemas/Node" }), {
      components: {
        schemas: {
          Node: {
            type: "object",
            required: ["id"],
            properties: {
              id: { type },
              children: {
                type: "array",
                items: { $ref: "#/components/schemas/Node" },
              },
            },
          },
        },
      },
    });
  assert.deepEqual(found(doc("string"), doc("integer")), [
    "breaking|Type changed from string to integer",
  ]);
});

test("adding authentication is breaking and scheme renames are not", () => {
  const secured = (name) =>
    spec(
      { ...reply({ type: "string" }), security: [{ [name]: [] }] },
      {
        components: {
          securitySchemes: { [name]: { type: "http", scheme: "bearer" } },
        },
      },
    );
  assert.match(
    found(spec(reply({ type: "string" })), secured("jwt"))[0],
    /^breaking\|Anonymous access/,
  );
  assert.equal(found(secured("jwt"), secured("token")).length, 0);
});

test("Swagger 2.0 compares with its OpenAPI 3 equivalent", () => {
  const before = {
    swagger: "2.0",
    basePath: "/v1",
    paths: {
      "/pets": {
        post: {
          parameters: [
            {
              in: "body",
              name: "pet",
              required: true,
              schema: { type: "object", properties: { name: { type: "string" } } },
            },
          ],
          responses: { 200: { description: "ok", schema: { type: "string" } } },
        },
      },
    },
  };
  const after = {
    openapi: "3.0.0",
    servers: [{ url: "https://api.example.com/v1" }],
    paths: {
      "/pets": {
        post: {
          requestBody: {
            required: true,
            ...json({ type: "object", properties: { name: { type: "string" } } }),
          },
          responses: { 200: { description: "ok", ...json({ type: "string" }) } },
        },
      },
    },
  };
  assert.deepEqual(found(before, after), []);
});

test("version warnings and Markdown describe a breaking release", () => {
  const before = spec(reply({ type: "string" }));
  const after = spec(reply({ type: "integer" }));
  after.info.version = "1.1.0";
  const result = diffContracts(before, after);
  assert.equal(result.bump, "major");
  assert.match(result.versionWarning, /too small/);
  assert.match(contractMarkdown(result), /1 breaking/);
});

test("external references are counted as unchecked", () => {
  const doc = spec(reply({ $ref: "other.yaml#/Pet" }));
  assert.equal(diffContracts(doc, structuredClone(doc)).unresolved, 1);
});

const store = {
  openapi: "3.0.3",
  info: { title: "Store", version: "1.0.0" },
  servers: [{ url: "https://api.example.com/v1/" }],
  components: {
    securitySchemes: { key: { type: "apiKey", in: "header", name: "X-Key" } },
    schemas: {
      Error: { type: "object", properties: { message: { type: "string" } } },
      Order: {
        type: "object",
        required: ["id"],
        properties: {
          id: { type: "string" },
          "line-items": { type: "array", items: { type: "integer" } },
        },
      },
    },
  },
  security: [{ key: [] }],
  paths: {
    "/orders/{id}": {
      put: {
        operationId: "update_order",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string", example: "o1" },
          },
        ],
        requestBody: {
          required: true,
          ...json({ $ref: "#/components/schemas/Order" }),
        },
        responses: {
          200: { description: "ok", ...json({ $ref: "#/components/schemas/Order" }) },
          204: { description: "empty" },
        },
      },
    },
  },
};

test("TypeScript client has typed calls and avoids global names", () => {
  const code = typescriptClient(store);
  assert.match(code, /export type ErrorModel = /);
  assert.match(code, /"line-items"\?: Array<number>;/);
  assert.match(code, /updateOrder: \(input: \{/);
  assert.match(code, /request<Order \| void>\("PUT"/);
  assert.match(code, /encodeURIComponent\(String\(input\.path\["id"\]\)\)/);
  assert.match(code, /DEFAULT_BASE_URL = "https:\/\/api\.example\.com\/v1"/);
});

test("Postman collection includes variables, auth and a body", () => {
  const collection = postmanCollection(store);
  const { request } = collection.item[0].item[0];
  assert.equal(request.url.raw, "{{baseUrl}}/orders/:id");
  assert.equal(request.url.variable[0].value, "o1");
  assert.equal(request.auth.type, "apikey");
  assert.deepEqual(JSON.parse(request.body.raw), {
    id: "string",
    "line-items": [1],
  });
});

test("inferred types merge array items", () => {
  assert.equal(
    inferType([{ a: 1 }, { a: null, b: "x" }]),
    "export type ApiResponse = Array<{\n  a: number | null;\n  b?: string;\n}>;\n",
  );
});
