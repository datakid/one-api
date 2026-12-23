#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { parse } from "yaml";
import { contractMarkdown, diffContracts } from "../src/core/contract.mjs";
import { postmanCollection, typescriptClient } from "../src/core/export.mjs";

const usage = `Usage:
  one-api diff <old-spec> <new-spec> [--format text|markdown|json] [--fail-on breaking|review|none]
  one-api client <spec>
  one-api postman <spec>

Exit codes: 0 passed, 1 contract check failed, 2 invalid input`;

async function load(path) {
  if (!path) throw Error(usage);
  const raw = await readFile(path, "utf8");
  try {
    return JSON.parse(raw);
  } catch {
    return parse(raw, { maxAliasCount: 20 });
  }
}

function formatText(result) {
  const { counts, findings } = result;
  const lines = findings.map(
    (item) =>
      `${item.level.toUpperCase().padEnd(8)}  ${item.operation}  ${item.where}: ${item.message}`,
  );
  lines.push(
    `${counts.breaking} breaking, ${counts.review} to review, ${counts.safe} safe. Suggested bump: ${result.bump}.`,
  );
  if (result.versionWarning) lines.push(result.versionWarning);
  if (result.unresolved)
    lines.push(`${result.unresolved} unresolved references were not checked.`);
  return lines.join("\n");
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      format: { type: "string", default: "text" },
      "fail-on": { type: "string", default: "breaking" },
      help: { type: "boolean", short: "h", default: false },
    },
  });
  if (values.help) return console.log(usage);
  const [command, first, second] = positionals;
  if (command === "client")
    return process.stdout.write(typescriptClient(await load(first)));
  if (command === "postman")
    return console.log(
      JSON.stringify(postmanCollection(await load(first)), null, 2),
    );
  const failOn = values["fail-on"];
  if (
    command !== "diff" ||
    !["text", "markdown", "json"].includes(values.format) ||
    !["breaking", "review", "none"].includes(failOn)
  )
    throw Error(usage);
  const result = diffContracts(await load(first), await load(second));
  console.log(
    values.format === "json"
      ? JSON.stringify(result, null, 2)
      : values.format === "markdown"
        ? contractMarkdown(result)
        : formatText(result),
  );
  const { breaking, review } = result.counts;
  if (
    (failOn !== "none" && breaking) ||
    (failOn === "review" && review)
  )
    process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 2;
});
