"use strict";

const DATA_URL = "./data/vidya.json";
const LANG_KEY = "vidyaSahaayaLanguage";
const PROFILE_KEY = "vidyaSahaayaProfile";
const SAVED_KEY = "vidyaSahaayaSaved";
const COMPARE_KEY = "vidyaSahaayaCompare";
const LANG_INDEX = { en: 0, kn: 1, hi: 2 };
const STATES = ["Karnataka", "Maharashtra", "Uttar Pradesh", "Other State / UT", "All India"];
const EDU_KEYS = ["school10", "puc", "diploma", "ug", "pg"];
const COURSE_KEYS = ["eng", "medical", "science", "arts", "generalCourse"];
const CATEGORY_KEYS = ["general", "obc", "sc", "st", "minority", "ews"];
const INCOME_KEYS = ["below1", "income1_25", "income25_45", "income45_8", "noLimit"];
const WELFARE_TYPES = ["loan", "coaching", "hostel", "internship", "school"];
const FILTER_STATE = { scholarships: {}, welfare: {} };

let data;
let lang = "en";
let page = "home";
let welfareTab = "all";
let profile = { name: "", state: "Karnataka", education: "", income: "", category: "" };
let savedIds = [];
let compareIds = [];
let activeModalId = null;

const $ = (selector) => document.querySelector(selector);
const t = (key) => data.labels[key]?.[LANG_INDEX[lang]] ?? data.labels[key]?.[0] ?? key;
const tx = (values) => Array.isArray(values) ? (values[LANG_INDEX[lang]] ?? values[0] ?? "") : String(values ?? "");
const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);
const options = (keys, selected = "", includeAll = true) => `${includeAll ? `<option value="">${esc(t("all"))}</option>` : ""}${keys.map((key) => `<option value="${esc(key)}" ${selected === key ? "selected" : ""}>${esc(t(key))}</option>`).join("")}`;
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch (error) { console.error(`Unable to read ${key}`, error); return fallback; }
};
const save = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); }
  catch (error) { console.error(`Unable to save ${key}`, error); }
};
const byId = (id) => data.items.find((item) => item.id === id);
const currentFilters = () => FILTER_STATE[page === "welfare" ? "welfare" : "scholarships"];
const stateKey = (state) => state === "All India" ? "all" : state === "Other State / UT" ? "other" : state.toLowerCase().replaceAll(" ", "_");
const stateLabel = (state) => {
  const names = {
    Karnataka: ["Karnataka", "ಕರ್ನಾಟಕ", "कर्नाटक"],
    Maharashtra: ["Maharashtra", "ಮಹಾರಾಷ್ಟ್ರ", "महाराष्ट्र"],
    "Uttar Pradesh": ["Uttar Pradesh", "ಉತ್ತರ ಪ್ರದೇಶ", "उत्तर प्रदेश"],
    "Other State / UT": ["Other State / UT", "ಇತರೆ ರಾಜ್ಯ / ಕೇಂದ್ರಾಡಳಿತ ಪ್ರದೇಶ", "अन्य राज्य / केंद्र शासित प्रदेश"],
    "All India": ["All India", "ಅಖಿಲ ಭಾರತ", "अखिल भारत"]
  };
  return tx(names[state] || [state, state, state]);
};

function renderNav() {
  const nav = [
    ["home", "navHome"],
    ["scholarships", "navScholarships"],
    ["welfare", "navWelfare"],
    ["saved", "navSaved"]
  ].map(([key, label]) => `<button type="button" class="${page === key ? "active" : ""}" ${key === "saved" ? 'data-action="open-saved"' : `data-page="${key}"`}>${esc(t(label))}${key === "saved" ? ` <span class="nav-count">${savedIds.length}</span>` : ""}</button>`).join("");
  $("#primary-nav").innerHTML = nav;
  $("#mobile-nav").innerHTML = nav;
  $("#language-switch").setAttribute("aria-label", t("language"));
  $("#footer-note").textContent = t("footerNote");
  $("#brand-tagline").textContent = t("brandTagline");
  document.querySelectorAll(".drawer-close, .modal-close").forEach((button) => button.setAttribute("aria-label", t("close")));
  $(".brand").setAttribute("aria-label", `${t("brand")} ${t("navHome")}`);
  $(".menu-toggle").setAttribute("aria-label", t("menuAria"));
  $("#primary-nav").setAttribute("aria-label", t("mainNav"));
  $("#mobile-nav").setAttribute("aria-label", t("mainNav"));
  document.querySelectorAll("[data-lang]").forEach((button) => {
    button.classList.toggle("active", button.dataset.lang === lang);
    button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
  });
  document.documentElement.lang = lang;
  document.title = t("pageTitle");
}

function renderHome() {
  const stateOptions = STATES.map((state) => `<option value="${esc(state)}" ${profile.state === state ? "selected" : ""}>${esc(stateLabel(state))}</option>`).join("");
  const greeting = profile.name ? `<p class="profile-greeting">${esc(t("homeWelcome"))}, <strong>${esc(profile.name)}</strong></p>` : "";
  $("#app").innerHTML = `
    <section class="hero">
      <div class="hero-copy"><span class="eyebrow">${esc(t("heroKicker"))}</span><h1>${esc(t("heroTitle"))}</h1><p>${esc(t("heroBody"))}</p></div>
      <div class="hero-orbit" aria-hidden="true"><span>ವ</span><i>✦</i></div>
    </section>
    ${greeting}
    <section class="profile-card" aria-labelledby="profile-title">
      <div class="section-title"><span class="step-number">01</span><div><h2 id="profile-title">${esc(t("profileHeading"))}</h2><p>${esc(t("incomeHint"))}</p></div></div>
      <form id="profile-form" class="profile-grid">
        <label class="field"><span>${esc(t("name"))}</span><input name="name" maxlength="80" autocomplete="name" placeholder="${esc(t("namePlaceholder"))}" value="${esc(profile.name)}"></label>
        <label class="field"><span>${esc(t("state"))}</span><select name="state">${stateOptions}</select></label>
        <label class="field"><span>${esc(t("education"))}</span><select name="education"><option value="">${esc(t("select"))}</option>${options(EDU_KEYS, profile.education, false)}</select></label>
        <label class="field"><span>${esc(t("income"))}</span><select name="income"><option value="">${esc(t("select"))}</option>${options(INCOME_KEYS, profile.income, false)}</select></label>
        <label class="field"><span>${esc(t("category"))}</span><select name="category"><option value="">${esc(t("select"))}</option>${options(CATEGORY_KEYS, profile.category, false)}</select></label>
        <button class="button button-primary" type="submit">${esc(t("saveProfile"))}<span aria-hidden="true">→</span></button>
      </form>
    </section>
    <section class="portals" aria-labelledby="portals-title">
      <div class="section-title"><span class="step-number">02</span><div><h2 id="portals-title">${esc(t("portalsHeading"))}</h2></div></div>
      <div class="portal-grid">
        <button class="portal-card scholarship-portal" type="button" data-page="scholarships">
          <span class="portal-icon" aria-hidden="true">🎓</span><span class="portal-tag">${esc(t("financialTag"))}</span>
          <h3>${esc(t("scholarPortalTitle"))}</h3><p>${esc(t("scholarPortalBody"))}</p><span class="portal-arrow" aria-hidden="true">↗</span>
        </button>
        <button class="portal-card welfare-portal" type="button" data-page="welfare">
          <span class="portal-icon" aria-hidden="true">🏛️</span><span class="portal-tag">${esc(t("welfareTag"))}</span>
          <h3>${esc(t("welfarePortalTitle"))}</h3><p>${esc(t("welfarePortalBody"))}</p><span class="portal-arrow" aria-hidden="true">↗</span>
        </button>
      </div>
    </section>`;
}

function field(key, labelKey, selectOptions, required = false) {
  const selected = currentFilters()[key] ?? "";
  const mapped = selectOptions.map((option) => Array.isArray(option) ? option : [option, option]);
  return `<label class="filter-field"><span>${esc(t(labelKey))}</span><select data-filter="${key}" ${required ? 'aria-required="true"' : ""}><option value="">${esc(t("all"))}</option>${mapped.map(([value, label]) => `<option value="${esc(value)}" ${selected === value ? "selected" : ""}>${esc(t(label))}</option>`).join("")}</select></label>`;
}

function renderScholarFilters() {
  return `
    ${field("education", "education", EDU_KEYS)}
    ${field("course", "course", COURSE_KEYS)}
    ${field("category", "category", CATEGORY_KEYS)}
    ${field("income", "income", INCOME_KEYS)}
    ${field("gender", "gender", ["male", "female", "otherGender"])}
    ${field("marks", "marks", ["marksBelow60", "marks60_75", "marksAbove75"])}
    <label class="filter-field"><span>${esc(t("domicile"))}</span><select data-filter="state"><option value="">${esc(t("all"))}</option>${STATES.map((state) => `<option value="${esc(stateKey(state))}" ${currentFilters().state === stateKey(state) ? "selected" : ""}>${esc(stateLabel(state))}</option>`).join("")}</select></label>
    <fieldset class="special-filters"><legend>${esc(t("special"))}</legend>
      ${[["disability", "disability"], ["orphan", "orphan"], ["serviceWard", "serviceWard"]].map(([value, key]) => `<label><input type="checkbox" data-status="${value}" ${currentFilters().status?.includes(value) ? "checked" : ""}><span>${esc(t(key))}</span></label>`).join("")}
    </fieldset>`;
}

function renderWelfareFilters() {
  return `
    ${field("type", "schemeType", [["loan","typeLoan"],["coaching","typeCoaching"],["hostel","typeHostel"],["internship","typeInternship"],["school","typeSchool"]])}
    ${field("stage", "stage", [["school","stageSchool"],["college","stageCollege"],["graduate","stageGraduate"]])}
    ${field("income", "income", INCOME_KEYS)}
    ${field("category", "category", CATEGORY_KEYS)}
    ${field("ration", "ration", ["bpl", "apl", "any"])}
    ${field("away", "away", [["yes","yes"],["no","no"]])}
    ${field("coaching", "exam", [["jee","examJee"],["neet","examNeet"],["cat","examCat"],["clat","examClat"],["gre","examGre"],["any","examAny"]])}`;
}

function getScholarships() {
  const selected = FILTER_STATE.scholarships;
  const profileState = selected.state || stateKey(profile.state);
  return data.items.filter((item) => item.group === "scholarship").map((item) => {
    let misses = 0;
    for (const key of ["education", "course", "category", "income", "gender", "marks"]) {
      const value = selected[key] || "";
      if (!value) continue;
      if (!item[key]?.includes(value)) {
        if (["education", "category", "income"].includes(key)) return { item, misses: 99 };
        misses++;
      }
    }
    if (profileState === "all" ? !item.state.includes("all") : !item.state.includes("all") && !item.state.includes(profileState)) return { item, misses: 99 };
    for (const status of selected.status || []) if (!item.status?.includes(status)) misses++;
    return { item, misses };
  }).filter(({ misses }) => misses <= 1).sort((a, b) => a.misses - b.misses || tx(a.item.title).localeCompare(tx(b.item.title)));
}

function getWelfare() {
  const selected = FILTER_STATE.welfare;
  const category = selected.type || (welfareTab === "all" ? "" : welfareTab);
  return data.items.filter((item) => item.group === "welfare").map((item) => {
    let misses = 0;
    if (category && item.type !== category) return { item, misses: 99 };
    for (const key of ["stage", "income", "category", "ration", "away", "coaching"]) {
      const value = selected[key] || "";
      if (!value || value === "any" || (key === "ration" && item.ration?.includes("any"))) continue;
      const schemeKey = key === "coaching" ? "exams" : key;
      if (key === "coaching" && item.type !== "coaching") return { item, misses: 99 };
      if (!item[schemeKey]?.includes(value)) {
        if (["stage", "income", "category"].includes(key)) return { item, misses: 99 };
        misses++;
      }
    }
    return { item, misses };
  }).filter(({ misses }) => misses <= 1).sort((a, b) => a.misses - b.misses || tx(a.item.title).localeCompare(tx(b.item.title)));
}

function documentList(item, compact = false) {
  return `<ul class="${compact ? "document-list compact" : "document-list"}">${item.docs.map((key) => `<li><span aria-hidden="true">✓</span>${esc(tx(data.documentLabels[key]))}</li>`).join("")}</ul>`;
}

function badgeLabel(misses) {
  return misses === 0 ? t("eligible") : t("almost");
}

function renderCard(result, group) {
  const { item, misses } = result;
  const saved = savedIds.includes(item.id);
  const isWelfare = group === "welfare";
  const filters = isWelfare ? FILTER_STATE.welfare : FILTER_STATE.scholarships;
  const profileReady = isWelfare
    ? ["type", "stage", "income", "category"].every((key) => Boolean(filters[key]))
    : ["education", "income", "category"].every((key) => Boolean(filters[key]));
  const score = misses || (profileReady ? 0 : 1);
  return `<article class="scheme-card ${isWelfare ? "welfare-card" : "scholar-card"}">
    <div class="card-top"><span class="match-badge ${score ? "almost" : ""}"><i aria-hidden="true">${score ? "!" : "✓"}</i>${esc(badgeLabel(score))}</span><button type="button" class="bookmark ${saved ? "is-saved" : ""}" data-save="${esc(item.id)}" aria-label="${esc(saved ? t("bookmarked") : t("bookmark"))}" aria-pressed="${saved}">${saved ? "★" : "☆"}</button></div>
    <div class="authority">${esc(item.authority)}</div><h2>${esc(tx(item.title))}</h2>
    <div class="benefit-box"><span>${esc(t(isWelfare ? "benefitType" : "benefit"))}</span><p>${esc(tx(item.benefit))}</p></div>
    <p class="eligibility-copy">${esc(tx(item.eligibility))}</p>
    <div class="card-tags">${(item.category || []).slice(0, 4).map((tag) => `<span>${esc(t(tag))}</span>`).join("")}</div>
    <div class="deadline-row"><span aria-hidden="true">◷</span><strong>${esc(t("deadline"))}:</strong> ${esc(t(item.deadline || "annualWindow"))}</div>
    ${isWelfare ? `<div class="checklist-heading">${esc(t("matchedChecklist"))}</div><ul class="match-checks"><li>✓ ${esc(t("stage"))}: ${esc((item.stage || []).map((s) => t(`stage${s[0].toUpperCase()}${s.slice(1)}`)).join(", "))}</li><li>✓ ${esc(t("income"))}: ${esc((item.income || []).map((s) => t(s)).join(", "))}</li><li>✓ ${esc(t("category"))}: ${esc((item.category || []).map((s) => t(s)).join(", "))}</li></ul>` : ""}
    <div class="card-actions">
      <button type="button" class="button button-outline" data-details="${esc(item.id)}">${esc(t("viewDetails"))}</button>
      <a class="button button-quiet" href="${esc(item.portal)}" target="_blank" rel="noopener noreferrer">${esc(t("officialLink"))} ↗</a>
      ${isWelfare ? `<button type="button" class="button button-compare ${compareIds.includes(item.id) ? "chosen" : ""}" data-compare="${esc(item.id)}" aria-pressed="${compareIds.includes(item.id)}">${compareIds.includes(item.id) ? "✓ " : "+ "}${esc(t("compare"))}</button>` : ""}
    </div>
  </article>`;
}

function renderChecker() {
  const isWelfare = page === "welfare";
  const results = isWelfare ? getWelfare() : getScholarships();
  const tabs = isWelfare ? `<div class="pill-tabs" role="tablist">${[["all", "allCategories"], ...WELFARE_TYPES.map((type) => [type, { loan: "loans", coaching: "coaching", hostel: "hostels", internship: "internships", school: "schoolWelfare" }[type]])].map(([value, key]) => `<button type="button" role="tab" data-welfare-tab="${value}" aria-selected="${(FILTER_STATE.welfare.type || welfareTab) === value}">${esc(t(key))}</button>`).join("")}</div>` : "";
  const filters = isWelfare ? renderWelfareFilters() : renderScholarFilters();
  $("#app").innerHTML = `
    <div class="checker-layout ${isWelfare ? "welfare-layout" : "scholar-layout"}">
      <aside class="filter-sidebar">
        <div class="filter-sidebar-heading"><span class="filter-icon" aria-hidden="true">${isWelfare ? "⌘" : "⌕"}</span><div><p class="eyebrow-small">${esc(t("profileMatch"))}</p><h2>${esc(t("filterHeading"))}</h2></div></div>
        <div class="filter-controls">${filters}</div>
        <button type="button" class="button button-reset" data-action="reset">${esc(t("reset"))}</button>
      </aside>
      <section class="results-pane">
        <header class="results-header"><div><p class="eyebrow-small">${isWelfare ? esc(t("navWelfare")) : esc(t("navScholarships"))}</p><h1>${esc(t(isWelfare ? "checkerWelfareTitle" : "checkerScholarTitle"))}</h1><p>${esc(t(isWelfare ? "checkerWelfareIntro" : "checkerScholarIntro"))}</p></div><div class="results-count"><strong>${results.length}</strong><span>${esc(t("showing"))}<br>${esc(t(isWelfare ? "matchesWelfare" : "matchesScholar"))}</span></div></header>
        ${tabs}
        ${results.length ? `<div class="scheme-grid">${results.map((result) => renderCard(result, isWelfare ? "welfare" : "scholarship")).join("")}</div>` : `<div class="empty-state"><span aria-hidden="true">⌕</span><h2>${esc(t("emptyTitle"))}</h2><p>${esc(t("emptyBody"))}</p><button class="button button-primary" data-action="reset">${esc(t("reset"))}</button></div>`}
        ${isWelfare ? `<button class="compare-fab" type="button" data-action="compare-drawer">${esc(t("compareDrawer"))}<span>${compareIds.length}</span></button>` : ""}
      </section>
    </div>`;
}

function renderSaved() {
  const items = savedIds.map(byId).filter(Boolean);
  $("#app").innerHTML = `<section class="saved-page"><header class="results-header"><div><p class="eyebrow-small">${esc(t("navSaved"))}</p><h1>${esc(t("savedTitle"))}</h1><p>${esc(t("savedHint"))}</p></div><button class="button button-primary" type="button" data-action="print" ${items.length ? "" : "disabled"}>▣ ${esc(t("print"))}</button></header>
    ${items.length ? `<div class="scheme-grid">${items.map((item) => renderCard({ item, misses: 0 }, item.group)).join("")}</div>` : `<div class="empty-state"><span aria-hidden="true">☆</span><h2>${esc(t("noSaved"))}</h2><p>${esc(t("savedHint"))}</p><button class="button button-primary" data-page="scholarships">${esc(t("navScholarships"))}</button></div>`}
    <section class="print-only"><h1>${esc(t("savedTitle"))} — VidyaSahaaya</h1><ul>${[...new Set(items.flatMap((item) => item.docs))].map((key) => `<li>□ ${esc(tx(data.documentLabels[key]))}</li>`).join("")}</ul>${items.map((item) => `<article><h2>${esc(tx(item.title))}</h2><p>${esc(tx(item.benefit))}</p><p>${esc(item.portal)}</p></article>`).join("")}</section>
  </section>`;
}

function render() {
  renderNav();
  if (page === "home") renderHome();
  else if (page === "saved") renderSaved();
  else renderChecker();
  if (!$("#drawer").hidden) populateDrawer($("#drawer").dataset.mode || "saved");
  if (activeModalId) populateModal(activeModalId);
}

function openModal(id) {
  activeModalId = id;
  populateModal(id);
  $("#modal").hidden = false;
  $(".modal-close").focus();
}

function populateModal(id) {
  const item = byId(id);
  if (!item) return;
  $("#modal-content").innerHTML = `<p class="eyebrow-small">${esc(item.authority)}</p><h2 id="modal-title">${esc(tx(item.title))}</h2><div class="benefit-box"><span>${esc(t("benefit"))}</span><p>${esc(tx(item.benefit))}</p></div><h3>${esc(t("eligibility"))}</h3><p>${esc(tx(item.eligibility))}</p><h3>${esc(t("deadline"))}</h3><p>${esc(t(item.deadline || "annualWindow"))}</p><h3>${esc(t("documents"))}</h3>${documentList(item)}<h3>${esc(t("steps"))}</h3><ol><li>${esc(t("annualWindow"))}</li><li>${esc(t("officialLink"))}: <a href="${esc(item.portal)}" target="_blank" rel="noopener noreferrer">${esc(item.portal)}</a></li><li>${esc(t("disclaimer"))}</li></ol><div class="official-note">${esc(t("disclaimer"))}</div>`;
}

function populateDrawer(mode) {
  const drawer = $("#drawer-content");
  $("#drawer").dataset.mode = mode;
  if (mode === "compare") {
    const items = compareIds.map(byId).filter(Boolean);
    drawer.innerHTML = `<p class="eyebrow-small">${esc(t("navWelfare"))}</p><h2 id="drawer-title">${esc(t("compareDrawer"))}</h2><p>${esc(t("compareHint"))}</p>${items.length ? `<div class="compare-table"><div class="compare-labels"><b>${esc(t("provider"))}</b><b>${esc(t("benefit"))}</b><b>${esc(t("eligibility"))}</b><b>${esc(t("documents"))}</b></div>${items.map((item) => `<article class="compare-column"><h3>${esc(tx(item.title))}</h3><b>${esc(item.authority)}</b><p>${esc(tx(item.benefit))}</p><p>${esc(tx(item.eligibility))}</p>${documentList(item, true)}<button class="text-button" type="button" data-remove-compare="${esc(item.id)}">${esc(t("remove"))}</button></article>`).join("")}</div>` : `<div class="empty-state"><p>${esc(t("compareHint"))}</p></div>`}`;
  } else {
    const items = savedIds.map(byId).filter(Boolean);
    drawer.innerHTML = `<p class="eyebrow-small">${esc(t("navSaved"))}</p><h2 id="drawer-title">${esc(t("savedTitle"))}</h2><p>${esc(t("savedHint"))}</p>${items.length ? `<button class="button button-primary print-button" type="button" data-action="print">▣ ${esc(t("print"))}</button><div class="drawer-items">${items.map((item) => `<article><div><h3>${esc(tx(item.title))}</h3><p>${esc(item.authority)}</p></div><button class="bookmark is-saved" data-save="${esc(item.id)}" aria-pressed="true" aria-label="${esc(t("remove"))}">★</button></article>`).join("")}</div>` : `<div class="empty-state"><p>${esc(t("noSaved"))}</p></div>`}`;
  }
}

function setPage(next) {
  page = next;
  $("#drawer").hidden = true;
  $("#mobile-nav").classList.remove("open");
  $(".menu-toggle").setAttribute("aria-expanded", "false");
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function persistProfile() {
  save(PROFILE_KEY, profile);
}

function applyProfileFilters() {
  for (const key of ["education", "income", "category"]) {
    if (profile[key]) {
      FILTER_STATE.scholarships[key] = profile[key];
      FILTER_STATE.welfare[key] = profile[key];
    } else {
      delete FILTER_STATE.scholarships[key];
      delete FILTER_STATE.welfare[key];
    }
  }
  if (profile.education) FILTER_STATE.welfare.stage = ["school10", "puc"].includes(profile.education) ? "school" : "college";
  else delete FILTER_STATE.welfare.stage;
}

document.addEventListener("click", (event) => {
  const target = event.target.closest("button, a");
  if (!target) return;
  if (target.matches("[data-action='home']")) {
    setPage("home");
  } else if (target.matches("[data-lang]")) {
    lang = target.dataset.lang;
    try { localStorage.setItem(LANG_KEY, lang); }
    catch (error) { console.error(`Unable to save ${LANG_KEY}`, error); }
    render();
  } else if (target.matches("[data-page]")) {
    setPage(target.dataset.page);
  } else if (target.matches("[data-welfare-tab]")) {
    welfareTab = target.dataset.welfareTab;
    FILTER_STATE.welfare.type = welfareTab === "all" ? "" : welfareTab;
    render();
  } else if (target.matches("[data-save]")) {
    const { save: id } = target.dataset;
    savedIds = savedIds.includes(id) ? savedIds.filter((saved) => saved !== id) : [...savedIds, id];
    save(SAVED_KEY, savedIds);
    render();
  } else if (target.matches("[data-details]")) {
    openModal(target.dataset.details);
  } else if (target.matches("[data-compare]")) {
    const id = target.dataset.compare;
    if (compareIds.includes(id)) compareIds = compareIds.filter((saved) => saved !== id);
    else if (compareIds.length < 3) compareIds.push(id);
    else window.alert(t("comparisonFull"));
    save(COMPARE_KEY, compareIds);
    render();
  } else if (target.matches("[data-remove-compare]")) {
    compareIds = compareIds.filter((id) => id !== target.dataset.removeCompare);
    save(COMPARE_KEY, compareIds);
    render();
  } else if (target.matches("[data-action='reset']")) {
    FILTER_STATE[page === "welfare" ? "welfare" : "scholarships"] = {};
    if (page === "welfare") welfareTab = "all";
    render();
  } else if (target.matches("[data-action='print']")) {
    if (page !== "saved") setPage("saved");
    window.print();
  } else if (target.matches("[data-action='compare-drawer']")) {
    $("#drawer").hidden = false;
    populateDrawer("compare");
  } else if (target.matches("[data-action='close-drawer']")) {
    $("#drawer").hidden = true;
  } else if (target.matches("[data-action='close-modal']")) {
    $("#modal").hidden = true;
    activeModalId = null;
  } else if (target.matches("[data-action='menu']")) {
    const open = $("#mobile-nav").classList.toggle("open");
    target.setAttribute("aria-expanded", String(open));
  } else if (target.matches("[data-action='open-saved']")) {
    $("#drawer").hidden = false;
    populateDrawer("saved");
    $("#mobile-nav").classList.remove("open");
  }
});

document.addEventListener("change", (event) => {
  const control = event.target;
  if (control.matches("[data-filter]")) {
    currentFilters()[control.dataset.filter] = control.value;
    if (page === "welfare" && control.dataset.filter === "type") welfareTab = control.value || "all";
    render();
  } else if (control.matches("[data-status]")) {
    const filters = FILTER_STATE.scholarships;
    const statuses = new Set(filters.status || []);
    if (control.checked) statuses.add(control.dataset.status);
    else statuses.delete(control.dataset.status);
    filters.status = [...statuses];
    render();
  }
});

document.addEventListener("submit", (event) => {
  if (!event.target.matches("#profile-form")) return;
  event.preventDefault();
  const values = new FormData(event.target);
  profile = {
    name: String(values.get("name") || "").trim(),
    state: String(values.get("state") || "Karnataka"),
    education: String(values.get("education") || ""),
    income: String(values.get("income") || ""),
    category: String(values.get("category") || "")
  };
  applyProfileFilters();
  persistProfile();
  render();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    $("#modal").hidden = true;
    $("#drawer").hidden = true;
    activeModalId = null;
  }
});

async function start() {
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) throw new Error(`Scheme dataset failed to load (${response.status}).`);
    data = await response.json();
    if (!data.labels || !Array.isArray(data.items)) throw new Error("Dataset has an invalid structure.");
    lang = ["en", "kn", "hi"].includes(localStorage.getItem(LANG_KEY)) ? localStorage.getItem(LANG_KEY) : "en";
    const storedProfile = read(PROFILE_KEY, {});
    if (storedProfile && typeof storedProfile === "object" && !Array.isArray(storedProfile)) {
      profile = {
        name: typeof storedProfile.name === "string" ? storedProfile.name : "",
        state: STATES.includes(storedProfile.state) ? storedProfile.state : "Karnataka",
        education: EDU_KEYS.includes(storedProfile.education) ? storedProfile.education : "",
        income: INCOME_KEYS.includes(storedProfile.income) ? storedProfile.income : "",
        category: CATEGORY_KEYS.includes(storedProfile.category) ? storedProfile.category : ""
      };
    }
    applyProfileFilters();
    const storedSaved = read(SAVED_KEY, []);
    savedIds = Array.isArray(storedSaved) ? storedSaved.filter((id) => byId(id)) : [];
    const storedCompare = read(COMPARE_KEY, []);
    compareIds = Array.isArray(storedCompare) ? storedCompare.filter((id) => byId(id) && byId(id).group === "welfare").slice(0, 3) : [];
    render();
  } catch (error) {
    console.error("VidyaSahaaya startup failed:", error);
    $("#app").innerHTML = `<div class="load-error"><strong>Unable to load the local scheme data.</strong><p>Reload the page and ensure data/vidya.json is available.</p></div>`;
  }
}

start();
