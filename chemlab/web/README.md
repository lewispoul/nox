# Interface NOx locale

Coquille Web mobile/PC en HTML/CSS/JavaScript, servie sur `/ui/` par le pilote Python. Aucun CDN,
script tiers, service worker, stockage navigateur ou appel de modèle. Le jeton Bearer et les notes
en cours restent seulement en mémoire; fermer/recharger la page les perd. Les notes non envoyées
sont conservées séparément par expérience pendant cette page; elles ne suivent pas silencieusement
un changement d’expérience. L’avertissement de fermeture dépend du navigateur et n’est pas une
sauvegarde.

Fonctions : connexion locale, création/sélection de projets et expériences, note en brouillon local,
journal filtré par expérience, liens vers GasCalc et RMN. Les résultats des modules ne sont pas
encore rattachés automatiquement à une expérience. Le serveur conserve ses limites
mono-utilisateur/boucle locale : une interface responsive n’autorise pas à exposer ce service sur le
réseau du laboratoire. Une note non confirmée conserve son identifiant et son contenu pour le
réessai, sans autoriser un changement d’expérience ou une modification du contenu en attente. Un
double appui pendant l’envoi ne lance pas de deuxième requête. Après une coupure, le même événement
est renvoyé : le serveur déduplique. Une confirmation est acceptée seulement si identifiant,
expérience, contenu et statut `draft_local` correspondent. Il n’existe aucune affirmation d’écriture
dans FindMolecule. Les mesures affichées comme simulées ne sont pas des mesures de matériel réel.

Les données sont affichées par `textContent`; aucun HTML utilisateur n’est interprété. Les requêtes
API utilisent `cache: no-store` et aucune authentification par cookie. Le backend doit aussi fixer
ses en-têtes de non-cache pour les réponses protégées. Les réponses asynchrones portent un contexte
de session et de sélection. Une ancienne liste de projets ne peut pas rétablir un projet antérieur;
tout changement de projet invalide la sélection d’expérience et les anciennes requêtes de journal.
Une déconnexion pendant une note ne supprime pas le brouillon non confirmé, même si le serveur a
déjà enregistré la requête; reconnecter puis réessayer le même événement.

Validation automatisée : `node tests/chemlab/ui/app.test.cjs` et
`node tests/chemlab/ui/races.test.cjs`; syntaxe `node --check chemlab/web/app.js`.
Ces tests couvrent surtout le réessai de note, les réponses de projets en ordre
inversé, les changements de session, la déconnexion pendant un envoi et le
câblage statique. Ils ne prouvent pas l’ergonomie tactile ni l’utilisation sur
un téléphone réel.

## Fichiers de l’expérience

Sélectionner une expérience et joindre un fichier original depuis le navigateur.
La liste est paginée et chaque fichier peut être téléchargé sans aperçu intégré.
Le serveur conserve les octets d’origine et affiche leur empreinte SHA-256.
Un envoi interrompu peut être réessayé avec le même identifiant tant que la page
reste ouverte. Les originaux confirmés ne peuvent pas être remplacés ou supprimés
depuis l’interface. Voir [ARTIFACTS.md](../ARTIFACTS.md) pour les limites et la
configuration. L’enregistrement automatique des résultats GasCalc reste distinct.

Sur un pilote jetable avec SQLite neuf, le test du flux sans navigateur utilise
le vrai serveur, avec un DOM simulé :

```sh
node tests/chemlab/ui/artifacts-live.cjs http://127.0.0.1:8000 "$CHEMLAB_TOKEN"
```

Avec Python Playwright et Chromium déjà installés, ce test facultatif exerce
les mêmes opérations depuis le navigateur :

```sh
python tests/chemlab/ui/artifacts-smoke.py http://127.0.0.1:8000 "$CHEMLAB_TOKEN"
```

Ces deux tests ajoutent des projets et expériences fictifs. Ne pas les lancer
contre une base de données de travail.

## Purification

Voir [PURIFICATION.md](../PURIFICATION.md) pour le flux local réaction → CCM → recommandations.
