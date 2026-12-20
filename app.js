"use strict";

const LANG_INDEX = { en: 0, kn: 1, hi: 2 };
const DEFAULT_STATE = "All India / Central Schemes";
const FILTER_SECTIONS = ["students", "business", "health", "farmers", "ration"];
const PROFILE_KEY = "sahaayaProfile";
const SAVED_KEY = "sahaayaSaved";
const LANGUAGE_KEY = "sahaayaLanguage";

let labels;
let schemes;
let lang = "en";
let tab = "home";
let basicTab = "farmers";
let profile = { name: "", state: DEFAULT_STATE };
let savedIds = [];
let activeModalId = null;
let filters = Object.fromEntries(FILTER_SECTIONS.map((section) => [section, {}]));

const $ = (selector) => document.querySelector(selector);
const t = (key) => labels[lang][key] ?? labels.en[key] ?? key;
const translated = (values) => values[LANG_INDEX[lang]] ?? values[0] ?? "";
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[char]);
const currentSection = () => tab === "basic" ? basicTab : tab;

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch (error) {
    console.error(`Unable to read ${key} from local storage`, error);
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Unable to save ${key} to local storage`, error);
  }
}

function filterDefinitions(section) {
  return labels.en.filters[section] || [];
}

function stateOptions() {
  return labels.en.states.map((state) => {
    const name = state === DEFAULT_STATE ? t("stateAll") : state;
    return `<option value="${escapeHTML(state)}" ${profile.state === state ? "selected" : ""}>${escapeHTML(name)}</option>`;
  }).join("");
}

function renderNavigation() {
  const navItems = [
    ["home", "navHome"], ["students", "navStudents"], ["business", "navBusiness"],
    ["health", "navHealth"], ["basic", "navBasic"], ["saved", "navSaved"]
  ];
  const navHTML = navItems.map(([id, key]) =>
    `<button type="button" class="${tab === id ? "active" : ""}" data-nav-tab="${id}">${escapeHTML(t(key))}${id === "saved" ? ` (${savedIds.length})` : ""}</button>`
  ).join("");
  $("#primary-nav").innerHTML = navHTML;
  $("#mobile-nav").innerHTML = navHTML;
  document.title = t("pageTitle");
  $(".brand").setAttribute("aria-label", t("homeAria"));
  $("#primary-nav").setAttribute("aria-label", t("mainNavigation"));
  $("#mobile-nav").setAttribute("aria-label", t("mainNavigation"));
  $("#language-switch").setAttribute("aria-label", t("language"));
  $(".menu-toggle").setAttribute("aria-label", t("menuAria"));
  document.querySelectorAll("[data-lang]").forEach((button) => {
    button.classList.toggle("active", button.dataset.lang === lang);
    button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
  });
  $("#footer-brand").textContent = t("brand");
  $("#footer-tagline").textContent = t("footerTagline");
}

function renderHome() {
  const stateField = `<div class="field"><label for="profile-state">${escapeHTML(t("stateLabel"))}</label><select id="profile-state" name="state">${stateOptions()}</select></div>`;
  const nameField = `<div class="field"><label for="profile-name">${escapeHTML(t("nameLabel"))}</label><input id="profile-name" name="name" type="text" autocomplete="name" maxlength="80" placeholder="${escapeHTML(t("namePlaceholder"))}" value="${escapeHTML(profile.name)}"></div>`;
  const greeting = profile.name.trim()
    ? `<div class="greeting"><span>${escapeHTML(t("welcome"))}, ${escapeHTML(profile.name.trim())} — ${escapeHTML(t("showingFor"))} ${escapeHTML(profile.state === DEFAULT_STATE ? t("stateAll") : profile.state)}</span></div>`
    : "";
  const welcomeBack = profile.name.trim()
    ? `<div class="welcome-back"><div><strong>${escapeHTML(t("welcome"))}, ${escapeHTML(profile.name.trim())}</strong><span>${escapeHTML(t("showingFor"))} ${escapeHTML(profile.state === DEFAULT_STATE ? t("stateAll") : profile.state)}</span></div><span class="pill">${escapeHTML(t("profileSaved"))}</span></div>`
    : "";
  const cards = labels.en.categories.map((category) => `
    <article class="category-card">
      <span class="category-icon" aria-hidden="true">${category.icon}</span>
      <h3>${escapeHTML(t(category.title))}</h3>
      <p>${escapeHTML(t(category.description))}</p>
      <button type="button" data-nav-tab="${category.tab}" aria-label="${escapeHTML(t(category.title))}"></button>
    </article>`).join("");
  $("#app").innerHTML = `${welcomeBack}
    <section class="welcome">
      <span class="eyebrow">${escapeHTML(t("welcomeEyebrow"))}</span>
      <h1>${escapeHTML(t("homeTitle"))}</h1>
      <p>${escapeHTML(t("homeIntro"))}</p>
      <form class="setup-card" id="profile-form">
        <div class="setup-grid">${nameField}${stateField}<button class="btn" type="submit">${escapeHTML(t("saveProfile"))}</button></div>
      </form>${greeting}
    </section>
    <section aria-labelledby="checker-heading">
      <div class="section-heading"><div><h2 id="checker-heading">${escapeHTML(t("chooseChecker"))}</h2><p>${escapeHTML(t("chooseHint"))}</p></div></div>
      <div class="category-grid">${cards}</div>
    </section>`;
}

function localizedOption(optionValues) {
  return optionValues[LANG_INDEX[lang]] ?? optionValues[0];
}

function renderFilterControl(section, definition) {
  const value = filters[section][definition.key] || "";
  const required = (section === "farmers" && ["crop", "land"].includes(definition.key))
    || (section === "ration" && definition.key === "card");
  const firstOption = required ? t("selectRequired") : t("allOptions");
  const options = Object.entries(definition.options).map(([key, values]) =>
    `<option value="${escapeHTML(key)}" ${value === key ? "selected" : ""}>${escapeHTML(localizedOption(values))}</option>`
  ).join("");
  return `<div class="filter-field"><label for="filter-${section}-${definition.key}">${escapeHTML(t(definition.label))}${required ? " *" : ""}</label>
    <select id="filter-${section}-${definition.key}" data-filter-section="${section}" data-filter-key="${definition.key}" ${required ? 'aria-required="true"' : ""}>
      <option value="" ${value === "" ? "selected" : ""}>${escapeHTML(firstOption)}</option>${options}
    </select></div>`;
}

function visibleFilterDefinitions(section) {
  const sectionSchemes = schemes.filter((scheme) => scheme.section === section && isInState(scheme));
  const selected = filters[section];
  const availableOptions = (definition) => Object.fromEntries(
    Object.entries(definition.options).filter(([option]) => sectionSchemes.some((scheme) =>
      Array.isArray(scheme.filters[definition.key])
      && scheme.filters[definition.key].includes(option)
      && Object.entries(selected).every(([key, value]) =>
        !value || key === definition.key || (Array.isArray(scheme.filters[key]) && scheme.filters[key].includes(value))
      )
    ))
  );

  let changed;
  do {
    changed = false;
    for (const definition of filterDefinitions(section)) {
      const options = availableOptions(definition);
      if (selected[definition.key] && !Object.hasOwn(options, selected[definition.key])) {
        delete selected[definition.key];
        changed = true;
      }
    }
  } while (changed);

  return filterDefinitions(section).flatMap((definition) => {
    const options = availableOptions(definition);
    return Object.keys(options).length ? [{ ...definition, options }] : [];
  });
}

function hasRequiredFilters(section) {
  const requiredKeys = section === "farmers" ? ["crop", "land"] : section === "ration" ? ["card"] : [];
  return requiredKeys.every((key) => Boolean(filters[section][key]));
}

function isInState(scheme) {
  if (profile.state === DEFAULT_STATE) return scheme.scope.includes("central");
  return scheme.scope.includes("central") || scheme.scope.includes(profile.state);
}

function getMatchingSchemes(section) {
  if (section === "saved") return schemes.filter((scheme) => savedIds.includes(scheme.id));
  const sectionSchemes = schemes.filter((scheme) => scheme.section === section && isInState(scheme));
  if (!hasRequiredFilters(section)) return [];
  return sectionSchemes.filter((scheme) => Object.entries(filters[section]).every(([key, value]) => {
    if (!value) return true;
    return Array.isArray(scheme.filters[key]) && scheme.filters[key].includes(value);
  }));
}

function selectedMatchLabels(section) {
  return visibleFilterDefinitions(section).flatMap((definition) => {
    const value = filters[section][definition.key];
    if (!value) return [];
    const option = definition.options[value];
    return option ? [localizedOption(option)] : [];
  });
}

function matchTag(scheme) {
  const section = scheme.section;
  const details = selectedMatchLabels(section);
  const area = profile.state === DEFAULT_STATE ? t("central") : profile.state;
  const matched = details.length ? details.slice(0, 2).join(" • ") : translated(scheme.match);
  return `${t("matched")}: ${area} • ${matched}`;
}

function renderSchemeCard(scheme) {
  const isSaved = savedIds.includes(scheme.id);
  const coverage = scheme.coverage ? `<div class="coverage-pill">${escapeHTML(translated(scheme.coverage))}</div>` : "";
  const portalURL = /^https:\/\/[a-z0-9.-]+(?:\/[^\s]*)?$/i.test(scheme.portalURL || "") ? scheme.portalURL : "";
  const docs = scheme.documents.map(([icon, en, kn, hi]) =>
    `<li><span aria-hidden="true">${icon}</span>${escapeHTML({ en, kn, hi }[lang])}</li>`
  ).join("");
  return `<article class="scheme-card">
    <div class="scheme-topline">
      <span class="sponsor">${escapeHTML(translated(scheme.sponsor))}</span>
      <span class="deadline"><span aria-hidden="true">◷</span><span>${escapeHTML(t("deadlineLabel"))}: ${escapeHTML(translated(scheme.deadline))}</span></span>
    </div>
    <span class="scheme-name-label">${escapeHTML(t("schemeName"))}</span>
    <h2>${escapeHTML(translated(scheme.title))}</h2>
    ${coverage}
    <div class="amount-block"><span>${escapeHTML(t("amount"))}</span><p>${escapeHTML(translated(scheme.amount))}</p></div>
    <p class="benefit">${escapeHTML(translated(scheme.benefit))}</p>
    <p class="eligibility">${escapeHTML(translated(scheme.eligibility))}</p>
    <span class="match-tag">${escapeHTML(matchTag(scheme))}</span>
    <div class="docs"><h3 class="docs-heading">${escapeHTML(t("documents"))}</h3><ul>${docs}</ul></div>
    <div class="scheme-actions">
      <button type="button" class="save-button ${isSaved ? "saved" : ""}" data-save="${escapeHTML(scheme.id)}" aria-pressed="${isSaved}">${isSaved ? "★ " + escapeHTML(t("saved")) : "☆ " + escapeHTML(t("save"))}</button>
      <div class="scheme-action-links">
        ${portalURL ? `<a class="portal-link" href="${escapeHTML(portalURL)}" target="_blank" rel="noopener noreferrer">${escapeHTML(t("openPortal"))} ↗</a>` : ""}
        <button type="button" class="btn btn-blue" data-details="${escapeHTML(scheme.id)}">${escapeHTML(t("howApply"))} →</button>
      </div>
    </div>
  </article>`;
}

function renderEmpty(section) {
  const requiredMissing = !hasRequiredFilters(section);
  const heading = requiredMissing ? t("requiredFilters") : t("noResults");
  const hint = requiredMissing ? t("requiredFiltersHint") : t("noResultsHint");
  return `<div class="empty-state"><div class="empty-icon" aria-hidden="true">⌕</div><h2>${escapeHTML(heading)}</h2><p>${escapeHTML(hint)}</p></div>`;
}

function renderChecker(section) {
  const titleKey = ({ students: "titleStudents", business: "titleBusiness", health: "titleHealth", farmers: "titleBasic", ration: "titleBasic", saved: "titleSaved" })[section];
  const introKey = ({ students: "introStudents", business: "introBusiness", health: "introHealth", farmers: "introBasic", ration: "introBasic", saved: "introSaved" })[section];
  const visibleFilters = section === "saved" ? [] : visibleFilterDefinitions(section);
  const matches = getMatchingSchemes(section);
  const count = hasRequiredFilters(section) ? matches.length : 0;
  const filtersHTML = visibleFilters.map((definition) => renderFilterControl(section, definition)).join("");
  const isBasic = section === "farmers" || section === "ration";
  const basicTabs = isBasic ? `<div class="tabs" role="tablist">
    <button type="button" role="tab" aria-selected="${section === "farmers"}" class="${section === "farmers" ? "active" : ""}" data-basic-tab="farmers">${escapeHTML(t("tabFarmers"))}</button>
    <button type="button" role="tab" aria-selected="${section === "ration"}" class="${section === "ration" ? "active" : ""}" data-basic-tab="ration">${escapeHTML(t("tabRation"))}</button>
  </div>` : "";
  const reminder = section === "ration" ? `<aside class="reminder"><span aria-hidden="true">ⓘ</span><span><strong>${escapeHTML(t("reminderTitle"))}</strong><br>${escapeHTML(t("reminderText"))}</span></aside>` : "";
  const emptySaved = section === "saved" && matches.length === 0;
  const grid = emptySaved
    ? `<div class="empty-state"><div class="empty-icon" aria-hidden="true">☆</div><h2>${escapeHTML(t("noSaved"))}</h2><p>${escapeHTML(t("noSavedHint"))}</p><button class="btn" type="button" data-nav-tab="home">${escapeHTML(t("resetSaved"))}</button></div>`
    : `<div class="scheme-grid">${matches.length ? matches.map(renderSchemeCard).join("") : renderEmpty(section)}</div>`;
  $("#app").innerHTML = `${basicTabs}<div class="checker-header"><div><h1>${escapeHTML(t(titleKey))}</h1><p>${escapeHTML(t(introKey))}</p></div>${section !== "saved" ? `<button type="button" class="btn btn-light" data-action="reset">${escapeHTML(t("reset"))}</button>` : ""}</div>
    ${section === "saved" ? "" : `<section class="filter-panel"><div class="filter-grid">${filtersHTML}</div><div class="filter-actions"><span class="match-count"><strong>${count}</strong> ${escapeHTML(t("matching"))}</span><span class="pill">${escapeHTML(profile.state === DEFAULT_STATE ? t("central") : profile.state)}</span></div></section>`}
    ${reminder}${grid}`;
}

function renderHomeNavigation() {
  const section = currentSection();
  $("#primary-nav").querySelectorAll("[data-nav-tab]").forEach((button) => {
    button.classList.toggle("active", button.dataset.navTab === tab);
  });
  $("#mobile-nav").querySelectorAll("[data-nav-tab]").forEach((button) => {
    button.classList.toggle("active", button.dataset.navTab === tab);
  });
  if (tab === "basic") {
    const active = $("#app").querySelector(`[data-basic-tab="${section}"]`);
    if (active) active.setAttribute("aria-selected", "true");
  }
}

function render() {
  document.documentElement.lang = lang;
  renderNavigation();
  if (tab === "home") renderHome();
  else renderChecker(tab === "basic" ? basicTab : tab);
  renderHomeNavigation();
  if (activeModalId) populateModal(activeModalId);
}

function populateModal(id) {
  const scheme = schemes.find((item) => item.id === id);
  if (!scheme) return;
  const portalURL = /^https:\/\/[a-z0-9.-]+(?:\/[^\s]*)?$/i.test(scheme.portalURL || "") ? scheme.portalURL : "";
  const docs = scheme.documents.map(([, en, kn, hi]) => `<li>${escapeHTML({ en, kn, hi }[lang])}</li>`).join("");
  $("#modal-content").innerHTML = `
    <span class="sponsor">${escapeHTML(translated(scheme.sponsor))}</span>
    <span class="scheme-name-label">${escapeHTML(t("schemeName"))}</span>
    <h2 id="modal-title">${escapeHTML(translated(scheme.title))}</h2>
    <h3>${escapeHTML(t("amount"))}</h3><p>${escapeHTML(translated(scheme.amount))}</p>
    <h3>${escapeHTML(t("deadlineLabel"))}</h3><p>${escapeHTML(translated(scheme.deadline))}</p>
    <p class="benefit">${escapeHTML(translated(scheme.benefit))}</p>
    ${scheme.coverage ? `<div class="coverage-pill">${escapeHTML(t("coverage"))}: ${escapeHTML(translated(scheme.coverage))}</div>` : ""}
    <h3>${escapeHTML(t("eligibility"))}</h3><p>${escapeHTML(translated(scheme.eligibility))}</p>
    <h3>${escapeHTML(t("documents"))}</h3><ul>${docs}</ul>
    <h3>${escapeHTML(t("steps"))}</h3><p>${escapeHTML(translated(scheme.steps))}</p>
    ${portalURL ? `<h3>${escapeHTML(t("officialPortal"))}</h3><p><a class="portal-link" href="${escapeHTML(portalURL)}" target="_blank" rel="noopener noreferrer">${escapeHTML(t("openPortal"))} ↗</a></p>` : ""}
    <div class="official-note">${escapeHTML(t("officialDisclaimer"))}</div>`;
}

function openDetails(id) {
  activeModalId = id;
  populateModal(id);
  $("#modal").hidden = false;
  $(".modal-close").focus();
}

function resetCurrentFilters() {
  const section = currentSection();
  if (filters[section]) filters[section] = {};
  render();
}

function setActiveTab(nextTab) {
  tab = nextTab;
  if (nextTab === "basic" && !["farmers", "ration"].includes(basicTab)) basicTab = "farmers";
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function initialize() {
  const storedProfile = readStorage(PROFILE_KEY, {});
  if (storedProfile && typeof storedProfile === "object") {
    profile.name = typeof storedProfile.name === "string" ? storedProfile.name : "";
    profile.state = labels.en.states.includes(storedProfile.state) ? storedProfile.state : DEFAULT_STATE;
  }
  const storedSaved = readStorage(SAVED_KEY, []);
  savedIds = Array.isArray(storedSaved) ? storedSaved.filter((id) => schemes.some((scheme) => scheme.id === id)) : [];
  const storedLanguage = localStorage.getItem(LANGUAGE_KEY);
  if (["en", "kn", "hi"].includes(storedLanguage)) lang = storedLanguage;
  render();
}

async function loadPortalData() {
  try {
    const [uiResponse, schemesResponse] = await Promise.all([
      fetch("./data/ui.json"), fetch("./data/schemes.json")
    ]);
    if (!uiResponse.ok || !schemesResponse.ok) throw new Error("Portal data files could not be loaded.");
    labels = await uiResponse.json();
    schemes = await schemesResponse.json();
    if (!Array.isArray(schemes) || !labels.en || !labels.kn || !labels.hi) throw new Error("Portal data is incomplete.");
    labels.kn = { ...labels.en, ...labels.kn };
    labels.hi = { ...labels.en, ...labels.hi };
    initialize();
  } catch (error) {
    console.error("Sahaaya Portal startup failed:", error);
    $("#app").innerHTML = `<div class="load-error"><strong>Unable to load the portal data.</strong><p>Please reload the page or check that the data files are available.</p></div>`;
  }
}

document.addEventListener("click", (event) => {
  const langButton = event.target.closest("[data-lang]");
  if (langButton) {
    lang = langButton.dataset.lang;
    localStorage.setItem(LANGUAGE_KEY, lang);
    render();
    return;
  }
  const navButton = event.target.closest("[data-nav-tab]");
  if (navButton) {
    setActiveTab(navButton.dataset.navTab);
    return;
  }
  const actionButton = event.target.closest("[data-action]");
  if (actionButton?.dataset.action === "home") {
    setActiveTab("home");
  } else if (actionButton?.dataset.action === "menu") {
    const isOpen = $("#mobile-nav").classList.toggle("open");
    actionButton.setAttribute("aria-expanded", String(isOpen));
  } else if (actionButton?.dataset.action === "reset") {
    resetCurrentFilters();
  } else if (actionButton?.dataset.action === "close-modal") {
    $("#modal").hidden = true;
    activeModalId = null;
  }
  const basicButton = event.target.closest("[data-basic-tab]");
  if (basicButton) {
    basicTab = basicButton.dataset.basicTab;
    tab = "basic";
    render();
    return;
  }
  const saveButton = event.target.closest("[data-save]");
  if (saveButton) {
    const id = saveButton.dataset.save;
    savedIds = savedIds.includes(id) ? savedIds.filter((savedId) => savedId !== id) : [...savedIds, id];
    writeStorage(SAVED_KEY, savedIds);
    render();
    return;
  }
  const detailsButton = event.target.closest("[data-details]");
  if (detailsButton) openDetails(detailsButton.dataset.details);
});

document.addEventListener("change", (event) => {
  const filter = event.target.closest("[data-filter-section]");
  if (filter) {
    const { filterSection, filterKey } = filter.dataset;
    filters[filterSection][filterKey] = filter.value;
    render();
    return;
  }
  if (event.target.id === "profile-state") {
    profile.state = event.target.value;
    writeStorage(PROFILE_KEY, profile);
    render();
  }
});

document.addEventListener("input", (event) => {
  if (event.target.id === "profile-name") {
    profile.name = event.target.value;
    writeStorage(PROFILE_KEY, profile);
    const currentPosition = event.target.selectionStart;
    render();
    const nameInput = $("#profile-name");
    nameInput.focus();
    nameInput.setSelectionRange(currentPosition, currentPosition);
  }
});

document.addEventListener("submit", (event) => {
  if (event.target.id !== "profile-form") return;
  event.preventDefault();
  profile.name = $("#profile-name").value.trim();
  profile.state = $("#profile-state").value;
  writeStorage(PROFILE_KEY, profile);
  render();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    $("#modal").hidden = true;
    activeModalId = null;
  }
});

$("#modal").addEventListener("click", (event) => {
  if (event.target.id === "modal") {
    $("#modal").hidden = true;
    activeModalId = null;
  }
});

loadPortalData();
