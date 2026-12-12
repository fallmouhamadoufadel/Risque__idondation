// Page de diagnostic : graphiques et tableaux recalculés selon le secteur choisi.
const D = window.DIAG;
const zones = (window.ZONES || []).map(z => evaluer(z, CONFIG.regles));
const VARS = {
  hauteur_eau_cm: "Hauteur d'eau (cm)",
  nb_inondations: "Inondations",
  altitude_m: "Altitude (m)",
  pente_pct: "Pente (%)",
  impermeabilisation_pct: "Imperméabilisation (%)",
  ndvi: "NDVI",
  pluie_mm: "Pluie (mm)",
  distance_route_km: "Distance route (km)",
  surface_ha: "Surface (ha)",
  nb_routes: "Routes"
};
const GROUPES = {
  drainage: "drainage",
  occupation: "occupation",
  sol: "sol",
  commune: "commune",
  perception: "perception",
  risque: "risque"
};
const COULEURS = { Agricole: "#E6AB02", "Forêt": "#1B7837", Habitat: "#7A0177", "Sol nu": "#A6761D" };

function selection(titre, d) {
  $("titre-selection").textContent = `${titre} : ${d.length} zone(s)`;
  const l = $("lien-selection");
  l.replaceChildren();
  if (d.length) {
    const a = el("a", `Voir ces ${d.length} zone(s) sur la carte de décision →`);
    a.className = "bouton";
    a.href = lienPage("decision.html", { zones: d.map(z => z.zone).join(",") });
    l.append(a);
  }
  tableTriable("selection", d, {
    zone: "Zone",
    commune: "Commune",
    priorite: "Priorité",
    hauteur_eau_cm: "Hauteur (cm)",
    nb_inondations: "Inondations",
    drainage: "Drainage",
    occupation: "Occupation"
  });
}

function actualiser() {
  const sec = $("secteur").value;
  const d = zones.filter(z => sec === "Tous" || z.commune === sec);
  $("lien-carte").href = lienPage("decision.html", sec === "Tous" ? {} : { commune: sec });
  $("lien-carte").textContent = sec === "Tous" ? "Voir toutes les zones sur la carte de décision →" : `Voir ${sec} sur la carte de décision →`;

  const h = valeursNumeriques(d, "hauteur_eau_cm");
  const medH = quantile(h, 0.5);
  $("indicateurs").replaceChildren(...[
    ["Zones", fmt(d.length, 0)],
    ["Hauteur médiane (cm)", fmtDispo(medH, 1)],
    ["Risque fort", fmt(d.filter(z => z.risque === "Fort").length, 0)],
    ["Sans mesure", fmt(d.length - h.length, 0)]
  ].map(([t, v]) => {
    const k = el("div");
    k.className = "kpi";
    k.append(el("b", v), el("span", t));
    return k;
  }));

  // Distribution avec médiane marquée
  const bins = Array.from({ length: 10 }, (_, i) => {
    const a = i * 5;
    const g = d.filter(z => z.hauteur_eau_cm != null && z.hauteur_eau_cm >= a && (z.hauteur_eau_cm < a + 5 || i === 9));
    return { nom: i === 9 ? `${a}+` : String(a), v: g.length, clic: () => selection(`Hauteur à partir de ${a} cm`, g) };
  });
  const medIdx = medH != null ? Math.min(9, Math.floor(medH / 5)) : null;
  barres("histo", bins, "Hauteur (cm), classes de 5", "Zones", null,
    medIdx != null ? { index: medIdx, label: `Médiane ${fmt(medH, 1)} cm` } : null);

  // Comparaison de groupes (exclut les groupes sans mesure de hauteur au lieu d'imputer 0)
  const champ = $("groupe").value;
  const itemsGrp = [...new Set(d.map(z => z[champ]).filter(Boolean))].sort().map(m => {
    const g = d.filter(z => z[champ] === m);
    const med = quantile(valeursNumeriques(g, "hauteur_eau_cm"), 0.5);
    return { nom: `${m} (n=${g.length})`, v: med, clic: () => selection(`${champ} = ${m}`, g) };
  }).filter(it => it.v != null);
  barres("barres", itemsGrp, champ, "Médiane (cm)");

  // Risque par commune (couleurs daltonien-compatibles de CONFIG.risques)
  const cr = { Faible: CONFIG.risques.Faible, "Modéré": CONFIG.risques["Modéré"], Fort: CONFIG.risques.Fort };
  barres("risques", [...new Set(zones.map(z => z.commune))].sort().flatMap(c => Object.keys(cr).map(r => {
    const g = zones.filter(z => z.commune === c && z.risque === r);
    return { nom: r === "Modéré" ? c : "", v: g.length, couleur: cr[r], clic: () => selection(`${c}, risque ${r}`, g) };
  })), "Commune", "Zones");
  legendeSous("risques", cr);

  // Nuage de points
  const x = $("x").value;
  const y = $("y").value;
  const pts = d.filter(z => typeof z[x] === "number" && typeof z[y] === "number");
  nuage("nuage", pts.map(z => ({
    x: z[x],
    y: z[y],
    couleur: COULEURS[z.occupation] || "#5B6B7C",
    nom: `${z.zone} : ${fmt(z[x], 2)} / ${fmt(z[y], 2)}`,
    clic: () => selection(z.zone, [z])
  })), VARS[x], VARS[y]);
  if (pts.length) {
    legendeSous("nuage", COULEURS);
    const mx = moyenne(pts.map(p => p[x]));
    const my = moyenne(pts.map(p => p[y]));
    const som = f => pts.reduce((a, p) => a + f(p), 0);
    const denom = Math.sqrt(som(p => (p[x] - mx) ** 2) * som(p => (p[y] - my) ** 2));
    const r = denom > 0 ? som(p => (p[x] - mx) * (p[y] - my)) / denom : NaN;
    $("nuage").append(el("p", `r de Pearson (descriptif, sans causalité) = ${Number.isFinite(r) ? r.toFixed(2) : "Non disponible"} ; n = ${pts.length}`));
  }

  // Pluie mensuelle
  const communes = sec === "Tous" ? [...new Set((D.pluie || []).map(p => p.commune))] : [sec];
  const teintes = { Khombole: "#1B9E77", Mbour: "#D95F02", "Thiès": "#7570B3", Tivaouane: "#E7298A" };
  const p = (D.pluie || []).filter(q => communes.includes(q.commune));
  const sansReleve = p.filter(q => q.pluie_mensuelle_mm == null);
  nuage("pluie", p.filter(q => q.pluie_mensuelle_mm != null).map(q => ({
    x: q.mois,
    y: q.pluie_mensuelle_mm,
    couleur: teintes[q.commune],
    nom: `${q.commune}, mois ${q.mois} : ${fmt(q.pluie_mensuelle_mm, 1)} mm`
  })), "Mois", "mm");
  legendeSous("pluie", Object.fromEntries(communes.map(c => [c, teintes[c]])));
  if (sansReleve.length) {
    $("pluie").append(el("p", "Mois sans relevé (non estimés) : " + sansReleve.map(q => `${q.commune}, mois ${q.mois}`).join(" ; ")));
  }

  // ACP : plan des individus avec inertie sécurisée
  const axe1 = D.inertie?.[0]?.inertie_pct != null ? `${D.inertie[0].inertie_pct.toFixed(1)} %` : "—";
  const axe2 = D.inertie?.[1]?.inertie_pct != null ? `${D.inertie[1].inertie_pct.toFixed(1)} %` : "—";
  nuage("acp", d.filter(z => z.PC1 != null).map(z => ({
    x: z.PC1,
    y: z.PC2,
    couleur: COULEURS[z.occupation] || "#5B6B7C",
    nom: `${z.zone} (${z.occupation})`,
    clic: () => selection(z.zone, [z])
  })), `Axe 1 (${axe1})`, `Axe 2 (${axe2})`);
  legendeSous("acp", COULEURS);

  tableTriable("local", d.filter(z => z.lisa && z.lisa !== "Non significatif"), {
    zone: "Zone",
    commune: "Commune",
    lisa: "Classe locale",
    hauteur_eau_cm: "Hauteur (cm)"
  });

  tableTriable("stats", Object.entries(VARS).map(([k, titre]) => {
    const v = valeursNumeriques(d, k);
    const m = moyenne(v);
    return {
      variable: titre,
      n: v.length,
      moyenne: m,
      mediane: quantile(v, 0.5),
      ecart: v.length > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1)) : null,
      q1: quantile(v, 0.25),
      q3: quantile(v, 0.75),
      min: v[0],
      max: v[v.length - 1]
    };
  }), {
    variable: "Variable",
    n: "n",
    moyenne: "Moyenne",
    mediane: "Médiane",
    ecart: "Écart-type",
    q1: "Q1",
    q3: "Q3",
    min: "Min",
    max: "Max"
  });
}

if (!D || !zones.length) {
  $("genere").textContent = "Données absentes : lancer Script/executer_tout.R";
} else {
  const option = (id, v, t = v) => { const o = el("option", t); o.value = v; $(id).append(o); };
  ["Tous", ...[...new Set(zones.map(z => z.commune))].sort()].forEach(v => option("secteur", v));
  Object.keys(GROUPES).forEach(v => option("groupe", v));
  for (const [k, t] of Object.entries(VARS)) { option("x", k, t); option("y", k, t); }
  $("x").value = "altitude_m";
  $("y").value = "hauteur_eau_cm";

  const P = lireParams();
  for (const id of ["secteur", "groupe", "x", "y"]) {
    const v = P.get(id);
    if (v && [...$(id).options].some(o => o.value === v)) $(id).value = v;
  }
  const memoriser = () => history.replaceState(null, "", lienPage("diagnostic.html", {
    secteur: $("secteur").value,
    groupe: $("groupe").value,
    x: $("x").value,
    y: $("y").value
  }));
  for (const id of ["secteur", "groupe", "x", "y"]) $(id).onchange = () => { memoriser(); actualiser(); };
  $("genere").textContent = `Données exportées par R le ${D.date} (révision du ${D.revision}). Valeurs observées uniquement.`;

  tableTriable("moran", D.moran || [], {
    commune: "Commune",
    variable: "Variable",
    n: "n",
    I: "I de Moran",
    attendu: "Attendu",
    p: "Pseudo p",
    p_corrigee: "p corrigée (BH)"
  });
  tableTriable("tests", D.tests || [], {
    question: "Q",
    test: "Test",
    n: "n",
    mesure_effet: "Mesure",
    effet: "Effet",
    p_valeur: "p",
    decision: "Décision"
  });
  if (D.inertie?.length) {
    tableTriable("inertie", D.inertie, Object.fromEntries(Object.keys(D.inertie[0]).map(k => [k, k])));
  }
  if (D.correlation?.length) {
    matriceChaleur("correlation", D.correlation);
  }
  tableTriable("journal", D.journal || [], {
    table: "Table",
    cle: "Clé",
    variable: "Variable",
    avant: "Avant",
    apres: "Après",
    motif: "Motif"
  });
  actualiser();
}
