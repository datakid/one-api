const providers = {
  github: [
    "GitHub",
    "github.com/torvalds/linux",
    "No login for public data. Private repositories require authorized access.",
    "Use a descriptive User-Agent. Unauthenticated requests generally share a 60 requests/hour per-IP limit. Respect secondary limits and avoid concurrent polling.",
    "https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api",
    (u, [owner, repo]) => {
      const ok =
        /^[a-z\d-]{1,39}$/i.test(owner || "") &&
        /^[\w.-]+$/.test(repo || "") &&
        !/^(features|orgs|users|topics|collections|settings|marketplace|sponsors|about|enterprise|site|codespaces|search|login|explore|security|apps|organizations)$/i.test(
          owner,
        );
      const base =
        "https://api.github.com/repos/" +
        (ok ? owner + "/" + repo.replace(/\.git$/, "") : "{owner}/{repo}");
      return [
        ["Repository metadata", base, "repos/repos#get-a-repository"],
        [
          "List issues and pull requests",
          base + "/issues?state=open&per_page=30",
          "issues/issues#list-repository-issues",
        ],
        [
          "List commits",
          base + "/commits?per_page=30",
          "commits/commits#list-commits",
        ],
        [
          "List releases",
          base + "/releases",
          "releases/releases#list-releases",
        ],
        [
          "Read the README",
          base + "/readme",
          "repos/contents#get-a-repository-readme",
        ],
      ].map(([n, path, d]) => [
        n,
        path,
        "https://docs.github.com/en/rest/" + d,
        "Accept: application/vnd.github+json\nUser-Agent: YourAppName",
      ]);
    },
  ],
  youtube: [
    "YouTube",
    "www.youtube.com/watch?v=M7lc1UVf-VE",
    "Public reads require a Google Cloud project with YouTube Data API v3 enabled and a restricted API key. No viewer login for these examples. User-authorized actions require OAuth.",
    "Use the API, not automated page scraping. Each request costs quota. Follow storage, attribution and refresh requirements. No artificial engagement.",
    "https://developers.google.com/youtube/terms/developer-policies",
    (u, [type, id]) => {
      const vid =
        (u.hostname.endsWith("youtu.be")
          ? type
          : type === "watch"
            ? u.searchParams.get("v")
            : ["shorts", "embed", "live"].includes(type)
              ? id
              : "") || "";
      const video = /^[\w-]{11}$/.test(vid) ? vid : "{videoId}",
        list = u.searchParams.get("list") || "",
        channel =
          type === "channel" && /^[\w-]+$/.test(id || "") ? id : "{channelId}";
      return [
        ["Video details", "videos", "part=snippet,statistics&id=" + video],
        [
          "Top-level comments, if enabled",
          "commentThreads",
          "part=snippet&videoId=" + video,
        ],
        [
          "Playlist items",
          "playlistItems",
          "part=snippet&playlistId=" +
            (/^[\w-]+$/.test(list) ? list : "{playlistId}"),
        ],
        [
          "Channel details",
          "channels",
          "part=snippet,statistics&id=" + channel,
        ],
      ].map(([n, t, q]) => [
        n,
        "https://www.googleapis.com/youtube/v3/" +
          t +
          "?" +
          q +
          "&key={API_KEY}",
        "https://developers.google.com/youtube/v3/docs/" + t + "/list",
      ]);
    },
  ],
  spotify: [
    "Spotify",
    "open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
    "A registered app and OAuth access token are required. Client Credentials can cover catalog reads without listener login. App mode and account eligibility restrict access.",
    "Check the Developer Policy and quota mode before automating. Respect Retry-After on 429. No stream manipulation or training AI models on Spotify content.",
    "https://developer.spotify.com/policy",
    (u, parts) => {
      if (parts[0]?.startsWith("intl-")) parts.shift();
      return ["track", "album", "artist"].map((t) => [
        "Get " + t,
        "https://api.spotify.com/v1/" +
          t +
          "s/" +
          (parts[0] === t && /^[a-z0-9]{22}$/i.test(parts[1] || "")
            ? parts[1]
            : "{" + t + "Id}"),
        "https://developer.spotify.com/documentation/web-api/reference/get-" +
          t,
        "Authorization: Bearer {ACCESS_TOKEN}",
      ]);
    },
  ],
  wiki: [
    "Wikipedia",
    "en.wikipedia.org/wiki/Architecture",
    "No login for public article reads. Editing and bot accounts have separate requirements.",
    "Identify your client with a descriptive User-Agent and real contact details. Cache responses, throttle requests and check the local wiki bot policy before edits.",
    "https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_API_Usage_Guidelines",
    (u, [dir, ...rest]) => {
      const title =
          dir === "wiki" && rest.length ? rest.join("/") : "{articleTitle}",
        host = u.hostname.replace(".m.wikipedia.org", ".wikipedia.org");
      return [
        [
          "Article introduction",
          "query&prop=extracts&exintro=1&explaintext=1&titles=" + title,
          "Extension:TextExtracts",
        ],
        [
          "Article categories",
          "query&prop=categories&titles=" + title,
          "API:Categories",
        ],
        [
          "Rendered article",
          "parse&prop=text&page=" + title,
          "API:Parsing_wikitext",
        ],
        ["Search articles", "query&list=search&srsearch={query}", "API:Search"],
      ].map(([n, q, d]) => [
        n,
        "https://" +
          (["wikipedia.org", "www.wikipedia.org"].includes(host)
            ? "en.wikipedia.org"
            : host) +
          "/w/api.php?format=json&formatversion=2&action=" +
          q,
        "https://www.mediawiki.org/wiki/" + d,
        "User-Agent: YourApp/1.0 ({contactEmail})",
      ]);
    },
  ],
  npm: [
    "npm",
    "www.npmjs.com/package/lodash",
    "Public package metadata is readable without login.",
    "Cache registry responses. Check npm terms and package licenses before reuse or redistribution.",
    "https://docs.npmjs.com/policies/terms",
    (u, [dir, name, next]) => {
      const pkg =
        dir === "package" && name
          ? name.startsWith("@") && next
            ? name + "%2F" + next
            : name
          : "{package}";
      return [
        ["Package metadata", ""],
        ["Latest version", "/latest"],
        ["Specific version", "/{version}"],
      ].map(([n, t]) => [
        n,
        "https://registry.npmjs.org/" + pkg + t,
        "https://github.com/npm/registry/blob/main/docs/REGISTRY-API.md",
      ]);
    },
  ],
  python: [
    "PyPI",
    "pypi.org/project/requests/",
    "Public project data requires no login.",
    "Use conditional requests with ETags and cache responses. Do not treat public visibility as a license to distribute package contents.",
    "https://docs.pypi.org/api/usage/",
    (u, [dir, name]) =>
      [
        ["Project metadata", ""],
        ["Release metadata", "/{version}"],
      ].map(([n, t]) => [
        n,
        "https://pypi.org/pypi/" +
          (dir === "project" && name ? name : "{project}") +
          t +
          "/json",
        "https://docs.pypi.org/api/json/",
      ]),
  ],
  books: [
    "Open Library",
    "openlibrary.org/works/OL45883W",
    "Public book and search data requires no login.",
    "For low-volume reads only. Keep to one request per second for unidentified clients, cache results and use data dumps for bulk downloads.",
    "https://openlibrary.org/developers/api",
    (u, [dir, id]) => {
      const work =
        dir === "works" && /^OL\d+W$/.test(id || "") ? id : "{workId}";
      return [
        ["Work metadata", "works/" + work + ".json", "books"],
        ["Work editions", "works/" + work + "/editions.json", "books"],
        ["Search books", "search.json?q={query}", "search"],
      ].map(([n, t, d]) => [
        n,
        "https://openlibrary.org/" + t,
        "https://openlibrary.org/dev/docs/api/" + d,
      ]);
    },
  ],
  stack: [
    "Stack Overflow",
    "stackoverflow.com/questions/11227809",
    "No login for these public reads. A registered app key can increase daily quota.",
    "Respect the response backoff field and quota_remaining. Do not repeat equivalent requests more than once a minute. Follow attribution rules.",
    "https://api.stackexchange.com/docs/throttle",
    (u, [dir, id]) => {
      const q =
        ["questions", "q"].includes(dir) && /^\d+$/.test(id || "")
          ? id
          : "{questionId}";
      return [
        ["Question details", "", "questions-by-ids"],
        ["Answers", "/answers", "answers-on-questions"],
        ["Comments", "/comments", "comments-on-questions"],
      ].map(([n, t, d]) => [
        n,
        "https://api.stackexchange.com/2.3/questions/" +
          q +
          t +
          "?site=stackoverflow",
        "https://api.stackexchange.com/docs/" + d,
      ]);
    },
  ],
};
function identify(u) {
  const host = u.hostname.replace(/^www\./, "");
  if (/^(?:[a-z-]+\.(?:m\.)?)?wikipedia\.org$/.test(host)) return "wiki";
  if (["m.youtube.com", "youtu.be"].includes(host)) return "youtube";
  if (host === "spotify.com") return "spotify";
  return Object.keys(providers).find(
    (key) => providers[key][1].split("/")[0].replace(/^www\./, "") === host,
  );
}
export { providers, identify };
const gitlabDocs = "https://docs.gitlab.com/api/projects/",
  figmaDocs = "https://developers.figma.com/docs/rest-api/file-endpoints/",
  hfDocs = "https://huggingface.co/docs/hub/api",
  appleDocs =
    "https://developer.apple.com/library/archive/documentation/AudioVideo/Conceptual/iTuneSearchAPI/LookupExamples.html";
providers.gitlab = [
  "GitLab",
  "gitlab.com/gitlab-org/gitlab",
  "Public projects allow anonymous reads.",
  "Check project visibility and respect rate limits.",
  gitlabDocs,
  (u) => {
    const slug = u.pathname
      .slice(1)
      .split("/-/")[0]
      .replace(/\/$|\.git$/, "");
    return [
      [
        "Project details",
        "https://gitlab.com/api/v4/projects/" +
          (/^[\w.-]+(\/[\w.-]+)+$/.test(slug)
            ? encodeURIComponent(slug)
            : "{projectId}") +
          "?license=true",
        gitlabDocs,
      ],
    ];
  },
];
providers.figma = [
  "Figma",
  "www.figma.com/design/{fileKey}/Project",
  "Use an authorized personal access token with file_content:read access.",
  "Only read files you are permitted to access. Check plan-specific limits.",
  figmaDocs,
  (u, [type, id]) => {
    const key =
      ["design", "file", "board", "slides"].includes(type) &&
      /^[a-zA-Z0-9]+$/.test(id || "")
        ? id
        : "{fileKey}";
    return [
      ["File document", "files/" + key],
      ["Selected nodes", "files/" + key + "/nodes?ids={nodeIds}"],
      ["Render images", "images/" + key + "?ids={nodeIds}&format=png"],
    ].map(([title, path]) => [
      title,
      "https://api.figma.com/v1/" + path,
      figmaDocs,
      "X-Figma-Token: {ACCESS_TOKEN}",
    ]);
  },
];
providers.hugging = [
  "Hugging Face",
  "huggingface.co/openai/whisper-large-v3",
  "Public metadata is available without a login.",
  "Private repositories require authorization. Follow Hub rate limits and model licenses.",
  hfDocs,
  (u, parts) => {
    const dataset = parts[0] === "datasets";
    if (dataset) parts.shift();
    const repo = parts.slice(0, 2).filter(Boolean).join("/");
    const id = /^[\w.-]+(\/[\w.-]+)?$/.test(repo) ? repo : "{repoId}";
    return [
      ["Model details", "models/" + (dataset ? "{modelId}" : id)],
      ["Dataset details", "datasets/" + (dataset ? id : "{datasetId}")],
      ["Find models", "models?search={query}&limit=20"],
    ].map(([title, path]) => [
      title,
      "https://huggingface.co/api/" + path,
      hfDocs,
    ]);
  },
];
providers.apple = [
  "App Store",
  "apps.apple.com/us/app/yelp/id284910350",
  "Public iTunes lookups do not require a key.",
  "Cache results and check Apple’s promotional content terms.",
  appleDocs,
  (u) => [
    [
      "App metadata",
      "https://itunes.apple.com/lookup?id=" +
        (u.pathname.match(/\/id(\d+)/)?.[1] || "{appId}") +
        "&country=" +
        (u.pathname.match(/^\/([a-z]{2})\//)?.[1] || "us"),
      appleDocs,
    ],
  ],
];
