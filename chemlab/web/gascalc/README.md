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

## Chauffe du réacteur : panneau principal

Le panneau `#parr` propose deux sens : charge froide → pression chaude, et limite
pendant la chauffe → charge froide. Le scénario initial est un exemple de
500 mL d’eau dans 2 L, de 25 à 325 °C, plafond de 1 900 psi manométriques.
Ces valeurs restent éditables; atteindre le plafond ne laisse aucune marge.
Le profil volumique D4-050 est conservé et ne certifie pas le matériel utilisé.
Les méthodes historiques à deux états restent repliées sous le panneau.

La courbe, le curseur et le tableau par pas de 5 °C (avec les deux extrémités)
montrent pression totale, gaz et vapeur, volume liquide, dilatation, tête en mL
et %, moles libres et Z. Le CSV conserve les valeurs numériques, les unités,
les sources, la comparaison de réaction finale et les avertissements. Les
équations et un tableau de résultats intermédiaires sont consultables dans
« Équations, résultats et hypothèses ».

### Équations et limites

Tout le moteur utilise SI (K, Pa, m³, mol); l’interface convertit les unités.

- Espace de tête : `Vt = Vr − Vacc − Vl`.
- Eau : `m = ρl,f Vl,f + ρv,f Vt,f`, puis
  `Vl(T) = [m − ρv(T)(Vr − Vacc)] / [ρl(T) − ρv(T)]`.
- Gaz : `Pg = n Z R T / Vt`, ou Peng–Robinson du gaz pur.
- Total : `Pabs ≈ Pg + Pvap`; `Pmano = Pabs − Patm`.
- Inverse : l’inventaire admissible est le minimum sur toutes les températures
  échantillonnées. Ce maximum échantillonné ne garantit pas un maximum continu.
- La charge volumique conserve une borne conservatrice sans évaporation :
  `Vl,f,max = min(0,75 Vr − Vacc ; (0,9 Vr − Vacc)/Fmax)`.
- Réaction facultative : `nfinal = ninitial − νgaz nréactif X`, uniquement à
  la température finale. Une consommation n’autorise pas une surcharge initiale;
  une production déclarée est incluse dans le budget final du calcul inverse.

L’eau utilise les densités liquide/vapeur et la pression de saturation IAPWS
SR1-86(1992). La compression du liquide sous gaz, les fugacités et la dissolution
ne sont pas calculées. Le régime entièrement vaporisé est refusé. Pour un autre
liquide, le facteur de dilatation est interpolé linéairement avec T et la perte
de liquide par évaporation n’est pas calculée. Les valeurs hypothétiques ne sont
pas présentées comme des propriétés mesurées.

Le mode automatique utilise PR pour N₂, H₂, Ar, O₂, CO et CH₄, au-dessus de Tc;
pour les autres gaz, il affiche explicitement son recours à Z = 1. Les constantes
Tc, Pc, ω viennent des fichiers de fluides CoolProp, consultés le 26 novembre
2026; le moteur n’est PAS l’équation de référence multiparamètre de CoolProp.
PR est une estimation de dépistage du gaz pur; sa combinaison additive avec
la vapeur est approximative, particulièrement à haute pression. H₂ peut être
peu précis. Le choix du gaz modifie donc le calcul PR et la masse molaire.
Les Z documentés saisis peuvent remplacer PR, avec une interpolation linéaire
avec T, sans dépendance à P.

L’air sec est proposé comme mélange avec M = 28,96546 g/mol, valeur de référence
[CIPM-2007](https://www.nist.gov/system/files/documents/calibrations/CIPM-2007.pdf).
Seule cette masse molaire est reprise, pas l’équation de densité CIPM hors de
son domaine. Le mode automatique utilise Z = 1 pour l’air, sans PR de mélange;
l’humidité initiale n’est pas incluse. La vapeur du liquide est calculée séparément.

En changeant le sens du calcul, le champ de pression reprend l’état calculé
précédent. Une aide sous le champ explique cette origine; ce n’est pas une valeur
fixe de 62,7 psi. La valeur est arrondie à l’affichage et l’état physique précédent
est conservé jusqu’à une saisie manuelle. La légende du graphique utilise les
mêmes styles et couleurs que les tracés et précise la base de pression.

Le réacteur est isolé, sans réservoir ni alimentation connectés. Température
imposée, pas de prédiction d’exothermie, cinétique, dissolution ou débit. Les
moles affichées sont celles du gaz libre, pas toute la quantité nécessaire à
la réaction. Les exemples publiés restent des références documentaires et ne
sont pas déclarés validés par le modèle.

Références :
- https://iapws.org/public/documents/6dGkr/Supp-sat.pdf
- https://web.mit.edu/course/10/10.213/www/handouts/cubic.pdf
- https://github.com/CoolProp/CoolProp/tree/master/dev/fluids

### Partager sans installation

Le fichier `index.html` contient les scripts et la banque. Le destinataire a
seulement besoin d’un navigateur récent : Chrome, Edge, Firefox ou Safari.
Il peut ouvrir le HTML directement, sans serveur, Python, Node ou compte NOx.
Les liens vers les publications nécessitent Internet. Le PDF personnel Stull
n’est pas inclus; ses pages ne s’ouvrent que via le serveur NOx configuré.
Les références personnelles du navigateur restent locales et ne voyagent pas
avec le fichier. L’ouverture autonome a été vérifiée dans Chromium; les autres
navigateurs ne sont pas déclarés testés.

Pour construire un ZIP local avec le HTML, les mentions de licence et les
instructions (depuis la racine du dépôt) :

```powershell
py -3.12 scripts/sync_gascalc.py
py -3.12 scripts/package_gascalc.py
```

Résultat : `.run/gascalc-share/GasCalc-partage.zip`. Extraire puis ouvrir
`GasCalc.html`. Le bouton de téléchargement dans le panneau permet aussi de
récupérer le HTML autonome. Les mentions MIT des données sont intégrées au
HTML et jointes au ZIP.

Pour partager un lien, héberger uniquement ce fichier statique, éventuellement
renommé `index.html`, sur un site statique. Le destinataire n’installe rien.
Aucune publication n’est faite par ces scripts. `127.0.0.1` n’est pas une
adresse utilisable par un collègue sur une autre machine. Ne pas exposer toute
l’API NOx pour partager ce calculateur.

### Développement et vérification

Sources maintenues : `parr-estimates.js`, `parr-simple-ui.js`, `parr-heating.js`,
`parr-heating-ui.js`, `parr-heating-panel.html`. Après modification, synchroniser
les copies intégrées avec `py -3.12 scripts/sync_gascalc.py`. Le mode `--check`
contrôle la concordance sans écrire. Aucun build npm n’est requis.

```powershell
node chemlab/web/gascalc/tests.cjs
node chemlab/web/gascalc/integration-tests.cjs
node chemlab/web/gascalc/parr-estimates-tests.cjs
node chemlab/web/gascalc/parr-heating-tests.cjs
py -3.12 scripts/sync_gascalc.py --check
```

Les tests de chauffe vérifient notamment bilan de masse eau/vapeur, invariance
des moles sans réaction, réciprocité avant/inverse, pic intermédiaire, PR,
production et consommation, bases de pression et absence de ressources réseau
requises par le HTML. Ils ne constituent pas une validation métrologique ni
une validation du réacteur.
