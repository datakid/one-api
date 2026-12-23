import { useState } from "react";
import { Copy, Play } from "lucide-react";
import { inferType } from "@/core/infer.mjs";
import type { Operation } from "@/core/requests";

type Result = {
  ok: boolean;
  summary: string;
  body: string;
  types: string;
};
export const secretFields = ["{API_KEY}", "{ACCESS_TOKEN}"];
export const placeholders = (text: string) =>
  text.match(/\{[\w-]+\}/g) || [];

export function Runner({
  op,
  secret,
  copy,
}: {
  op: Operation;
  secret: string;
  copy: (s: string) => void;
}) {
  const [result, setResult] = useState<Result | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [types, setTypes] = useState(false);
  const [title, url, , headers = ""] = op;
  const lines = headers
    .split("\n")
    .filter((line) => line && !/^user-agent:/i.test(line));
  const missing = [
    ...new Set(placeholders([url, ...lines].join("\n"))),
  ].filter((key) => !(secret && secretFields.includes(key)));

  async function run() {
    setBusy(true);
    setError("");
    setResult(null);
    const fill = (text: string, encode: boolean) =>
      secretFields.reduce(
        (value, key) =>
          value.replaceAll(key, () =>
            encode ? encodeURIComponent(secret) : secret,
          ),
        text,
      );
    const start = performance.now();
    try {
      const response = await fetch(fill(url, true), {
        headers: Object.fromEntries(
          lines.map((line) => {
            const at = line.indexOf(": ");
            return [line.slice(0, at), fill(line.slice(at + 2), false)];
          }),
        ),
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(20000),
      });
      const text = await response.text();
      const elapsed = Math.round(performance.now() - start);
      let body = text,
        inferred = "";
      try {
        const data = JSON.parse(text);
        body = JSON.stringify(data, null, 2);
        inferred = inferType(
          data,
          title
            .normalize("NFD")
            .replace(/\p{M}/gu, "")
            .replace(/[^a-z0-9]+(.)?/gi, (_, c) => (c || "").toUpperCase()) +
            "Response",
        );
      } catch {}
      const remaining = response.headers.get("x-ratelimit-remaining");
      setTypes(false);
      setResult({
        ok: response.ok,
        body,
        types: response.ok ? inferred : "",
        summary: [
          response.status + " " + response.statusText,
          elapsed + " ms",
          (new Blob([text]).size / 1024).toFixed(1) + " KB",
          remaining && remaining + " requests left",
        ]
          .filter(Boolean)
          .join(" · "),
      });
    } catch (e) {
      setError(
        (e as Error).name === "TimeoutError"
          ? "No response after 20 seconds."
          : "The browser could not read this response. The provider may not allow browser requests (CORS), or the network failed. Run the cURL snippet instead.",
      );
    } finally {
      setBusy(false);
    }
  }
  const output = result ? (types ? result.types : result.body) : "";
  return (
    <div className="runner">
      <div className="line">
        <button
          className="btn"
          disabled={busy || missing.length > 0}
          onClick={run}
        >
          <Play />
          {busy ? "Sending..." : "Send request"}
        </button>
        {missing.length > 0 && (
          <span>Fill in {missing.join(", ")} to send this request.</span>
        )}
        {result && (
          <>
            <span
              role="status"
              className={"level " + (result.ok ? "safe" : "breaking")}
            >
              {result.summary}
            </span>
            {result.types && (
              <div className="toggle">
                {["Response", "TypeScript"].map((label, i) => (
                  <button
                    key={label}
                    className={"wide " + (types === !!i ? "selected" : "")}
                    aria-pressed={types === !!i}
                    onClick={() => setTypes(!!i)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            <button className="btn" onClick={() => copy(output)}>
              <Copy />
              Copy {types ? "types" : "response"}
            </button>
          </>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {result && (
        <pre className="response" tabIndex={0}>
          {output.slice(0, 200000) || "Empty response"}
          {output.length > 200000 && "\n\nPreview shortened. Copy for the rest."}
        </pre>
      )}
    </div>
  );
}
