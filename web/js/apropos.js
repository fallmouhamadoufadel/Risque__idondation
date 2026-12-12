// À propos : quelques faits calculés à partir des données exportées (aucune saisie manuelle).
const Z = window.ZONES || [], D = window.DIAG;
if (Z.length) {
  const communes = [...new Set(Z.map(z => z.commune))].sort();
  const avecReleve = Z.filter(z => z.releve === true || z.releve === "TRUE").length;
  const faits = [
    ["Zones", `${Z.length} zones réparties sur ${communes.length} secteurs`],
    ["Secteurs", communes.join(", ")],
    ["Zones avec relevé", `${avecReleve} sur ${Z.length}`],
    ["Campagne", "2025"]
  ];
  if (D && D.date) faits.push(["Dernier export R", D.date + (D.revision ? ` (révision du ${D.revision})` : "")]);
  const dl = $("faits");
  for (const [t, v] of faits) dl.append(el("dt", t), el("dd", v));
  if (D && D.date) $("citation").textContent += ` Données exportées le ${D.date}.`;
} else {
  $("faits").append(el("dt", "Données"), el("dd", "absentes : exécuter Script/executer_tout.R"));
}
