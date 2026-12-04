# Vérification locale — chauffe et partage, 26 novembre 2026

Branche locale : `gascalc-heating-sharing`. Aucun déploiement ni push.

## Fonctionnement contrôlé

- Calcul à inventaire constant pendant la chauffe, puis comparaison optionnelle
  à conversion supposée à la température finale.
- Calcul inverse sur toutes les températures échantillonnées, sans créditer
  la consommation supposée; production finale déclarée incluse dans le budget.
- Conservation de la masse eau liquide/vapeur, volumes et pressions partielles.
- Réversibilité avant/inverse, unités et bases absolue/manométrique.
- Inventaire/pression Peng–Robinson : inversion et limite de gaz dilué pour les
  six gaz intégrés. Ces contrôles ne valident pas l’exactitude physique de PR.
- HTML synchronisé avec les sources maintenues et sans scripts, feuilles de
  style ou chargements de données externes requis pour calculer.

## Tests exécutés

| Contrôle | Résultat |
|---|---|
| `node chemlab/web/gascalc/tests.cjs` | 44 730 points, OK |
| `node chemlab/web/gascalc/integration-tests.cjs` | OK |
| `node chemlab/web/gascalc/parr-estimates-tests.cjs` | OK |
| `node chemlab/web/gascalc/parr-heating-tests.cjs` | OK |
| Suites catalogue, extrapolation, référence NIST et Stull | Toutes OK |
| DOM complet via jsdom, avec URL de fichier local | OK |
| Ouverture Chromium du HTML autonome avec réseau désactivé | OK, aucune requête HTTP ni erreur JavaScript observée |
| Interface de l’exemple 25 → 325 °C | 61 lignes de données, 12 lignes d’équations |
| Changement d’unités, y compris MPa, et sens avant/inverse dans Chromium | OK |
| Export CSV depuis le fichier autonome hors ligne | Téléchargé et métadonnées contrôlées |
| Affichage mobile 390 × 844 | Page de 390 px, tableaux dans des zones défilantes |
| Téléchargement du HTML depuis le serveur statique local | OK, contrôle octet par octet avec le fichier source |
| ZIP local | HTML identique au fichier source, instructions et licence des données incluses |
| Scripts de synchronisation et paquet sous Python 3.12 | OK |

Le dossier `.run/` contient les artefacts locaux et traces de vérification; il
est ignoré par Git. Les scripts de production n’ont aucune dépendance npm.
Le navigateur de vérification est Chromium. Firefox, Safari, les interactions
tactiles sur appareil réel et un hébergement public n’ont pas été testés.

## Partage

Depuis la racine du dépôt sous Windows :

```powershell
py -3.12 scripts/sync_gascalc.py --check
py -3.12 scripts/package_gascalc.py
```

Transmettre `.run/gascalc-share/GasCalc-partage.zip`, extraire puis ouvrir
`GasCalc.html`. Le destinataire utilise seulement un navigateur. Le bouton
« Télécharger GasCalc en un fichier HTML » est disponible depuis un serveur
statique; une copie déjà ouverte en fichier local indique qu’elle est directement
transmissible. Les mentions de licence des données sont également dans le HTML.

Un lien public exige un hébergement statique du HTML. `127.0.0.1` n’est pas
accessible depuis le poste d’un collègue. Aucun hébergement n’a été publié.
La banque personnelle du navigateur, les bases d’expériences NOx et le PDF
personnel Stull ne sont pas exportés. Les publications externes nécessitent
Internet, les calculs et la banque intégrée n’en ont pas besoin.

Le résultat reste un scénario thermodynamique approximatif, pas une consigne
de charge : mélange gaz/vapeur simplifié, pas de dissolution ni de cinétique,
température imposée et limites réelles du montage non certifiées.
