# Tables Stull : couverture et qualité

Extraction du 20 novembre 2026 à partir du PDF personnel fourni, reproduisant
l'article de 1947. Le SHA-256 du fichier est dans `stull-extraction-summary.json`.

## Couverture

Les 25 pages contenant les tables ont été traitées : pages PDF 2–20 et 26–31,
soit les tables organiques puis inorganiques, sous et au-dessus d'une atmosphère.
La page PDF 19 contient deux tables reconnues séparément. Les autres pages sont
l'introduction et les références; elles restent consultables dans le PDF.

- 1 634 lignes conservées et 16 204 cellules pression/température.
- 10 541 cellules retenues par accord automatique avant corrections manuelles.
- 10 cellules éthanol, page imprimée 519, vérifiées visuellement et corrigées.
- 1 464 séries avec au moins deux points croissants retenus; les 170 autres
  restent consultables sans calcul automatique.
- 1 300 entrées supplémentaires, soit 1 803 entrées de catalogue.

Ces nombres ne certifient pas 1 803 molécules distinctes : des variantes OCR
peuvent correspondre à une même substance. Les noms exacts connus sont rattachés
aux entrées existantes. Aucun CAS n'est deviné pour les autres.

## Informations conservées

`stull-tables.json` conserve noms et formules bruts, section, table I/II, page PDF
et imprimée, position de ligne, deux lectures des températures, pressions et
unités, annotations, numéros de références, point de fusion ou température et
pression critiques sous forme brute. Les champs auxiliaires ne sont pas utilisés
comme valeurs physiques certifiées.

Les cellules illisibles ou discordantes restent consultables avec leurs lectures
et la page originale. Elles ne sont pas corrigées automatiquement par interpolation.

## Extraction et contrôle

Une lecture Tesseract 5.3.4 à quatre pixels par point PDF est comparée à la couche
OCR préexistante. Les colonnes sont repérées par les en-têtes et leur géométrie.
La table I utilise mmHg; la table II atm. Le moteur convertit P en Pa et T en K.

Les points automatiques exigent un accord à 0,051 °C près, un score OCR minimal
de 55, une température absolue positive et aucune annotation attachée au nombre.
Ces seuils sont des critères d'extraction, pas une probabilité de justesse ni une
incertitude expérimentale. Les points doivent être strictement croissants.
Les cellules annotées (sublimation, décomposition ou autre note) restent conservées
mais exclues des calculs automatiques.

Les deux lectures peuvent partager une erreur. Chaque cellule n'a pas été revue
humainement : « OCR concordant » reste distinct de « vérifié visuellement ».
Les noms et formules peuvent encore comporter des erreurs; la page originale
reste la référence.

## Calculs

Le moteur interpole log(P) en 1/T entre deux points retenus, sans fabriquer des
coefficients Antoine. Hors intervalle, il peut afficher une estimation
Clausius–Clapeyron à enthalpie constante, ancrée à la limite la plus proche,
marquée « extrapolé ». Cela ne garantit ni phase liquide stable ni absence de
décomposition. Les cellules exclues ne servent pas à cette estimation.

Les OCR TSV, lectures natives, images et scripts sont conservés dans le dossier
d'audit local `Nox_Audit_2026-11-20/stull-extraction` et ses fichiers voisins.
Ils ne sont pas nécessaires à l'utilisation courante de GasCalc.
