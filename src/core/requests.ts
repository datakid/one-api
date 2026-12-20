import { providers, identify } from "./catalog";
export type Operation = [string, string, string, string?];
type Provider = [
  string,
  string,
  string,
  string,
  string,
  (url: URL, parts: string[]) => Operation[],
];
export const catalog = providers as unknown as Record<string, Provider>;
export function match(input: string) {
  let u: URL;
  try {
    u = new URL(input.includes("://") ? input : "https://" + input);
    if (
      !["https:", "http:"].includes(u.protocol) ||
      u.username ||
      u.password ||
      u.port ||
      !u.hostname.includes(".") ||
      input.includes("\\")
    )
      throw Error();
  } catch {
    throw Error("Enter a website URL without credentials or custom ports.");
  }
  const key = identify(u);
  if (!key)
    throw Error(
      `${u.hostname} isn’t in the catalog yet. Try a provider below or import its OpenAPI file.`,
    );
  const [name, , auth, rules, policy, build] = catalog[key];
  const ops = build(
    u,
    u.pathname
      .split("/")
      .slice(1)
      .map((s) => encodeURIComponent(decode(s)).replace(/^%40/, "@")),
  );
  return { name, key, auth, rules, policy, ops };
}
function decode(s: string) {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
export function snippet([, url, , headers]: Operation, lang: string) {
  const quote = (s: string) => "'" + s.replaceAll("'", "'\\''") + "'";
  const lines = headers?.split("\n") || [];
  const obj = Object.fromEntries(
    lines.map((l) => [l.split(": ")[0], l.slice(l.indexOf(": ") + 2)]),
  );
  const h = JSON.stringify(obj, null, 2),
    u = JSON.stringify(url);
  switch (lang) {
    case "cURL":
      return (
        "curl --globoff " +
        quote(url) +
        lines.map((l) => " \\\n  -H " + quote(l)).join("")
      );
    case "JavaScript":
      return `const response = await fetch(${u}${headers ? ", { headers: " + h + " }" : ""});\nif (!response.ok) throw new Error(response.statusText);\nconsole.log(await response.json());`;
    case "Python":
      return `import requests\n\nresponse = requests.get(${u},${headers ? " headers=" + h + "," : ""} timeout=30)\nresponse.raise_for_status()\nprint(response.json())`;
    default:
      return "GET " + url + (headers ? "\n" + headers : "");
  }
}
