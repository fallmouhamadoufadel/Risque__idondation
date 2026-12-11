// Galerie des cartes PNG produites par R (phase 8 et 9).
const atlas = window.ATLAS || [];
for (const [id, champ] of [["theme", "theme"], ["emprise", "emprise"]])
  for (const v of ["Tous", ...new Set(atlas.map(a => a[champ]))]) { const o = el("option", v); $(id).append(o); }
$("emprise").value = atlas.length ? "Ensemble" : "Tous";
function afficher() {
  const t = $("theme").value, e = $("emprise").value;
  const choix = atlas.filter(a => (t === "Tous" || a.theme === t) && (e === "Tous" || a.emprise === e));
  $("compte").textContent = atlas.length ? `${choix.length} carte(s)` : "Aucune carte : exécuter Script/executer_tout.R";
  $("galerie").replaceChildren(...choix.map(a => {
    const f = el("figure"), l = el("a"), i = el("img"), c = el("figcaption", `${a.theme} · ${a.emprise}`);
    l.href = "../" + a.fichier; l.target = "_blank"; l.rel = "noopener"; i.src = l.href; i.loading = "lazy"; i.alt = c.textContent;
    // image absente (dossier Resultat non copié à côté de web/) : message explicite
    i.onerror = () => { const m = el("p", "Image introuvable : " + a.fichier); m.className = "etat-vide"; l.replaceChildren(m); };
    l.append(i); f.append(l, c); return f; }));
}
$("theme").onchange = $("emprise").onchange = afficher; afficher();
