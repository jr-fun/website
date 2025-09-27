/*
  Wallpaper Gallery Logic
  - Loads wallpapers from wallpapers.json (external URLs embedded as images)
  - Filters by category, tags, and search
  - Sorting by relevance, title or random
  - Lazy loads thumbnails
  - Lightbox viewer with prev/next and download/open actions
  - Theme toggle with localStorage persistence
*/

const state = {
  all: [], // full dataset
  filtered: [],
  selectedTags: new Set(),
  category: "",
  search: "",
  sort: "relevance",
  lightboxIndex: -1,
};

// Elements
const el = {
  gallery: document.getElementById("gallery"),
  stats: document.getElementById("statsBar"),
  search: document.getElementById("searchInput"),
  category: document.getElementById("categorySelect"),
  tagsToggle: document.getElementById("tagsToggle"),
  tagsPanel: document.getElementById("tagsPanel"),
  tagsList: document.getElementById("tagsList"),
  tagsApply: document.getElementById("tagsApply"),
  tagsClear: document.getElementById("tagsClear"),
  sort: document.getElementById("sortSelect"),
  reset: document.getElementById("resetBtn"),
  themeToggle: document.getElementById("themeToggle"),
  tmplCard: document.getElementById("cardTemplate"),
  // Lightbox
  lightbox: document.getElementById("lightbox"),
  lightboxImg: document.getElementById("lightboxImg"),
  lightboxCaption: document.getElementById("lightboxCaption"),
  lightboxClose: document.getElementById("lightboxClose"),
  lightboxPrev: document.getElementById("lightboxPrev"),
  lightboxNext: document.getElementById("lightboxNext"),
  lightboxOpen: document.getElementById("lightboxOpen"),
  lightboxDownload: document.getElementById("lightboxDownload"),
  lightboxCopy: document.getElementById("lightboxCopy"),
};

// Utilities
const debounce = (fn, ms = 250) => {
  let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
};

const uniqueSorted = (arr) => Array.from(new Set(arr)).sort((a,b)=>a.localeCompare(b));

const scoreRelevance = (item, q) => {
  if (!q) return 0;
  const hay = `${item.title} ${(item.tags||[]).join(" ")}`.toLowerCase();
  const idx = hay.indexOf(q);
  if (idx === -1) return 9999; // worse
  return idx; // earlier match is better
};

function applyThemeFromStorage() {
  const theme = localStorage.getItem("theme") || "dark";
  if (theme === "light") {
    document.documentElement.classList.add("light");
  } else {
    document.documentElement.classList.remove("light");
  }
}

function toggleTheme() {
  const isLight = document.documentElement.classList.toggle("light");
  localStorage.setItem("theme", isLight ? "light" : "dark");
}

// Data loading
async function loadData() {
  const res = await fetch("wallpapers.json", { cache: "no-cache" });
  if (!res.ok) throw new Error("Failed to load wallpapers.json");
  const data = await res.json();
  // normalize
  state.all = data.map((d, i) => ({
    id: d.id || `wp-${i}`,
    title: d.title || "Untitled",
    url: d.url,
    thumbnail: d.thumbnail || d.url,
    category: d.category || "Misc",
    tags: Array.isArray(d.tags) ? d.tags : [],
    author: d.author || "",
    source: d.source || d.url,
  }));
}

// Build controls from data
function populateCategories() {
  const cats = uniqueSorted(state.all.map(x => x.category).filter(Boolean));
  for (const c of cats) {
    const opt = document.createElement("option");
    opt.value = c; opt.textContent = c;
    el.category.appendChild(opt);
  }
}

function populateTags() {
  const tags = uniqueSorted(state.all.flatMap(x => x.tags || []));
  el.tagsList.innerHTML = "";
  for (const t of tags) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "tag-chip";
    chip.dataset.tag = t;
    chip.textContent = t;
    chip.addEventListener("click", () => {
      if (chip.classList.toggle("active")) state.selectedTags.add(t);
      else state.selectedTags.delete(t);
    });
    el.tagsList.appendChild(chip);
  }
}

// Filtering + sorting
function computeFiltered() {
  const q = state.search.trim().toLowerCase();
  let items = state.all.filter(item => {
    if (state.category && item.category !== state.category) return false;
    if (state.selectedTags.size) {
      const itags = new Set(item.tags || []);
      for (const t of state.selectedTags) { if (!itags.has(t)) return false; }
    }
    if (q) {
      const hay = `${item.title} ${(item.tags||[]).join(" ")}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  switch (state.sort) {
    case "title":
      items.sort((a,b)=>a.title.localeCompare(b.title));
      break;
    case "random":
      items.sort(()=>Math.random()-0.5);
      break;
    case "relevance":
    default:
      if (q) items.sort((a,b)=>scoreRelevance(a,q)-scoreRelevance(b,q));
      break;
  }

  state.filtered = items;
}

// Rendering
const io = new IntersectionObserver((entries)=>{
  for (const e of entries) {
    if (e.isIntersecting) {
      const img = e.target;
      img.src = img.dataset.src;
      io.unobserve(img);
    }
  }
}, { rootMargin: "200px" });

function renderStats() {
  const total = state.all.length;
  const shown = state.filtered.length;
  const parts = [];
  parts.push(`${shown} of ${total} wallpapers`);
  if (state.category) parts.push(`Category: ${state.category}`);
  if (state.selectedTags.size) parts.push(`Tags: ${Array.from(state.selectedTags).join(", ")}`);
  if (state.search) parts.push(`Search: "${state.search}"`);
  el.stats.textContent = parts.join(" • ");
}

function createCard(item, index) {
  const node = el.tmplCard.content.firstElementChild.cloneNode(true);
  const a = node.querySelector(".card-link");
  const img = node.querySelector("img");
  const title = node.querySelector(".title");
  const badges = node.querySelector(".badges");

  a.href = item.url;
  a.addEventListener("click", (ev) => {
    ev.preventDefault();
    openLightbox(index);
  });

  img.alt = item.title;
  img.dataset.src = item.thumbnail || item.url;
  img.referrerPolicy = "no-referrer"; // safer for some hosts
  io.observe(img);

  title.textContent = item.title;

  const cat = document.createElement("span");
  cat.className = "badge"; cat.textContent = item.category;
  badges.appendChild(cat);

  for (const t of item.tags || []) {
    const b = document.createElement("span");
    b.className = "badge"; b.textContent = t;
    badges.appendChild(b);
  }

  return node;
}

function renderGallery() {
  el.gallery.innerHTML = "";
  const frag = document.createDocumentFragment();
  state.filtered.forEach((item, i) => frag.appendChild(createCard(item, i)));
  el.gallery.appendChild(frag);
}

function update() {
  computeFiltered();
  renderStats();
  renderGallery();
}

// Lightbox
function openLightbox(index) {
  state.lightboxIndex = index;
  const item = state.filtered[index];
  if (!item) return;
  el.lightboxImg.src = item.url;
  el.lightboxImg.alt = item.title;
  el.lightboxCaption.textContent = item.title;
  el.lightboxOpen.href = item.source || item.url;
  el.lightboxDownload.href = item.url;
  el.lightbox.hidden = false;
  el.lightbox.setAttribute("aria-hidden", "false");
}

function closeLightbox() {
  state.lightboxIndex = -1;
  el.lightbox.hidden = true;
  el.lightbox.setAttribute("aria-hidden", "true");
  el.lightboxImg.removeAttribute("src");
}

function stepLightbox(delta) {
  if (state.lightboxIndex < 0) return;
  const n = state.filtered.length;
  const idx = (state.lightboxIndex + delta + n) % n;
  openLightbox(idx);
}

function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const ta = document.createElement("textarea");
  ta.value = text; document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); } finally { document.body.removeChild(ta); }
}

function bindEvents() {
  // Search
  el.search.addEventListener("input", debounce((e)=>{
    state.search = e.target.value || ""; update();
  }, 200));

  // Category
  el.category.addEventListener("change", (e)=>{
    state.category = e.target.value || ""; update();
  });

  // Tags panel toggle
  el.tagsToggle.addEventListener("click", () => {
    const isHidden = el.tagsPanel.hasAttribute("hidden");
    if (isHidden) el.tagsPanel.removeAttribute("hidden");
    else el.tagsPanel.setAttribute("hidden", "");
    el.tagsToggle.setAttribute("aria-expanded", String(isHidden));
  });

  // Tags actions
  el.tagsClear.addEventListener("click", () => {
    state.selectedTags.clear();
    for (const btn of el.tagsList.querySelectorAll(".tag-chip.active")) btn.classList.remove("active");
  });
  el.tagsApply.addEventListener("click", () => { update(); });

  // Sort
  el.sort.addEventListener("change", (e)=>{
    state.sort = e.target.value; update();
  });

  // Reset
  el.reset.addEventListener("click", () => {
    state.selectedTags.clear();
    state.category = "";
    state.search = "";
    state.sort = "relevance";
    el.category.value = "";
    el.search.value = "";
    el.sort.value = "relevance";
    for (const btn of el.tagsList.querySelectorAll(".tag-chip.active")) btn.classList.remove("active");
    update();
  });

  // Theme
  el.themeToggle.addEventListener("click", toggleTheme);

  // Lightbox
  el.lightboxClose.addEventListener("click", closeLightbox);
  el.lightboxPrev.addEventListener("click", () => stepLightbox(-1));
  el.lightboxNext.addEventListener("click", () => stepLightbox(1));
  el.lightbox.addEventListener("click", (e)=>{ if (e.target === el.lightbox) closeLightbox(); });
  document.addEventListener("keydown", (e)=>{
    if (state.lightboxIndex >= 0) {
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") stepLightbox(-1);
      else if (e.key === "ArrowRight") stepLightbox(1);
    }
  });

  el.lightboxCopy.addEventListener("click", async () => {
    const item = state.filtered[state.lightboxIndex];
    if (!item) return;
    try {
      await copyToClipboard(item.url);
      el.lightboxCopy.textContent = "Copied!";
      setTimeout(()=>{ el.lightboxCopy.textContent = "Copy URL"; }, 1200);
    } catch {}
  });
}

async function boot() {
  applyThemeFromStorage();
  await loadData();
  populateCategories();
  populateTags();
  bindEvents();
  update();
}

boot().catch(err => {
  console.error(err);
  el.stats.textContent = "Failed to load wallpapers. Check console.";
});
