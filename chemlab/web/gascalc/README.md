# GasCalc · module NOx

Ouvrir `index.html`, ou utiliser `/ui/gascalc/` depuis l’interface NOx. Le calculateur est autonome et ne charge aucune dépendance ni donnée depuis le réseau. Le lien de retour NOx suppose un accès via le serveur local NOx.

## Fonctionnalités

- 1 803 entrées de catalogue, dont 1 300 entrées Stull supplémentaires. Ce nombre inclut des variantes de noms OCR, sans certification de molécules uniques.
- 665 corrélations Poling/Perry et 1 634 lignes de tables Stull, dont 1 464 calculables à partir d'au moins deux points retenus.
- Pression de vapeur depuis température et inversion dans le domaine, avec interpolation log(P)–1/T pour les tables.
- Hors plage : estimation Clausius–Clapeyron ancrée à la limite la plus proche, valeur marquée « extrapolé » et avertissement visible.
- Neuf unités de pression absolue, courbe, tables et exports CSV/JSON avec provenance.
- Estimation Clausius–Clapeyron à enthalpie constante, choix de groupes approximatifs Mozga, calibration sur deux points et transfert depuis une corrélation tabulée.

Cette intégration ne lie pas encore les calculs à une expérience ou à un échantillon NOx. Les calculs/export restent dans le navigateur; aucune sauvegarde dans l’API n’est annoncée.

## Données et limites

Les séries existantes proviennent des compilations Poling (2001) et Perry (2008) distribuées par Chemicals. La date de récupération (19 novembre 2026) n’est pas la date des mesures. NIST/DIPPR/ThermoML sont documentés comme sources possibles dans `SOURCES.md`; aucune mise à jour automatique depuis ces services n’est effectuée.

Les coefficients utilisent K et Pa. Antoine utilise un logarithme décimal, DIPPR 101 un logarithme naturel. Les fonctions strictes restent limitées au domaine; l'interface peut estimer hors plage avec une méthode distincte, signalée. La calibration et l'extrapolation Clausius–Clapeyron restent approximatives, sans incertitude connue. Les quatre chiffres significatifs affichés ne constituent pas une précision garantie.

La base est essentiellement consacrée aux corps purs; l’entrée « Air » est une représentation pseudo-composant, pas un modèle de mélange ni un calcul d’équilibre multicomposant. Aucun azéotrope ou mélange utilisateur n’est calculé. La plage d’une corrélation ne garantit pas la stabilité de la phase liquide ni l’absence de décomposition. La température du bain d’un rotavap n’est pas celle du liquide.

Les 25 pages de tables Stull ont été extraites et comparées à la couche texte du PDF. Les cellules ambiguës ou annotées sont conservées, mais exclues des calculs. Voir `EXTRACTION_STULL.md`. Le PDF personnel n'est pas copié dans le dépôt; `CHEMLAB_STULL_PDF` permet sa consultation locale. Les données Poling/Perry et leur licence restent dans les fichiers JSON/TSV et `LICENSE-donnees.txt`. Le code du site Witek Mozga n’est pas repris.

## Validation

Depuis ce dossier :

```bash
node tests.cjs
node integration-tests.cjs
node catalogue-integration-tests.cjs
node extrapolation-tests.cjs
node reference-tests.cjs
node stull-reference-tests.cjs
```

Le contrôle numérique parcourt 44 709 points : monotonie, inversion P↔T, domaines, pressions invalides et calibration. Les tests d'interaction couvrent les unités, les séries Stull incomplètes et l'extrapolation signalée. Les comparaisons NIST restent ciblées sur six solvants, pas toute l'extraction. Ce n’est pas une validation métrologique de chaque cellule, ni un essai tactile réel.

## Panneaux supplémentaires et réacteur Parr

Le lien « 03 · Réacteur Parr » ouvre le panneau `#parr`. Le module propose aussi
la comparaison des pressions de vapeur, l’ébullition à deux pressions, les gaz
parfaits et la conversion masse/moles/molécules. Les comparaisons et les deux
états suivent le composé et la corrélation sélectionnés dans la base existante.

Depuis la racine du dépôt, pour servir uniquement les fichiers statiques :

```powershell
python -m http.server 8091 --bind 127.0.0.1 --directory chemlab/web/gascalc
```

Ouvrir ensuite <http://127.0.0.1:8091/#parr>. On peut également ouvrir directement
`chemlab/web/gascalc/index.html` dans le navigateur et cliquer sur le lien Parr.
Avec le serveur ChemLab existant, utiliser `/ui/gascalc/#parr`.
Le serveur statique ne fournit pas la route du PDF personnel Stull.

Le panneau Parr calcule un inventaire gazeux conservé à partir d’une cible à
chaud, des espaces de tête, des pressions partielles et des facteurs Z saisis.
Le choix du gaz affiche des propriétés de référence et permet de convertir la
charge en masse; il ne calcule pas Z. Changer de gaz efface les facteurs Z et la
pression résiduelle. Les limites et règles du profil inclus dans le patch
(1 900 psig, 325 °C, marge de 100 psi sous le disque et fractions de remplissage)
ne constituent pas une vérification des caractéristiques du montage ni de la
directive Kemitek citée. Les limites applicables et les données du procédé
restent à confirmer avant utilisation.

## Mode Parr rapide

Le mode rapide est générique : eau pure par défaut, gaz de charge au choix,
une seule valeur numérique à saisir (volume froid). Les valeurs initiales
2 L, 25 °C, 325 °C et 1 900 psi représentent un exemple modifiable sous
« Affiner ». Le calcul n’est pas un modèle de réaction chimique.

L’eau utilise IAPWS SR1-86(1992) pour la densité et la pression de vapeur;
la corrélation est aussi disponible dans la banque principale. Le tableau de
l’eau de D4-050, section 3G (document utilisateur daté du 20 septembre 2023),
a été transcrit séparément : ses pressions sont manométriques et ses facteurs
de volume arrondis. La limite de charge combine 0,75 Vr à froid et 0,9 Vr/F.

L’espace occupé par l’eau est estimé sans soustraire la masse évaporée;
ce modèle conservateur de volume ne constitue pas un calcul d’équilibre
multicomposant. Une quantité insuffisante pour conserver du liquide à chaud
est rejetée. Le gaz libre suit PV = ZnRT; Z = 1 est l’approximation du mode
rapide. Le choix du gaz change la conversion en masse, pas son facteur Z.
Les gaz résiduels, les gaz produits/consommés, la dissolution et l’exothermie
ne sont pas prédits. Un résultat au plafond ne garantit pas le respect de ce
plafond réel, en particulier avec ces approximations.

Pour un autre liquide, les facteurs 1,1 / 1,2 / 1,3 sont uniquement des scénarios
exploratoires, jamais une plage validée de propriétés. Dans « Affiner », choisir
deux densités, β ou un facteur documenté. La vapeur peut provenir de Stull/
Poling/Perry, d’IAPWS pour l’eau, de ΔH + un point ou de deux points. Les
références personnelles restent dans le stockage du navigateur, séparées de
la banque publiée. Les estimations hors plage doivent être explicitement activées.

Référence publique : https://srd.nist.gov/jpcrdreprint/1.555926.pdf

Vérification supplémentaire : `node parr-estimates-tests.cjs`. Les copies des
scripts `parr-estimates.js` et `parr-simple-ui.js` sont intégrées dans index.html
pour conserver son fonctionnement autonome; les synchroniser lors d’une édition.
