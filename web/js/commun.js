// Fonctions partagées par toutes les pages (aucune dépendance).
const $ = id => document.getElementById(id);
// Création d'élément avec texte : textContent évite toute injection HTML.
function el(balise, texte) { const e = document.createElement(balise); if (texte !== undefined) e.textContent = texte; return e; }
// Affichage d'une valeur : « — » pour une valeur absente (jamais 0 ni estimation).
function fmt(v) {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "number") return (v !== 0 && Math.abs(v) < .001) ? v.toExponential(1) : v.toLocaleString("fr-FR", { maximumFractionDigits: 3 });
  return String(v);
}
// En-tête, navigation et pied de page identiques sur toutes les pages
function gabarit(pageActive) {
  const pages = [["index.html", "Décision"], ["diagnostic.html", "Diagnostic spatial"], ["cartes.html", "Atlas des cartes"], ["methode.html", "Méthode et données"]];
  const h = document.querySelector("header.site");
  const marque = el("div"); marque.className = "marque";
  marque.append(el("h1", "Aide à la décision : risque d’inondation"), el("span", "Thiès, Mbour, Tivaouane, Khombole · campagne 2025"));
  marque.lastChild.className = "sous-titre";
  const nav = el("nav"); nav.className = "principale"; nav.setAttribute("aria-label", "Navigation principale");
  for (const [href, titre] of pages) { const a = el("a", titre); a.href = href; if (href === pageActive) a.setAttribute("aria-current", "page"); nav.append(a); }
  h.replaceChildren(marque, nav);
  const f = document.querySelector("footer.site");
  if (f) f.textContent = "Mouhamadou Fadel FALL · L3 Géomatique, UFR Sciences de l’Ingénieur, Université Iba Der Thiam de Thiès · Données du sujet de TP, non validées sur le terrain.";
}
