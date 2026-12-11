# PHASE 6 : analyse en composantes principales (questions 30 à 32)
source(if (file.exists("00_config.R")) "00_config.R" else file.path(Sys.getenv("PROJET_RACINE", "."), "Script", "00_config.R"), encoding = "UTF-8")
charger(c("dplyr", "ggplot2"))

executer(6, {
base <- reprendre(5, "base_enrichie"); theme_set(theme_minimal(base_size = 11))
vars <- c("surface_ha", "altitude_m", "pente_pct", "distance_route_km", "pluie_mm", "ndvi", "impermeabilisation_pct")

titre("Q30 Matrice des variables")
ok <- complete.cases(base[, vars]); X <- as.matrix(base[ok, vars]); rownames(X) <- base$zone[ok]
cat("Zones retenues :", nrow(X), "| écartées :", paste(base$zone[!ok], collapse = ", "), "\n")
controle(ncol(X) == 7 && !anyNA(X), "7 variables, aucune valeur manquante")
exporter(data.frame(zone = rownames(X), X), 6, "matrice_acp.csv")

titre("Q31 Centrage-réduction, corrélations, ACP")
Z <- scale(X)
verif <- data.frame(variable = vars, moyenne = colMeans(Z), ecart_type = apply(Z, 2, sd))
print(verif); controle(all(abs(verif$moyenne) < 1e-8) && all(abs(verif$ecart_type - 1) < 1e-8), "matrice centrée-réduite")
R <- cor(X); print(round(R, 3))
exporter(data.frame(zone = rownames(Z), Z), 6, "matrice_centree_reduite.csv")
exporter(data.frame(variable = vars, R), 6, "matrice_correlation.csv")
acp <- prcomp(Z, center = FALSE, scale. = FALSE)
vp <- acp$sdev^2
inertie <- data.frame(axe = seq_along(vp), valeur_propre = vp, inertie_pct = 100 * vp / sum(vp), cumul_pct = 100 * cumsum(vp) / sum(vp))
print(inertie); exporter(inertie, 6, "inertie.csv")
controle(abs(sum(vp) - 7) < 1e-8, "somme des valeurs propres = 7")
cat("Axes retenus par Kaiser :", sum(vp > 1), "\n")
graphique(ggplot(inertie, aes(axe, valeur_propre)) + geom_col(fill = "#2b7bba") + geom_line() + geom_point() +
  geom_hline(yintercept = 1, linetype = 2) + scale_x_continuous(breaks = 1:7) +
  labs(title = "Éboulis (pointillés : Kaiser)", x = "Axe", y = "Valeur propre"), 6, "01_eboulis.png")

titre("Q32 Variables : coordonnées, contributions, cos2")
axes <- paste0("PC", 1:7)
coord_v <- sweep(acp$rotation, 2, acp$sdev, "*"); ctr_v <- 100 * acp$rotation^2; cos2_v <- coord_v^2
print(round(coord_v[, 1:4], 3)); print(round(ctr_v[, 1:4], 1)); print(round(cos2_v[, 1:4], 3))
exporter(data.frame(variable = vars, coord_v), 6, "variables_coordonnees.csv")
exporter(data.frame(variable = vars, ctr_v), 6, "variables_contributions.csv")
exporter(data.frame(variable = vars, cos2_v), 6, "variables_cos2.csv")
coord_i <- acp$x
ctr_i <- 100 * sweep(coord_i^2, 2, colSums(coord_i^2), "/"); cos2_i <- coord_i^2 / rowSums(coord_i^2)
exporter(data.frame(zone = rownames(X), coord_i), 6, "individus_coordonnees.csv")
exporter(data.frame(zone = rownames(X), ctr_i), 6, "individus_contributions.csv")
exporter(data.frame(zone = rownames(X), cos2_i, cos2_plan12 = rowSums(cos2_i[, 1:2])), 6, "individus_cos2.csv")
for (k in 1:2) { cat("10 zones contribuant le plus à l'axe", k, ":\n"); print(round(head(sort(ctr_i[, k], decreasing = TRUE), 10), 2)) }

cercle <- data.frame(x = cos(seq(0, 2 * pi, .01)), y = sin(seq(0, 2 * pi, .01)))
lab <- sprintf("Axe %d (%.1f %%)", 1:2, inertie$inertie_pct[1:2])
graphique(ggplot(data.frame(variable = vars, coord_v[, 1:2])) + geom_path(data = cercle, aes(x, y), colour = "grey60") +
  geom_segment(aes(0, 0, xend = PC1, yend = PC2), arrow = arrow(length = unit(.2, "cm"))) +
  geom_text(aes(PC1 * 1.12, PC2 * 1.12, label = variable), size = 3) + coord_equal(xlim = c(-1.5, 1.5), ylim = c(-1.3, 1.3)) +
  labs(title = "Cercle des corrélations", x = lab[1], y = lab[2]), 6, "02_cercle_correlations.png", 7, 7)
ind <- data.frame(coord_i[, 1:2], occupation = base$occupation[ok])
graphique(ggplot(ind, aes(PC1, PC2, colour = occupation)) + geom_hline(yintercept = 0, colour = "grey80") +
  geom_vline(xintercept = 0, colour = "grey80") + geom_point() +
  labs(title = "Plan des individus", x = lab[1], y = lab[2], colour = "Occupation"), 6, "03_individus.png")

titre("Profils par occupation et lien avec la hauteur (variable supplémentaire)")
profils <- data.frame(coord_i[, 1:3], base[ok, c("occupation", vars, "hauteur_eau_cm")]) %>%
  group_by(occupation) %>% summarise(n = n(), across(where(is.numeric), ~ mean(.x, na.rm = TRUE)))
print(as.data.frame(profils)); exporter(profils, 6, "profils_occupation.csv")
h <- base$hauteur_eau_cm[ok]; m <- !is.na(h)
supp <- data.frame(axe = axes[1:3], correlation_hauteur = as.vector(cor(h[m], coord_i[m, 1:3])), n = sum(m))
print(supp); exporter(supp, 6, "hauteur_supplementaire.csv")
})
