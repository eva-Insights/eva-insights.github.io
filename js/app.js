/*
 * app.js
 * Renderiza o site a partir de SITE[lang] (data.js). Tudo é reconstruído ao trocar de idioma.
 * Não usa innerHTML: os textos entram por textContent, e `trecho` vira <code>.
 */
/* global SITE, LINKS */

(() => {
  "use strict";

  const LANGS = ["pt", "es", "en"];
  const LANG_KEY = "eva-lang";
  const THEME_KEY = "eva-theme";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let lang = "pt";
  let observers = [];

  /* ------------------------------ utilitários ------------------------------ */

  /* Converte `trecho` em <code>; o resto vira texto puro. */
  function rich(text) {
    const frag = document.createDocumentFragment();
    String(text)
      .split("`")
      .forEach((part, i) => {
        if (!part) return;
        if (i % 2 === 1) {
          const code = document.createElement("code");
          code.textContent = part;
          frag.appendChild(code);
        } else {
          frag.appendChild(document.createTextNode(part));
        }
      });
    return frag;
  }

  /* h("div", {class: "x", text: "y"}, filho1, filho2) */
  function h(tag, attrs, ...children) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([key, value]) => {
      if (value === null || value === undefined || value === false) return;
      if (key === "class") node.className = value;
      else if (key === "text") node.appendChild(rich(value));
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? "" : value);
    });
    children.flat().forEach((child) => {
      if (child === null || child === undefined || child === false) return;
      node.appendChild(typeof child === "string" ? rich(child) : child);
    });
    return node;
  }

  function fmt(value, decimals) {
    const locale = { pt: "pt-BR", es: "es-ES", en: "en-US" }[lang];
    return value.toLocaleString(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  }

  function external(href, cls, ...children) {
    return h("a", { href, class: cls, target: "_blank", rel: "noopener" }, ...children);
  }

  function sectionHead(data) {
    return h(
      "div",
      { class: "section-head reveal" },
      data.eyebrow ? h("p", { class: "eyebrow", text: data.eyebrow }) : null,
      h("h2", { text: data.title }),
      data.lead ? h("p", { class: "lead", text: data.lead }) : null,
    );
  }

  function section(id, cls, ...children) {
    return h("section", { id, class: `section ${cls || ""}`.trim() }, h("div", { class: "wrap" }, ...children));
  }

  function newBadge(t) {
    return h("span", { class: "badge-new", text: t.ui.newBadge });
  }

  /* Figura clicável que abre o lightbox. */
  function figure({ src, w, ht, alt, caption }, t) {
    const img = h("img", { src, alt, width: w, height: ht, loading: "lazy", decoding: "async" });
    const btn = h(
      "button",
      { type: "button", class: "fig-btn", "aria-label": `${t.ui.openFig}: ${caption}` },
      img,
      h("span", { class: "fig-zoom", "aria-hidden": "true", text: "⤢" }),
    );
    btn.addEventListener("click", () => openLightbox({ src, w, ht, alt, caption }));
    return h("figure", { class: "fig reveal" }, btn, h("figcaption", { text: caption }));
  }

  /* --------------------------------- ícones -------------------------------- */

  const ICONS = {
    arch: "M4 5h16v4H4zM4 15h6v4H4zM14 15h6v4h-6zM12 9v3M7 15v-3h10v3",
    chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
    search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4",
    chat: "M4 5h16v11H9l-5 4zM8 9h8M8 12h5",
    tool: "M8 4h8l1 3H7zM5 7h14v13H5zM9 12h6M9 16h4",
    shield: "M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5",
  };

  function icon(name) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "icon");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", ICONS[name] || ICONS.arch);
    svg.appendChild(path);
    return svg;
  }

  /* -------------------------------- contadores ------------------------------ */

  function counter(stat) {
    const out = h("span", { class: "counter", "data-value": stat.value, "data-decimals": stat.decimals });
    out.dataset.prefix = stat.prefix || "";
    out.dataset.suffix = stat.suffix || "";
    out.textContent = `${stat.prefix || ""}${fmt(stat.value, stat.decimals)}${stat.suffix || ""}`;
    return out;
  }

  function animateCounter(el) {
    const target = Number(el.dataset.value);
    const decimals = Number(el.dataset.decimals);
    const { prefix, suffix } = el.dataset;
    const duration = 1100;
    const start = performance.now();
    function step(now) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = `${prefix}${fmt(target * eased, decimals)}${suffix}`;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* --------------------------------- seções --------------------------------- */

  function renderHero(t) {
    const flow = h("ol", { class: "flow", "aria-label": t.hero.flow.join(" → ") });
    t.hero.flow.forEach((step, i) => {
      flow.appendChild(h("li", { class: `flow-step${i === 4 ? " is-audit" : ""}`, style: `--i:${i}`, text: step }));
    });
    const stats = h("dl", { class: "hero-stats" });
    t.hero.stats.forEach((s) => {
      stats.appendChild(h("div", { class: "stat" }, h("dt", { class: "visually-hidden", text: s.label }), h("dd", {}, counter(s), h("span", { class: "stat-label", text: s.label }))));
    });
    return h(
      "section",
      { id: "top", class: "hero" },
      h(
        "div",
        { class: "wrap hero-inner" },
        h("p", { class: "kicker", text: t.hero.kicker }),
        h("h1", {}, h("span", { class: "hero-brand", text: "XAI Eva Insights" }), h("span", { class: "hero-title", text: t.hero.title })),
        h("p", { class: "hero-sub", text: t.hero.subtitle }),
        h(
          "div",
          { class: "cta-row" },
          h("a", { href: "#contrib", class: "btn btn-primary", text: t.hero.ctaPrimary }),
          external(LINKS.repo, "btn btn-ghost", t.hero.ctaSecondary),
        ),
        flow,
        stats,
      ),
    );
  }

  function renderContrib(t) {
    const c = t.contrib;
    const grid = h("ol", { class: "contrib-grid" });
    c.items.forEach((item, i) => {
      grid.appendChild(
        h(
          "li",
          { class: `contrib-card reveal${item.isNew ? " is-new" : ""}` },
          h("div", { class: "contrib-top" }, h("span", { class: "contrib-num", text: String(i + 1).padStart(2, "0") }), icon(item.icon), item.isNew ? newBadge(t) : null),
          h("p", { class: "contrib-dim", text: item.dim }),
          h("h3", { text: item.title }),
          h("p", { text: item.text }),
          h("p", { class: "contrib-metric", text: item.metric }),
        ),
      );
    });
    const findings = h("div", { class: "findings" });
    c.findings.forEach((f) => findings.appendChild(h("article", { class: "finding reveal" }, h("h4", { text: f.title }), h("p", { text: f.text }))));
    return section(
      "contrib",
      "section-contrib",
      sectionHead(c),
      grid,
      h("h3", { class: "sub-title reveal", text: c.findingsTitle }),
      findings,
      h("blockquote", { class: "thesis reveal" }, h("p", { class: "thesis-label", text: c.thesisLabel }), h("p", { class: "thesis-text", text: c.thesis })),
    );
  }

  /* Abas acessíveis (role=tablist) genéricas. */
  function tabs(label, items, renderPanel, idPrefix) {
    const list = h("div", { class: "tabs", role: "tablist", "aria-label": label });
    const panel = h("div", { class: "tab-panel", role: "tabpanel", id: `${idPrefix}-panel`, tabindex: "0" });
    const buttons = items.map((item, i) =>
      h("button", { type: "button", role: "tab", id: `${idPrefix}-tab-${i}`, "aria-controls": `${idPrefix}-panel`, class: "tab", text: item.tabLabel }),
    );
    function select(i, focus) {
      buttons.forEach((b, j) => {
        b.setAttribute("aria-selected", String(i === j));
        b.tabIndex = i === j ? 0 : -1;
      });
      panel.setAttribute("aria-labelledby", buttons[i].id);
      panel.replaceChildren(renderPanel(items[i]));
      if (focus) buttons[i].focus();
    }
    buttons.forEach((b, i) => {
      b.addEventListener("click", () => select(i, false));
      b.addEventListener("keydown", (e) => {
        const delta = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (delta) select((i + delta + items.length) % items.length, true);
      });
      list.appendChild(b);
    });
    select(0, false);
    return h("div", { class: "tabs-wrap" }, list, panel);
  }

  function renderProblem(t) {
    const p = t.problem;
    const layers = p.layers.map((l) => ({ ...l, tabLabel: l.name }));
    const panel = (l) =>
      h(
        "div",
        { class: `layer layer-${l.id}` },
        h("p", { class: "layer-desc", text: l.desc }),
        h("ul", { class: "attack-list" }, l.attacks.map((a) => h("li", {}, h("strong", { text: a.name }), h("span", { text: a.desc })))),
      );
    const gaps = h("ul", { class: "gap-grid" });
    p.gaps.forEach((g, i) => gaps.appendChild(h("li", { class: "gap reveal" }, h("span", { class: "gap-num", text: String(i + 1) }), h("h3", { text: g.title }), h("p", { text: g.text }))));
    return section(
      "problem",
      "",
      sectionHead(p),
      h("div", { class: "split" }, figure({ src: "img/veiculo-ids.png", w: 953, ht: 1600, alt: p.figAlt, caption: p.figCaption }, t), h("div", { class: "reveal" }, tabs(p.tabsLabel, layers, panel, "layer"))),
      gaps,
    );
  }

  function renderArch(t) {
    const a = t.arch;
    const detail = h("div", { class: "stage-detail", "aria-live": "polite" });
    const list = h("ol", { class: "stages" });
    const buttons = [];
    function show(i) {
      const s = a.stages[i];
      buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
      detail.replaceChildren(
        h("p", { class: "stage-label" }, `${t.ui.stepLabel} ${s.n}`, s.isNew ? newBadge(t) : null),
        h("h3", { text: s.name }),
        h("p", { text: s.detail }),
        h("ul", { class: "tags" }, s.tags.map((tag) => h("li", { text: tag }))),
      );
    }
    a.stages.forEach((s, i) => {
      const b = h("button", { type: "button", class: `stage${s.isNew ? " is-new" : ""}`, "aria-pressed": "false", onclick: () => show(i) }, h("span", { class: "stage-n", text: s.n }), h("span", { class: "stage-name", text: s.name }));
      buttons.push(b);
      list.appendChild(h("li", {}, b));
    });
    show(0);
    return section(
      "arch",
      "section-alt",
      sectionHead(a),
      h("div", { class: "split split-arch" }, h("div", { class: "reveal" }, list, detail), figure({ src: "img/pipeline.png", w: 940, ht: 1600, alt: a.figAlt, caption: a.figCaption }, t)),
    );
  }

  function metricBars(row, r) {
    const ul = h("ul", { class: "bars" });
    row.values.forEach((v, i) => {
      const pct = Math.max(4, ((v - 90) / 10) * 100);
      const label = row.above ? `>${fmt(99, 0)}%` : `${fmt(v, 2)}%`;
      ul.appendChild(
        h(
          "li",
          { class: "bar-row" },
          h("span", { class: "bar-name", text: r.metrics[i] }),
          h("span", { class: "bar-track", "aria-hidden": "true" }, h("span", { class: "bar-fill", style: `--w:${pct}%` })),
          h("span", { class: "bar-value", text: label }),
        ),
      );
    });
    return ul;
  }

  function renderResults(t) {
    const r = t.results;
    const cards = h("div", { class: "result-grid" });
    r.rows.forEach((row) => {
      cards.appendChild(
        h(
          "article",
          { class: `result-card reveal domain-${row.domain === "CAN" ? "can" : "wifi"}` },
          h("p", { class: "domain-tag", text: row.domain }),
          h("h3", { text: row.attack }),
          metricBars(row, r),
          row.above ? h("p", { class: "muted small", text: r.aboveLabel }) : null,
        ),
      );
    });
    const shapItems = r.shap.map((s) => ({ ...s, tabLabel: s.attack }));
    const shapPanel = (s) =>
      h(
        "div",
        { class: `shap-panel domain-${s.domain === "CAN" ? "can" : "wifi"}` },
        h("p", { class: "domain-tag", text: s.domain }),
        h("ol", { class: "feature-list" }, s.features.map((f) => h("li", {}, h("code", {}, document.createTextNode(f))))),
        h("p", { class: "mechanism", text: s.mechanism }),
      );
    return section(
      "results",
      "",
      sectionHead(r),
      cards,
      h("p", { class: "muted small reveal", text: r.scaleNote }),
      h("p", { class: "callout reveal", text: r.reading }),
      h("h3", { class: "sub-title reveal", text: r.shapTitle }),
      h("p", { class: "muted reveal", text: r.shapLead }),
      h("div", { class: "reveal" }, tabs(r.shapTitle, shapItems, shapPanel, "shap")),
      h("h3", { class: "sub-title reveal", text: r.llmTitle }),
      h(
        "div",
        { class: "duo" },
        h("article", { class: "duo-card is-good reveal" }, h("h4", { text: r.converge.title }), h("p", { text: r.converge.text })),
        h("article", { class: "duo-card is-warn reveal" }, h("h4", { text: r.diverge.title }), h("p", { text: r.diverge.text })),
      ),
      h("p", { class: "callout callout-accent reveal", text: r.caution }),
    );
  }

  function renderEvilTwin(t) {
    const a = t.audit;
    const table = h("dl", { class: "evil-table", "aria-live": "polite" });
    const buttons = [];
    function show(col) {
      buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(col === j)));
      table.classList.toggle("is-leak", col === 0);
      table.replaceChildren(...a.evilRows.map((row) => h("div", { class: "evil-row" }, h("dt", { text: row.label }), h("dd", { text: row.values[col] }))));
    }
    const seg = h("div", { class: "segmented", role: "group", "aria-label": a.evilTitle });
    a.evilToggle.forEach((label, i) => {
      const b = h("button", { type: "button", "aria-pressed": "false", text: label, onclick: () => show(i) });
      buttons.push(b);
      seg.appendChild(b);
    });
    show(0);
    return h(
      "div",
      { class: "evil reveal" },
      h("h3", { class: "sub-title", text: a.evilTitle }),
      h("p", { text: a.evilLead }),
      seg,
      table,
      h("p", { class: "callout callout-warn", text: a.evilTakeaway }),
    );
  }

  function renderAuditDesign(a) {
    const principles = h("ol", { class: "principles" });
    a.principles.forEach((p) => principles.appendChild(h("li", { class: "reveal" }, h("strong", { text: p.title }), h("span", { text: p.text }))));
    const pipeline = h("ol", { class: "pipeline" });
    a.pipeline.forEach((s) => pipeline.appendChild(h("li", { class: `pipe-step reveal group-${s.id.charAt(0).toLowerCase()}` }, h("span", { class: "pipe-id", text: s.id }), h("strong", { text: s.name }), h("span", { text: s.fn }))));
    const table = h(
      "table",
      { class: "data-table" },
      h("thead", {}, h("tr", {}, a.taxonomyHead.map((c) => h("th", { scope: "col", text: c })))),
      h("tbody", {}, a.taxonomy.map((row) => h("tr", {}, h("th", { scope: "row", text: row[0] }), h("td", { text: row[1] }), h("td", { text: row[2] })))),
    );
    const outcomes = h("ul", { class: "outcomes" });
    a.outcomes.forEach((o) => outcomes.appendChild(h("li", { class: `outcome tone-${o.tone} reveal` }, h("strong", { text: o.name }), h("span", { text: o.cond }))));
    return [
      h("h3", { class: "sub-title reveal", text: a.principlesTitle }),
      principles,
      h("h3", { class: "sub-title reveal", text: a.pipelineTitle }),
      pipeline,
      h("div", { class: "duo duo-wide" }, h("div", { class: "reveal" }, h("h3", { class: "sub-title", text: a.taxonomyTitle }), h("div", { class: "table-scroll" }, table)), h("div", { class: "reveal" }, h("h3", { class: "sub-title", text: a.outcomesTitle }), outcomes)),
    ];
  }

  function renderAudit(t) {
    const a = t.audit;
    const stats = h("dl", { class: "mut-stats" });
    a.mutationStats.forEach((s) => stats.appendChild(h("div", { class: "stat reveal" }, h("dt", { class: "visually-hidden", text: s.label }), h("dd", {}, counter(s), h("span", { class: "stat-label", text: s.label })))));
    return section(
      "audit",
      "section-alt section-audit",
      sectionHead(a),
      h("aside", { class: "motivation reveal" }, h("h3", { text: a.motivationTitle }), h("p", { text: a.motivation })),
      ...renderAuditDesign(a),
      h("h3", { class: "sub-title reveal", text: a.mutationTitle }),
      h("p", { class: "reveal", text: a.mutationLead }),
      stats,
      h("p", { class: "muted small reveal", text: a.mutationNote }),
      h("div", { class: "fig-pair" }, figure({ src: "img/auditoria-mutacao.png", w: 1480, ht: 1120, alt: a.figMutationAlt, caption: a.figMutationCaption }, t), figure({ src: "img/auditoria-regressao-iris.png", w: 1440, ht: 720, alt: a.figRegressionAlt, caption: a.figRegressionCaption }, t)),
      renderEvilTwin(t),
      h("div", { class: "fig-single" }, figure({ src: "img/auditoria-evil-twin.png", w: 1440, ht: 1120, alt: a.figEvilAlt, caption: a.figEvilCaption }, t)),
      h("p", { class: "muted small", text: t.ui.chartsNote }),
    );
  }

  function renderTool(t) {
    const tl = t.tool;
    const steps = h("ol", { class: "tool-steps" });
    tl.steps.forEach((s, i) => steps.appendChild(h("li", { class: "reveal", style: `--i:${i}` }, h("span", { class: "tool-n", text: String(i + 1) }), h("span", { text: s }))));
    const table = h(
      "table",
      { class: "data-table compare" },
      h("thead", {}, h("tr", {}, tl.head.map((c) => h("th", { scope: "col", text: c })))),
      h("tbody", {}, tl.rows.map((row) => h("tr", {}, h("th", { scope: "row", text: row[0] }), h("td", { class: "before", text: row[1] }), h("td", { class: "after", text: row[2] })))),
    );
    return section("tool", "", sectionHead(tl), steps, h("div", { class: "table-scroll reveal" }, table), h("p", { class: "cta-row" }, external(LINKS.repo, "btn btn-primary", tl.cta)));
  }

  function renderRQ(t) {
    const r = t.rq;
    const list = h("div", { class: "rq-list" });
    r.items.forEach((item, i) => {
      list.appendChild(
        h(
          "details",
          { class: "rq reveal", open: i === 0 },
          h("summary", {}, h("span", { class: "rq-id", text: item.id }), h("span", { class: "rq-q", text: item.q }), h("span", { class: `rq-status status-${item.status}`, text: r.statusLabels[item.status] })),
          h("p", { class: "rq-a", text: item.a }),
        ),
      );
    });
    const l = t.limits;
    return section(
      "rq",
      "section-alt",
      sectionHead(r),
      list,
      h("div", { class: "limits reveal" }, h("p", { class: "eyebrow", text: l.eyebrow }), h("h3", { text: l.title }), h("ul", { class: "bullets" }, l.items.map((x) => h("li", { text: x })))),
    );
  }

  function renderPub(t) {
    const p = t.pub;
    const paper = h(
      "article",
      { class: "paper reveal" },
      external(LINKS.doi, "paper-thumb", h("img", { src: "img/artigo-jbcs.png", alt: p.paperImgAlt, width: 636, height: 900, loading: "lazy", decoding: "async" })),
      h(
        "div",
        { class: "paper-body" },
        h("p", { class: "eyebrow", text: p.paperLabel }),
        h("h3", { text: p.paperTitle }),
        h("p", { class: "muted", text: p.paperAuthors }),
        h("p", { text: p.paperVenue }),
        h("p", { class: "cta-row" }, external(LINKS.doi, "btn btn-primary", p.doiBtn), external(LINKS.repo, "btn btn-ghost", "GitHub")),
        h("hr", {}),
        h("p", { class: "eyebrow", text: p.thesisLabel }),
        h("p", { class: "thesis-title", text: p.thesisTitle }),
        h("p", { class: "muted", text: p.thesisNote }),
      ),
    );
    const team = h("ul", { class: "team" });
    p.team.forEach((m) => team.appendChild(h("li", { class: "reveal" }, h("span", { class: "avatar", "aria-hidden": "true", text: initials(m.name) }), h("strong", { text: m.name }), h("span", { class: "muted", text: m.role }))));
    return section("pub", "", sectionHead(p), paper, h("h3", { class: "sub-title reveal", text: p.teamTitle }), team, h("p", { class: "muted reveal" }, external(LINKS.ppges, "", p.inst)));
  }

  function initials(name) {
    const parts = name.replace(/Prof\. Dr\. /, "").split(" ");
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  /* ----------------------------- moldura e estado --------------------------- */

  function renderNav(t) {
    const nav = document.getElementById("site-nav");
    nav.setAttribute("aria-label", t.ui.menu);
    const ul = h("ul", {});
    Object.entries(t.ui.nav).forEach(([id, label]) => ul.appendChild(h("li", {}, h("a", { href: `#${id}`, "data-target": id, text: label }))));
    nav.replaceChildren(ul);
  }

  function renderLang(t) {
    const box = document.getElementById("lang-switch");
    box.setAttribute("aria-label", t.ui.langGroup);
    box.replaceChildren(
      ...LANGS.map((code) =>
        h("button", { type: "button", class: "lang-btn", lang: code, "aria-pressed": String(code === lang), "aria-label": SITE[code].meta.name, text: SITE[code].meta.label, onclick: () => setLang(code) }),
      ),
    );
  }

  function updateChrome(t) {
    document.documentElement.lang = { pt: "pt-BR", es: "es", en: "en" }[lang];
    document.title = t.meta.title;
    document.querySelector('meta[name="description"]').setAttribute("content", t.meta.description);
    document.getElementById("skip-link").textContent = t.ui.skip;
    document.getElementById("menu-label").textContent = t.ui.menu;
    document.getElementById("footer-text").textContent = t.footer.text;
    document.getElementById("footer-repo").textContent = t.footer.repo;
    document.getElementById("footer-credit").textContent = t.footer.credit;
    document.getElementById("lightbox-close").setAttribute("aria-label", t.ui.close);
    refreshThemeLabel();
  }

  function render() {
    const t = SITE[lang];
    updateChrome(t);
    renderNav(t);
    renderLang(t);
    document.getElementById("app").replaceChildren(renderHero(t), renderContrib(t), renderProblem(t), renderArch(t), renderResults(t), renderAudit(t), renderTool(t), renderRQ(t), renderPub(t));
    setupObservers();
  }

  function initialLang() {
    const fromUrl = new URLSearchParams(location.search).get("lang");
    if (LANGS.includes(fromUrl)) return fromUrl;
    try {
      const stored = localStorage.getItem(LANG_KEY);
      if (LANGS.includes(stored)) return stored;
    } catch {
      /* armazenamento indisponível: segue para o idioma do navegador */
    }
    const nav = (navigator.language || "pt").slice(0, 2).toLowerCase();
    return LANGS.includes(nav) ? nav : "pt";
  }

  function setLang(code) {
    if (code === lang) return;
    lang = code;
    try {
      localStorage.setItem(LANG_KEY, code);
    } catch {
      /* sem persistência, o idioma vale só para esta visita */
    }
    const url = new URL(location.href);
    url.searchParams.set("lang", code);
    history.replaceState(null, "", url);
    render();
  }

  function refreshThemeLabel() {
    const t = SITE[lang];
    const isLight = document.documentElement.dataset.theme === "light";
    document.getElementById("theme-btn").setAttribute("aria-label", isLight ? t.ui.themeToDark : t.ui.themeToLight);
  }

  function setupTheme() {
    document.getElementById("theme-btn").addEventListener("click", () => {
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        /* tema vale só para esta visita */
      }
      refreshThemeLabel();
    });
  }

  function setupMenu() {
    const btn = document.getElementById("menu-btn");
    const nav = document.getElementById("site-nav");
    btn.addEventListener("click", () => {
      const open = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("is-open", open);
    });
    nav.addEventListener("click", (e) => {
      if (e.target.closest("a")) {
        btn.setAttribute("aria-expanded", "false");
        nav.classList.remove("is-open");
      }
    });
  }

  /* Revela elementos ao rolar, anima contadores e destaca a seção atual no menu. */
  function setupObservers() {
    observers.forEach((o) => o.disconnect());
    observers = [];
    const reveals = document.querySelectorAll(".reveal, .counter, .bar-fill");
    if (reduceMotion || !("IntersectionObserver" in window)) {
      reveals.forEach((el) => el.classList.add("is-visible"));
    } else {
      const io = new IntersectionObserver(
        (entries) =>
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            if (entry.target.classList.contains("counter")) animateCounter(entry.target);
            io.unobserve(entry.target);
          }),
        { threshold: 0.15 },
      );
      reveals.forEach((el) => io.observe(el));
      observers.push(io);
    }
    const links = document.querySelectorAll("#site-nav a");
    const spy = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          links.forEach((a) => a.classList.toggle("is-active", a.dataset.target === entry.target.id));
        }),
      { rootMargin: "-45% 0px -50% 0px" },
    );
    document.querySelectorAll("main section[id]").forEach((s) => spy.observe(s));
    observers.push(spy);
  }

  /* --------------------------------- lightbox -------------------------------- */

  function openLightbox({ src, w, ht, alt, caption }) {
    const dialog = document.getElementById("lightbox");
    const img = document.getElementById("lightbox-img");
    img.src = src;
    img.alt = alt;
    img.width = w;
    img.height = ht;
    document.getElementById("lightbox-caption").textContent = caption;
    dialog.showModal();
  }

  function setupLightbox() {
    const dialog = document.getElementById("lightbox");
    document.getElementById("lightbox-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  /* ---------------------------------- início --------------------------------- */

  lang = initialLang();
  setupTheme();
  setupMenu();
  setupLightbox();
  render();
})();
