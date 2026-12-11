// Filtres à facettes : le compteur d'une option tient compte de tous les AUTRES filtres.
const etat = { texte: "", cases: {}, min: {}, ids: null }; // ids : liste de zones transmise par un lien profond
let ongletActif = "";
function passe(z, ignorer) {
  if (etat.ids && !etat.ids.has(z.zone)) return false;
  if (etat.texte) {
    const cible = `${z.zone} ${z.commune}`.toLowerCase();
    if (!cible.includes(etat.texte)) return false;
  }
  for (const [c, choix] of Object.entries(etat.cases))
    if (c !== ignorer && choix.size && !choix.has(String(z[c] ?? "Non renseigné"))) return false;
  for (const [c, m] of Object.entries(etat.min))
    if (m > 0 && (absent(z[c]) || z[c] < m)) return false;
  return true;
}
function construireFiltres(zones, surChangement) {
  const boite = document.getElementById("filtres"); boite.textContent = "";
  const categories = Object.entries(CONFIG.categories);
  const filtres = [...categories.map(([champ, titre]) => ({ champ, titre })), { champ: "mesures", titre: "Mesures" }];
  const tablist = el("div"); tablist.className = "onglets-filtres"; tablist.setAttribute("role", "tablist");
  tablist.setAttribute("aria-label", "Catégories de filtres");
  const panneaux = filtres.map((filtre, index) => {
    const tab = el("button", filtre.titre), panneau = el("div");
    const id = `filtre-${index}`;
    tab.type = "button"; tab.id = `${id}-onglet`; tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", `${id}-panneau`);
    panneau.id = `${id}-panneau`; panneau.setAttribute("role", "tabpanel");
    panneau.setAttribute("aria-labelledby", tab.id); panneau.className = "panneau-filtres";
    tablist.append(tab); boite.append(panneau);
    tab.onclick = () => activerOnglet(id);
    tab.onkeydown = e => {
      const onglets = [...tablist.querySelectorAll('[role="tab"]')], position = onglets.indexOf(tab);
      let suivant = position;
      if (e.key === "ArrowRight") suivant = (position + 1) % onglets.length;
      else if (e.key === "ArrowLeft") suivant = (position - 1 + onglets.length) % onglets.length;
      else if (e.key === "Home") suivant = 0;
      else if (e.key === "End") suivant = onglets.length - 1;
      else return;
      e.preventDefault(); onglets[suivant].focus(); onglets[suivant].click();
    };
    return { ...filtre, id, panneau };
  });
  boite.prepend(tablist);
  function activerOnglet(id) {
    ongletActif = id;
    for (const tab of tablist.querySelectorAll('[role="tab"]')) {
      const actif = tab.id === `${id}-onglet`;
      tab.setAttribute("aria-selected", String(actif)); tab.tabIndex = actif ? 0 : -1;
    }
    for (const panneau of boite.querySelectorAll('[role="tabpanel"]'))
      panneau.hidden = panneau.id !== `${id}-panneau`;
  }
  const selection = panneaux.some(p => p.id === ongletActif) ? ongletActif : panneaux[0].id;
  activerOnglet(selection);

  for (const { champ, titre, panneau } of panneaux.filter(p => p.champ !== "mesures")) {
    etat.cases[champ] ??= new Set();
    const fs = el("fieldset"); fs.append(el("legend", titre));
    const valeurs = [...new Set(zones.map(z => String(z[champ] ?? "Non renseigné")))];
    const ordre = ["P1", "P2", "P3", "À documenter", "Bon", "Faible", "Moyen", "Modéré", "Fort", "Mauvais"];
    valeurs.sort((a, b) => (ordre.indexOf(a) + 1 || 99) - (ordre.indexOf(b) + 1 || 99) || a.localeCompare(b, "fr"));
    for (const v of valeurs) {
      const l = el("label"), c = el("input"); c.type = "checkbox"; c.checked = etat.cases[champ].has(v);
      c.onchange = () => { c.checked ? etat.cases[champ].add(v) : etat.cases[champ].delete(v); surChangement(); };
      const n = el("small"); n.dataset.champ = champ; n.dataset.valeur = v;
      l.append(c, el("span", v), n); fs.append(l);
    }
    panneau.append(fs);
  }
  const mesures = panneaux.find(p => p.champ === "mesures").panneau;
  for (const [champ, titre] of Object.entries(CONFIG.curseurs)) {
    const max = Math.ceil(Math.max(...zones.map(z => z[champ] ?? 0)));
    const fs = el("fieldset"), leg = el("legend"), i = el("input");
    i.type = "range"; i.min = 0; i.max = max; i.value = etat.min[champ] || 0; i.style.width = "100%";
    i.setAttribute("aria-label", titre);
    const maj = () => leg.textContent = `${titre} : ${i.value}`;
    i.oninput = () => { etat.min[champ] = Number(i.value); maj(); surChangement(); };
    maj(); fs.append(leg, i); mesures.append(fs);
  }
}
function majCompteurs(zones) {
  document.querySelectorAll("small[data-champ]").forEach(s => {
    const { champ, valeur } = s.dataset;
    const n = zones.filter(z => passe(z, champ) && String(z[champ] ?? "Non renseigné") === valeur).length;
    s.textContent = n; s.parentElement.classList.toggle("vide", n === 0);
  });
}
