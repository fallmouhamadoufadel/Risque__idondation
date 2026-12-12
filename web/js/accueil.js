// Accueil : chiffres, communes, mini-carte et constats calculés depuis les données exportées par R.
const Z = (window.ZONES || []).map(z => evaluer(z, CONFIG.regles));
const D = window.DIAG;
const DECISION = "decision.html";
const EXPLORATION = "exploration.html";
const DIAGNOSTIC = "diagnostic.html";

function paragraphe(texte, classe) {
  const p = el("p", texte);
  if (classe) p.className = classe;
  return p;
}

function message(titre, ...paragraphes) {
  const d = el("article");
  d.className = "message";
  d.append(el("h3", titre), ...paragraphes);
  return d;
}

function lien(texte, href) {
  const a = el("a", texte);
  a.href = href;
  a.className = "lien-fiche";
  return a;
}

// Animation conceptuelle naturelle : pluie, terrain et montée progressive des eaux.
(function initSceneInondation() {
  const canvas = $("animation-inondation");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let width = 0;
  let height = 0;
  let frame = 0;
  let raf = 0;
  let visible = true;
  let drops = [];

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    drops = Array.from({ length: Math.max(18, Math.round(width / 18)) }, (_, i) => ({
      x: (i * 37 + 13) % Math.max(1, width),
      y: (i * 53 + 19) % Math.max(1, height * 0.55),
      length: 6 + (i % 5) * 2,
      speed: 0.35 + (i % 7) * 0.05
    }));
  }

  function draw(time) {
    if (!visible) return;
    frame += reduced.matches ? 0 : 0.006;
    const t = reduced.matches ? 0.12 : time * 0.001;

    ctx.clearRect(0, 0, width, height);

    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#dceaf1");
    sky.addColorStop(0.62, "#edf4f7");
    sky.addColorStop(1, "#c7dde7");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "#eef4f6";
    ctx.beginPath();
    ctx.moveTo(0, height * 0.48);
    ctx.bezierCurveTo(width * 0.18, height * 0.43, width * 0.28, height * 0.52, width * 0.43, height * 0.46);
    ctx.bezierCurveTo(width * 0.60, height * 0.38, width * 0.74, height * 0.46, width, height * 0.39);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#8fa9aa";
    ctx.beginPath();
    ctx.moveTo(0, height * 0.62);
    ctx.bezierCurveTo(width * 0.17, height * 0.54, width * 0.31, height * 0.64, width * 0.48, height * 0.58);
    ctx.bezierCurveTo(width * 0.67, height * 0.50, width * 0.82, height * 0.58, width, height * 0.52);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    const waterLevel = height * (reduced.matches ? 0.68 : 0.66 + Math.sin(frame * 0.72) * 0.018);
    ctx.fillStyle = "rgba(11,110,153,0.78)";
    ctx.beginPath();
    ctx.moveTo(0, waterLevel);
    for (let x = 0; x <= width; x += 8) {
      const y = waterLevel + Math.sin(x * 0.028 + t * 1.4) * 3.2 + Math.sin(x * 0.075 - t * 0.9) * 1.4;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.38)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      const cy = waterLevel + 18 + i * 14;
      ctx.beginPath();
      ctx.ellipse(width * (0.24 + i * 0.13), cy, 18 + i * 5, 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (!reduced.matches) {
      ctx.strokeStyle = "rgba(11,60,93,0.28)";
      ctx.lineWidth = 1;
      for (const drop of drops) {
        drop.y += drop.speed;
        if (drop.y > waterLevel) drop.y = -drop.length;
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - 2, drop.y + drop.length);
        ctx.stroke();
      }
    }

    ctx.fillStyle = "#0b3c5d";
    ctx.fillRect(width * 0.14, height * 0.60, 4, height * 0.12);
    ctx.beginPath();
    ctx.moveTo(width * 0.14 - 10, height * 0.61);
    ctx.quadraticCurveTo(width * 0.14, height * 0.50, width * 0.14 + 10, height * 0.61);
    ctx.closePath();
    ctx.fill();

    raf = requestAnimationFrame(draw);
  }

  const observer = new IntersectionObserver(entries => {
    visible = entries[0]?.isIntersecting !== false;
    if (visible) {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    } else {
      cancelAnimationFrame(raf);
    }
  });
  observer.observe(canvas);

  resize();
  addEventListener("resize", resize, { passive: true });
  reduced.addEventListener?.("change", () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);
  });
  raf = requestAnimationFrame(draw);
})();

// Lecture optionnelle de data/resultats.json si servi en HTTP (sans casser file://)
fetch("data/resultats.json").then(r => r.ok ? r.json() : null).then(res => {
  if (res && res.total_zones && $("phrase-hero")) {
    $("phrase-hero").dataset.source = res.source || "";
  }
}).catch(() => {});

// Raccourcis : vues rapides vers Décision
for (const nom of Object.keys(CONFIG.vues).filter(n => n !== "Tout")) {
  const a = el("a", nom);
  a.className = "bouton";
  a.href = lienPage(DECISION, { vue: nom });
  $("raccourcis").append(a);
}

if (!Z.length) {
  const a = $("alerte-donnees");
  a.hidden = false;
  a.textContent = "Données absentes : exécuter Script/executer_tout.R pour alimenter la plateforme.";
} else {
  const n = Z.length;
  const communes = [...new Set(Z.map(z => z.commune))].sort();
  const nbP1 = Z.filter(z => z.priorite === "P1").length;
  const nbFort = Z.filter(z => z.risque === "Fort").length;
  const nbDoc = Z.filter(z => z.priorite === "À documenter").length;
  const pct = x => Math.round(100 * x / n);

  $("phrase-hero").textContent = `${n} zones étudiées dans ${communes.length} communes (${communes.join(", ")}) : une plateforme SIG d’exploration spatiale, d’aide à la décision et de diagnostic statistique.`;
  if (D && D.date) $("date-export").textContent = `· données exportées par R le ${D.date}`;

  const chiffres = [
    ["Zones étudiées (total)", n, "Explorer toutes les zones", lienPage(DECISION)],
    [`Risque fort (> ${CONFIG.regles.seuilFort} cm)`, `${nbFort} (${pct(nbFort)} %)`, "Filtrer sur la carte", lienPage(DECISION, { risque: "Fort" })],
    ["Priorité P1 (règle projet)", `${nbP1} (${pct(nbP1)} %)`, "Filtrer les P1", lienPage(DECISION, { priorite: "P1" })],
    ["À documenter (sans mesure)", nbDoc, "Voir les zones sans mesure", lienPage(DECISION, { priorite: "À documenter" })]
  ];
  $("chiffres").replaceChildren(...chiffres.map(([titre, v, action, href]) => {
    const a = el("a");
    a.className = "kpi";
    a.href = href;
    a.append(el("b", typeof v === "number" ? fmt(v, 0) : v), el("span", titre), el("small", action + " →"));
    return a;
  }));

  // Cartes des 4 communes (calculées depuis ZONES uniquement)
  $("communes").replaceChildren(...communes.map(c => {
    const g = Z.filter(z => z.commune === c);
    const p1 = g.filter(z => z.priorite === "P1").length;
    const fort = g.filter(z => z.risque === "Fort").length;
    const medH = mediane(g.map(z => z.hauteur_eau_cm));
    const art = el("article");
    art.className = "entree";
    const h3 = el("h3", c);
    const p = el("p", `${g.length} zones · ${fort} en risque fort · ${p1} en priorité P1 · Hauteur médiane : ${fmtDispo(medH, 1)} cm.`);
    const act = el("div");
    act.className = "actions";
    const b1 = el("a", "Décision");
    b1.className = "bouton principal";
    b1.href = lienPage(DECISION, { commune: c });
    const b2 = el("a", "Explorer");
    b2.className = "bouton";
    b2.href = lienPage(EXPLORATION, { commune: c });
    act.append(b1, b2);
    art.append(h3, p, act);
    return art;
  }));

  const messages = [];
  // 1) Priorités
  messages.push(message("1. Priorisation indicative (P1/P2/P3)",
    paragraphe(`Résultat : ${nbP1} zones sur ${n} (${pct(nbP1)} %) sont classées P1, dont ${nbFort} en risque fort (> ${CONFIG.regles.seuilFort} cm).`),
    paragraphe(`Méthode : règle combinant hauteur d’eau et récurrence (n = ${n}). Réserve : seuils pédagogiques modifiables, non normatifs.`, "prudence"),
    lien("Tester les seuils sur la carte", lienPage(DECISION, { regles: 1 }))));

  // 2) Drainage
  const zBon = Z.filter(z => z.drainage === "Bon" && z.hauteur_eau_cm != null);
  const zMauv = Z.filter(z => z.drainage === "Mauvais" && z.hauteur_eau_cm != null);
  const mBon = mediane(zBon.map(z => z.hauteur_eau_cm));
  const mMauvais = mediane(zMauv.map(z => z.hauteur_eau_cm));
  if (mBon !== null && mMauvais !== null) {
    messages.push(message("2. Drainage et hauteur d’eau",
      paragraphe(`Résultat : hauteur médiane de ${fmt(mMauvais, 1)} cm où le drainage est mauvais (n = ${zMauv.length}), contre ${fmt(mBon, 1)} cm où il est bon (n = ${zBon.length}).`),
      paragraphe("Méthode : comparaison descriptive de médianes sur valeurs observées. Réserve : une association descriptive ne prouve pas une causalité.", "prudence"),
      lien("Comparer les groupes", lienPage(DIAGNOSTIC, { groupe: "drainage" }))));
  }

  // 3) Espace : Moran
  const moran = (D && D.moran) || [];
  if (moran.length) {
    const sig = moran.filter(m => typeof m.p_corrigee === "number" && m.p_corrigee < 0.05).length;
    messages.push(message("3. Autocorrélation spatiale (Moran)",
      paragraphe(sig === 0
        ? `Résultat : sur ${moran.length} tests (4 communes × 4 variables), aucune p-valeur corrigée (Benjamini-Hochberg) n’est < 0,05.`
        : `Résultat : ${sig} tests significatifs sur ${moran.length} après correction BH.`),
      paragraphe("Méthode : I de Moran, 6 plus proches voisins, 999 permutations. Réserve : l’absence de significativité sur des points ne prouve pas l’absence de structure spatiale réelle.", "prudence"),
      lien("Voir l’analyse spatiale", lienPage(DIAGNOSTIC))));
  }
  $("messages").replaceChildren(...messages);
}
