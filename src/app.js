const PAGE = 25;
let TAXONOMY = [],
  EPS = [],
  YEARS = [];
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
  });
  YEARS = [...new Set(EPS.map(e => e.y))].sort();
}

let loaded = false;
const state = { themes: new Set(), subs: new Set(), year: null, q: "", raw: "", shown: PAGE };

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
  const dot = !open && (state.themes.size || state.year) ? " dot" : "";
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
  if (state.year) pills.push(pill(4, "year", state.year));
  if (state.q) pills.push(pill(220, "q", `“${state.raw}”`));
  $("summary").innerHTML =
    `<strong>${count(total)}</strong> episodios${pills.length ? " ·" : ""} ${pills.join("")}`;
  $("reset").hidden = !pills.length;
  $("done").textContent = `Ver ${count(total)} episodios`;
}

function row(e) {
  const tags = e.s
    .map(s => `<button class="tag" style="--h:${hue(s)}" data-s="${esc(s)}">${esc(LABEL[s] || s)}</button>`)
    .join("");
  return `<div class="row" style="--h:${e.s[0] ? hue(e.s[0]) : 0}">
    <time datetime="${e.d}">${e.nice}</time>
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

function render() {
  if (!loaded) return;
  renderChips();
  renderYears();
  renderList();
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

function toggleTheme(t) {
  if (state.themes.has(t)) {
    state.themes.delete(t);
    [...state.subs].filter(s => themeOf(s) === t).forEach(s => state.subs.delete(s));
  } else state.themes.add(t);
  refresh();
}

function addSub(s) {
  state.themes.add(themeOf(s));
  state.subs.add(s);
  refresh();
}

function toggleSub(s) {
  state.themes.add(themeOf(s));
  state.subs.has(s) ? state.subs.delete(s) : state.subs.add(s);
  refresh();
}

function removeFilter(x) {
  if (x === "year") state.year = null;
  else if (x === "q") setQuery("");
  else if (x.includes(".")) state.subs.delete(x);
  else state.themes.has(x) && toggleTheme(x);
  refresh();
}

function resetAll() {
  state.themes.clear();
  state.subs.clear();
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
  const b = ev.target.closest(".tag");
  if (!b) return;
  addSub(b.dataset.s);
  showSummary();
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
    loaded = true;
    render();
  })
  .catch(() => {
    $("summary").textContent = "No se han podido cargar los episodios. Prueba a recargar la página.";
  });
