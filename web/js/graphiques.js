// Petits graphiques SVG sans bibliothèque externe, et tableaux triables.
const W = 520, H = 300, M = { g: 52, d: 12, h: 12, b: 46 };
function s(nom, attr = {}, texte) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", nom);
  for (const k in attr) e.setAttribute(k, attr[k]);
  if (texte !== undefined) e.textContent = texte; return e;
}
const echelle = (a, b, c, d) => v => c + (v - a) / ((b - a) || 1) * (d - c);
function cadre(id, titreX, titreY, ymin, ymax) {
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${titreY} selon ${titreX}` });
  const y = echelle(ymin, ymax, H - M.b, M.h);
  for (let i = 0; i <= 4; i++) { const v = ymin + (ymax - ymin) * i / 4;
    svg.append(s("line", { x1: M.g, x2: W - M.d, y1: y(v), y2: y(v), stroke: "#e3e9ed" }), s("text", { x: M.g - 5, y: y(v) + 4, "text-anchor": "end" }, fmt(Math.round(v * 10) / 10))); }
  svg.append(s("text", { x: (W + M.g) / 2, y: H - 4, "text-anchor": "middle" }, titreX),
             s("text", { x: 12, y: H / 2, transform: `rotate(-90 12 ${H / 2})`, "text-anchor": "middle" }, titreY));
  document.getElementById(id).replaceChildren(svg); return { svg, y };
}
function bulle(e, texte, clic) { e.append(s("title", {}, texte)); if (clic) { e.classList.add("cliquable"); e.onclick = clic; } return e; }
function barres(id, items, titreX, titreY, max) {
  const m = max ?? Math.ceil(Math.max(1, ...items.map(i => i.v)) * 1.1 / 4) * 4, { svg, y } = cadre(id, titreX, titreY, 0, m);
  const pas = (W - M.g - M.d) / Math.max(1, items.length);
  items.forEach((it, i) => {
    svg.append(bulle(s("rect", { x: M.g + i * pas + 2, y: y(it.v), width: Math.max(1, pas - 4), height: y(0) - y(it.v), fill: it.couleur || "#0b6e99" }), `${it.nom} : ${fmt(it.v)}`, it.clic),
               s("text", { x: M.g + i * pas + pas / 2, y: H - M.b + 14, "text-anchor": "middle" }, it.nom));
  });
}
function nuage(id, points, titreX, titreY) {
  if (!points.length) { document.getElementById(id).textContent = "Aucune donnée"; return; }
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const { svg, y } = cadre(id, titreX, titreY, Math.min(...ys), Math.max(...ys));
  const x0 = Math.min(...xs), x1 = Math.max(...xs), x = echelle(x0, x1, M.g + 6, W - M.d - 6);
  for (const p of points) svg.append(bulle(s("circle", { cx: x(p.x), cy: y(p.y), r: 3.5, fill: p.couleur, opacity: .8 }), p.nom, p.clic));
  for (let i = 0; i <= 4; i++) { const v = x0 + (x1 - x0) * i / 4; svg.append(s("text", { x: x(v), y: H - M.b + 14, "text-anchor": "middle" }, fmt(Math.round(v * 100) / 100))); }
}
function legendeSous(id, couleurs) {
  const p = el("p"); for (const [n, c] of Object.entries(couleurs)) { const i = el("span"); i.className = "pastille"; i.style.background = c; p.append(i, n + "  "); }
  document.getElementById(id).append(p);
}
// Tableau avec recherche et tri par clic sur les en-têtes.
function tableTriable(id, lignes, colonnes) {
  const boite = document.getElementById(id), rech = el("input"), zone = el("div");
  rech.type = "search"; rech.placeholder = "Rechercher…"; rech.setAttribute("aria-label", "Rechercher dans le tableau");
  zone.style.maxHeight = "330px"; zone.style.overflow = "auto";
  let cle = null, sens = 1;
  const rendre = () => {
    let d = lignes.filter(l => Object.keys(colonnes).some(k => String(fmt(l[k])).toLowerCase().includes(rech.value.toLowerCase())));
    if (cle) d = [...d].sort((a, b) => (typeof a[cle] === "number" ? a[cle] - b[cle] : String(a[cle] ?? "").localeCompare(String(b[cle] ?? ""), "fr")) * sens);
    const t = el("table"), tete = t.createTHead().insertRow(), corps = t.createTBody();
    for (const [k, titre] of Object.entries(colonnes)) { const th = el("th", titre + (cle === k ? (sens > 0 ? " ▲" : " ▼") : "")); th.onclick = () => { sens = cle === k ? -sens : 1; cle = k; rendre(); }; tete.append(th); }
    for (const l of d) { const tr = corps.insertRow(); for (const k of Object.keys(colonnes)) tr.append(el("td", fmt(l[k]))); }
    zone.replaceChildren(t);
  };
  rech.oninput = rendre; boite.replaceChildren(rech, zone); rendre();
}
