// Rendu des indicateurs, du tableau, de la fiche et export CSV (el et fmt viennent de commun.js).
const COLONNES = { zone: "Zone", commune: "Commune", priorite: "Priorité", hauteur_eau_cm: "Hauteur (cm)",
                   nb_inondations: "Inondations", drainage: "Drainage", qualite: "Données" };
const tri = { champ: "priorite", sens: 1 };
const rang = { "P1": 1, "À documenter": 2, "P2": 3, "P3": 4 };
function trier(zones) {
  return [...zones].sort((a, b) => {
    const k = tri.champ, x = k === "priorite" ? rang[a[k]] : a[k], y = k === "priorite" ? rang[b[k]] : b[k];
    if (x == null) return 1; if (y == null) return -1;
    return (typeof x === "number" ? x - y : String(x).localeCompare(String(y), "fr")) * tri.sens
      || (b.hauteur_eau_cm ?? -1) - (a.hauteur_eau_cm ?? -1);
  });
}
function indicateurs(zones) {
  const h = zones.map(z => z.hauteur_eau_cm).filter(v => v != null).sort((a, b) => a - b);
  const med = h.length ? (h[Math.floor((h.length - 1) / 2)] + h[Math.ceil((h.length - 1) / 2)]) / 2 : null;
  const items = [["Zones affichées", zones.length], ["Priorité P1", zones.filter(z => z.priorite === "P1").length],
    ["Hauteur médiane (cm)", med], ["Sans mesure", zones.filter(z => z.hauteur_eau_cm == null).length]];
  document.getElementById("indicateurs").replaceChildren(...items.map(([t, v]) => {
    const d = el("div"); d.className = "kpi"; d.append(el("b", fmt(v)), el("span", t)); return d; }));
}
function tableau(zones, surClic, surTri) {
  const t = el("table"), tete = t.createTHead().insertRow(), corps = t.createTBody();
  for (const [k, titre] of Object.entries(COLONNES)) {
    const th = el("th", titre + (tri.champ === k ? (tri.sens > 0 ? " ▲" : " ▼") : ""));
    th.onclick = () => { tri.sens = tri.champ === k ? -tri.sens : 1; tri.champ = k; surTri(); };
    tete.append(th);
  }
  for (const z of trier(zones)) {
    const tr = corps.insertRow(); tr.dataset.zone = z.zone; tr.onclick = () => surClic(z.zone);
    for (const k of Object.keys(COLONNES)) tr.append(el("td", fmt(z[k])));
  }
  if (!zones.length) { const v = el("p", "Aucune zone ne correspond aux filtres. Modifiez ou réinitialisez la sélection."); v.className = "etat-vide"; document.getElementById("tableau").replaceChildren(v); return; }
  document.getElementById("tableau").replaceChildren(t);
}
function fiche(z) {
  const f = document.getElementById("fiche"), dl = el("dl");
  const lignes = [["Commune", z.commune], ["Priorité", z.priorite], ["Risque observé", z.risque],
    ["Hauteur d'eau (cm)", z.hauteur_eau_cm], ["Inondations", z.nb_inondations], ["Drainage", z.drainage],
    ["Occupation", z.occupation], ["Sol", z.sol], ["Altitude (m)", z.altitude_m], ["Pente (%)", z.pente_pct],
    ["Imperméabilisation (%)", z.impermeabilisation_pct], ["Surface (ha)", z.surface_ha], ["Qualité des données", z.qualite]];
  const p = plusProche(z);
  if (p) lignes.push(["Équipement le plus proche", `${p.nom} (${Math.round(p.d)} m)`]);
  for (const [k, v] of lignes) dl.append(el("dt", k), el("dd", fmt(v)));
  const motif = el("p", "Pourquoi : " + z.motif); motif.className = "motif";
  const ul = el("ul"); actions(z).forEach(a => ul.append(el("li", a)));
  f.replaceChildren(el("h2", "Zone " + z.zone), motif, el("h2", "Pistes d'action"), ul, el("h2", "Caractéristiques"), dl);
}
function exporterCSV(zones) {
  const champs = [...Object.keys(COLONNES), "risque", "occupation", "latitude", "longitude"];
  const cellule = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const texte = [champs.join(";"),
    ...trier(zones).map(z => champs.map(c => cellule(typeof z[c] === "number" ? String(z[c]).replace(".", ",") : z[c])).join(";"))].join("\r\n");
  const a = el("a"); a.href = URL.createObjectURL(new Blob(["﻿" + texte], { type: "text/csv;charset=utf-8" }));
  a.download = "zones_selection.csv"; a.click(); URL.revokeObjectURL(a.href);
}
