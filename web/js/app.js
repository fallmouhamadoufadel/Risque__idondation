// Assemblage : état -> calcul -> filtrage -> affichage. Gère aussi les liens profonds (adresse après « # »).
let toutes = [], visibles = [], reglesInitiales = {};
const saisies = {};
const calculer = () => toutes = (window.ZONES || []).map(z => evaluer(z, CONFIG.regles));

function selectionner(id) {
  const z = toutes.find(x => x.zone === id); if (!z) return;
  fiche(z);
  document.querySelectorAll("tr.actif").forEach(t => t.classList.remove("actif"));
  const tr = document.querySelector(`tr[data-zone="${id}"]`);
  if (tr) { tr.classList.add("actif"); tr.scrollIntoView({ block: "nearest" }); }
  const m = marqueurs.get(id); if (m) { carte.setView(m.getLatLng(), Math.max(carte.getZoom(), 14)); m.openTooltip(); }
  if (typeof marquerSelectionCarte === "function") marquerSelectionCarte(id);
}
function majAlerteSelection() {
  const a = document.getElementById("alerte-selection");
  if (!etat.ids) { a.hidden = true; a.replaceChildren(); return; }
  const b = el("button", "Retirer cette restriction"); b.type = "button";
  b.onclick = () => { etat.ids = null; actualiser(true); };
  a.hidden = false;
  a.replaceChildren(el("span", `Affichage limité à ${etat.ids.size} zone(s) transmises par une autre page.`), b);
}
function majChipsFiltres() {
  const boite = document.getElementById("chips-filtres");
  if (!boite) return;
  const chips = [];
  if (etat.texte) {
    chips.push(["Recherche : " + etat.texte, () => { etat.texte = ""; document.getElementById("recherche").value = ""; actualiser(); }]);
  }
  for (const [c, s] of Object.entries(etat.cases)) {
    for (const v of s) {
      chips.push([`${CONFIG.categories[c] || c} : ${v}`, () => { s.delete(v); construireFiltres(toutes, () => actualiser()); actualiser(); }]);
    }
  }
  for (const [c, m] of Object.entries(etat.min)) {
    if (m > 0) chips.push([`${CONFIG.curseurs[c] || c} ≥ ${m}`, () => { etat.min[c] = 0; construireFiltres(toutes, () => actualiser()); actualiser(); }]);
  }
  boite.replaceChildren(...chips.map(([txt, fn]) => {
    const sp = el("span"); sp.className = "chip-filtre";
    const b = el("button", "×"); b.type = "button"; b.setAttribute("aria-label", "Retirer " + txt); b.onclick = fn;
    sp.append(el("span", txt), b);
    return sp;
  }));
}
function actualiser(recadrer = false) {
  visibles = toutes.filter(z => passe(z));
  indicateurs(visibles); majCompteurs(toutes); majAlerteSelection(); majChipsFiltres();
  dessiner(visibles, selectionner); tableau(visibles, selectionner, () => actualiser());
  document.getElementById("compte").textContent = `${visibles.length} zone(s) sur ${toutes.length}`;
  if (recadrer) cadrer(visibles);
}
function reinitialiser(vue = {}) {
  etat.texte = (vue.texte || "").toLowerCase(); document.getElementById("recherche").value = vue.texte || "";
  etat.ids = vue.ids && vue.ids.length ? new Set(vue.ids) : null;
  etat.min = { ...(vue.min || {}) };
  etat.cases = Object.fromEntries(Object.keys(CONFIG.categories).map(c => [c, new Set(vue[c] || [])]));
  construireFiltres(toutes, () => actualiser()); actualiser(true);
}

// ---- Liens profonds ------------------------------------------------------------
// Paramètres reconnus (après le « # ») :
//   vue=Urgences            une vue rapide de CONFIG.vues
//   priorite=P1&commune=Mbour   (clé répétée = plusieurs valeurs) ; clés : priorite, commune, risque, drainage, occupation, qualite
//   hauteur_eau_cm=25       curseurs « minimum » (hauteur_eau_cm, nb_inondations, impermeabilisation_pct)
//   zones=Z001,Z002         restreindre à une liste de zones
//   texte=Z06               recherche par identifiant
//   theme=drainage          type de carte ;  zone=Z067  ouvre la fiche
//   regles=1                déplie les règles ;  seuilModere / seuilFort / seuilInondations  règles de priorité
function appliquerSeuilsURL(p) {
  const r = { ...reglesInitiales };
  for (const k of Object.keys(reglesInitiales)) if (p.has(k) && p.get(k) !== "" && Number.isFinite(Number(p.get(k))) && Number(p.get(k)) >= 0) r[k] = Number(p.get(k));
  if (r.seuilModere >= r.seuilFort) return;            // même contrôle que la saisie manuelle
  CONFIG.regles = r;
  for (const k in saisies) saisies[k].value = r[k];
}
function vueDepuisURL() {
  const p = lireParams(); if (![...p.keys()].length) return null;
  const base = CONFIG.vues[p.get("vue")] || {};
  const vue = { ...base, min: { ...(base.min || {}) } };
  for (const c of Object.keys(CONFIG.categories)) if (p.has(c)) vue[c] = p.getAll(c);
  for (const c of Object.keys(CONFIG.curseurs)) if (p.has(c)) vue.min[c] = Number(p.get(c)) || 0;
  if (p.has("zones")) vue.ids = p.get("zones").split(",").map(s => s.trim()).filter(Boolean);
  if (p.has("texte")) vue.texte = p.get("texte");
  return { p, vue };
}
function appliquerURL() {
  const dep = vueDepuisURL(); if (!dep) return false;
  const { p, vue } = dep;
  appliquerSeuilsURL(p); calculer();
  if (THEMES[p.get("theme")]) document.getElementById("theme").value = p.get("theme");
  if (p.has("regles")) document.getElementById("bloc-regles").open = true;
  reinitialiser(vue);
  if (p.get("zone")) selectionner(p.get("zone"));
  return true;
}
// Adresse partageable de la vue affichée (filtres, type de carte, seuils modifiés)
function lienVueCourante() {
  const params = {};
  const theme = document.getElementById("theme").value; if (theme && theme !== "priorite") params.theme = theme;
  for (const [c, s] of Object.entries(etat.cases)) if (s.size) params[c] = [...s];
  for (const [c, m] of Object.entries(etat.min)) if (m > 0) params[c] = m;
  if (etat.texte) params.texte = etat.texte;
  if (etat.ids) params.zones = [...etat.ids].join(",");
  for (const k of Object.keys(reglesInitiales)) if (CONFIG.regles[k] !== reglesInitiales[k]) params[k] = CONFIG.regles[k];
  return new URL(lienPage("decision.html", params), location.href).href;
}
async function copierLien() {
  const url = lienVueCourante(), etatLien = document.getElementById("etat-lien");
  try { await navigator.clipboard.writeText(url); etatLien.textContent = "Lien copié"; setTimeout(() => etatLien.textContent = "", 2500); }
  catch { window.prompt("Copiez ce lien (Ctrl+C) :", url); }
}

function initialiser() {
  if (!window.ZONES?.length) { document.getElementById("compte").textContent = "Données absentes : exécuter la phase 9 (executer_tout.R)"; return; }
  reglesInitiales = { ...CONFIG.regles };
  calculer();
  for (const [nom, vue] of Object.entries(CONFIG.vues)) {
    const b = el("button", nom); b.onclick = () => reinitialiser(vue); document.getElementById("vues").append(b);
  }
  const champs = { seuilModere: "Modéré au-delà de (cm)", seuilFort: "Fort au-delà de (cm)", seuilInondations: "Inondations répétées à partir de" };
  for (const [k, titre] of Object.entries(champs)) {
    const l = el("p", titre), i = el("input"); i.type = "number"; i.min = 0; i.value = CONFIG.regles[k]; saisies[k] = i;
    i.setAttribute("aria-label", titre);
    i.onchange = () => {
      const r = { ...CONFIG.regles, [k]: Number(i.value) };
      if (i.value === "" || r[k] < 0 || r.seuilModere >= r.seuilFort) { i.value = CONFIG.regles[k]; return; }
      CONFIG.regles = r; calculer(); actualiser();
    };
    l.append(i); document.getElementById("regles").append(l);
  }
  document.getElementById("recherche").oninput = e => { etat.texte = e.target.value.trim().toLowerCase(); actualiser(); };
  document.getElementById("reinitialiser").onclick = () => {
    CONFIG.regles = { ...reglesInitiales }; for (const k in saisies) saisies[k].value = reglesInitiales[k];
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);   // efface le lien profond
    calculer(); reinitialiser();
  };
  document.getElementById("exporter").onclick = () => exporterCSV(visibles);
  const btnGeo = document.getElementById("exporter-geojson");
  if (btnGeo) btnGeo.onclick = () => exporterGeoJSON(visibles);
  document.getElementById("copier-lien").onclick = copierLien;
  const choix = document.getElementById("theme");
  for (const [k, t] of Object.entries(THEMES)) { const o = el("option", t.titre); o.value = k; choix.append(o); }
  choix.onchange = () => actualiser();
  if (!appliquerURL()) reinitialiser();
  // Lien profond suivi alors que la page est déjà ouverte (ex. nouveau « # » collé dans l'adresse)
  window.addEventListener("hashchange", () => { if (location.hash) appliquerURL(); });
}
initialiser();
