import { useRef, useState } from "react";
import { Copy, Download, FileUp, GitCompare } from "lucide-react";
import { contractMarkdown, diffContracts } from "@/core/contract.mjs";
import { parseSpec, saveFile } from "./files";

export type Contract = ReturnType<typeof diffContracts>;
type Level = "breaking" | "review" | "safe";
type Finding = {
  level: Level;
  operation: string;
  where: string;
  message: string;
};
const labels: Record<Level, string> = {
  breaking: "Breaking",
  review: "Review",
  safe: "Safe",
};

const baseline = `openapi: 3.0.3
info: { title: Orders API, version: 1.4.0 }
paths:
  /orders:
    post:
      operationId: createOrder
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [sku]
              properties:
                sku: { type: string }
                quantity: { type: integer, maximum: 100 }
      responses:
        "201":
          description: Created
          content:
            application/json:
              schema:
                type: object
                required: [id, status]
                properties:
                  id: { type: integer }
                  status: { type: string, enum: [pending, paid] }
  /orders/{id}:
    delete:
      operationId: cancelOrder
      parameters:
        - { name: id, in: path, required: true, schema: { type: integer } }
      responses:
        "204": { description: Cancelled }
`;
const proposed = `openapi: 3.0.3
info: { title: Orders API, version: 1.5.0 }
paths:
  /orders:
    get:
      operationId: listOrders
      responses:
        "200": { description: Orders }
    post:
      operationId: createOrder
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [sku, currency]
              properties:
                sku: { type: string }
                quantity: { type: integer, maximum: 50 }
                currency: { type: string }
                note: { type: string }
      responses:
        "201":
          description: Created
          content:
            application/json:
              schema:
                type: object
                required: [id, status]
                properties:
                  id: { type: string }
                  status: { type: string, enum: [pending, paid, refunded] }
`;

export function ContractResult({
  result,
  copy,
}: {
  result: Contract;
  copy: (s: string) => void;
}) {
  const [level, setLevel] = useState<Level | "all">("all"),
    [limit, setLimit] = useState(50);
  const counts = result.counts as Record<Level, number>;
  const findings = result.findings as Finding[];
  const visible = findings.filter((f) => level === "all" || f.level === level);
  const groups = new Map<string, Finding[]>();
  for (const item of visible) {
    const group = groups.get(item.operation) || [];
    group.push(item);
    groups.set(item.operation, group);
  }
  const verdict = counts.breaking
    ? `${counts.breaking} breaking change${counts.breaking > 1 ? "s" : ""} found`
    : counts.review
      ? "No breaking changes found, but some need review"
      : findings.length
        ? "Only backward-compatible changes found"
        : "No contract changes found";
  const markdown = contractMarkdown(result);
  return (
    <section className="reports" aria-label="Contract check result">
      <div className="line">
        <h2>{verdict}</h2>
        <button className="btn" onClick={() => copy(markdown)}>
          <Copy />
          Copy for PR
        </button>
        <button
          className="btn"
          onClick={() => saveFile(markdown, "contract-check.md")}
        >
          <Download />
          Export .md
        </button>
      </div>
      <p>
        {result.title} {result.versions.join(" → ")}. Suggested version bump:{" "}
        <strong>{result.bump}</strong>.
        {result.versionWarning && " " + result.versionWarning}
        {!!result.unresolved &&
          ` ${result.unresolved} references could not be resolved locally and were not checked.`}
      </p>
      {!!findings.length && (
        <div className="toggle formats">
          {(["all", "breaking", "review", "safe"] as const).map((key) => (
            <button
              key={key}
              className={level === key ? "selected" : ""}
              aria-pressed={level === key}
              onClick={() => {
                setLevel(key);
                setLimit(50);
              }}
            >
              {key === "all" ? "All" : labels[key]}{" "}
              {key === "all" ? findings.length : counts[key]}
            </button>
          ))}
        </div>
      )}
      {[...groups].slice(0, limit).map(([operation, items]) => (
        <div className="panel" key={operation}>
          <h3>{operation}</h3>
          <ul className="findings">
            {items.map((item, i) => (
              <li key={i}>
                <span className={"level " + item.level}>
                  {labels[item.level]}
                </span>
                <span>
                  <code>{item.where}</code>
                  {item.message}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {groups.size > limit && (
        <button className="btn" onClick={() => setLimit(limit + 50)}>
          Show more
        </button>
      )}
    </section>
  );
}

export function Contracts({ copy }: { copy: (s: string) => void }) {
  const [sources, setSources] = useState(["", ""]),
    [result, setResult] = useState<Contract | null>(null),
    [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null),
    slot = useRef(0),
    output = useRef<HTMLDivElement>(null);
  function update(index: number, text: string) {
    setSources((old) => old.map((value, i) => (i === index ? text : value)));
    setResult(null);
    setError("");
  }
  async function check(values: string[]) {
    setResult(null);
    setError("");
    try {
      const docs = [];
      for (const [i, value] of values.entries()) {
        const label = i ? "Proposed spec: " : "Current spec: ";
        if (!value.trim()) throw Error(label + "paste or open a file first.");
        try {
          docs.push(await parseSpec(value));
        } catch (e) {
          throw Error(label + (e as Error).message);
        }
      }
      setResult(diffContracts(docs[0], docs[1]));
      setTimeout(() => output.current?.scrollIntoView({ block: "start" }), 40);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <section className="hero visual">
        <h1>Contract Check</h1>
        <p>Find API changes that would break existing clients.</p>
      </section>
      <section className="panel editor">
        <p>
          Paste or open two versions of an OpenAPI 3.x or Swagger 2.0 file.{" "}
          <button
            className="link"
            onClick={() => {
              setSources([baseline, proposed]);
              check([baseline, proposed]);
            }}
          >
            Try sample specs
          </button>
        </p>
        <div className="versions">
          {["Current spec", "Proposed spec"].map((label, i) => (
            <div key={label}>
              <div className="line">
                <h3>{label}</h3>
                <button
                  className="btn"
                  onClick={() => {
                    slot.current = i;
                    file.current?.click();
                  }}
                >
                  <FileUp />
                  Open file
                </button>
              </div>
              <textarea
                aria-label={label}
                placeholder="JSON or YAML"
                spellCheck={false}
                value={sources[i]}
                onChange={(e) => update(i, e.target.value)}
              />
            </div>
          ))}
        </div>
        <button className="primary" onClick={() => check(sources)}>
          <GitCompare />
          Check contract
        </button>
        <input
          hidden
          ref={file}
          type="file"
          accept=".json,.yml,.yaml"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            const index = slot.current;
            e.target.value = "";
            if (!f) return;
            if (f.size > 5242880)
              return setError("Select a JSON or YAML file up to 5 MiB.");
            update(index, await f.text());
          }}
        />
        {error && <p role="alert">{error}</p>}
      </section>
      <div ref={output}>
        {result && <ContractResult result={result} copy={copy} />}
      </div>
    </>
  );
}
