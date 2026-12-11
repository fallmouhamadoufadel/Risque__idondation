# PHASE 2 : jointures attributaires (questions 7 à 10)
# Q10 a besoin de la pluie traitée (Q15) : sa partie "jointure annuelle" est exécutée en fin de phase 3.
source(if (file.exists("00_config.R")) "00_config.R" else file.path(Sys.getenv("PROJET_RACINE", "."), "Script", "00_config.R"), encoding = "UTF-8")
charger("dplyr")

executer(2, {
zones <- reprendre(1, "zones"); env <- reprendre(1, "env"); pluie <- reprendre(1, "pluie")

titre("Q7 Doublons et conflits")
controle(!anyNA(zones$zone) && !anyNA(env$ref_zone), "aucune clé vide")
repetees <- env[env$ref_zone %in% env$ref_zone[duplicated(env$ref_zone)], ]
nb_versions <- repetees %>% distinct() %>% count(ref_zone, name = "versions")
diagnostic <- repetees %>% count(ref_zone, name = "occurrences") %>% left_join(nb_versions, by = "ref_zone") %>%
  mutate(type = ifelse(versions == 1, "Doublon exact", "Conflit"))
print(diagnostic); exporter(diagnostic, 2, "doublons_conflits.csv")
nb_exacts <- sum(duplicated(env))
env_u <- distinct(env)                     # supprime uniquement les lignes entièrement identiques
conflits <- env_u$ref_zone[duplicated(env_u$ref_zone)]
if (length(conflits)) stop("Conflits de clé à arbitrer manuellement : ", paste(unique(conflits), collapse = ", "))
controle(!anyDuplicated(zones$zone), "clé unique dans zones")
controle(!anyDuplicated(env_u$ref_zone), "clé unique dans environnement après dédoublonnage")

titre("Q8 Quatre jointures avec merge")
joindre <- function(...) merge(zones, env_u, by.x = "zone", by.y = "ref_zone", ...)
jointures <- list(interne = joindre(), gauche = joindre(all.x = TRUE),
                  droite = joindre(all.y = TRUE), complete = joindre(all = TRUE))
comparaison <- data.frame(jointure = names(jointures), lignes = vapply(jointures, nrow, integer(1)))
print(comparaison, row.names = FALSE); exporter(comparaison, 2, "comparaison_jointures.csv")
for (n in names(jointures)) exporter(jointures[[n]], 2, paste0("jointure_", n, ".csv"))
sans_releve <- setdiff(zones$zone, env_u$ref_zone)
sans_zone <- setdiff(env_u$ref_zone, zones$zone)
non_apparies <- data.frame(cle = c(sans_releve, sans_zone),
  situation = c(rep("Zone sans relevé", length(sans_releve)), rep("Relevé sans zone", length(sans_zone))))
print(non_apparies); exporter(non_apparies, 2, "cles_non_appariees.csv")

titre("Q9 Base principale : jointure gauche")
base <- jointures$gauche
base$releve <- !base$zone %in% sans_releve
controle(nrow(base) == nrow(zones) && setequal(base$zone, zones$zone), "toutes les zones conservées, sans multiplication")

titre("Q10 Test de clé composée commune-année-mois")
cle <- c("commune", "annee", "mois")
controle(!anyDuplicated(pluie[, cle]), "clé composée unique")
copie <- pluie
test <- left_join(pluie, copie, by = cle, suffix = c("", "_copie"))
controle(nrow(test) == nrow(pluie), "aucune multiplication des relevés mensuels")
controle(identical(test$pluie_mensuelle_mm, test$pluie_mensuelle_mm_copie), "valeurs retrouvées à l'identique")
exporter(test, 2, "test_cle_composee.csv")

garder(base, 2, "base_jointe"); garder(env_u, 2, "env_unique")
garder(nb_exacts, 2, "nb_doublons")
exporter(base, 2, "base_jointe.csv")
})
