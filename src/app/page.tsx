"use client";
import { useEffect, useRef, useState } from "react";
import {
  Apple,
  ArrowRight,
  Banknote,
  Bookmark,
  BookOpen,
  Check,
  ChevronLeft,
  CircleHelp,
  CloudSun,
  CodeXml,
  Coins,
  Copy,
  Download,
  ExternalLink,
  FileUp,
  Gamepad2,
  GitCompare,
  Globe,
  GraduationCap,
  KeyRound,
  LayoutGrid,
  Library,
  Link2,
  List,
  LockKeyholeOpen,
  Moon,
  Palette,
  Search,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import {
  SiGithub,
  SiYoutube,
  SiSpotify,
  SiWikipedia,
  SiNpm,
  SiPypi,
  SiStackoverflow,
  SiGitlab,
  SiFigma,
  SiHuggingface,
  SiAppstore,
  SiYcombinator,
  SiDevdotto,
  SiDocker,
  SiRust,
  SiRubygems,
  SiPackagist,
  SiNuget,
  SiApachemaven,
  SiHomebrew,
} from "react-icons/si";
import { catalog, match, Operation, snippet } from "@/core/requests";
import { Reports, importSpec, Report, Visual } from "./reports";
import { Contracts } from "./contracts";
import { saveFile } from "./files";
import { placeholders, Runner, secretFields } from "./runner";
const brands = [
  SiGithub,
  SiYoutube,
  SiSpotify,
  SiWikipedia,
  SiNpm,
  SiPypi,
  BookOpen,
  SiStackoverflow,
  SiGitlab,
  SiFigma,
  SiHuggingface,
  SiAppstore,
  SiYcombinator,
  SiDevdotto,
  SiDocker,
  SiRust,
  SiRubygems,
  SiPackagist,
  SiNuget,
  SiApachemaven,
  SiHomebrew,
  Library,
  Coins,
  Banknote,
  CloudSun,
  Globe,
  GraduationCap,
  Apple,
  Gamepad2,
];
const colors = [
  "var(--ink)",
  "#ff0033",
  "#1cc761",
  "var(--ink)",
  "#d73134",
  "#3879ad",
  "#8662bf",
  "#f48024",
  "#ef592d",
  "#9862ef",
  "#ffb500",
  "#208afb",
  "#ff6600",
  "#3b49df",
  "#1d63ed",
  "#f4661b",
  "#e9573f",
  "#f28d1a",
  "#004880",
  "#c12a2c",
  "#f9b44c",
  "#4285f4",
  "#8dc63f",
  "#0f766e",
  "#0ea5e9",
  "var(--ink)",
  "#a1121c",
  "#00a54f",
  "#e3350d",
];
const desc = [
  "Repositories, issues, and commits",
  "Videos, channels, and playlists",
  "Tracks, artists, and albums",
  "Articles, categories, and search",
  "Packages and version metadata",
  "Python packages and releases",
  "Books, editions, and search",
  "Questions, answers, and comments",
  "Projects and license metadata",
  "Files, nodes, and rendered images",
  "Models, datasets, and search",
  "App details and store metadata",
  "Stories, comments, and search",
  "Articles, tags, and authors",
  "Image repositories and tags",
  "Rust crate metadata and versions",
  "Ruby gem metadata and versions",
  "PHP package metadata and versions",
  ".NET package search and metadata",
  "Java artifact search and versions",
  "Formula and cask metadata",
  "Books, volumes, and search",
  "Coin prices, markets, and charts",
  "ECB reference exchange rates",
  "Weather forecasts by coordinates",
  "Country profiles and regions",
  "Scholarly works and authors",
  "Food products and nutrition",
  "Pokémon species and game data",
];
const cards = Object.entries(catalog).map(([key, [name, sample]], i) => ({
  key,
  name,
  sample,
  Logo: brands[i],
  color: colors[i],
  description: desc[i],
  domain: sample.split("/")[0].replace(/^(www|en|open)\./, ""),
  auth:
    (
      {
        youtube: "API key",
        spotify: "OAuth",
        figma: "Token",
        googlebooks: "Optional key",
        coingecko: "Optional key",
      } as Record<string, string>
    )[key] || "No auth",
  count: match(sample).ops.length,
}));
const tabs = ["Explorer", "Visual Identity", "Saved", "Contracts"];
const hashes = ["", "#visual", "#saved", "#contracts"];
const navigation = [
  { id: 0, Icon: CodeXml },
  { id: 3, Icon: GitCompare },
  { id: 1, Icon: Palette },
  { id: 2, Icon: Bookmark },
];
export default function Home() {
  const [tab, setTab] = useState(0),
    [dark, setDark] = useState(false),
    [saved, setSaved] = useState<string[]>([]),
    [list, setList] = useState(false),
    [query, setQuery] = useState(""),
    [url, setUrl] = useState(""),
    [error, setError] = useState(""),
    [data, setData] = useState<ReturnType<typeof match> | null>(null),
    [report, setReport] = useState<Report | null>(null),
    [message, say] = useState("");
  const input = useRef<HTMLInputElement>(null),
    file = useRef<HTMLInputElement>(null),
    help = useRef<HTMLDialogElement>(null),
    timer = useRef(0);
  function notify(s: string) {
    say(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => say(""), 2200);
  }
  async function copy(s: string) {
    try {
      await navigator.clipboard.writeText(s);
      notify("Copied to clipboard");
    } catch {
      window.prompt("Copy this text", s);
    }
  }
  function go(n: number) {
    setTab(n);
    setData(null);
    setReport(null);
    setError("");
    setQuery("");
    window.scrollTo(0, 0);
  }
  function navigate(n: number) {
    history.pushState(null, "", location.pathname + hashes[n]);
    go(n);
  }
  useEffect(() => {
    const hash = () => go(Math.max(0, hashes.indexOf(location.hash)));
    hash();
    try {
      setDark(localStorage.theme === "dark");
      setSaved(
        cards
          .filter((c) =>
            JSON.parse(localStorage.providers || "[]").includes(c.key),
          )
          .map((c) => c.key),
      );
    } catch {}
    function key(e: KeyboardEvent) {
      if (help.current?.open) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        navigate(0);
        setTimeout(() => input.current?.focus(), 0);
      }
    }
    window.addEventListener("popstate", hash);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("popstate", hash);
      window.removeEventListener("keydown", key);
    };
  }, []);
  function bookmark(key: string, name: string) {
    const on = saved.includes(key);
    return (
      <button
        className={"icon mark " + (on ? "on" : "")}
        title={(on ? "Remove " : "Save ") + name}
        aria-pressed={on}
        onClick={() => {
          const next = on ? saved.filter((x) => x !== key) : [...saved, key];
          setSaved(next);
          try {
            localStorage.providers = JSON.stringify(next);
            notify(on ? "Removed from saved" : name + " saved");
          } catch {
            notify("Updated for this tab only");
          }
        }}
      >
        <Bookmark fill={on ? "currentColor" : "none"} />
      </button>
    );
  }
  function explore(raw: string) {
    try {
      const result = match(raw.trim());
      setData(result);
      setUrl(raw);
      setReport(null);
      setError("");
      window.scrollTo(0, 0);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const filtered = cards.filter(
    (c) =>
      (tab !== 2 || saved.includes(c.key)) &&
      [c.name, c.domain, c.description, c.auth]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  const props = { copy, notify };
  return (
    <div className={"app " + (dark ? "dark" : "")}>
      <header>
        <div className="wrap head">
          <button className="brand" onClick={() => navigate(0)}>
            <svg
              width="36"
              height="36"
              viewBox="0 0 36 36"
              fill="none"
              aria-hidden
            >
              <g
                transform="rotate(33 18 18)"
                strokeWidth="5.2"
                strokeLinecap="round"
              >
                <path stroke="#a193ff" d="M6 15v11" />
                <path stroke="#7662f7" d="M14 7v22" />
                <path stroke="#5641e8" d="M22 7v22" />
                <path stroke="#3624ab" d="M30 10v11" />
              </g>
            </svg>
            One API
          </button>
          <nav>
            {navigation.map(({ id, Icon }) => (
              <button
                className={id === tab ? "active" : ""}
                aria-current={id === tab ? "page" : undefined}
                key={id}
                onClick={() => navigate(id)}
              >
                <Icon />
                {tabs[id]}
              </button>
            ))}
          </nav>
          <div className="utilities">
            <button className="local" onClick={() => help.current?.showModal()}>
              <ShieldCheck />
              Local first
            </button>
            <button
              className="icon"
              title="Help & privacy"
              onClick={() => help.current?.showModal()}
            >
              <CircleHelp />
            </button>
            <button
              className="icon"
              title={dark ? "Light mode" : "Dark mode"}
              onClick={() => {
                setDark(!dark);
                try {
                  localStorage.theme = dark ? "light" : "dark";
                } catch {}
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {tab === 1 ? (
          <Visual {...props} />
        ) : tab === 3 ? (
          <Contracts copy={copy} />
        ) : (
          <>
            {tab === 0 && !report && (
              <section className={"hero " + (data ? "short" : "")}>
                {!data && (
                  <>
                    <h1>API Explorer</h1>
                    <p>Turn a website URL into API requests you can run.</p>
                  </>
                )}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    explore(url);
                  }}
                >
                  <Link2 />
                  <input
                    type="text"
                    ref={input}
                    aria-label="Website URL"
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value);
                      setError("");
                    }}
                    placeholder="Paste a website URL..."
                    spellCheck={false}
                    autoComplete="off"
                  />
                  {url ? (
                    <button
                      type="button"
                      className="icon"
                      title="Clear URL"
                      onClick={() => {
                        setUrl("");
                        setError("");
                        setData(null);
                        input.current?.focus();
                      }}
                    >
                      <X />
                    </button>
                  ) : (
                    <kbd>⌘ K</kbd>
                  )}
                  <button className="primary">
                    Explore <ArrowRight />
                  </button>
                </form>
                {!data && (
                  <div className="import">
                    <button onClick={() => file.current?.click()}>
                      <FileUp />
                      Import OpenAPI
                    </button>
                    <span>JSON or YAML</span>
                  </div>
                )}
              </section>
            )}
            <input
              hidden
              ref={file}
              type="file"
              accept=".json,.yml,.yaml"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                try {
                  setReport(await importSpec(f));
                  setError("");
                } catch (e) {
                  setError((e as Error).message);
                }
              }}
            />
            {error && <p role="alert">{error}</p>}
            {data || report ? (
              <>
                <button
                  className="back"
                  onClick={() => {
                    setData(null);
                    setReport(null);
                    setError("");
                  }}
                >
                  <ChevronLeft />
                  Back to {tab === 2 ? "saved" : "catalog"}
                </button>
                {data ? (
                  <Requests
                    key={JSON.stringify(data.ops)}
                    data={data}
                    copy={copy}
                    mark={bookmark(data.key, data.name)}
                  />
                ) : (
                  report && <Reports {...props} report={report} />
                )}
              </>
            ) : (
              <>
                <section className="toolbar">
                  <h2>
                    {tab === 2 ? "Saved providers" : "Provider catalog"}{" "}
                    <small>{filtered.length}</small>
                  </h2>
                  <label className="search">
                    <Search />
                    <input
                      type="search"
                      value={query}
                      placeholder="Search providers..."
                      aria-label="Search providers"
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  <div className="toggle">
                    {[LayoutGrid, List].map((Icon, i) => (
                      <button
                        key={i}
                        title={i ? "List view" : "Grid view"}
                        className={list === !!i ? "selected" : ""}
                        onClick={() => setList(!!i)}
                      >
                        <Icon />
                      </button>
                    ))}
                  </div>
                </section>
                <div className={"cards " + (list ? "rows" : "")}>
                  {filtered.map(
                    ({
                      key,
                      name,
                      Logo,
                      sample,
                      description,
                      auth,
                      color,
                      count,
                      domain,
                    }) => (
                      <article className="card" key={key}>
                        <button
                          className="open"
                          onClick={() => explore("https://" + sample)}
                        >
                          <span className="brandrow">
                            <Logo color={color} className={"logo " + key} />
                            <span>
                              <strong>{name}</strong>
                              <span className="domain">{domain}</span>
                            </span>
                          </span>
                          <span className="desc">{description}</span>
                          <span className="meta">
                            <CodeXml />
                            {count} endpoint{count !== 1 ? "s" : ""}
                            <span
                              className={
                                auth === "No auth" ? "auth free" : "auth"
                              }
                            >
                              {auth === "No auth" ? (
                                <LockKeyholeOpen />
                              ) : (
                                <KeyRound />
                              )}
                              {auth}
                            </span>
                          </span>
                        </button>
                        {bookmark(key, name)}
                      </article>
                    ),
                  )}
                </div>
                {!filtered.length && (
                  <div className="panel empty">
                    {query ? (
                      <>
                        No matching providers.
                        <button onClick={() => setQuery("")}>
                          Clear search
                        </button>
                      </>
                    ) : (
                      <>
                        Use the bookmark on a provider to save it here.
                        <button onClick={() => navigate(0)}>
                          Browse catalog
                        </button>
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </main>
      <dialog ref={help}>
        <div className="line">
          <h2>About One API</h2>
          <button
            className="icon"
            title="Close help"
            onClick={() => help.current?.close()}
          >
            <X />
          </button>
        </div>
        <h3>Explore a URL</h3>
        <p>
          Press Ctrl or ⌘ + K to focus the URL field. Choose a provider to load
          its example. Send request calls the provider directly from your
          browser. Some providers block browser requests, so use the snippet for
          those.
        </p>
        <h3>Import & check</h3>
        <p>
          Import a Swagger 2.0 or OpenAPI 3.x JSON or YAML file up to 5 MiB to
          export a TypeScript client or Postman collection. Contracts compares
          two versions and flags breaking changes. External references are not
          loaded.
        </p>
        <h3>Local first</h3>
        <p>
          Files and visual reports stay in this tab. Nothing is sent until you
          press Send request, and then only to that provider. API keys stay in
          memory and are never added to snippets. Only saved provider names and
          your theme persist in browser storage.
        </p>
        <a
          href="https://github.com/datakid/one-api"
          target="_blank"
          rel="noreferrer"
        >
          Original One API project <ExternalLink />
        </a>
      </dialog>
      {message && (
        <div role="status" className="toast">
          <Check />
          {message}
        </div>
      )}
    </div>
  );
}
function Requests({
  data,
  mark,
  copy,
}: {
  data: ReturnType<typeof match>;
  mark: React.ReactNode;
  copy: (s: string) => void;
}) {
  const [lang, setLang] = useState("cURL"),
    [params, setParams] = useState<Record<string, string>>({}),
    [secret, setSecret] = useState("");
  const { name, auth, rules, policy, ops } = data;
  const fields = [
    ...new Set(ops.flatMap((o) => placeholders(o[1] + "\n" + (o[3] || "")))),
  ];
  const publicFields = fields.filter((k) => !secretFields.includes(k));
  const secretField = fields.find((k) => secretFields.includes(k));
  function fill(op: Operation): Operation {
    return [
      op[0],
      op[1].replace(/\{[\w-]+\}/g, (k) =>
        params[k] ? encodeURIComponent(params[k]) : k,
      ),
      op[2],
      op[3]?.replace(/\{[\w-]+\}/g, (k) => params[k] || k),
    ];
  }
  function format(op: Operation) {
    return snippet(fill(op), lang);
  }
  const text = [
    name,
    auth,
    rules,
    policy,
    ...ops.map((o) => o[0] + "\n" + format(o) + "\n" + o[2]),
  ].join("\n\n");
  return (
    <>
      <div className="line">
        <h2>
          {name} API {mark}
        </h2>
        <button className="btn" onClick={() => copy(text)}>
          <Copy />
          Copy all
        </button>
        <button className="btn" onClick={() => saveFile(text, name + ".txt")}>
          <Download />
          Export
        </button>
      </div>
      <div className="panel">
        <p>
          {auth} {rules}{" "}
          <a target="_blank" rel="noreferrer" href={policy}>
            Provider guidance ↗
          </a>
        </p>
        <p>
          IDs are inferred, not verified. Fill in the placeholders below to
          complete the snippets and send requests.
        </p>
        {secretField && (
          <div className="line">
            <input
              className="search"
              type="password"
              autoComplete="off"
              aria-label={secretField}
              placeholder={secretField}
              value={secret}
              onChange={(e) => setSecret(e.target.value.trim())}
            />
            <span>Used only when you send. Never added to snippets.</span>
          </div>
        )}
        {!!publicFields.length && (
          <div className="line">
            {publicFields.map((k) => (
              <input
                key={k}
                className="search"
                aria-label={k}
                placeholder={k}
                value={params[k] || ""}
                onChange={(e) => setParams({ ...params, [k]: e.target.value })}
              />
            ))}
          </div>
        )}
      </div>
      <div className="toggle formats">
        {["HTTP", "cURL", "JavaScript", "Python"].map((l) => (
          <button
            key={l}
            onClick={() => setLang(l)}
            className={lang === l ? "selected" : ""}
          >
            {l}
          </button>
        ))}
      </div>
      {ops.map((op) => (
        <div className="panel" key={op[0]}>
          <div className="line">
            <h3>{op[0]}</h3>
            <a href={op[2]} target="_blank" rel="noreferrer">
              Docs <ExternalLink />
            </a>
            <button className="btn" onClick={() => copy(format(op))}>
              <Copy />
              Copy
            </button>
          </div>
          <pre>{format(op)}</pre>
          <Runner
            key={fill(op).join("\n")}
            op={fill(op)}
            secret={secret}
            copy={copy}
          />
        </div>
      ))}
    </>
  );
}
