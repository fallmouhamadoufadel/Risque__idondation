// Petits graphiques SVG sans bibliothèque externe, et tableaux triables accessibles.
const W = 520, H = 300, M = { g: 54, d: 14, h: 16, b: 46 };

function s(nom, attr = {}, texte) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", nom);
  for (const k in attr) e.setAttribute(k, attr[k]);
  if (texte !== undefined) e.textContent = texte;
  return e;
}

const echelle = (a, b, c, d) => v => c + (v - a) / ((b - a) || 1) * (d - c);

function cadre(id, titreX, titreY, ymin, ymax) {
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${titreY} selon ${titreX}` });
  const y = echelle(ymin, ymax, H - M.b, M.h);
  const coulGrille = cssVar("--bordure", "#D8DEE6");
  const coulTexte = cssVar("--texte-secondaire", "#5B6B7C");

  for (let i = 0; i <= 4; i++) {
    const v = ymin + (ymax - ymin) * i / 4;
    svg.append(
      s("line", { x1: M.g, x2: W - M.d, y1: y(v), y2: y(v), stroke: coulGrille, "stroke-dasharray": "3 3" }),
      s("text", { x: M.g - 6, y: y(v) + 4, "text-anchor": "end", fill: coulTexte }, fmt(Math.round(v * 10) / 10))
    );
  }
  svg.append(
    s("text", { x: (W + M.g) / 2, y: H - 6, "text-anchor": "middle", fill: coulTexte }, titreX),
    s("text", { x: 14, y: H / 2, transform: `rotate(-90 14 ${H / 2})`, "text-anchor": "middle", fill: coulTexte }, titreY)
  );
  document.getElementById(id).replaceChildren(svg);
  return { svg, y };
}

function bulle(e, texte, clic) {
  e.append(s("title", {}, texte));
  if (clic) {
    e.classList.add("cliquable");
    e.setAttribute("tabindex", "0");
    e.setAttribute("role", "button");
    e.setAttribute("aria-label", texte);
    e.onclick = clic;
    e.onkeydown = ev => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        clic();
      }
    };
  }
  return e;
}

function barres(id, items, titreX, titreY, max, marqueMediane = null) {
  if (!items.length) {
    const p = el("p", "Aucune donnée disponible pour ce graphique.");
    p.className = "etat-vide";
    document.getElementById(id).replaceChildren(p);
    return;
  }
  const m = max ?? Math.ceil(Math.max(1, ...items.map(i => i.v)) * 1.1 / 4) * 4;
  const { svg, y } = cadre(id, titreX, titreY, 0, m);
  const pas = (W - M.g - M.d) / Math.max(1, items.length);
  const coulDefaut = cssVar("--turquoise-texte", "#0E8F82");
  const coulTexte = cssVar("--texte-secondaire", "#5B6B7C");

  items.forEach((it, i) => {
    svg.append(
      bulle(s("rect", {
        x: M.g + i * pas + 2,
        y: y(it.v),
        width: Math.max(1, pas - 4),
        height: Math.max(0, y(0) - y(it.v)),
        rx: 2,
        fill: it.couleur || coulDefaut
      }), `${it.nom || titreX} : ${fmt(it.v)}`, it.clic),
      s("text", { x: M.g + i * pas + pas / 2, y: H - M.b + 15, "text-anchor": "middle", fill: coulTexte }, it.nom)
    );
  });

  if (marqueMediane != null && typeof marqueMediane.index === "number") {
    const xm = M.g + (marqueMediane.index + 0.5) * pas;
    const coulMed = cssVar("--risque-fort", "#B3261E");
    svg.append(
      s("line", { x1: xm, x2: xm, y1: M.h, y2: H - M.b, stroke: coulMed, "stroke-width": 2, "stroke-dasharray": "5 3" }),
      s("text", { x: xm + 4, y: M.h + 12, fill: coulMed, "font-weight": "700" }, marqueMediane.label)
    );
  }
}

function nuage(id, points, titreX, titreY) {
  if (!points.length) {
    const p = el("p", "Aucune donnée disponible.");
    p.className = "etat-vide";
    document.getElementById(id).replaceChildren(p);
    return;
  }
  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  const { svg, y } = cadre(id, titreX, titreY, Math.min(...ys), Math.max(...ys));
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const x = echelle(x0, x1, M.g + 6, W - M.d - 6);
  const coulTexte = cssVar("--texte-secondaire", "#5B6B7C");

  for (const p of points) {
    svg.append(bulle(s("circle", { cx: x(p.x), cy: y(p.y), r: 3.8, fill: p.couleur, opacity: 0.85 }), p.nom, p.clic));
  }
  for (let i = 0; i <= 4; i++) {
    const v = x0 + (x1 - x0) * i / 4;
    svg.append(s("text", { x: x(v), y: H - M.b + 15, "text-anchor": "middle", fill: coulTexte }, fmt(Math.round(v * 100) / 100)));
  }
}

function legendeSous(id, couleurs) {
  const p = el("p");
  p.style.display = "flex";
  p.style.flexWrap = "wrap";
  p.style.gap = "8px 14px";
  for (const [n, c] of Object.entries(couleurs)) {
    const item = el("span");
    const i = el("span");
    i.className = "pastille";
    i.style.background = c;
    item.append(i, n);
    p.append(item);
  }
  document.getElementById(id).append(p);
}

// Tableau avec recherche, tri accessible au clavier et alignement numérique.
function tableTriable(id, lignes, colonnes) {
  const boite = document.getElementById(id);
  if (!boite) return;
  if (!lignes || !lignes.length) {
    const v = el("p", "Aucune donnée disponible.");
    v.className = "etat-vide";
    boite.replaceChildren(v);
    return;
  }
  const rech = el("input");
  const zone = el("div");
  rech.type = "search";
  rech.placeholder = "Rechercher…";
  rech.setAttribute("aria-label", "Rechercher dans le tableau");
  zone.style.maxHeight = "340px";
  zone.style.overflow = "auto";
  zone.style.marginTop = "8px";
  let cle = null, sens = 1;

  const rendre = () => {
    const q = rech.value.toLowerCase();
    let d = lignes.filter(l => Object.keys(colonnes).some(k => String(fmt(l[k])).toLowerCase().includes(q)));
    if (cle) {
      d = d.toSorted((a, b) => (typeof a[cle] === "number" && typeof b[cle] === "number"
        ? a[cle] - b[cle]
        : String(a[cle] ?? "").localeCompare(String(b[cle] ?? ""), "fr")) * sens);
    }
    const t = el("table");
    const tete = t.createTHead().insertRow();
    const corps = t.createTBody();
    for (const [k, titre] of Object.entries(colonnes)) {
      const th = el("th");
      const actif = cle === k;
      th.setAttribute("aria-sort", actif ? (sens > 0 ? "ascending" : "descending") : "none");
      const btn = el("button", titre + (actif ? (sens > 0 ? " ▲" : " ▼") : ""));
      btn.type = "button";
      btn.className = "tri-btn";
      btn.onclick = () => { sens = cle === k ? -sens : 1; cle = k; rendre(); };
      th.append(btn);
      tete.append(th);
    }
    for (const l of d) {
      const tr = corps.insertRow();
      for (const k of Object.keys(colonnes)) {
        const td = el("td", fmtDispo(l[k], 3));
        if (typeof l[k] === "number") td.className = "num";
        tr.append(td);
      }
    }
    zone.replaceChildren(t);
  };
  rech.oninput = rendre;
  boite.replaceChildren(rech, zone);
  rendre();
}

// Matrice de corrélation sous forme de carte de chaleur divergente centrée sur 0
function matriceChaleur(id, lignes) {
  const boite = document.getElementById(id);
  if (!boite || !lignes || !lignes.length) return;
  const cols = Object.keys(lignes[0]).filter(k => k !== "variable" && k !== "X" && k !== "");
  const cleNom = Object.keys(lignes[0]).find(k => !cols.includes(k)) || Object.keys(lignes[0])[0];
  const t = el("table");
  const thead = t.createTHead().insertRow();
  thead.append(el("th", "Variable"));
  cols.forEach(c => thead.append(el("th", c)));
  const tbody = t.createTBody();
  lignes.forEach(l => {
    const tr = tbody.insertRow();
    tr.append(el("td", l[cleNom] || ""));
    cols.forEach(c => {
      const v = Number(l[c]);
      const td = el("td", Number.isFinite(v) ? v.toFixed(2) : "—");
      td.className = "num";
      if (Number.isFinite(v)) {
        const alpha = Math.min(0.75, Math.abs(v) * 0.75);
        td.style.background = v >= 0
          ? `rgba(33, 113, 181, ${alpha.toFixed(2)})`
          : `rgba(179, 38, 30, ${alpha.toFixed(2)})`;
        if (alpha > 0.42) td.style.color = "#FFFFFF";
      }
      tr.append(td);
    });
  });
  boite.replaceChildren(t);
}
