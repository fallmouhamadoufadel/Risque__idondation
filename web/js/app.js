// Assemblage : état -> calcul -> filtrage -> affichage.
let toutes = [], visibles = [];
const calculer = () => toutes = (window.ZONES || []).map(z => evaluer(z, CONFIG.regles));

function selectionner(id) {
  const z = toutes.find(x => x.zone === id); if (!z) return;
  fiche(z);
  document.querySelectorAll("tr.actif").forEach(t => t.classList.remove("actif"));
  const tr = document.querySelector(`tr[data-zone="${id}"]`);
  if (tr) { tr.classList.add("actif"); tr.scrollIntoView({ block: "nearest" }); }
  const m = marqueurs.get(id); if (m) { carte.setView(m.getLatLng(), Math.max(carte.getZoom(), 14)); m.openTooltip(); }
}
function actualiser(recadrer = false) {
  visibles = toutes.filter(z => passe(z));
  indicateurs(visibles); majCompteurs(toutes);
  dessiner(visibles, selectionner); tableau(visibles, selectionner, () => actualiser());
  document.getElementById("compte").textContent = `${visibles.length} zone(s) sur ${toutes.length}`;
  if (recadrer) cadrer(visibles);
}
function reinitialiser(vue = {}) {
  etat.texte = ""; document.getElementById("recherche").value = "";
  etat.min = { ...(vue.min || {}) };
  etat.cases = Object.fromEntries(Object.keys(CONFIG.categories).map(c => [c, new Set(vue[c] || [])]));
  construireFiltres(toutes, () => actualiser()); actualiser(true);
}
function initialiser() {
  if (!window.ZONES?.length) { document.getElementById("compte").textContent = "Données absentes : exécuter la phase 9 (executer_tout.R)"; return; }
  const initiales = { ...CONFIG.regles };
  calculer();
  for (const [nom, vue] of Object.entries(CONFIG.vues)) {
    const b = el("button", nom); b.onclick = () => reinitialiser(vue); document.getElementById("vues").append(b);
  }
  const champs = { seuilModere: "Modéré au-delà de (cm)", seuilFort: "Fort au-delà de (cm)", seuilInondations: "Inondations répétées à partir de" };
  const saisies = {};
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
    CONFIG.regles = { ...initiales }; for (const k in saisies) saisies[k].value = initiales[k];
    calculer(); reinitialiser();
  };
  document.getElementById("exporter").onclick = () => exporterCSV(visibles);
  const choix = document.getElementById("theme");
  for (const [k, t] of Object.entries(THEMES)) { const o = el("option", t.titre); o.value = k; choix.append(o); }
  choix.onchange = () => actualiser();
  reinitialiser();
}
initialiser();
