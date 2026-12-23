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
const hnDocs = "https://github.com/HackerNews/API",
  algoliaDocs = "https://hn.algolia.com/api",
  devDocs = "https://developers.forem.com/api/v1",
  dockerDocs = "https://docs.docker.com/docker-hub/api/latest/",
  cratesDocs = "https://github.com/rust-lang/crates.io",
  rubyDocs = "https://guides.rubygems.org/rubygems-org-api/",
  packagistDocs = "https://packagist.org/apidoc",
  nugetDocs = "https://learn.microsoft.com/en-us/nuget/api/overview",
  mavenDocs = "https://central.sonatype.org/search/",
  brewDocs = "https://formulae.brew.sh/docs/api/",
  booksDocs = "https://developers.google.com/books",
  geckoDocs = "https://docs.coingecko.com/reference/introduction",
  fxDocs = "https://frankfurter.dev/docs",
  weatherDocs = "https://open-meteo.com/en/docs",
  countriesDocs = "https://restcountries.com",
  alexDocs = "https://docs.openalex.org",
  foodDocs = "https://openfoodfacts.github.io/openfoodfacts-server/api/",
  pokeDocs = "https://github.com/PokeAPI/pokeapi",
  politeAgent = "User-Agent: YourApp/1.0 ({contactEmail})";
providers.hn = [
  "Hacker News",
  "news.ycombinator.com/item?id=8863",
  "No login for public data.",
  "No published rate limit. Keep request volume low, cache responses and use the search API for bulk queries instead of scraping pages.",
  hnDocs,
  (u) => {
    const id = /^\d+$/.test(u.searchParams.get("id") || "")
      ? u.searchParams.get("id")
      : "{itemId}";
    return [
      ["Item details", "https://hacker-news.firebaseio.com/v0/item/" + id + ".json", hnDocs],
      ["Full comment thread", "https://hn.algolia.com/api/v1/items/" + id, algoliaDocs],
      ["Search stories", "https://hn.algolia.com/api/v1/search?query={query}&tags=story", algoliaDocs],
    ];
  },
];
providers.devto = [
  "DEV",
  "dev.to/ben",
  "Public reads require no login. Writing and private data need an API key.",
  "Cache responses and keep volume modest; API keys get separate, higher limits.",
  devDocs,
  (u, [user, slug]) => {
    const name = /^[a-z0-9_-]{1,30}$/i.test(user || "") ? user : "{username}",
      id = /^[\w-]+-([0-9a-f]+)$/.test(slug || "")
        ? (slug.match(/([0-9a-f]+)$/) || [])[1]
        : "{articleId}";
    return [
      ["Articles by author", "https://dev.to/api/articles?username=" + name + "&per_page=30", devDocs],
      ["Latest articles", "https://dev.to/api/articles?per_page=30", devDocs],
      ["Article by id", "https://dev.to/api/articles/" + id, devDocs],
    ];
  },
];
providers.docker = [
  "Docker Hub",
  "hub.docker.com/_/nginx",
  "Public repository metadata requires no login.",
  "Registry image pulls share tighter per-IP limits than metadata reads. Cache responses and follow the fair-use guidance.",
  dockerDocs,
  (u, [dir, a, b]) => {
    const ok = (s) => /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/i.test(s || ""),
      pair = dir === "r" ? [a, b] : dir === "_" ? ["library", a] : null,
      ns = pair && ok(pair[0]) ? pair[0] : "{namespace}",
      repo = pair && ok(pair[1]) ? pair[1] : "{repository}";
    return [
      ["Repository details", "https://hub.docker.com/v2/repositories/" + ns + "/" + repo + "/", dockerDocs],
      ["Image tags", "https://hub.docker.com/v2/repositories/" + ns + "/" + repo + "/tags?page_size=25", dockerDocs],
    ];
  },
];
providers.crates = [
  "crates.io",
  "crates.io/crates/serde",
  "Public metadata requires no login.",
  "Send a descriptive User-Agent with contact details, throttle requests and cache responses for a minute or longer.",
  cratesDocs,
  (u, [dir, name]) => {
    const crate = dir === "crates" && /^[a-z0-9_-]+$/i.test(name || "") ? name : "{crate}";
    return [
      ["Crate metadata", "https://crates.io/api/v1/crates/" + crate, cratesDocs, politeAgent],
      ["All versions", "https://crates.io/api/v1/crates/" + crate + "/versions", cratesDocs, politeAgent],
      ["Download counts", "https://crates.io/api/v1/crates/" + crate + "/downloads", cratesDocs, politeAgent],
    ];
  },
];
providers.rubygems = [
  "RubyGems",
  "rubygems.org/gems/rails",
  "Public metadata requires no login.",
  "Keep volume low, cache responses and prefer the bulk data dumps for heavy use.",
  rubyDocs,
  (u, [dir, name]) => {
    const gem = dir === "gems" && /^[a-z0-9_.-]+$/i.test(name || "") ? name : "{gem}";
    return [
      ["Gem metadata", "https://rubygems.org/api/v1/gems/" + gem + ".json", rubyDocs],
      ["All versions", "https://rubygems.org/api/v1/versions/" + gem + ".json", rubyDocs],
      ["Search gems", "https://rubygems.org/api/v1/search.json?query={query}", rubyDocs],
    ];
  },
];
providers.packagist = [
  "Packagist",
  "packagist.org/packages/symfony/console",
  "Public metadata requires no login.",
  "Metadata updates about every minute upstream; cache results instead of polling on each page load.",
  packagistDocs,
  (u, [dir, vendor, name]) => {
    const pkg =
      dir === "packages" &&
      /^[\w.-]+$/i.test(vendor || "") &&
      /^[\w.-]+$/i.test(name || "")
        ? vendor + "/" + name
        : "{vendor}/{package}";
    return [
      ["Package metadata", "https://repo.packagist.org/p2/" + pkg + ".json", packagistDocs],
      ["Dev branch metadata", "https://repo.packagist.org/p2/" + pkg + "~dev.json", packagistDocs],
    ];
  },
];
providers.nuget = [
  "NuGet",
  "nuget.org/packages/newtonsoft.json",
  "Public metadata requires no login.",
  "Cache search results and treat these endpoints as metadata services, not bulk data sources.",
  nugetDocs,
  (u, [dir, id]) => {
    const pkg = dir === "packages" && /^[\w.-]+$/i.test(id || "") ? id : "{packageId}";
    return [
      ["Search by package id", "https://azuresearch-usnc.nuget.org/query?q=PackageId:" + pkg + "&semVerLevel=2.0.0", nugetDocs],
      ["Search all packages", "https://azuresearch-usnc.nuget.org/query?q={query}&take=20", nugetDocs],
    ];
  },
];
providers.maven = [
  "Maven Central",
  "central.sonatype.com/artifact/com.google.guava/guava",
  "Public metadata requires no login.",
  "Cache results; the shared search service backs off under abusive volume.",
  mavenDocs,
  (u, [dir, group, name]) => {
    const g = dir === "artifact" && /^[\w.]+$/.test(group || "") ? group : "{group}",
      a = /^[\w.-]+$/.test(name || "") ? name : "{artifact}";
    return [
      ["Artifact versions", "https://search.maven.org/solrsearch/select?q=g:%22" + g + "%22+AND+a:%22" + a + "%22&rows=20&wt=json", mavenDocs],
    ];
  },
];
providers.homebrew = [
  "Homebrew",
  "formulae.brew.sh/formula/wget",
  "Public metadata requires no login.",
  "Cache responses; formula and cask JSON regenerate on each release.",
  brewDocs,
  (u, [kind, name]) => {
    const ok = /^[a-z0-9@+._-]+$/i.test(name || ""),
      formula = kind === "formula" && ok ? name : "{name}",
      cask = kind === "cask" && ok ? name : "{name}";
    return [
      ["Formula metadata", "https://formulae.brew.sh/api/formula/" + formula + ".json", brewDocs],
      ["Cask metadata", "https://formulae.brew.sh/api/cask/" + cask + ".json", brewDocs],
    ];
  },
];
providers.googlebooks = [
  "Google Books",
  "books.google.com/books?id=wrOQLV6xB-wC",
  "Public volume data works without a key at reduced quota; a free API key gives reliable access.",
  "Quota is enforced per project and IP. Cache results and respect book copyright in the responses.",
  booksDocs,
  (u) => {
    const id = /^[A-Za-z0-9_-]{8,24}$/.test(u.searchParams.get("id") || "")
      ? u.searchParams.get("id")
      : "{volumeId}";
    return [
      ["Volume details", "https://www.googleapis.com/books/v1/volumes/" + id, booksDocs],
      ["Search volumes", "https://www.googleapis.com/books/v1/volumes?q={query}", booksDocs],
      ["Find by ISBN", "https://www.googleapis.com/books/v1/volumes?q=isbn:{isbn}", booksDocs],
    ];
  },
];
providers.coingecko = [
  "CoinGecko",
  "www.coingecko.com/en/coins/bitcoin",
  "Public data works without a key at tight limits; a free Demo key is more reliable.",
  "Expect 429 responses without a key. Space out requests, cache aggressively and follow the attribution rules.",
  geckoDocs,
  (u, parts) => {
    if (parts[0]?.startsWith("intl-")) parts.shift();
    const id =
      parts[0] === "coins" && /^[a-z0-9-]+$/.test(parts[1] || "")
        ? parts[1]
        : "{coinId}";
    return [
      ["Coin data", "https://api.coingecko.com/api/v3/coins/" + id + "?localization=false&tickers=false&market_data=true", geckoDocs],
      ["Market chart", "https://api.coingecko.com/api/v3/coins/" + id + "/market_chart?vs_currency=usd&days=7", geckoDocs],
      ["Search coins", "https://api.coingecko.com/api/v3/search?query={query}", geckoDocs],
    ];
  },
];
providers.frankfurter = [
  "Frankfurter",
  "frankfurter.dev",
  "No key or login required.",
  "Rates are ECB reference rates published on business days; cache them instead of polling.",
  fxDocs,
  () => [
    ["Latest rates", "https://api.frankfurter.dev/v1/latest?base=EUR", fxDocs],
    ["Historical rates", "https://api.frankfurter.dev/v1/{YYYY-MM-DD}?base=EUR&symbols={currency}", fxDocs],
    ["Convert an amount", "https://api.frankfurter.dev/v1/latest?amount={amount}&from={fromCurrency}&to={toCurrency}", fxDocs],
  ],
];
providers.openmeteo = [
  "Open-Meteo",
  "open-meteo.com/en/docs?latitude=52.52&longitude=13.41",
  "No key required for non-commercial use.",
  "Free non-commercial use shares a daily per-IP quota, so shared IPs can see 429s. Cache responses; hourly data refreshes on the hour.",
  weatherDocs,
  (u) => {
    const num = (s) => (/^-?\d{1,3}(\.\d+)?$/.test(s || "") ? s : null),
      lat = num(u.searchParams.get("latitude")) || "{latitude}",
      lon = num(u.searchParams.get("longitude")) || "{longitude}";
    return [
      ["Weather forecast", "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon + "&current=temperature_2m,wind_speed_10m&hourly=temperature_2m", weatherDocs],
      ["Find coordinates", "https://geocoding-api.open-meteo.com/v1/search?name={city}&count=10", weatherDocs],
    ];
  },
];
providers.restcountries = [
  "REST Countries",
  "restcountries.com",
  "No key or login required.",
  "Cache responses; the dataset changes rarely, so poll sparingly.",
  countriesDocs,
  () => [
    ["Find by name", "https://restcountries.com/v3.1/name/{country}", countriesDocs],
    ["Find by code", "https://restcountries.com/v3.1/alpha/{code}", countriesDocs],
    ["List a region", "https://restcountries.com/v3.1/region/{region}?fields=name,capital,region,population", countriesDocs],
  ],
];
providers.openalex = [
  "OpenAlex",
  "openalex.org/works/W2741809807",
  "No key required. Adding your email as mailto= places requests in the faster polite pool.",
  "Stay under 10 requests per second and 100,000 per day, cache results and respect the reset headers.",
  alexDocs,
  (u, [kind, id]) => {
    const entity =
      ["works", "authors", "institutions", "sources"].includes(kind) &&
      /^[A-Z]\d+$/.test(id || "")
        ? kind + "/" + id
        : "works/{openalexId}";
    return [
      ["Entity details", "https://api.openalex.org/" + entity + "?mailto={contactEmail}", alexDocs],
      ["Search works", "https://api.openalex.org/works?search={query}&mailto={contactEmail}", alexDocs],
    ];
  },
];
providers.foodfacts = [
  "Open Food Facts",
  "world.openfoodfacts.org/product/3017620422003/nutella-ferrero",
  "No login for public product data.",
  "Reuse under the ODbL license with attribution. Cache responses and use the official data dumps for bulk needs.",
  foodDocs,
  (u, [dir, barcode]) => {
    const code = dir === "product" && /^\d{6,18}$/.test(barcode || "") ? barcode : "{barcode}";
    return [
      ["Product by barcode", "https://world.openfoodfacts.org/api/v2/product/" + code + ".json?fields=product_name,brands,nutriments", foodDocs],
      ["Search products", "https://world.openfoodfacts.org/api/v2/search?brands_tags={brand}&page_size=20", foodDocs],
    ];
  },
];
providers.pokeapi = [
  "PokéAPI",
  "pokeapi.co",
  "No key or login required.",
  "Cache responses aggressively; the dataset changes rarely and official mirrors exist for heavy use.",
  pokeDocs,
  () => [
    ["Pokémon by name", "https://pokeapi.co/api/v2/pokemon/{name}", pokeDocs],
    ["Species by name", "https://pokeapi.co/api/v2/pokemon-species/{name}", pokeDocs],
  ],
];
