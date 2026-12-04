# GasCalc — sources et contrôle ciblé

Vérification : 20 novembre 2026. Les résultats de calcul ne sont pas des mesures
et ne constituent pas une recommandation automatique de conditions opératoires.

## Base réellement utilisée

La base initiale de 503 entrées et 665 séries conserve les compilations Poling
et Perry distribuées par Chemicals sous MIT. Le moteur emploie les conventions
suivantes : Antoine en log10, DIPPR 101 en logarithme naturel, T en K et P en Pa.
Ne pas utiliser directement des coefficients NIST en bar sans convertir l'unité.

- [Documentation originale Chemicals — équations, unités et bibliographie](https://chemicals.readthedocs.io/chemicals.vapor_pressure.html)
- Les fichiers `antoine-poling.tsv`, `dippr-perry.tsv`, `sources-sha256.json` et
  `LICENSE-donnees.txt` conservent la provenance et les droits du jeu distribué.
- Poling et al., *The Properties of Gases and Liquids*, 5e édition; Perry,
  *Perry's Chemical Engineers' Handbook*, compilation indiquée par chaque série.
  Une compilation peut elle-même reprendre une mesure beaucoup plus ancienne.

## Comparaison avec le NIST Chemistry WebBook SRD 69

Les coefficients Antoine affichés par le NIST ont été consultés pour six solvants,
avec leurs références bibliographiques et intervalles de température. Ils ne sont
pas ajoutés en bloc à la base locale; ils servent ici de contrôle externe.

| Composé | Séries NIST retenues pour le contrôle | Référence |
|---|---|---|
| Eau | Bridgeman et Aldrich, 1964; 273–303 K et 304–333 K | [NIST eau](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7732185&Mask=4&Type=ANTOINE) |
| Éthanol | Kretschmer et Wiebe, 1949; 273–351,70 K | [NIST éthanol](https://webbook.nist.gov/cgi/cbook.cgi?ID=C64175&Mask=4&Type=ANTOINE) |
| Acétone | Ambrose, Sprake et al., 1974; 259,16–507,60 K | [NIST acétone](https://webbook.nist.gov/cgi/cbook.cgi?ID=C67641&Mask=4&Type=ANTOINE) |
| Méthanol | Ambrose et Sprake, 1970; 288,1–356,83 K | [NIST méthanol](https://webbook.nist.gov/cgi/cbook.cgi?ID=C67561&Mask=4&Type=ANTOINE) |
| Acétate d'éthyle | Polák et Mertl, 1965; 288,73–348,98 K | [NIST acétate d'éthyle](https://webbook.nist.gov/cgi/cbook.cgi?ID=C141786&Mask=4&Type=ANTOINE) |
| Toluène | Pitzer et Scott, 1943; 273–323 K; Willingham, Taylor et al., 1945; 308,52–384,66 K | [NIST toluène](https://webbook.nist.gov/cgi/cbook.cgi?ID=C108883&Mask=4&Type=ANTOINE) |

36 comparaisons des pressions ont été effectuées à 25, 40 et 55 °C, en ne retenant
que les intersections des domaines : six composés, deux modèles par composé et
trois températures. Écart relatif absolu maximal observé : **1,509 %**.

Le seuil de 2 % dans le test est un critère de non-régression choisi pour ce lot,
pas une incertitude publiée ni une garantie générale d'exactitude. Des sources
peuvent partager des mesures originales; ce contrôle ne constitue donc pas une
validation expérimentale indépendante. Les 497 autres entrées ne sont pas
validées par ce contrôle. Résultats détaillés : `nist-comparison.json`.

## PDF Stull fourni par l'utilisateur

La première page du PDF personnel porte le titre *Vapor Pressure of Pure
Substances — Organic Compounds*, l'auteur Daniel R. Stull et la page imprimée
517. L'article original est de **1947**, malgré « 2002 » dans le nom du fichier :
*Industrial & Engineering Chemistry*, 39(4), 517–540,
[DOI 10.1021/ie50448a022](https://doi.org/10.1021/ie50448a022).

La première page décrit une compilation et une sélection historiques des données.
La table I exprime les pressions en millimètres de mercure sous une atmosphère,
la table II en atmosphères au-dessus d'une atmosphère; les températures sont en °C.
La nomenclature distingue notamment décomposition, fusion et sublimation. Ces
marques doivent être conservées si des points sont saisis ultérieurement.

Le PDF a été inspecté par extraction et rendu visuel. Ses 25 pages de tables sont
désormais extraites par double lecture OCR; voir `EXTRACTION_STULL.md` pour la
couverture, les cellules exclues et les niveaux de vérification.
Il reste dans l'emplacement personnel fourni; aucune copie du PDF n'est distribuée
par l'application. Les coefficients actuels ne sont pas présentés comme provenant
de sa transcription. Le site éditeur a refusé l'accès automatisé pendant ce contrôle;
la consultation du PDF fourni et les références NIST permettent l'identification.

La ligne éthanol de la page imprimée 519 a été vérifiée visuellement :
34,9; 48,4; 63,5 et 78,4 °C aux pressions respectives de 100, 200, 400 et
760 mmHg. Comparaison des deux corrélations actuelles : huit points, écart maximal
de 0,651 °C. Ces différences historiques sont conservées dans le contrôle,
sans modifier arbitrairement les coefficients. Le seuil de régression de 1 °C
n'est pas une incertitude expérimentale. Voir `stull-comparison.json`.

Reproduire les comparaisons locales :

```sh
node reference-tests.cjs
node stull-reference-tests.cjs
```

## Estimations personnalisées

Le parcours de [Witek Mozga](https://nowa.trimen.pl/witek/calculators/wrzenie.html)
a été consulté dans un navigateur pour comprendre l'usage : point connu, nouvelle
pression, enthalpie constante et calibration sur deux points. Il inspire le parcours
utilisateur, pas une certification scientifique des valeurs de groupes empiriques.

Les groupes approximatifs et la calibration Clausius–Clapeyron restent séparés des
corrélations publiées. Deux points peuvent définir une enthalpie effective locale;
ils ne prouvent pas la justesse de l'extrapolation. Les fonctions de corrélation
restent strictes, mais l'interface affiche une estimation distincte hors plage,
ancrée à la limite la plus proche, marquée « extrapolé » et accompagnée d'un
avertissement. Les estimations personnalisées restent liées à leurs hypothèses
et à la provenance des points entrés par l'utilisateur.
