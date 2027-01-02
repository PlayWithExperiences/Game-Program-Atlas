/* Game Program Atlas — shared ZH/EN language & theme runtime.
 * Default language is Chinese ("zh") when unset so all default URLs and existing
 * checks retain identical Chinese behavior. Supports ?lang=en / ?lang=zh query
 * parameters, localStorage persistence ("gpa-lang"), internal-link propagation,
 * and consistent dark/light theme toggling across all four public pages.
 */
(function () {
  const LANG_STORAGE_KEY = "gpa-lang";
  const THEME_STORAGE_KEY = "gpa-theme";
  const INTERNAL_PAGES = new Set([
    "index.html",
    "ecosystem.html",
    "calendar.html",
    "data-sources.html",
  ]);

  const ORG_NAMES_EN = {
    "中国传媒大学": "Communication University of China",
    "中国传媒大学动画与数字艺术学院": "School of Animation and Digital Arts, Communication University of China",
    "中国美术学院": "China Academy of Art",
    "中国美术学院动画与游戏学院": "School of Animation and Games, China Academy of Art",
    "北京大学": "Peking University",
    "北京大学艺术学院": "School of Arts, Peking University",
    "华东师范大学": "East China Normal University",
    "四川美术学院": "Sichuan Fine Arts Institute",
    "清华大学深圳国际研究生院": "Tsinghua Shenzhen International Graduate School",
    "游戏设计系": "Department of Game Design",
  };

  const PROGRAM_NAMES_EN = {
    "Lunghwa University of Science and Technology — 多媒體與遊戲發展科學系碩士班 Multimedia and Game Science Master Program":
      "Lunghwa University of Science and Technology — Master Program in Multimedia and Game Science",
    "清华大学设计学博士（信息艺术设计研究）":
      "Tsinghua University — PhD in Design (Information Art and Design Research)",
    "中国传媒大学美术与书法（数字艺术创作）专业学位博士":
      "Communication University of China — Professional Doctorate in Fine Arts & Calligraphy (Digital Art Creation)",
    "中国传媒大学设计学硕士（游戏设计研究）":
      "Communication University of China — Master of Design (Game Design Research)",
    "中国传媒大学设计学博士":
      "Communication University of China — PhD in Design",
    "中国美术学院戏剧与影视专业型博士（游戏艺术创作）":
      "China Academy of Art — Professional Doctorate in Drama & Film (Game Art Creation)",
    "中国美术学院戏剧与影视硕士（游戏与交互艺术）":
      "China Academy of Art — Master of Drama & Film (Games and Interactive Art)",
    "北京大学艺术学院博士":
      "Peking University — PhD, School of Arts",
    "北京大学计算机科学与技术博士":
      "Peking University — PhD in Computer Science and Technology",
    "华东师范大学 — 新闻与传播硕士（智能游戏交互方向）":
      "East China Normal University — Master of Journalism and Communication (Intelligent Game Interaction)",
    "四川美术学院美术与书法专业博士":
      "Sichuan Fine Arts Institute — Professional Doctorate in Fine Arts & Calligraphy",
    "清华大学深圳国际研究生院 — Interactive Media Design and Technology（电子信息（互动媒体设计与技术））":
      "Tsinghua Shenzhen International Graduate School — Master of Electronic Information (Interactive Media Design and Technology)",
  };

  const CENTRE_NAMES_EN = {
    "Digital Media Game Research Team / 数字媒体系游戏研究团队": "Digital Media Game Research Team",
    "Game and Art Research Centre / 游戏与艺术创研中心": "Game and Art Research Centre",
    "Game and Digital Communication Research Centre / 游戏与数字传播研究中心": "Game and Digital Communication Research Centre",
    "Game Research Laboratory / 游戏研究实验室": "Game Research Laboratory",
    "“游戏的人”档案馆": "Homo Ludens Archive",
    "北京市游戏理论研究中心（北京师范大学）": "Beijing Game Theory Research Centre (Beijing Normal University)",
    "游戏哲学研究中心": "Centre for Philosophy of Games",
    "虚拟现实暨数字娱乐实验室": "Virtual Reality and Digital Entertainment Laboratory",
  };

  const CENTRE_HOSTS_EN = {
    "Homo Ludens Archive（公益档案组织）": "Homo Ludens Archive (Non-profit archival organization)",
  };

  const CALENDAR_COUNTRIES_EN = {
    "中国": "China · Mainland",
    "中国大陆": "China · Mainland",
    "China": "China · Mainland",
    "中国香港": "China · Hong Kong",
    "Hong Kong": "China · Hong Kong",
    "中国澳门": "China · Macao",
    "Macao": "China · Macao",
    "Macau": "China · Macao",
    "Taiwan": "China · Taiwan",
    "台湾": "China · Taiwan",
    "美国": "United States",
    "英国": "United Kingdom",
    "日本": "Japan",
    "挪威": "Norway",
    "芬兰": "Finland",
    "加拿大": "Canada",
    "澳大利亚": "Australia",
    "新西兰": "New Zealand",
    "新加坡": "Singapore",
    "丹麦": "Denmark",
    "瑞典": "Sweden",
    "德国": "Germany",
    "法国": "France",
    "葡萄牙": "Portugal",
    "荷兰": "Netherlands",
    "瑞士": "Switzerland",
    "韩国": "South Korea",
    "意大利": "Italy",
    "西班牙": "Spain",
    "奥地利": "Austria",
    "比利时": "Belgium",
    "巴西": "Brazil",
    "捷克": "Czech Republic",
    "爱沙尼亚": "Estonia",
    "印度": "India",
    "马耳他": "Malta",
    "墨西哥": "Mexico",
    "波兰": "Poland",
    "南非": "South Africa",
    "安道尔": "Andorra",
    "未注明": "Not specified",
  };

  function normalizeLang(value) {
    if (!value) return null;
    const raw = String(value).trim().toLowerCase();
    if (raw === "en" || raw.startsWith("en-")) return "en";
    if (raw === "zh" || raw.startsWith("zh-")) return "zh";
    return null;
  }

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_) {
      /* Ignore restricted storage contexts. */
    }
  }

  function resolveInitialLang() {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = normalizeLang(params.get("lang"));
    if (fromQuery) {
      safeStorageSet(LANG_STORAGE_KEY, fromQuery);
      return fromQuery;
    }
    const fromStorage = normalizeLang(safeStorageGet(LANG_STORAGE_KEY));
    if (fromStorage) return fromStorage;
    return "zh";
  }

  function resolveInitialTheme() {
    const stored = safeStorageGet(THEME_STORAGE_KEY);
    if (stored === "dark" || stored === "light") return stored;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  let currentLang = resolveInitialLang();
  let currentTheme = resolveInitialTheme();
  const listeners = new Set();
  const staticBindings = [];

  function applyDocumentLang(lang) {
    document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
    document.documentElement.dataset.lang = lang;
  }

  function applyTheme(theme, { persist = false } = {}) {
    currentTheme = theme === "light" ? "light" : "dark";
    document.documentElement.dataset.theme = currentTheme;
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.content = currentTheme === "light" ? "only light" : "dark";
    const toggle = document.getElementById("theme-toggle");
    if (toggle) toggle.setAttribute("aria-pressed", String(currentTheme === "dark"));
    if (persist) safeStorageSet(THEME_STORAGE_KEY, currentTheme);
  }

  function updateUrlLangParam(lang) {
    try {
      const url = new URL(window.location.href);
      if (lang === "en") url.searchParams.set("lang", "en");
      else if (url.searchParams.has("lang")) url.searchParams.delete("lang");
      const next = `${url.pathname}${url.search}${url.hash}`;
      const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      if (next !== current) window.history.replaceState(null, "", next);
    } catch (_) {
      /* Ignore opaque origins. */
    }
  }

  function syncInternalLinks(root = document) {
    const isEn = currentLang === "en";
    root.querySelectorAll("a[href]").forEach((link) => {
      const raw = link.getAttribute("href");
      if (!raw || raw.startsWith("#") || /^[a-z][a-z0-9+.-]*:/i.test(raw)) return;
      const hashIndex = raw.indexOf("#");
      const hash = hashIndex >= 0 ? raw.slice(hashIndex) : "";
      const beforeHash = hashIndex >= 0 ? raw.slice(0, hashIndex) : raw;
      const queryIndex = beforeHash.indexOf("?");
      const filePart = queryIndex >= 0 ? beforeHash.slice(0, queryIndex) : beforeHash;
      const queryPart = queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : "";
      const cleanFile = filePart.replace(/^\.\//, "");
      if (!INTERNAL_PAGES.has(cleanFile)) return;
      const params = new URLSearchParams(queryPart);
      if (isEn) params.set("lang", "en");
      else params.delete("lang");
      const qs = params.toString();
      link.setAttribute("href", `${filePart}${qs ? `?${qs}` : ""}${hash}`);
    });
  }

  function updateMastheadControls() {
    const isEn = currentLang === "en";
    const langToggle = document.getElementById("lang-toggle");
    if (langToggle) {
      langToggle.textContent = isEn ? "中文" : "EN";
      langToggle.setAttribute("lang", isEn ? "zh-CN" : "en");
      langToggle.setAttribute(
        "aria-label",
        isEn ? "Switch language to Chinese (中文)" : "Switch language to English (EN)",
      );
      langToggle.setAttribute("aria-pressed", String(isEn));
      langToggle.title = isEn ? "切换到中文" : "Switch to English";
    }
    const themeToggle = document.getElementById("theme-toggle");
    if (themeToggle) {
      themeToggle.textContent = isEn ? "Theme" : "切换主题";
      themeToggle.setAttribute("aria-label", isEn ? "Toggle dark and light theme" : "切换深浅色");
      themeToggle.setAttribute("aria-pressed", String(currentTheme === "dark"));
    }
    const nav = document.querySelector(".masthead .site-nav");
    if (nav) {
      nav.setAttribute("aria-label", isEn ? "Main navigation" : "主要导航");
      const navMap = {
        "index.html": isEn ? "Atlas" : "院校地图",
        "ecosystem.html": isEn ? "Research Centres" : "研究组织",
        "calendar.html": isEn ? "Calendar" : "申请日历",
        "index.html#data-guide": isEn ? "Data Guide" : "数据导览台",
        "data-sources.html": isEn ? "Data Sources" : "数据来源",
      };
      nav.querySelectorAll("a[href]").forEach((a) => {
        const raw = a.getAttribute("href") || "";
        if (raw.includes("Learn-About-Games")) {
          a.textContent = isEn ? "Learn About Games ↗" : "游戏知识 ↗";
          return;
        }
        const hashIndex = raw.indexOf("#");
        const hash = hashIndex >= 0 ? raw.slice(hashIndex) : "";
        const file = (hashIndex >= 0 ? raw.slice(0, hashIndex) : raw).split("?")[0].replace(/^\.\//, "");
        const key = `${file}${hash === "#data-guide" ? "#data-guide" : ""}`;
        if (navMap[key]) a.textContent = navMap[key];
      });
    }
    const hubTrigger = document.querySelector(".masthead .pwe-subbrand-hub-trigger");
    if (hubTrigger) {
      hubTrigger.setAttribute("aria-label", isEn ? "PWE Artifacts" : "PWE 制品");
    }
    const homeLink = document.querySelector(".masthead .pwe-subbrand-home");
    if (homeLink && homeLink.hasAttribute("aria-label")) {
      homeLink.setAttribute("aria-label", isEn ? "Game Program Atlas Home" : "Game Program Atlas 首页");
    }
    const wordmark = document.querySelector(".masthead .wordmark");
    if (wordmark && wordmark.hasAttribute("aria-label")) {
      wordmark.setAttribute("aria-label", isEn ? "Game Program Atlas Home" : "Game Program Atlas 首页");
    }
    if (window.PWEMatrix && typeof window.PWEMatrix.init === "function") {
      try {
        window.PWEMatrix.init().setLang(currentLang);
      } catch (_) {
        /* Ignore if matrix not yet mounted. */
      }
    }
  }

  const zhCache = new WeakMap();
  function cacheFor(node) {
    let rec = zhCache.get(node);
    if (!rec) {
      rec = { attrs: {} };
      zhCache.set(node, rec);
    }
    return rec;
  }

  function applyStaticEntries(entries) {
    const isEn = currentLang === "en";
    entries.forEach((entry) => {
      if (entry.title !== undefined) {
        if (entry._zhTitle === undefined) entry._zhTitle = document.title;
        document.title = isEn ? entry.title : entry._zhTitle;
        return;
      }
      const nodes = entry.all
        ? [...document.querySelectorAll(entry.selector)]
        : [document.querySelector(entry.selector)].filter(Boolean);
      nodes.forEach((node) => {
        const cache = cacheFor(node);
        if (entry.attr) {
          if (cache.attrs[entry.attr] === undefined) {
            cache.attrs[entry.attr] = node.getAttribute(entry.attr) || "";
          }
          node.setAttribute(entry.attr, isEn ? entry.en : cache.attrs[entry.attr]);
        } else if (entry.html !== undefined) {
          if (cache.html === undefined) cache.html = node.innerHTML;
          node.innerHTML = isEn ? entry.html : cache.html;
        } else if (entry.textNodeIndex !== undefined) {
          const textNodes = [...node.childNodes].filter((c) => c.nodeType === Node.TEXT_NODE);
          const target = textNodes[entry.textNodeIndex];
          if (!target) return;
          if (target._i18nZh === undefined) target._i18nZh = target.textContent;
          target.textContent = isEn ? entry.en : target._i18nZh;
        } else if (entry.en !== undefined) {
          if (cache.text === undefined) cache.text = node.textContent;
          node.textContent = isEn ? entry.en : cache.text;
        }
      });
    });
    syncInternalLinks();
  }

  function registerStaticTranslations(entries) {
    staticBindings.push(entries);
    if (document.readyState !== "loading") applyStaticEntries(entries);
  }

  function setLang(lang) {
    const normalized = normalizeLang(lang) || "zh";
    if (normalized === currentLang) return;
    currentLang = normalized;
    safeStorageSet(LANG_STORAGE_KEY, currentLang);
    applyDocumentLang(currentLang);
    updateUrlLangParam(currentLang);
    updateMastheadControls();
    staticBindings.forEach(applyStaticEntries);
    syncInternalLinks();
    listeners.forEach((fn) => {
      try {
        fn(currentLang);
      } catch (err) {
        console.error(err);
      }
    });
  }

  function bindControls() {
    applyDocumentLang(currentLang);
    applyTheme(currentTheme);
    updateMastheadControls();
    staticBindings.forEach(applyStaticEntries);
    syncInternalLinks();

    const langToggle = document.getElementById("lang-toggle");
    if (langToggle && !langToggle.dataset.gpaBound) {
      langToggle.dataset.gpaBound = "1";
      langToggle.addEventListener("click", () => {
        setLang(currentLang === "en" ? "zh" : "en");
      });
    }
    const themeToggle = document.getElementById("theme-toggle");
    if (themeToggle && !themeToggle.dataset.gpaBound) {
      themeToggle.dataset.gpaBound = "1";
      themeToggle.addEventListener("click", () => {
        applyTheme(currentTheme === "dark" ? "light" : "dark", { persist: true });
      });
    }

    if (document.querySelector(".data-sources-page")) {
      registerStaticTranslations([
        { title: "Data Sources & Methodology · Game Program Atlas" },
        { selector: ".data-sources-page .guide-kicker", en: "Public Data Documentation" },
        { selector: "#data-sources-title", en: "Sources, Scope & Status Definitions" },
        {
          selector: ".data-sources-page .guide-intro",
          en: "Public documentation for third-party readers explaining how current records are counted, how they are verified, and what conclusions each source supports.",
        },
        { selector: ".data-sources-page .data-guide-heading a.zoom-reset", en: "Back to Data Guide" },
        { selector: "#sources-public-title", en: "Public Content" },
        {
          selector: 'section[aria-labelledby="sources-public-title"] .guide-note',
          en: "This site publicly presents root institutions, degree programs, institution-linked faculty names and public titles, and accessible source URLs. The dataset is a source-constrained public subset, not a complete global census.",
        },
        { selector: "#sources-fact-title", en: "Sources Used to Verify Public Facts" },
        {
          selector: 'section[aria-labelledby="sources-fact-title"] .source-entry:nth-of-type(1) h3',
          en: "Official University Program Pages",
        },
        {
          selector: 'section[aria-labelledby="sources-fact-title"] .source-entry:nth-of-type(1) p',
          en: "Degree programs are verified against official university program pages, graduate school catalogs, or admissions pages. The program name must be locatable on the source page. Unverified programs are never marked as verified.",
        },
        {
          selector: 'section[aria-labelledby="sources-fact-title"] .source-entry:nth-of-type(2) h3',
          en: "Official Institution & Faculty Pages",
        },
        {
          selector: 'section[aria-labelledby="sources-fact-title"] .source-entry:nth-of-type(2) p',
          en: "Institution locations, department hierarchies, faculty rosters, and public titles prioritize official institution, department, roster, or personal faculty pages. Facts not stated on a page are never inferred from names or titles.",
        },
        { selector: "#sources-discovery-title", en: "Public Sources for Discovery & Context" },
        {
          selector: 'section[aria-labelledby="sources-discovery-title"] .source-entry:nth-of-type(1) h3',
          en: "Papers & Academic Conference Lists",
        },
        {
          selector: 'section[aria-labelledby="sources-discovery-title"] .source-entry:nth-of-type(1) p',
          en: "Public paper authors and affiliations, plus conference attendee or speaker lists, help discover institution or faculty leads and add research context. They cannot independently prove that a degree program exists, current employment, or admissions status.",
        },
        {
          selector: 'section[aria-labelledby="sources-discovery-title"] .source-entry:nth-of-type(2) h3',
          en: "GDC & KMJN",
        },
        {
          selector: 'section[aria-labelledby="sources-discovery-title"] .source-entry:nth-of-type(2) p',
          html: '<a href="https://www.gdconf.com/" target="_blank" rel="noopener noreferrer">Official GDC speaker / session / program pages</a> help surface public industry and research participation leads; the <a href="https://www.kmjn.org/game-rankings/affiliations.html" target="_blank" rel="noopener noreferrer">KMJN affiliation index</a> helps discover institutions and researchers in technical games research. Leads found through these sources must still be verified on official university pages before becoming public facts.',
        },
        { selector: "#sources-status-title", en: "Status Definitions" },
        {
          selector: 'section[aria-labelledby="sources-status-title"] .guide-note',
          en: '"Verified" means the official page supports the fact; "Unverified" means verification has not been completed; "Not stated on page" means the page was checked and did not state the fact; "Fetch failed" means the source page could not be retrieved. Distinct statuses are never merged into "none".',
        },
        { selector: "#sources-files-title", en: "Public Files" },
        {
          selector: 'section[aria-labelledby="sources-files-title"] .guide-note',
          en: "Downloadable files preserve public program, institution, faculty, and source-status fields for third-party review and reuse.",
        },
        {
          selector: 'section[aria-labelledby="sources-files-title"] .source-links',
          html: '<a href="gpa-catalog.json">Download GPA catalog</a> · <a href="public-dataset.json">Download full public dataset</a> · <a href="index.html#data-guide">Back to live statistics</a>',
        },
        {
          selector: ".data-sources-page .guide-caveat",
          en: "GPA collects, verifies, and organizes public information only. This site does not evaluate quality, rank programs, or make recommendations.",
        },
      ]);
    }
  }

  function translateOrgName(name) {
    if (currentLang !== "en" || !name) return name;
    return ORG_NAMES_EN[name] || name;
  }

  function translateProgramName(name) {
    if (currentLang !== "en" || !name) return name;
    if (PROGRAM_NAMES_EN[name]) return PROGRAM_NAMES_EN[name];
    // Handle calendar composed titles "Org · Program" or "Org1 / Org2 · Program"
    const sep = " · ";
    const idx = name.indexOf(sep);
    if (idx > 0) {
      const left = name.slice(0, idx).split(" / ").map((p) => ORG_NAMES_EN[p] || p).join(" / ");
      const right = PROGRAM_NAMES_EN[name.slice(idx + sep.length)] || name.slice(idx + sep.length);
      return `${left}${sep}${right}`;
    }
    return name;
  }

  function translateCentreName(name) {
    if (currentLang !== "en" || !name) return name;
    return CENTRE_NAMES_EN[name] || name;
  }

  function translateCentreHost(host) {
    if (currentLang !== "en" || !host) return host;
    return CENTRE_HOSTS_EN[host] || ORG_NAMES_EN[host] || host;
  }

  function translateCountry(country) {
    if (!country) return country;
    if (currentLang !== "en") return country;
    return String(country)
      .split(" / ")
      .map((part) => CALENDAR_COUNTRIES_EN[part.trim()] || part.trim())
      .join(" / ");
  }

  // Apply lang & theme attributes immediately to avoid flash before DOMContentLoaded.
  applyDocumentLang(currentLang);
  applyTheme(currentTheme);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindControls);
  } else {
    bindControls();
  }

  window.GPAI18n = {
    getLang: () => currentLang,
    isEn: () => currentLang === "en",
    setLang,
    applyTheme,
    getTheme: () => currentTheme,
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    syncLinks: syncInternalLinks,
    registerStatic: registerStaticTranslations,
    translateOrgName,
    translateProgramName,
    translateCentreName,
    translateCentreHost,
    translateCountry,
    orgNameEn: (name) => ORG_NAMES_EN[name] || "",
    programNameEn: (name) => PROGRAM_NAMES_EN[name] || "",
    centreNameEn: (name) => CENTRE_NAMES_EN[name] || "",
    countryEn: (country) =>
      String(country || "")
        .split(" / ")
        .map((part) => CALENDAR_COUNTRIES_EN[part.trim()] || part.trim())
        .join(" / "),
  };
})();
