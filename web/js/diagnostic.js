// Page de diagnostic : graphiques et tableaux recalculés selon le secteur choisi.
const D = window.DIAG;
const zones = (window.ZONES || []).map(z => evaluer(z, CONFIG.regles));
const VARS = { hauteur_eau_cm: "Hauteur d'eau (cm)", nb_inondations: "Inondations", altitude_m: "Altitude (m)", pente_pct: "Pente (%)",
  impermeabilisation_pct: "Imperméabilisation (%)", ndvi: "NDVI", pluie_mm: "Pluie (mm)", distance_route_km: "Distance route (km)", surface_ha: "Surface (ha)", nb_routes: "Routes" };
const GROUPES = { drainage: "drainage", occupation: "occupation", sol: "sol", commune: "commune", perception: "perception", risque: "risque" };
const COULEURS = { Agricole: "#e6ab02", "Forêt": "#1b7837", Habitat: "#c51b7d", "Sol nu": "#a6761d" };
const valeurs = (d, k) => d.map(z => z[k]).filter(v => typeof v === "number").sort((a, b) => a - b);
function quantile(v, p) { if (!v.length) return null; const h = (v.length - 1) * p, i = Math.floor(h); return v[i] + (h - i) * ((v[i + 1] ?? v[i]) - v[i]); }
const moyenne = v => v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
function selection(titre, d) {
  $("titre-selection").textContent = `${titre} : ${d.length} zone(s)`;
  tableTriable("selection", d, { zone: "Zone", commune: "Commune", priorite: "Priorité", hauteur_eau_cm: "Hauteur (cm)", nb_inondations: "Inondations", drainage: "Drainage", occupation: "Occupation" });
}
function actualiser() {
  const sec = $("secteur").value, d = zones.filter(z => sec === "Tous" || z.commune === sec);
  const h = valeurs(d, "hauteur_eau_cm");
  $("indicateurs").replaceChildren(...[["Zones", d.length], ["Hauteur médiane (cm)", quantile(h, .5)], ["Risque fort", d.filter(z => z.risque === "Fort").length], ["Sans mesure", d.length - h.length]]
    .map(([t, v]) => { const k = el("div"); k.className = "kpi"; k.append(el("b", fmt(v)), el("span", t)); return k; }));
  barres("histo", Array.from({ length: 10 }, (_, i) => {
    const a = i * 5, g = d.filter(z => z.hauteur_eau_cm != null && z.hauteur_eau_cm >= a && (z.hauteur_eau_cm < a + 5 || i === 9));
    return { nom: i === 9 ? `${a}+` : String(a), v: g.length, clic: () => selection(`Hauteur à partir de ${a} cm`, g) }; }), "Hauteur (cm), classes de 5", "Zones");
  const champ = $("groupe").value;
  barres("barres", [...new Set(d.map(z => z[champ]).filter(Boolean))].sort().map(m => {
    const g = d.filter(z => z[champ] === m);
    return { nom: m, v: quantile(valeurs(g, "hauteur_eau_cm"), .5) ?? 0, clic: () => selection(`${champ} = ${m}`, g) }; }), champ, "Médiane (cm)");
  const cr = { Faible: "#4daf4a", "Modéré": "#ff7f00", Fort: "#d7191c" };
  barres("risques", [...new Set(zones.map(z => z.commune))].sort().flatMap(c => Object.keys(cr).map(r => {
    const g = zones.filter(z => z.commune === c && z.risque === r);
    return { nom: r === "Modéré" ? c : "", v: g.length, couleur: cr[r], clic: () => selection(`${c}, risque ${r}`, g) }; })), "Commune", "Zones");
  legendeSous("risques", cr);
  const x = $("x").value, y = $("y").value, pts = d.filter(z => typeof z[x] === "number" && typeof z[y] === "number");
  nuage("nuage", pts.map(z => ({ x: z[x], y: z[y], couleur: COULEURS[z.occupation] || "#555", nom: `${z.zone} : ${fmt(z[x])} / ${fmt(z[y])}`, clic: () => selection(z.zone, [z]) })), VARS[x], VARS[y]);
  legendeSous("nuage", COULEURS);
  const mx = moyenne(pts.map(p => p[x])), my = moyenne(pts.map(p => p[y]));
  const som = f => pts.reduce((a, p) => a + f(p), 0), r = som(p => (p[x] - mx) * (p[y] - my)) / Math.sqrt(som(p => (p[x] - mx) ** 2) * som(p => (p[y] - my) ** 2));
  $("nuage").append(el("p", `r de Pearson (descriptif) = ${Number.isFinite(r) ? r.toFixed(2) : "—"} ; n = ${pts.length}`));
  const communes = sec === "Tous" ? [...new Set(D.pluie.map(p => p.commune))] : [sec];
  const teintes = { Khombole: "#1b9e77", Mbour: "#d95f02", "Thiès": "#7570b3", Tivaouane: "#e7298a" };
  const p = D.pluie.filter(q => communes.includes(q.commune));
  const sansReleve = p.filter(q => q.pluie_mensuelle_mm == null);
  nuage("pluie", p.filter(q => q.pluie_mensuelle_mm != null).map(q => ({ x: q.mois, y: q.pluie_mensuelle_mm, couleur: teintes[q.commune], nom: `${q.commune}, mois ${q.mois} : ${fmt(q.pluie_mensuelle_mm)} mm` })), "Mois", "mm");
  legendeSous("pluie", Object.fromEntries(communes.map(c => [c, teintes[c]])));
  if (sansReleve.length) $("pluie").append(el("p", "Mois sans relevé (non estimés) : " + sansReleve.map(q => `${q.commune}, mois ${q.mois}`).join(" ; ")));
  nuage("acp", d.filter(z => z.PC1 != null).map(z => ({ x: z.PC1, y: z.PC2, couleur: COULEURS[z.occupation] || "#555", nom: `${z.zone} (${z.occupation})`, clic: () => selection(z.zone, [z]) })),
    `Axe 1 (${D.inertie[0].inertie_pct.toFixed(1)} %)`, `Axe 2 (${D.inertie[1].inertie_pct.toFixed(1)} %)`);
  legendeSous("acp", COULEURS);
  tableTriable("local", d.filter(z => z.lisa && z.lisa !== "Non significatif"), { zone: "Zone", commune: "Commune", lisa: "Classe locale", hauteur_eau_cm: "Hauteur (cm)" });
  tableTriable("stats", Object.entries(VARS).map(([k, titre]) => { const v = valeurs(d, k), m = moyenne(v);
    return { variable: titre, n: v.length, moyenne: m, mediane: quantile(v, .5), ecart: v.length > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1)) : null, q1: quantile(v, .25), q3: quantile(v, .75), min: v[0], max: v[v.length - 1] }; }),
    { variable: "Variable", n: "n", moyenne: "Moyenne", mediane: "Médiane", ecart: "Écart-type", q1: "Q1", q3: "Q3", min: "Min", max: "Max" });
}
if (!D || !zones.length) { $("genere").textContent = "Données absentes : lancer executer_tout.R"; }
else {
  const option = (id, v, t = v) => { const o = el("option", t); o.value = v; $(id).append(o); };
  ["Tous", ...[...new Set(zones.map(z => z.commune))].sort()].forEach(v => option("secteur", v));
  Object.keys(GROUPES).forEach(v => option("groupe", v));
  for (const [k, t] of Object.entries(VARS)) { option("x", k, t); option("y", k, t); }
  $("x").value = "altitude_m"; $("y").value = "hauteur_eau_cm";
  for (const id of ["secteur", "groupe", "x", "y"]) $(id).onchange = actualiser;
  $("genere").textContent = `Données exportées par R le ${D.date} (révision du ${D.revision}). Valeurs observées uniquement : aucune estimation.`;
  tableTriable("moran", D.moran, { commune: "Commune", variable: "Variable", n: "n", I: "I de Moran", attendu: "Attendu", p: "Pseudo p", p_corrigee: "p corrigée (BH)" });
  tableTriable("tests", D.tests, { question: "Q", test: "Test", n: "n", mesure_effet: "Mesure", effet: "Effet", p_valeur: "p", decision: "Décision" });
  tableTriable("correlation", D.correlation, Object.fromEntries(Object.keys(D.correlation[0]).map(k => [k, k])));
  tableTriable("journal", D.journal, { table: "Table", cle: "Clé", variable: "Variable", avant: "Avant", apres: "Après", motif: "Motif" });
  actualiser();
}
