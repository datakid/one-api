import { useRef, useState } from "react";
import {
  Braces,
  Copy,
  Download,
  FileUp,
  GitCompare,
  Search,
  Send,
} from "lucide-react";
import { identity } from "@/core/identity";
import { analyze, buildSpec, normalizeColor, cssColor } from "@/core/capture";
import { readSpec } from "@/core/spec";
import { diffContracts } from "@/core/contract.mjs";
import { postmanCollection, typescriptClient } from "@/core/export.mjs";
import { Contract, ContractResult } from "./contracts";
import { parseSpec, saveFile } from "./files";
export type Report = {
  title: string;
  note: string;
  blocks: string[][];
  colors?: string[];
  doc?: unknown;
};
type Props = { copy: (s: string) => void; notify: (s: string) => void };
export async function importSpec(file: File): Promise<Report> {
  if (file.size > 5242880)
    throw Error("Select a JSON or YAML file up to 5 MiB.");
  const doc = await parseSpec(await file.text());
  const { title, version, blocks, skipped } = readSpec(doc);
  return {
    title,
    blocks,
    doc,
    note: `${blocks.length} operations · Specification ${version}. ${skipped ? skipped + " paths skipped. " : ""}External references are not loaded.`,
  };
}
export function Reports({ report, copy }: { report: Report } & Props) {
  const [diff, setDiff] = useState<Contract | null>(null),
    [error, setError] = useState(""),
    [search, setSearch] = useState(""),
    [limit, setLimit] = useState(50);
  const input = useRef<HTMLInputElement>(null);
  const { title, note, blocks, colors } = report;
  const text = [
    "# " + title,
    note,
    ...blocks.map(([k, v]) => "## " + k + "\n\n" + v),
  ].join("\n\n");
  const filtered = blocks.filter((o) =>
    o.join(" ").toLowerCase().includes(search.trim().toLowerCase()),
  );
  function download(build: () => string, name: string, type?: string) {
    try {
      saveFile(build(), name, type);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  if (diff)
    return (
      <>
        <div className="line">
          <button className="btn" onClick={() => setDiff(null)}>
            Show original
          </button>
        </div>
        <ContractResult result={diff} copy={copy} />
      </>
    );
  return (
    <section className="reports">
      <div className="line">
        <h2>{title}</h2>
        {!!report.doc && (
          <>
            <button className="btn" onClick={() => input.current?.click()}>
              <GitCompare />
              Check new version
            </button>
            <button
              className="btn"
              onClick={() =>
                download(() => typescriptClient(report.doc), "client.ts")
              }
            >
              <Braces />
              TypeScript client
            </button>
            <button
              className="btn"
              onClick={() =>
                download(
                  () => JSON.stringify(postmanCollection(report.doc), null, 2),
                  "postman-collection.json",
                  "application/json",
                )
              }
            >
              <Send />
              Postman
            </button>
          </>
        )}
        <button className="btn" onClick={() => copy(text)}>
          <Copy />
          Copy all
        </button>
        <button className="btn" onClick={() => saveFile(text, "one-api.md")}>
          <Download />
          Export .md
        </button>
      </div>
      <input
        type="file"
        ref={input}
        hidden
        accept=".yaml,.yml,.json"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            if (f.size > 5242880)
              throw Error("Select a JSON or YAML file up to 5 MiB.");
            setDiff(diffContracts(report.doc, await parseSpec(await f.text())));
            setError("");
          } catch (e) {
            setError((e as Error).message);
          }
        }}
      />
      {error && <p role="alert">{error}</p>}
      <p>{note}</p>
      {!!colors?.length && (
        <div className="panel">
          <div className="line">
            <h3>Palette</h3>
            <button
              className="btn"
              onClick={() =>
                copy(
                  ":root {\n" +
                    colors
                      .map((c, i) => `  --color-${i + 1}: ${c};`)
                      .join("\n") +
                    "\n}",
                )
              }
            >
              <Copy />
              CSS variables
            </button>
          </div>
          <div className="swatches">
            {colors.map((c) => (
              <button key={c} onClick={() => copy(c)}>
                <span style={{ backgroundColor: c }} />
                {c}
              </button>
            ))}
          </div>
        </div>
      )}
      {!!blocks.length && (
        <div className="line">
          <label className="search">
            <Search />
            <input
              type="search"
              placeholder="Filter results..."
              aria-label="Filter results"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
          {filtered.length} results
        </div>
      )}
      {filtered.slice(0, limit).map(([k, v], i) => (
        <div className="panel" key={i}>
          <div className="line">
            <h3>{k}</h3>
            <button className="btn" onClick={() => copy(v)}>
              <Copy />
              Copy
            </button>
          </div>
          <pre>{v}</pre>
        </div>
      ))}
      {filtered.length > limit && (
        <button className="btn" onClick={() => setLimit(limit + 50)}>
          Show more
        </button>
      )}
    </section>
  );
}
const example =
  ":root { --primary: #6855e9; --radius: 12px; }\nbody { background: #faf9ff; color: #262339; font: 16px Inter, sans-serif; }\nbutton { background: var(--primary); color: white; padding: 12px 20px; border-radius: var(--radius); }";
export function Visual(props: Props) {
  const [mode, setMode] = useState(0),
    [source, setSource] = useState(""),
    [report, setReport] = useState<Report | null>(null),
    [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null),
    result = useRef<HTMLDivElement>(null);
  function reset(text: string) {
    setSource(text);
    setError("");
    setReport(null);
  }
  function run(text: string) {
    reset(text);
    try {
      if (new Blob([text]).size > 1048576)
        throw Error("Choose a file up to 1 MiB.");
      if (!mode) {
        const { count, rules, blocks, colors } = identity(text);
        setReport({
          title: "Style inventory",
          blocks,
          colors,
          note: `${count} declarations across ${rules} rules. Values are browser-normalized, not computed. Imports and URL values are omitted.`,
        });
      } else {
        const data = JSON.parse(text);
        const warnings = analyze(data);
        const md = buildSpec(data);
        const colors: string[] = [];
        for (const kind of ["text", "surfaces", "borders"])
          for (const item of data.palette?.[kind] || []) {
            const c = cssColor(normalizeColor(item.value));
            if (c && !colors.includes(c)) colors.push(c);
          }
        const [note, ...chunks] = md.split(/^## /m);
        setReport({
          title: "Visual identity specification",
          note: warnings.join(" ") + note.replace(/^#.*\n/, "").trim(),
          colors: colors.slice(0, 24),
          blocks: chunks.map((c) => [
            c.split("\n")[0],
            c.slice(c.indexOf("\n")).trim(),
          ]),
        });
      }
      setTimeout(() => result.current?.scrollIntoView({ block: "start" }), 40);
    } catch (e) {
      setError(
        e instanceof SyntaxError || e instanceof TypeError
          ? "Choose a complete One API inspector JSON report."
          : (e as Error).message,
      );
    }
  }
  return (
    <>
      <section className="hero visual">
        <h1>Visual Identity</h1>
        <p>Extract colors, typography, spacing, and design tokens.</p>
      </section>
      <section className="panel editor">
        <div className="toggle formats">
          {["Stylesheet", "Page inspector"].map((k, i) => (
            <button
              key={k}
              className={mode === i ? "selected" : ""}
              onClick={() => {
                setMode(i);
                reset("");
              }}
            >
              {k}
            </button>
          ))}
        </div>
        {mode ? (
          <>
            <p>
              Download and review the inspector. On a page you own or have
              permission to inspect, run it in the browser developer console.
              Copy the resulting report here. Review it for sensitive
              information before exporting.
            </p>
            <a href="/inspector.js" download>
              <Download />
              Download inspector
            </a>
          </>
        ) : (
          <p>
            Paste a stylesheet or open a CSS file up to 1 MiB.{" "}
            <button className="link" onClick={() => reset(example)}>
              Try sample CSS
            </button>
          </p>
        )}
        <textarea
          aria-label={mode ? "Inspector JSON" : "CSS source"}
          placeholder={mode ? "Paste inspector JSON here..." : example}
          value={source}
          spellCheck={false}
          onChange={(e) => reset(e.target.value)}
        />
        <div className="line">
          <button className="primary" onClick={() => run(source)}>
            Analyze {mode ? "report" : "CSS"}
          </button>
          <button className="btn" onClick={() => file.current?.click()}>
            <FileUp />
            Open {mode ? "JSON" : "CSS"}
          </button>
        </div>
        <input
          type="file"
          hidden
          accept={mode ? ".json" : ".css"}
          ref={file}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            if (f.size > 1048576) return setError("Choose a file up to 1 MiB.");
            run(await f.text());
          }}
        />
        {error && <p role="alert">{error}</p>}
      </section>
      <div ref={result}>{report && <Reports {...props} report={report} />}</div>
    </>
  );
}
