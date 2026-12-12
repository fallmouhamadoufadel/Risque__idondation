// Fonctions partagées par toutes les pages (aucune dépendance externe).
const $ = id => document.getElementById(id);

// Création d'élément avec texte : textContent évite toute injection HTML.
function el(balise, texte) {
  const e = document.createElement(balise);
  if (texte !== undefined) e.textContent = texte;
  return e;
}

// Lecture d'une variable CSS depuis :root (source unique pour cartes, graphiques et légendes).
function cssVar(nom, repli = "") {
  const v = getComputedStyle(document.documentElement).getPropertyValue(nom).trim();
  return v || repli;
}

// Affichage d'une valeur : « Non disponible » ou « — » pour une valeur absente (jamais 0 ni estimation).
function fmt(v, decimales = 2, libelleAbsent = "—") {
  if (v === null || v === undefined || v === "" || (typeof v === "number" && !Number.isFinite(v))) return libelleAbsent;
  if (typeof v === "number") {
    if (v !== 0 && Math.abs(v) < 0.001) return v.toExponential(1);
    return v.toLocaleString("fr-FR", { maximumFractionDigits: decimales });
  }
  return String(v);
}

function fmtDispo(v, decimales = 2) {
  return fmt(v, decimales, "Non disponible");
}

// Fonctions statistiques centralisées (calculées uniquement sur les valeurs observées non nulles).
function valeursNumeriques(liste, cle) {
  return liste.map(z => z[cle]).filter(v => typeof v === "number" && Number.isFinite(v)).sort((a, b) => a - b);
}

function quantile(v, p) {
  if (!v || !v.length) return null;
  const h = (v.length - 1) * p;
  const i = Math.floor(h);
  return v[i] + (h - i) * ((v[i + 1] ?? v[i]) - v[i]);
}

function mediane(v) {
  const nums = v.filter(x => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  return quantile(nums, 0.5);
}

function moyenne(v) {
  const nums = v.filter(x => typeof x === "number" && Number.isFinite(x));
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}

// ---------------------------------------------------------------------------
// Pages du site : UNE SEULE liste pilote la navigation et le pied de page.
// ---------------------------------------------------------------------------
const PAGES = [
  { id: "accueil",     href: "index.html",               court: "Accueil",     titre: "Accueil" },
  { id: "apropos",     href: "apropos.html",             court: "À propos",    titre: "À propos du projet" },
  { id: "decision",    href: "decision.html",            court: "Décision",    titre: "Décision : carte et priorités" },
  { id: "exploration", href: "exploration.html",         court: "Exploration", titre: "Exploration territoriale" },
  { id: "diagnostic",  href: "diagnostic.html",          court: "Diagnostic",  titre: "Diagnostic spatial" },
  { id: "rapport",     href: "../rapport_inondation.html", court: "Rapport",   titre: "Rapport interactif autonome" },
  { id: "methode",     href: "methode.html",             court: "Méthode",     titre: "Méthode et données" }
];

// Liens profonds : les paramètres voyagent dans la partie « # » de l'adresse.
function lireParams() {
  return new URLSearchParams(location.hash.replace(/^#/, ""));
}

function lienPage(href, params = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    for (const x of [].concat(v)) {
      if (x !== undefined && x !== null && x !== "") p.append(k, x);
    }
  }
  const s = p.toString();
  return s ? `${href}#${s}` : href;
}

// Gestion du thème clair / sombre (synchronisée avec <meta name="color-scheme">)
function appliquerMetaColorScheme(val) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) meta.content = val;
}
(function initTheme() {
  try {
    const saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") {
      document.documentElement.setAttribute("data-theme", saved);
      appliquerMetaColorScheme(saved);
    } else {
      appliquerMetaColorScheme("light dark");
    }
  } catch {}
})();

function themeActif() {
  const attr = document.documentElement.getAttribute("data-theme");
  if (attr === "dark" || attr === "light") return attr;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

// En-tête, navigation et pied de page institutionnel 4 parties identiques sur toutes les pages.
function gabarit(pageActive) {
  const NS = "http://www.w3.org/2000/svg";
  const h = document.querySelector("header.site");

  // Marque : goutte + titre, cliquables vers l'accueil
  const logo = document.createElementNS(NS, "svg");
  logo.setAttribute("viewBox", "0 0 32 32");
  logo.setAttribute("width", "30");
  logo.setAttribute("height", "30");
  logo.setAttribute("aria-hidden", "true");
  const fond = document.createElementNS(NS, "rect");
  for (const [k, v] of Object.entries({ width: 32, height: 32, rx: 7, fill: "#0b6e99" })) fond.setAttribute(k, v);
  const goutte = document.createElementNS(NS, "path");
  goutte.setAttribute("d", "M16 5c4 6 8 9.5 8 14a8 8 0 0 1-16 0c0-4.5 4-8 8-14z");
  goutte.setAttribute("fill", "#edae49");
  logo.append(fond, goutte);

  const lienLogo = el("a");
  lienLogo.href = "index.html";
  lienLogo.className = "logo-lien";
  lienLogo.setAttribute("aria-label", "Accueil");
  lienLogo.append(logo);

  const titre = el("h1");
  const lienTitre = el("a", "Aide à la décision : risque d’inondation");
  lienTitre.href = "index.html";
  titre.append(lienTitre);

  const sous = el("span", "Thiès · Mbour · Tivaouane · Khombole · Campagne 2025");
  sous.className = "sous-titre";
  const textes = el("div");
  textes.className = "textes-marque";
  textes.append(titre, sous);
  const marque = el("div");
  marque.className = "marque";
  marque.append(lienLogo, textes);

  // Navigation principale
  const nav = el("nav");
  nav.className = "principale";
  nav.id = "nav-principale";
  nav.setAttribute("aria-label", "Navigation principale");
  for (const p of PAGES) {
    const a = el("a", p.court);
    a.href = p.href;
    a.title = p.titre;
    if (p.href === pageActive) a.setAttribute("aria-current", "page");
    nav.append(a);
  }

  // Bouton bascule clair / sombre en icône à droite
  const iconeTheme = () => {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "18");
    svg.setAttribute("height", "18");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("aria-hidden", "true");
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", themeActif() === "dark"
      ? "M12 3v2m0 14v2m9-9h-2M5 12H3m15.36-6.36-1.41 1.41M7.05 16.95l-1.41 1.41m12.72 0-1.41-1.41M7.05 7.05 5.64 5.64M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z"
      : "M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79Z");
    svg.append(p);
    return svg;
  };
  const boutonTheme = el("button");
  boutonTheme.type = "button";
  boutonTheme.className = "bouton-theme";
  boutonTheme.setAttribute("aria-label", themeActif() === "dark" ? "Passer au mode clair" : "Passer au mode sombre");
  boutonTheme.replaceChildren(iconeTheme());
  boutonTheme.onclick = () => {
    const suivant = themeActif() === "dark" ? "light" : "dark";
    const sysDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const sys = sysDark ? "dark" : "light";
    if (suivant === sys) {
      document.documentElement.removeAttribute("data-theme");
      try { localStorage.removeItem("theme"); } catch {}
      appliquerMetaColorScheme("light dark");
    } else {
      document.documentElement.setAttribute("data-theme", suivant);
      try { localStorage.setItem("theme", suivant); } catch {}
      appliquerMetaColorScheme(suivant);
    }
    boutonTheme.setAttribute("aria-label", suivant === "dark" ? "Passer au mode clair" : "Passer au mode sombre");
    boutonTheme.replaceChildren(iconeTheme());
    window.dispatchEvent(new CustomEvent("themechange", { detail: suivant }));
  };
  const majBoutonTheme = () => {
    boutonTheme.setAttribute("aria-label", themeActif() === "dark" ? "Passer au mode clair" : "Passer au mode sombre");
    boutonTheme.replaceChildren(iconeTheme());
  };
  if (window.matchMedia) window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", majBoutonTheme);

  // Bouton menu mobile
  const bouton = el("button", "Menu");
  bouton.type = "button";
  bouton.className = "menu-bouton";
  bouton.setAttribute("aria-expanded", "false");
  bouton.setAttribute("aria-controls", "nav-principale");
  bouton.onclick = () => {
    const ouvert = nav.classList.toggle("ouverte");
    bouton.setAttribute("aria-expanded", String(ouvert));
  };

  h.replaceChildren(marque, nav, bouton);
  document.querySelectorAll("button.bouton-theme").forEach(b => b.remove());
  document.body.append(boutonTheme);

  // Pied de page institutionnel en 4 parties
  const f = document.querySelector("footer.site");
  if (f) {
    const grille = el("div");
    grille.className = "footer-grille";

    // Partie 1 : Identité
    const col1 = el("section");
    col1.className = "footer-col";
    col1.append(
      el("h3", "Identité"),
      el("p", "Aide à la décision : risque d’inondation"),
      el("p", "Thiès · Mbour · Tivaouane · Khombole"),
      el("p", "Campagne 2025")
    );

    // Partie 2 : Navigation
    const col2 = el("nav");
    col2.className = "footer-col";
    col2.setAttribute("aria-label", "Plan du site");
    col2.append(el("h3", "Navigation"));
    const ulNav = el("ul");
    for (const p of PAGES) {
      const li = el("li");
      const a = el("a", p.titre);
      a.href = p.href;
      li.append(a);
      ulNav.append(li);
    }
    col2.append(ulNav);

    // Partie 3 : Cadre académique
    const col3 = el("section");
    col3.className = "footer-col";
    col3.append(
      el("h3", "Cadre académique"),
      el("p", "Mouhamadou Fadel FALL"),
      el("p", "Licence 3 Géomatique · UFR Sciences de l’Ingénieur"),
      el("p", "Université Iba Der Thiam de Thiès")
    );

    // Partie 4 : Mention méthodologique
    const col4 = el("section");
    col4.className = "footer-col";
    col4.append(
      el("h3", "Mention méthodologique"),
      el("p", "Projet universitaire réalisé dans le cadre des travaux pratiques. Les données disponibles n’ont pas fait l’objet d’une validation indépendante sur le terrain. Les résultats doivent être interprétés selon les limites méthodologiques documentées.")
    );

    grille.append(col1, col2, col3, col4);

    const bas = el("div");
    bas.className = "footer-bas";
    bas.append(
      el("span", "© 2025–2026 Mouhamadou Fadel FALL · UIDT Thiès"),
      el("span", "Plateforme SIG statique (HTML5 / CSS3 / JS / Leaflet / R)")
    );

    f.replaceChildren(grille, bas);
  }
}

// Câblage ARIA et repli navigateur pour les tooltips/toggletips natifs (popover="hint" + interestfor)
function initTooltipsNatifs(racine = document) {
  const triggers = racine.querySelectorAll('[interestfor]');
  for (const trg of triggers) {
    const id = trg.getAttribute('interestfor');
    const hint = id ? document.getElementById(id) : null;
    if (!hint || hint.getAttribute('popover') !== 'hint') continue;
    if (!hint.hasAttribute('role')) hint.setAttribute('role', 'tooltip');
    if (trg.hasAttribute('popovertarget') || trg.hasAttribute('commandfor')) {
      if (!trg.hasAttribute('aria-expanded')) {
        trg.setAttribute('aria-expanded', String(hint.matches(':popover-open')));
        trg.dataset.ttOwned = '1';
      }
    } else if (!trg.hasAttribute('aria-describedby')) {
      trg.setAttribute('aria-describedby', id);
    }
  }
}

document.addEventListener('toggle', e => {
  const hint = e.target;
  if (!(hint instanceof HTMLElement) || !hint.id) return;
  const ouvert = e.newState === 'open';
  document.querySelectorAll(`[interestfor="${CSS.escape(hint.id)}"][data-tt-owned="1"]`).forEach(trg => {
    trg.setAttribute('aria-expanded', String(ouvert));
  });
}, true);

// Repli si popover="hint" n'est pas supporté : bascule les toggletips en popover="auto" avant ouverture
const probeHint = document.createElement('div');
probeHint.popover = 'hint';
if (probeHint.popover !== 'hint') {
  document.addEventListener('beforetoggle', ({ target, newState }) => {
    if (newState === 'open' && target instanceof HTMLElement && target.getAttribute('popover') === 'hint'
      && target.id && document.querySelector(`[popovertarget="${CSS.escape(target.id)}"]`)) {
      target.popover = 'auto';
    }
  }, true);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    if (document.body.dataset.page) gabarit(document.body.dataset.page);
    initTooltipsNatifs();
  });
} else {
  if (document.body.dataset.page) gabarit(document.body.dataset.page);
  initTooltipsNatifs();
}
function activerLightDismiss(dialog) {
  if (!dialog) return;
  dialog.addEventListener("close", () => { dialog.returnValue = ""; });
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    const horsBoite = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let appuiExterieur = false;
    dialog.addEventListener("pointerdown", e => { appuiExterieur = horsBoite(e); });
    dialog.addEventListener("pointerup", e => { if (appuiExterieur && horsBoite(e)) dialog.close(); });
  }
}
