# PHASE 3 : qualité et nettoyage (questions 11 à 16, puis fin de la question 10)
#
# Règle de la phase : AUCUNE valeur n'est inventée.
#  - une valeur invalide (hors plage physique) est remise à NA et journalisée ;
#  - une valeur manquante reste NA (ni moyenne, ni médiane, ni moyenne mobile, ni catégorie fictive) ;
#  - les analyses suivantes travaillent sur les valeurs observées (cas complets, variable par variable).
source(if (file.exists("00_config.R")) "00_config.R" else file.path(Sys.getenv("PROJET_RACINE", "."), "Script", "00_config.R"), encoding = "UTF-8")
charger(c("dplyr", "ggplot2"))

executer(3, {
zones <- reprendre(1, "zones"); pluie <- reprendre(1, "pluie"); env_source <- reprendre(1, "env")
brute <- reprendre(2, "base_jointe")
garder(brute, 3, "copie_brute"); exporter(brute, 3, "copie_brute.csv")
base <- brute

# ---- Q11 Valeurs manquantes à l'importation ----------------------------------
titre("Q11 Valeurs manquantes (tables sources)")
sources <- list(zones = zones, environnement = env_source, pluie = pluie)
na_col <- bind_rows(lapply(names(sources), function(n) data.frame(
  table = n, variable = names(sources[[n]]),
  n_NA = colSums(is.na(sources[[n]])), pct = round(100 * colMeans(is.na(sources[[n]])), 2))))
na_lig <- bind_rows(lapply(names(sources), function(n) data.frame(
  table = n, ligne = seq_len(nrow(sources[[n]])),
  n_NA = rowSums(is.na(sources[[n]])), pct = round(100 * rowMeans(is.na(sources[[n]])), 2))))
print(filter(na_col, n_NA > 0), row.names = FALSE); print(filter(na_lig, n_NA > 0), row.names = FALSE)
exporter(na_col, 3, "manquants_colonnes.csv"); exporter(na_lig, 3, "manquants_lignes.csv")
graphique(ggplot(filter(na_col, n_NA > 0), aes(reorder(variable, pct), pct, fill = table)) + geom_col() +
  coord_flip() + labs(title = "Valeurs manquantes à l'importation", x = NULL, y = "% de lignes", fill = "Table"),
  3, "manquants.png")
zeros <- data.frame(variable = c("hauteur_eau_cm", "nb_inondations"),
  zeros = c(sum(base$hauteur_eau_cm == 0, na.rm = TRUE), sum(base$nb_inondations == 0, na.rm = TRUE)),
  manquants = c(sum(is.na(base$hauteur_eau_cm)), sum(is.na(base$nb_inondations))))
print(zeros); exporter(zeros, 3, "zeros_et_manquants.csv")

# ---- Journal des modifications ----------------------------------------------
journal <- data.frame(table = character(), cle = character(), variable = character(),
                      avant = character(), apres = character(), motif = character())
if (reprendre(2, "nb_doublons") > 0) {
  doublons <- env_source[duplicated(env_source), ]
  journal <- rbind(journal, ligne_journal("environnement", doublons$ref_zone, "ligne entière",
                                          "répétée", "une occurrence", "Doublon exact supprimé"))
}

# ---- Q13 Incohérences physiques : valeur invalide -> NA (jamais corrigée par une estimation) ----
titre("Q13 Incohérences physiques")
regles_validite <- list(
  list(table = "zones",         variable = "surface_ha",             invalide = function(x) x <= 0,                      motif = "Superficie non strictement positive"),
  list(table = "zones",         variable = "altitude_m",             invalide = function(x) x < 0,                       motif = "Altitude négative"),
  list(table = "zones",         variable = "pente_pct",              invalide = function(x) x < 0 | x > 30,              motif = "Pente hors 0-30 %"),
  list(table = "zones",         variable = "distance_route_km",      invalide = function(x) x < 0,                       motif = "Distance négative"),
  list(table = "zones",         variable = "nb_routes",              invalide = function(x) x < 0 | x != round(x),       motif = "Nombre de routes non entier ou négatif"),
  list(table = "environnement", variable = "ndvi",                   invalide = function(x) x < 0 | x > 1,               motif = "NDVI hors 0-1"),
  list(table = "environnement", variable = "impermeabilisation_pct", invalide = function(x) x < 0 | x > 100,             motif = "Imperméabilisation hors 0-100 %"),
  list(table = "environnement", variable = "pluie_mm",               invalide = function(x) x < 0,                       motif = "Pluie négative"),
  list(table = "environnement", variable = "hauteur_eau_cm",         invalide = function(x) x < 0,                       motif = "Hauteur négative"),
  list(table = "environnement", variable = "nb_inondations",         invalide = function(x) x < 0 | x != round(x),       motif = "Nombre d'événements invalide"))
for (r in regles_validite) {
  i <- which(r$invalide(base[[r$variable]]))
  journal <- rbind(journal, ligne_journal(r$table, base$zone[i], r$variable, base[[r$variable]][i], NA, r$motif))
  base[[r$variable]][i] <- NA
}
incoherences <- journal[is.na(journal$apres), ]
print(incoherences, row.names = FALSE); exporter(incoherences, 3, "incoherences.csv")

# ---- Q14 Valeurs atypiques (détection seulement : toutes sont conservées) ----
titre("Q14 Valeurs atypiques")
variables <- c(altitude_m = "Altitude (m)", surface_ha = "Superficie (ha)",
               pluie_mm = "Pluie annuelle (mm)", hauteur_eau_cm = "Hauteur d'eau (cm)")
bornes <- list(); atyp <- list()
png(file.path(dossier(3), "boxplots_atypiques.png"), 1800, 600, res = 150)
par(mfrow = c(1, 4))
for (v in names(variables)) {
  x <- base[[v]]; q <- unname(quantile(x, c(.25, .75), na.rm = TRUE)); e <- q[2] - q[1]
  b <- c(q[1] - 1.5 * e, q[2] + 1.5 * e); i <- which(x < b[1] | x > b[2])
  bornes[[v]] <- data.frame(variable = v, n = sum(!is.na(x)), Q1 = q[1], Q3 = q[2], IQR = e,
                            borne_inf = b[1], borne_sup = b[2], nb_atypiques = length(i))
  if (length(i)) atyp[[v]] <- data.frame(variable = v, indice = i, zone = base$zone[i], valeur = x[i],
                                         decision = "Conservée (compatible avec le dictionnaire)")
  boxplot(x, main = variables[[v]])
}
invisible(dev.off())
bornes <- bind_rows(bornes); atyp <- bind_rows(atyp); print(bornes); print(atyp)
exporter(bornes, 3, "bornes_iqr.csv"); exporter(atyp, 3, "valeurs_atypiques.csv")

# ---- Q15 Pluie mensuelle : valeurs observées uniquement ----------------------
titre("Q15 Pluie mensuelle (aucune estimation des mois manquants)")
negatives <- which(pluie$pluie_mensuelle_mm < 0)
journal <- rbind(journal, ligne_journal("pluie", paste(pluie$commune, pluie$mois)[negatives], "pluie_mensuelle_mm",
                                        pluie$pluie_mensuelle_mm[negatives], NA, "Pluie négative"))
pluie$pluie_mensuelle_mm[negatives] <- NA
pluie_t <- pluie %>% arrange(commune, annee, mois) %>% as.data.frame()
pluie_t$manquant <- is.na(pluie_t$pluie_mensuelle_mm)
mois_manquants <- filter(pluie_t, manquant)
cat("Mois sans relevé (laissés vides) :", nrow(mois_manquants), "\n"); print(mois_manquants)
controle(nrow(pluie_t) == 48, "48 lignes commune-mois")
controle(all(table(pluie_t$commune) == 12), "12 mois par commune")
exporter(pluie_t, 3, "pluie_mensuelle_traitee.csv")

# ---- Q12 Cas complets : bilan des valeurs manquantes restantes (sans imputation) ----
titre("Q12 Cas complets et valeurs manquantes restantes")
qualitatives  <- c("occupation", "sol", "drainage", "perception")
quantitatives <- c("surface_ha", "altitude_m", "pente_pct", "distance_route_km", "nb_routes",
                   "ndvi", "impermeabilisation_pct", "pluie_mm")
analyse <- c(quantitatives, qualitatives, "hauteur_eau_cm", "nb_inondations")
cas_complets <- base[complete.cases(base[, analyse]), ]
restant <- data.frame(variable = analyse, n_NA = colSums(is.na(base[, analyse])),
                      pct = round(100 * colMeans(is.na(base[, analyse])), 2))
print(restant, row.names = FALSE); exporter(restant, 3, "manquants_restants.csv")
cat("Cas complets :", nrow(cas_complets), "sur", nrow(brute), "zones\n")
base$nb_manquants <- rowSums(is.na(base[, analyse]))
controle(all(is.na(base$ndvi[!base$releve])), "aucun relevé inventé pour les zones sans relevé")
controle(identical(is.na(base$hauteur_eau_cm), is.na(brute$hauteur_eau_cm) | brute$hauteur_eau_cm < 0),
         "hauteur d'eau : seules les valeurs invalides sont devenues manquantes")

# ---- Variables dérivées recalculées après nettoyage ---------------------------
titre("Variables dérivées recalculées après nettoyage")
base$surface_m2 <- base$surface_ha * 10000
ancienne <- as.character(brute$classe_pente)
base$classe_pente <- cut(base$pente_pct, c(-Inf, 3, 8, Inf), c("Faible", "Modérée", "Forte"))
base$classe_pente[which(base$pente_pct == 3)] <- "Modérée"
cmp <- data.frame(zone = base$zone, avant = ancienne, apres = as.character(base$classe_pente))
cmp <- filter(cmp, avant != apres)
print(cmp); exporter(cmp, 3, "classes_pente_modifiees.csv")

# ---- Q10 (suite) Pluie annuelle sectorielle : somme de 12 mois observés, sinon NA ----
titre("Q10 (suite) Pluie annuelle sectorielle")
annuel <- pluie_t %>% group_by(commune, annee) %>%
  summarise(nb_mois_observes = sum(!manquant),
            pluie_secteur_mm = if (any(manquant)) NA_real_ else sum(pluie_mensuelle_mm),
            .groups = "drop")
print(as.data.frame(annuel)); exporter(annuel, 3, "pluie_commune_annee.csv")
annees <- unique(pluie_t$annee)
controle(length(annees) == 1, "une seule année de pluie mensuelle (jointure commune-année)")
base$annee <- annees
n_avant <- nrow(base)
base <- base %>% mutate(commune = as.character(commune)) %>% left_join(annuel, by = c("commune", "annee")) %>%
  mutate(commune = factor(commune))
controle(nrow(base) == n_avant, "jointure commune-année sans multiplication")
if (anyNA(base$pluie_secteur_mm))
  cat("Pluie annuelle sectorielle non calculée (mois manquant) pour :",
      paste(unique(as.character(base$commune[is.na(base$pluie_secteur_mm)])), collapse = ", "), "\n")

# ---- Q16 Avant / après --------------------------------------------------------
titre("Q16 Avant / après")
vars <- c(quantitatives, "hauteur_eau_cm", "nb_inondations")
resume <- function(d, etat) bind_rows(lapply(vars, function(v) {
  x <- d[[v]]
  data.frame(etat = etat, variable = v, n = sum(!is.na(x)), moyenne = mean(x, na.rm = TRUE),
             mediane = median(x, na.rm = TRUE), ecart_type = sd(x, na.rm = TRUE), IQR = IQR(x, na.rm = TRUE))
}))
comparaison <- bind_rows(resume(brute, "1_brute"), resume(base, "2_nettoyee_sans_imputation"),
                         resume(cas_complets, "3_cas_complets"))
print(comparaison, row.names = FALSE)
exporter(comparaison, 3, "comparaison_avant_apres.csv"); exporter(cas_complets, 3, "base_cas_complets.csv")
exporter(base, 3, "base_propre.csv"); exporter(journal, 3, "journal_nettoyage.csv")
garder(base, 3, "base_propre"); garder(pluie_t, 3, "pluie_traitee"); garder(journal, 3, "journal")
})
