# ChemLab / NOx : module Purification

## Utilisation du premier pilote

Lancer le pilote décrit dans [README.md](README.md) et ouvrir
**Modules scientifiques → Purification** (`/ui/purification/`). Le module
fonctionne sans compte tiers, sans trafic réseau additionnel et sans commande
d'instrument.

1. Coller le texte CDXML ou ouvrir un fichier CDXML/RXN V2000. Les étapes
   déclarées sont résumées et le document original est conservé en mémoire.
   Confirmer le produit cible et les autres composés/taches à suivre. Dans le cas
   d'un CDXML sans étape exploitable, les rôles se saisissent manuellement.
2. Inscrire l'éluant, le résultat éventuel du test de solubilité et les Rf. On
   peut saisir les Rf directement ou cliquer, par tache, le dépôt, le front et
   la tache sur une photo prise de face. Les clics de l'utilisateur sont
   exportés comme provenance de mesure. Un champ vide signifie non mesuré.
3. Ajouter plusieurs CCM de même phase stationnaire et consulter les propositions.
   Le moteur classe les essais isocratiques selon l'écart minimal observé avec
   les espèces suivies. Il propose aussi des paliers lavage → élution quand la
   cible semble retenue dans un premier éluant et migre dans un second, sans
   co-migration visible d'une impureté encore retenue. Si une mesure essentielle
   manque ou si les taches sont trop proches, il propose un prochain essai
   plutôt qu'un programme de colonne.
4. Exporter le dossier JSON et joindre le fichier à l'expérience si le panneau
   Fichiers est installé. L'export contient la réaction, les observations et les
   recommandations, sans les pixels. Pas d'enregistrement ni de réimport
   automatique, pas de partage, et les brouillons disparaissent au rechargement.

Les seuils de Rf sont des heuristiques du pilote, **pas des seuils validés**
pour un instrument, une colonne ou une classe de composés. Aucun Rf mesuré
n'établit seul une identité ou une pureté. Un Rf ≈ 0 peut refléter une
rétention ou une faible solubilité. Les conditions de colonne, la compatibilité
des solvants, les fractions et la récupération doivent être confirmées
humainement. Ni durées, ni volumes, ni pureté ne sont prédits en V1.

## Ordre d'intégration

| Lot | Livrable | Condition de validation |
| --- | --- | --- |
| 1. Flux local (ce patch) | Import structuré de base, annotation manuelle/assistée par clics, classement et export JSON | Fixtures fictives; trajet réel dans le navigateur, aucune recommandation si les données critiques manquent |
| 2. Données d'expérience | Réimport et pièces jointes typées, provenance complète (phase, lot, fractions, charge, volume, rendement) | Rejouer le dossier; aucune association de tache déduite de son seul Rf |
| 3. Image et import chimique | Ketcher local; vérification des structures et des rôles; rectification de perspective et proposition de taches à confirmer | Collage de fichiers ChemDraw réels et échantillons validés; mesurer l'erreur Rf face à la lecture manuelle |
| 4. Modèle de rétention | Descripteurs RDKit; référence Apache-2.0 Discovery; méthode de base comparée à un modèle local | Validation sur familles moléculaires et colonnes tenues à part; désactiver les extrapolations hors domaine |
| 5. Planification | Gradients linéaires et paliers candidats, avec durée et solvant estimés d'après les données locales | Vérifier sur colonne par récupération, résolution et consommation; confirmation humaine |
| 6. Extensions | Solubilité optionnelle et descripteurs 3D si utiles | Droits des modèles vérifiés; évaluer le gain; ne pas substituer des prédictions aux mesures sur systèmes exclus |

Critères transversaux : données en local par défaut; ne pas inclure le code ou
les poids d'un dépôt sans permission; pas de pilotage physique dans ce module.
Pour le premier cas réel, enregistrer les observations de CCM et la récupération
comme mesures distinctes; si le lavage fort n'est pas analysé, l'identité de son
contenu reste inconnue. Ne pas publier de structures ou résultats de travail
dans des jeux publics.

Références : [Ketcher](https://github.com/epam/ketcher),
[Discovery of column chromatography](https://github.com/woshixuhao/Discovery_of_column_chromatography),
[SolProp](https://github.com/fhvermei/SolProp_ML),
[gradient flash](https://www.biotage.com/blog/how-do-i-create-an-efficient-gradient-flash-chromatography-method).

## Tests

```sh
node --test tests/chemlab/ui/*.test.cjs
# Avec Playwright et Chromium installés, contre un pilote jetable :
python tests/chemlab/ui/purification-smoke.py http://127.0.0.1:8090
```
