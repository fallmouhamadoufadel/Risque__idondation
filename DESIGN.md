# DESIGN.md — Système de design de la plateforme

**Projet :** Aide à la décision : risque d'inondation (Thiès, Mbour, Tivaouane, Khombole — Campagne 2025)  
**Sources CSS :** [`web/css/tokens.css`](web/css/tokens.css), [`web/css/base.css`](web/css/base.css), [`web/css/components.css`](web/css/components.css), [`web/css/style.css`](web/css/style.css)

---

## 1. Palette de couleurs

### Couleurs de marque (3 couleurs principales uniquement)
| Rôle | Variable CSS | Hexadécimal | Usage |
| :--- | :--- | :--- | :--- |
| Bleu profond | `--bleu-nuit` | `#0b3c5d` | En-tête, pied de page, titres forts, bandeau |
| Bleu eau | `--turquoise` / `--turquoise-texte` | `#0b6e99` | Liens, boutons primaires, onglet actif, éléments interactifs |
| Ambre | `--ambre` | `#edae49` | Accent rare, focus clavier, bouton principal sur fond sombre, bordures d'alerte |

### Couleurs neutres (Clair / Sombre)
| Token | Mode clair | Mode sombre (`prefers-color-scheme` / `[data-theme="dark"]`) |
| :--- | :--- | :--- |
| `--fond` | `#f6f9fb` | `#0B1622` |
| `--surface` | `#ffffff` | `#111F2E` |
| `--surface-attenuée` | `#edf3f7` | `#16273A` |
| `--bordure` | `#d6e0e8` | `#223347` |
| `--texte` | `#1a2530` | `#E6EDF5` |
| `--texte-secondaire` | `#52616d` | `#93A4B7` |

### Couleurs réservées aux données (toujours accompagnées d'une étiquette texte)
| Classe | Variable CSS | Hexadécimal |
| :--- | :--- | :--- |
| `P1` / Risque `Fort` | `--prio-p1` / `--risque-fort` | `#d7191c` |
| `P2` / Risque `Modéré` | `--prio-p2` / `--risque-modere` | `#ff7f00` |
| `P3` / Risque `Faible` | `--prio-p3` / `--risque-faible` | `#4daf4a` |
| `À documenter` / `Non disponible` | `--prio-doc` / `--sans-mesure` | `#8a8f94` |

---

## 2. Typographie
- **Famille unique embarquée en local** : `Inter` Variable (`web/lib/fonts/inter-latin-wght-normal.woff2` + `inter-latin-ext-wght-normal.woff2`).
- **Échelle fluide (`clamp()`)** : `--texte-xs` (`0.75–0.8125rem`), `--texte-sm` (`0.8125–0.875rem`), `--texte-base` (`0.9375–1rem`), `--texte-lg`, `--texte-xl`, `--texte-hero`.
- **Chiffres tabulaires** : `font-variant-numeric: tabular-nums` appliqué aux KPI, tableaux et coordonnées WGS84.
- **Interligne** : `1.5` en texte courant, `1.2` sur les titres.

---

## 3. Espacements, formes et états
- **Échelle de 4 px** : `--espace-1` (`4px`), `--espace-2` (`8px`), `--espace-3` (`12px`), `--espace-4` (`16px`), `--espace-6` (`24px`), `--espace-8` (`32px`), `--espace-12` (`48px`).
- **Rayons** : `--rayon-carte: 8px`, `--rayon-champ: 6px`, `--rayon-pilule: 999px`.
- **Cibles tactiles** : `--cible-tactile: 44px` sur les boutons, onglets, liens de navigation et champs.
- **États** : `:focus-visible` (`2px solid`), `.squelette`, `.etat-vide`, `.etat-erreur`, `prefers-reduced-motion: reduce`.

---

## 4. Composants principaux
- **En-tête collant (`header.site`)** : marque + bascule clair/sombre (`<meta name="color-scheme">` synchronisé) + navigation principale + menu mobile.
- **Cartes KPI (`.kpi`)** : grand chiffre tabulaire, libellé, lien d'action.
- **Pastilles (`.pastille-etat`)** : indicateur couleur + texte explicite.
- **Fenêtre modale native (`<dialog closedby="any">`)** : aperçu des planches R avec confinement du scroll (`overscroll-behavior: contain`) et repli `pointerdown`/`pointerup`.
- **Tooltip / Toggletip natif (`popover="hint"` + `interestfor`)** : ancrage implicite `@supports (position-area: block-end)` et câblage ARIA automatique.
- **Tableaux triables** : en-têtes `<button class="tri-btn">` avec `aria-sort`, lignes zébrées, colonnes numériques alignées à droite.
