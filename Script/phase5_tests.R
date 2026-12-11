# PHASE 5 : tests statistiques (questions 24 à 29). Valeurs observées uniquement (aucune imputation) :
# chaque test porte sur les zones où les variables concernées sont renseignées (n affiché dans le bilan).
source(if (file.exists("00_config.R")) "00_config.R" else file.path(Sys.getenv("PROJET_RACINE", "."), "Script", "00_config.R"), encoding = "UTF-8")
charger(c("dplyr", "ggplot2"))

executer(5, {
base <- reprendre(3, "base_propre"); d <- base
theme_set(theme_minimal(base_size = 11)); set.seed(GRAINE)
bilan <- list()
ligne_test <- function(q, test, n, stat, p, effet, mesure) data.frame(
  question = q, test = test, n = n, statistique = unname(stat), p_valeur = p, effet = unname(effet), mesure_effet = mesure,
  decision = ifelse(p < ALPHA, "H0 rejetée à 5 %", "H0 non rejetée à 5 %"))

titre("Q24 Occupation x drainage (H0 : indépendance)")
x <- d[complete.cases(d[, c("occupation", "drainage")]), ]
tc <- table(occupation = droplevels(x$occupation), drainage = x$drainage)
print(addmargins(tc)); pl <- prop.table(tc, 1); pc <- prop.table(tc, 2); print(round(pl, 3)); print(round(pc, 3))
exporter(as.data.frame.matrix(tc) |> mutate(occupation = rownames(tc), .before = 1), 5, "contingence.csv")
exporter(as.data.frame(pl), 5, "profils_lignes.csv"); exporter(as.data.frame(pc), 5, "profils_colonnes.csv")
khi <- chisq.test(tc); print(khi); cat("Effectifs théoriques :\n"); print(round(khi$expected, 2))
V <- sqrt(unname(khi$statistic) / (sum(tc) * (min(dim(tc)) - 1)))
bilan[[length(bilan) + 1]] <- ligne_test("Q24", "Khi-deux", sum(tc), khi$statistic, khi$p.value, V, "V de Cramer")
if (any(khi$expected < 5)) { f <- fisher.test(tc, simulate.p.value = TRUE, B = 1e5); print(f)
  bilan[[length(bilan) + 1]] <- ligne_test("Q24", "Fisher (Monte-Carlo)", sum(tc), NA_real_, f$p.value, V, "V de Cramer")
} else cat("Tous les effectifs théoriques >= 5 : Khi-deux applicable. V =", V, "\n")

titre("Q25 Pluie annuelle et hauteur d'eau (H0 : corrélation nulle)")
x <- d[complete.cases(d[, c("pluie_mm", "hauteur_eau_cm")]), ]
print(shapiro.test(x$pluie_mm)); print(shapiro.test(x$hauteur_eau_cm))
p <- cor.test(x$pluie_mm, x$hauteur_eau_cm); s <- cor.test(x$pluie_mm, x$hauteur_eau_cm, method = "spearman", exact = FALSE)
print(p); print(s)
bilan[[length(bilan) + 1]] <- ligne_test("Q25", "Pearson", nrow(x), p$statistic, p$p.value, p$estimate, "r")
bilan[[length(bilan) + 1]] <- ligne_test("Q25", "Spearman (retenu)", nrow(x), s$statistic, s$p.value, s$estimate, "rho")
graphique(ggplot(x, aes(pluie_mm, hauteur_eau_cm)) + geom_point() + geom_smooth(method = "loess", formula = y ~ x) +
  labs(title = "Pluie annuelle et hauteur d'eau", x = "Pluie (mm)", y = "Hauteur (cm)"), 5, "pluie_hauteur.png")

titre("Q26 Drainage et perception")
cat("Rangs : drainage 1=Bon, 2=Moyen, 3=Mauvais ; perception 1=Faible, 2=Moyen, 3=Fort\n")
x <- d[complete.cases(d[, c("drainage", "perception")]), ]
t2 <- table(drainage = x$drainage, perception = x$perception); print(t2)
exporter(as.data.frame(t2), 5, "drainage_perception.csv")
k <- cor.test(as.integer(x$drainage), as.integer(x$perception), method = "kendall", exact = FALSE); print(k)
bilan[[length(bilan) + 1]] <- ligne_test("Q26", "Kendall tau-b", nrow(x), k$statistic, k$p.value, k$estimate, "tau")

titre("Q27 Routes et inondations")
x <- d[complete.cases(d[, c("nb_routes", "nb_inondations")]), ]
cat("Paires distinctes :", nrow(distinct(x, nb_routes, nb_inondations)), "sur", nrow(x), "(nombreux ex aequo)\n")
k <- cor.test(x$nb_routes, x$nb_inondations, method = "kendall", exact = FALSE); print(k)
bilan[[length(bilan) + 1]] <- ligne_test("Q27", "Kendall tau-b", nrow(x), k$statistic, k$p.value, k$estimate, "tau")
graphique(ggplot(x, aes(nb_routes, nb_inondations)) + geom_count() +
  labs(title = "Routes et inondations", x = "Nombre de routes", y = "Nombre d'inondations", size = "Zones"), 5, "routes_inondations.png")

titre("Q28 Hauteur selon l'accessibilité (H0 : pas de différence)")
x <- d[complete.cases(d[, c("distance_route_km", "hauteur_eau_cm")]), ]
x$accessibilite <- classer_accessibilite(x$distance_route_km)
g <- x %>% group_by(accessibilite) %>% summarise(n = n(), moyenne = mean(hauteur_eau_cm), mediane = median(hauteur_eau_cm),
  ecart_type = sd(hauteur_eau_cm), IQR = IQR(hauteur_eau_cm), p_shapiro = shapiro.test(hauteur_eau_cm)$p.value)
print(as.data.frame(g)); exporter(g, 5, "groupes_accessibilite.csv")
ecart <- abs(x$hauteur_eau_cm - ave(x$hauteur_eau_cm, x$accessibilite, FUN = median))
lev <- anova(lm(ecart ~ x$accessibilite)); cat("Levene (centre médiane) :\n"); print(lev)
if (all(g$p_shapiro > ALPHA)) {
  egal <- lev$`Pr(>F)`[1] > ALPHA; t <- t.test(hauteur_eau_cm ~ accessibilite, x, var.equal = egal); print(t)
  ec <- sqrt(sum((g$n - 1) * g$ecart_type^2) / (nrow(x) - 2))
  bilan[[length(bilan) + 1]] <- ligne_test("Q28", if (egal) "Student" else "Welch", nrow(x), t$statistic, t$p.value, -diff(g$moyenne) / ec, "d de Cohen")
} else {
  w <- wilcox.test(hauteur_eau_cm ~ accessibilite, x, exact = FALSE); print(w)
  delta <- 2 * unname(w$statistic) / (g$n[1] * g$n[2]) - 1
  bilan[[length(bilan) + 1]] <- ligne_test("Q28", "Mann-Whitney", nrow(x), w$statistic, w$p.value, delta, "delta de Cliff (Proche - Éloigné)")
}
graphique(ggplot(x, aes(accessibilite, hauteur_eau_cm)) + geom_boxplot() +
  labs(title = "Hauteur d'eau selon l'accessibilité", x = NULL, y = "Hauteur (cm)"), 5, "accessibilite.png")

titre("Q29 Risque observé")
base$risque_observe <- classer_risque(base$hauteur_eau_cm)
base$accessibilite <- classer_accessibilite(base$distance_route_km)
r <- ifelse(is.na(base$risque_observe), "Non renseigné", as.character(base$risque_observe))
r <- factor(r, levels = c("Faible", "Modéré", "Fort", "Non renseigné"))
tr <- table(commune = base$commune, risque = r); print(addmargins(tr)); print(round(prop.table(tr, 1), 3))
freq <- as.data.frame(tr, responseName = "n") %>% group_by(commune) %>% mutate(pct = round(100 * n / sum(n), 2))
exporter(freq, 5, "risque_par_commune.csv")
graphique(ggplot(freq, aes(commune, pct, fill = risque)) + geom_col(position = "dodge") +
  scale_fill_manual(values = c("#7fbf7b", "#fdae61", "#d7191c", "grey60")) +
  labs(title = "Risque observé par commune", x = NULL, y = "% des zones", fill = "Risque"), 5, "risque_communes.png")
cat("Aucun test entre risque et hauteur : le risque est calculé à partir de la hauteur.\n")

bilan <- bind_rows(bilan); titre("Bilan"); print(bilan); exporter(bilan, 5, "bilan_tests.csv")
controle(all(bilan$p_valeur >= 0 & bilan$p_valeur <= 1), "p-valeurs valides")
garder(base, 5, "base_enrichie"); exporter(base, 5, "base_enrichie.csv")
})
