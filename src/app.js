const PAGE = 25;
let TAXONOMY = [],
  SECTIONS = [],
  EPS = [],
  YEARS = [];
const SECTION = {};
const LABEL = {},
  HUE = {};
const $ = id => document.getElementById(id);
const fold = s =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const esc = s =>
  String(s).replace(
    /[&<>"']/g,
    c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const themeOf = id => id.split(".")[0];
const fmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric" });
const count = n => n.toLocaleString("es-ES");

const hue = id => HUE[themeOf(id)] ?? 0;

const heard = new Set(JSON.parse(localStorage.getItem("heard") || "[]"));
function setHeard(row, u, on) {
  on ? heard.add(u) : heard.delete(u);
  localStorage.setItem("heard", JSON.stringify([...heard]));
  row.classList.toggle("heard", on);
  row.querySelector(".dot").setAttribute("aria-pressed", on);
}

function prepare(data) {
  TAXONOMY = data.taxonomy;
  TAXONOMY.forEach((t, i) => {
    HUE[t.id] = Math.round((i * 360) / TAXONOMY.length + 8) % 360;
    LABEL[t.id] = t.label;
    t.subs.forEach(s => {
      LABEL[s.id] = s.label;
    });
  });
  EPS = data.episodes.filter(e => !e.rep);
  EPS.forEach(e => {
    e.f = fold(e.t);
    e.y = e.d.slice(0, 4);
    e.th = [...new Set(e.s.map(themeOf))];
    e.nice = fmt.format(new Date(`${e.d}T12:00:00`));
    e.sec = e.sec || [];
  });
  const total = {};
  EPS.forEach(e => e.sec.forEach(s => (total[s] = (total[s] || 0) + 1)));
  SECTIONS = (data.sections || []).slice().sort((a, b) => (total[b.id] || 0) - (total[a.id] || 0));
  SECTIONS.forEach(s => {
    SECTION[s.id] = s.label;
  });
  YEARS = [...new Set(EPS.map(e => e.y))].sort();
}

let loaded = false;
const state = {
  themes: new Set(),
  subs: new Set(),
  secs: new Set(),
  auto: new Set(),
  year: null,
  q: "",
  raw: "",
  shown: PAGE,
};

function themeTests() {
  const out = [];
  for (const t of state.themes) {
    const picked = [...state.subs].filter(s => themeOf(s) === t);
    if (picked.length) picked.forEach(s => out.push(e => e.s.includes(s)));
    else out.push(e => e.th.includes(t));
  }
  return out;
}

function filtered(skip) {
  const tests = skip === "themes" ? [] : themeTests();
  const words = state.q ? state.q.split(/\s+/) : [];
  return EPS.filter(
    e =>
      (skip === "year" || !state.year || e.y === state.year) &&
      (skip === "secs" || !state.secs.size || e.sec.some(s => state.secs.has(s))) &&
      words.every(w => e.f.includes(w)) &&
      (!tests.length || tests.some(f => f(e))),
  );
}

const phone = matchMedia("(max-width: 640px)");
const isOpen = () => $("panel").classList.contains("open");

function renderChips() {
  const base = filtered("themes");
  const row = $("chips"),
    keep = row.scrollLeft,
    open = isOpen();
  const focused = document.activeElement?.closest?.("#chips .chip");
  const refocus = focused && (focused.id ? "#xpand" : `[data-t="${focused.dataset.t}"]`);
  const dot = !open && (state.themes.size || state.secs.size || state.year) ? " dot" : "";
  const arrow = open ? "m6 15 6-6 6 6" : "m6 9 6 6 6-6";
  row.innerHTML =
    `<button class="chip xpand${dot}" id="xpand" aria-expanded="${open}" aria-controls="filters"
       aria-label="${open ? "Cerrar filtros" : "Ver todos los temas y filtros"}" title="${open ? "Cerrar" : "Ver todo"}">
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${arrow}"/></svg>
    </button>` +
    TAXONOMY.map(t => {
      const n = base.filter(e => e.th.includes(t.id)).length,
        on = state.themes.has(t.id);
      return `<button class="chip${on ? " on" : n ? "" : " zero"}" style="--h:${HUE[t.id]}" data-t="${esc(t.id)}" aria-pressed="${on}"${on || n ? "" : " disabled"}><span class="dot"></span>${esc(t.label)}<span class="n">${n}</span></button>`;
    }).join("");
  row.scrollLeft = keep;
  if (refocus) row.querySelector(refocus)?.focus({ preventScroll: true });
  const on = row.querySelector(".chip.on"),
    arrowW = $("xpand").offsetWidth + 16;
  if (on && row.scrollWidth > row.clientWidth) {
    const l = on.offsetLeft - row.offsetLeft,
      r = l + on.offsetWidth;
    if (l - arrowW < row.scrollLeft || r > row.scrollLeft + row.clientWidth - 40) row.scrollLeft = l - arrowW;
  }
  $("subs").innerHTML = TAXONOMY.filter(t => state.themes.has(t.id))
    .map(t =>
      t.subs
        .map(s => {
          const n = base.filter(e => e.s.includes(s.id)).length,
            on = state.subs.has(s.id);
          return `<button class="chip${on ? " on" : n ? "" : " zero"}" style="--h:${HUE[t.id]}" data-s="${esc(s.id)}" aria-pressed="${on}"${on || n ? "" : " disabled"}>${esc(s.label)}<span class="n">${n}</span></button>`;
        })
        .join(""),
    )
    .join("");
}

function renderSections() {
  const base = filtered("secs");
  const counts = Object.fromEntries(SECTIONS.map(s => [s.id, 0]));
  base.forEach(e => e.sec.forEach(s => counts[s]++));
  $("secs").innerHTML = SECTIONS.map(s => {
    const n = counts[s.id],
      on = state.secs.has(s.id);
    return `<button class="chip sec${on ? " on" : n ? "" : " zero"}" data-sec="${esc(s.id)}" aria-pressed="${on}"${on || n ? "" : " disabled"}>${esc(s.label)}<span class="n">${n}</span></button>`;
  }).join("");
}

function renderSuggest() {
  const q = state.q;
  const box = $("suggest");
  if (q.length < 2) {
    box.innerHTML = "";
    return;
  }
  const rank = f => (f.startsWith(q) || f.includes(` ${q}`) ? 0 : f.includes(q) ? 1 : -1);
  const items = [];
  TAXONOMY.forEach(t =>
    t.subs.forEach(s => {
      const r = rank(fold(s.label));
      if (r >= 0 && !state.subs.has(s.id))
        items.push({ r, kind: "s", id: s.id, label: s.label, h: HUE[t.id] });
    }),
  );
  TAXONOMY.forEach(t => {
    const r = rank(fold(t.label));
    if (r >= 0 && !state.themes.has(t.id))
      items.push({ r, kind: "t", id: t.id, label: t.label, h: HUE[t.id] });
  });
  SECTIONS.forEach(s => {
    const r = rank(fold(s.label));
    if (r >= 0 && !state.secs.has(s.id)) items.push({ r, kind: "sec", id: s.id, label: s.label });
  });
  const order = { t: 0, s: 1, sec: 2 };
  items.sort((a, b) => a.r - b.r || order[a.kind] - order[b.kind]);
  const kinds = { t: "Tema", s: "Tema", sec: "Sección" };
  box.innerHTML = items
    .slice(0, 8)
    .map(
      i =>
        `<button class="sug ${i.kind}"${i.h != null ? ` style="--h:${i.h}"` : ""} data-kind="${i.kind}" data-id="${esc(i.id)}"><small>${kinds[i.kind]}</small>${esc(i.label)}</button>`,
    )
    .join("");
}

function renderYears() {
  const base = filtered("year");
  const counts = YEARS.map(y => base.filter(e => e.y === y).length);
  const max = Math.max(1, ...counts);
  $("years").innerHTML = YEARS.map((y, i) => {
    const on = state.year === y;
    return `<button class="yr${!state.year || on ? " on" : ""}" data-y="${y}" data-tip="${y} · ${counts[i]}"
       aria-pressed="${on}">
       <i style="height:${Math.max(2, (counts[i] / max) * 30)}px"></i><span aria-hidden="true">${y.slice(2)}</span><b class="sr">${y}: ${counts[i]} episodios</b></button>`;
  }).join("");
}

function renderSummary(total) {
  const pill = (h, x, label) =>
    `<button class="pill" style="--h:${h}" data-x="${esc(x)}" aria-label="Quitar filtro ${esc(label)}">${esc(label)}<span aria-hidden="true">✕</span></button>`;
  const pills = [];
  for (const t of state.themes) {
    const picked = [...state.subs].filter(s => themeOf(s) === t);
    (picked.length ? picked : [t]).forEach(id => pills.push(pill(hue(id), id, LABEL[id])));
  }
  state.secs.forEach(s => pills.push(pill(30, `sec:${s}`, SECTION[s])));
  if (state.year) pills.push(pill(4, "year", state.year));
  if (state.q) pills.push(pill(220, "q", `“${state.raw}”`));
  $("summary").innerHTML =
    `<strong>${count(total)}</strong> episodios${pills.length ? " ·" : ""} ${pills.join("")}`;
  $("reset").hidden = !pills.length;
  $("done").textContent = `Ver ${count(total)} episodios`;
}

function row(e) {
  const tags =
    e.sec.map(s => `<button class="tag sec" data-sec="${esc(s)}">${esc(SECTION[s] || s)}</button>`).join("") +
    e.s
      .map(s => `<button class="tag" style="--h:${hue(s)}" data-s="${esc(s)}">${esc(LABEL[s] || s)}</button>`)
      .join("");
  const on = heard.has(e.u);
  return `<div class="row${on ? " heard" : ""}" data-u="${esc(e.u)}" style="--h:${e.s[0] ? hue(e.s[0]) : 0}">
    <time datetime="${e.d}"><button class="dot" aria-pressed="${on}" aria-label="Escuchado"></button>${e.nice}</time>
    <a class="title" href="${esc(e.u)}" target="_blank" rel="noopener">${esc(e.t)}</a>
    <div class="tags">${tags}</div>
  </div>`;
}

function renderList() {
  if (!loaded) return;
  const hits = filtered();
  renderSummary(hits.length);
  $("list").innerHTML = hits.length
    ? hits.slice(0, state.shown).map(row).join("")
    : `<div class="empty"><b>Sin resultados</b>Prueba con menos filtros o con otra búsqueda.</div>`;
  const left = hits.length - state.shown;
  $("more").innerHTML = left > 0 ? `<button id="moreBtn">Mostrar más · quedan ${count(left)}</button>` : "";
}

const FOCUS_AREAS = ["subs", "secs", "years", "summary", "suggest"];
const FOCUS_KEYS = ["s", "sec", "y", "x", "id"];

function focusSpot() {
  const a = document.activeElement;
  const area = a && FOCUS_AREAS.find(id => $(id).contains(a));
  if (!area) return null;
  const key = FOCUS_KEYS.find(k => a.dataset[k] != null);
  const buttons = [...$(area).querySelectorAll("button")];
  return { area, key, value: key && a.dataset[key], index: buttons.indexOf(a) };
}

function restoreFocus(spot) {
  if (!spot) return;
  const box = $(spot.area);
  const same = spot.key && box.querySelector(`button[data-${spot.key}="${CSS.escape(spot.value)}"]`);
  const buttons = [...box.querySelectorAll("button:not([disabled])")];
  const next = same || buttons[spot.index] || buttons[spot.index - 1] || $("q");
  next.focus({ preventScroll: true });
}

function saveFilters() {
  const { themes, subs, secs, auto, year, raw } = state;
  localStorage.setItem(
    "filters",
    JSON.stringify({ themes: [...themes], subs: [...subs], secs: [...secs], auto: [...auto], year, raw }),
  );
}
function loadFilters() {
  const f = JSON.parse(localStorage.getItem("filters") || "null");
  if (!f) return;
  const known = id => id in LABEL;
  f.themes.filter(known).forEach(t => state.themes.add(t));
  f.subs.filter(known).forEach(s => state.subs.add(s));
  f.auto.filter(known).forEach(t => state.auto.add(t));
  f.secs.filter(s => s in SECTION).forEach(s => state.secs.add(s));
  if (YEARS.includes(f.year)) state.year = f.year;
  if (f.raw) setQuery(f.raw);
}

function render() {
  if (!loaded) return;
  saveFilters();
  const spot = focusSpot();
  renderChips();
  renderSections();
  renderYears();
  renderSuggest();
  renderList();
  restoreFocus(spot);
}
function refresh() {
  state.shown = PAGE;
  render();
}

let timer;
function setQuery(raw) {
  clearTimeout(timer);
  $("q").value = raw;
  state.raw = raw.trim();
  state.q = fold(state.raw);
}

function dropSubs(t) {
  [...state.subs].filter(s => themeOf(s) === t).forEach(s => state.subs.delete(s));
}

function dropAutoTheme(t) {
  if (state.auto.has(t) && ![...state.subs].some(s => themeOf(s) === t)) {
    state.themes.delete(t);
    state.auto.delete(t);
  }
}

function toggleTheme(t) {
  state.auto.delete(t);
  if (state.themes.has(t)) {
    state.themes.delete(t);
    dropSubs(t);
  } else state.themes.add(t);
  refresh();
}

function pickSub(s) {
  const t = themeOf(s);
  if (!state.themes.has(t)) {
    state.themes.add(t);
    state.auto.add(t);
  }
  state.subs.add(s);
}

function addSub(s) {
  pickSub(s);
  refresh();
}

function toggleSub(s) {
  if (state.subs.has(s)) {
    state.subs.delete(s);
    dropAutoTheme(themeOf(s));
  } else pickSub(s);
  refresh();
}

function addFilter(kind, id) {
  if (kind === "t") {
    state.themes.add(id);
    state.auto.delete(id);
  } else if (kind === "s") pickSub(id);
  else if (kind === "sec") state.secs.add(id);
  refresh();
}

function removeFilter(x) {
  if (x === "year") state.year = null;
  else if (x.startsWith("sec:")) state.secs.delete(x.slice(4));
  else if (x === "q") setQuery("");
  else if (x.includes(".")) {
    state.subs.delete(x);
    dropAutoTheme(themeOf(x));
  } else state.themes.has(x) && toggleTheme(x);
  refresh();
}

function resetAll() {
  state.themes.clear();
  state.subs.clear();
  state.secs.clear();
  state.auto.clear();
  state.year = null;
  setQuery("");
  refresh();
}

function showSummary() {
  const p = $("panel");
  const stickyTop = parseFloat(getComputedStyle(p).top) || 0;
  const y = $("summary").getBoundingClientRect().top + scrollY - p.offsetHeight - stickyTop - 12;
  scrollTo({ top: Math.max(0, y) });
}

function fitPanel() {
  const p = $("panel");
  if (isOpen())
    p.style.maxHeight = `${Math.round((visualViewport?.height ?? innerHeight) - Math.max(0, p.getBoundingClientRect().top) - 8)}px`;
  else p.style.removeProperty("max-height");
}

function setOpen(open) {
  const p = $("panel");
  p.classList.toggle("open", open);
  document.documentElement.classList.toggle("lock", open && phone.matches);
  if (!open) {
    $("chips").scrollLeft = 0;
    p.scrollTop = 0;
  }
  fitPanel();
  renderChips();
}

document.addEventListener(
  "touchmove",
  ev => {
    if (document.documentElement.classList.contains("lock") && !ev.target.closest("#panel"))
      ev.preventDefault();
  },
  { passive: false },
);
addEventListener("resize", fitPanel);
visualViewport?.addEventListener("resize", fitPanel);
phone.addEventListener("change", () => setOpen(false));

$("chips").onclick = ev => {
  const b = ev.target.closest(".chip");
  if (!b) return;
  if (b.id === "xpand") setOpen(!isOpen());
  else toggleTheme(b.dataset.t);
};
$("subs").onclick = ev => {
  const b = ev.target.closest(".chip");
  if (b) toggleSub(b.dataset.s);
};
$("years").onclick = ev => {
  const b = ev.target.closest(".yr");
  if (!b) return;
  state.year = state.year === b.dataset.y ? null : b.dataset.y;
  refresh();
};
$("list").onclick = ev => {
  const r = ev.target.closest(".row");
  if (ev.target.closest(".dot")) return setHeard(r, r.dataset.u, !heard.has(r.dataset.u));
  if (ev.target.closest("a.title")) setHeard(r, r.dataset.u, true);
  const b = ev.target.closest(".tag");
  if (!b) return;
  if (b.dataset.sec) addFilter("sec", b.dataset.sec);
  else addSub(b.dataset.s);
  showSummary();
};
$("secs").onclick = ev => {
  const b = ev.target.closest(".chip");
  if (!b) return;
  const id = b.dataset.sec;
  state.secs.has(id) ? state.secs.delete(id) : state.secs.add(id);
  refresh();
};
$("suggest").onclick = ev => {
  const b = ev.target.closest(".sug");
  if (!b) return;
  setQuery("");
  addFilter(b.dataset.kind, b.dataset.id);
  $("q").focus();
};
$("summary").onclick = ev => {
  const b = ev.target.closest(".pill");
  if (b) removeFilter(b.dataset.x);
};
$("more").onclick = ev => {
  if (!ev.target.closest("#moreBtn")) return;
  const first = state.shown;
  state.shown += PAGE;
  renderList();
  $("list").querySelectorAll(".row a.title")[first]?.focus();
};
$("reset").onclick = resetAll;
$("done").onclick = () => {
  setOpen(false);
  showSummary();
};
$("q").oninput = ev => {
  clearTimeout(timer);
  const raw = ev.target.value;
  timer = setTimeout(() => {
    setQuery(raw);
    refresh();
  }, 150);
};

document.addEventListener("keydown", ev => {
  const typing = ev.target.closest?.("input, textarea, [contenteditable]");
  if (ev.key === "/" && !typing && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
    ev.preventDefault();
    $("q").focus();
  }
  if (ev.key === "Escape") {
    if (ev.target === $("q") && $("q").value) {
      setQuery("");
      refresh();
    } else if (isOpen()) setOpen(false);
    else $("q").blur();
  }
});

fetch("data.json")
  .then(r => {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  })
  .then(data => {
    prepare(data);
    loadFilters();
    loaded = true;
    render();
  })
  .catch(() => {
    $("summary").textContent = "No se han podido cargar los episodios. Prueba a recargar la página.";
  });
