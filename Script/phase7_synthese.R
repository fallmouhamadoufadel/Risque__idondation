# PHASE 7 : synthèse opérationnelle (questions 33 et 34)
source(if (file.exists("00_config.R")) "00_config.R" else file.path(Sys.getenv("PROJET_RACINE", "."), "Script", "00_config.R"), encoding = "UTF-8")
charger(c("dplyr", "ggplot2", "sf"))

executer(7, {
base <- reprendre(5, "base_enrichie"); tests <- read.csv(file.path(dossier(5), "bilan_tests.csv"), fileEncoding = "UTF-8")
pluie_t <- reprendre(3, "pluie_traitee")

titre("Q33 Priorités")
frequent <- !is.na(base$nb_inondations) & base$nb_inondations >= SEUIL_INONDATIONS
base$priorite <- case_when(
  is.na(base$hauteur_eau_cm) ~ "À documenter",
  base$risque_observe == "Fort" | (base$risque_observe == "Modéré" & frequent) ~ "P1",
  base$risque_observe == "Modéré" | frequent ~ "P2",
  TRUE ~ "P3")
base$qualite <- case_when(!base$releve ~ "Aucun relevé", base$nb_manquants > 0 ~ "Valeur(s) manquante(s)", TRUE ~ "Complet")
tableau <- base %>% select(zone, commune, priorite, risque_observe, hauteur_eau_cm, nb_inondations, qualite) %>%
  arrange(match(priorite, c("P1", "À documenter", "P2", "P3")), desc(hauteur_eau_cm), desc(nb_inondations))
controle(nrow(tableau) == nrow(base), "toutes les zones classées")
controle(all(tableau$priorite[is.na(tableau$hauteur_eau_cm)] == "À documenter"), "zones sans mesure jamais classées à risque faible")
exporter(tableau, 7, "zones_priorisees.csv")
exporter(filter(tableau, priorite %in% c("P1", "À documenter")), 7, "zones_a_examiner_en_priorite.csv")
exporter(filter(tableau, qualite == "Aucun relevé"), 7, "zones_sans_releve.csv")
bilan <- table(commune = base$commune, priorite = base$priorite); print(addmargins(bilan))
exporter(as.data.frame(bilan, responseName = "n"), 7, "priorites_par_commune.csv")

titre("Carte des classes de risque")
base$classe <- factor(ifelse(is.na(base$risque_observe), "Sans mesure", as.character(base$risque_observe)),
                      levels = c("Faible", "Modéré", "Fort", "Sans mesure"))
pts <- st_as_sf(base, coords = c("longitude", "latitude"), crs = 4326, remove = FALSE)
graphique(ggplot(pts) + geom_sf(aes(colour = classe, shape = classe), size = 2.2) +
  scale_colour_manual(values = c("Faible" = "#4daf4a", "Modéré" = "#ff7f00", "Fort" = "#d7191c", "Sans mesure" = "black"), drop = FALSE) +
  scale_shape_manual(values = c("Faible" = 16, "Modéré" = 17, "Fort" = 15, "Sans mesure" = 4), drop = FALSE) +
  labs(title = "Risque observé (seuils du sujet : 12 et 25 cm)", colour = "Classe", shape = "Classe",
       x = "Longitude (degrés)", y = "Latitude (degrés)"), 7, "carte_risque.png", 8, 9)

titre("Q34 Synthèse et recommandations")
med <- function(v, m) median(base$hauteur_eau_cm[which(base[[v]] == m)], na.rm = TRUE)
f <- function(x) format(round(x, 2), decimal.mark = ",")
ligne <- function(q, motif) { t <- tests[tests$question == q & grepl(motif, tests$test), ][1, ]
  sprintf("%s = %s ; p = %s ; n = %d", t$mesure_effet, f(t$effet), format(signif(t$p_valeur, 2), decimal.mark = ","), t$n) }
sans <- base$zone[is.na(base$hauteur_eau_cm)]
mois_manquants <- with(pluie_t[pluie_t$manquant, ], paste(commune, "mois", mois))
texte <- c("# Synthèse opérationnelle", "",
 "## Constats calculés",
 sprintf("- %d zones : %d en P1, %d en P2, %d en P3, %d à documenter.", nrow(base), sum(base$priorite == "P1"),
         sum(base$priorite == "P2"), sum(base$priorite == "P3"), sum(base$priorite == "À documenter")),
 sprintf("- %d zones en risque observé Fort (> 25 cm).", sum(base$risque_observe == "Fort", na.rm = TRUE)),
 "", "## Recommandation 1 : inspecter d'abord les zones à risque Fort",
 sprintf("Commencer par les zones Fort ayant au moins %d inondations (%d zones), puis le reste de P1. Action : visite de terrain et suivi des hauteurs.",
         SEUIL_INONDATIONS, sum(base$risque_observe == "Fort" & frequent, na.rm = TRUE)),
 "", "## Recommandation 2 : examiner le drainage et les surfaces d'habitat",
 sprintf("Hauteur médiane : drainage Bon %s cm, Moyen %s cm, Mauvais %s cm. Habitat %s cm, Agricole %s cm, Forêt %s cm, Sol nu %s cm.",
         f(med("drainage", "Bon")), f(med("drainage", "Moyen")), f(med("drainage", "Mauvais")), f(med("occupation", "Habitat")),
         f(med("occupation", "Agricole")), f(med("occupation", "Forêt")), f(med("occupation", "Sol nu"))),
 "Ces écarts sont descriptifs (aucun test demandé pour eux) et ne prouvent pas une causalité. Action : vérifier l'état des ouvrages avant tout aménagement.",
 "", "## Recommandation 3 : améliorer les données",
 sprintf("Zones sans hauteur : %s. Mois de pluie sans relevé : %s. Action : relevés datés et géolocalisés, pluviométrie complète.",
         paste(sans, collapse = ", "), if (length(mois_manquants)) paste(mois_manquants, collapse = " ; ") else "aucun"),
 "", "## Associations testées (association n'est pas causalité)",
 paste("- Pluie et hauteur (Spearman) :", ligne("Q25", "Spearman")),
 paste("- Routes et inondations (Kendall) :", ligne("Q27", "Kendall")),
 paste("- Drainage et perception (Kendall) :", ligne("Q26", "Kendall")),
 paste("- Occupation et drainage :", ligne("Q24", "Khi")),
 paste("- Accessibilité et hauteur :", ligne("Q28", ".")),
 "", "## Limites",
 "- Données issues du sujet, non validées sur le terrain : zones figurées par leur coordonnée ponctuelle.",
 "- Aucune valeur n'est imputée ni simulée : les valeurs manquantes ou invalides restent vides et chaque analyse utilise les valeurs observées (n indiqué).",
 "- Zones représentées par des points, sans polygones ni topologie ; proximité visuelle différente d'une dépendance spatiale testée.",
 "- Plusieurs tests réalisés sans correction pour comparaisons multiples.",
 "- L'ACP est descriptive. Les seuils de 12 et 25 cm sont pédagogiques.",
 "- La règle P1/P2/P3 est un choix de l'auteur, à valider.",
 "- Données réelles à collecter : MNT, réseau de drainage, hauteurs d'eau datées, pluie horaire, limites cadastrales, historique des inondations.")
writeLines(enc2utf8(texte), file.path(dossier(7), "synthese_recommandations.md"), useBytes = TRUE)
cat(texte, sep = "\n")
exporter(base, 7, "base_finale.csv")
writeLines(capture.output(sessionInfo()), file.path(dossier(7), "session_R.txt"))
})
