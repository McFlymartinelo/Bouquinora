# Bouquinora

Bibliothèque personnelle installable sur Android (PWA). Les livres sont enregistrés sur le téléphone. Un compte, facultatif, en garde une copie sur le serveur et la partage entre appareils.

Pour la personne qui l'utilise : [GUIDE.md](GUIDE.md). L'application affiche ce même fichier dans Réglages, « Mode d'emploi » : titres `##`, paragraphes, listes et gras seulement.

## Lancer

Il faut Node 24.

```powershell
npm install
```

```powershell
npm run dev
```

Pour les comptes, lancez aussi le serveur dans une deuxième fenêtre. Sa base est dans `data/`.

```powershell
npm start
```

| Commande | Rôle |
| --- | --- |
| `npm run build` | vérifie les types et compile dans `dist/` |
| `npm start` | sert la version compilée et les comptes sur <http://localhost:3000> |
| `npm test` | tests de la logique (ISBN, recherche, sauvegarde, serveur, synchronisation, thèmes) |
| `npm run e2e` | parcours complets dans Chrome au format téléphone, après un `build` |

Pour essayer aussi les vrais catalogues : `$env:RESEAU=1; npm run e2e`.

## Publier

L'application est servie sur <https://bouquinora.martylab.fr> par un conteneur, derrière le tunnel `OCI_martylab`. La route du tunnel vise `http://bouquinora:3000`. Aucun port n'est ouvert.

Sur le serveur, la première fois :

```bash
cd /srv/docker
git clone https://github.com/McFlymartinelo/Bouquinora.git
cd Bouquinora
docker compose up -d --build
docker compose ps
```

`bouquinora` doit être « healthy ».

| Problème | Que faire |
| --- | --- |
| « Mot de passe oublié » n'apparaît pas | remplir `SMTP_URL` et `MAIL_FROM` dans `.env`, puis relancer |
| La compilation s'arrête à `npm ci` | un téléchargement a échoué : relancer la même commande |
| `network apex-grid_default not found` | chercher le réseau de `cloudflared` : `docker ps --format '{{.Names}} {{.Networks}}'` |
| Erreur `502` | conteneur arrêté, ou absent du réseau de `cloudflared` |

**Ne changez plus l'adresse ensuite.** Les livres sont liés à elle : si elle change, il faut faire une sauvegarde avant, puis la restaurer à la nouvelle adresse.

Ne placez pas Cloudflare Access devant ce domaine : il bloquerait l'installation et la synchronisation.

### Réglages facultatifs

`cp .env.example .env`, puis remplissez ce qui vous sert : envoi des e-mails, adresse de contact, nombre maximal de comptes. Relancez ensuite `docker compose up -d`.

## Comptes

Tout le monde peut créer un compte. Les livres et les adresses sont dans le volume `bouquinora-data` : **`docker compose down -v` les effacerait.**

Copier la base, application allumée :

```bash
docker compose exec bouquinora node server/admin.ts sauvegarde
docker compose cp bouquinora:/data/. ./copie-bouquinora
```

La première commande crée une copie sûre, `sauvegarde-….db`, à garder hors du serveur. Les anciennes ne s'effacent pas seules.

Créer un lien pour choisir un nouveau mot de passe, sans e-mail :

```bash
docker compose exec bouquinora node server/admin.ts mot-de-passe adresse@exemple.fr
```

Vérifiez d'abord que la demande vient bien de la personne : ce lien donne accès à son compte.

## Mettre à jour

```bash
cd /srv/docker/Bouquinora
git pull
docker compose up -d --build
```

Le téléphone télécharge la nouvelle version à l'ouverture suivante et l'utilise une fois l'application complètement fermée puis rouverte. Les livres ne sont pas touchés.

Pour changer la structure des données, ajoutez une étape à la fin de `UPGRADES` dans `src/lib/db.ts` (téléphone) ou de `MIGRATIONS` dans `server/db.ts` (serveur), sans jamais modifier les étapes existantes. Une étape qui échoue est annulée en entier.

## Repères

- `server/` : comptes et livres (Node et SQLite). `src/lib/sync.ts` : synchronisation. Si deux appareils changent la même fiche, les changements sont réunis champ par champ.
- `src/lib` : logique sans interface. `src/pages` : écrans. `src/themes.css` : toutes les couleurs. `public/theme.js` : thème, clair ou sombre et décors, appliqués avant l'affichage. `src/ambiances.css` et `src/ui/Decor.tsx` : formes et dessins des ambiances ; ceux de Noël sont dans `src/ui/Noel.tsx`. `src/ui/scenes.ts`, `src/ui/scenes-simples.ts` et `src/scenes.css` : scènes animées des autres thèmes, jouées par `src/ui/motion.ts` avec les gestes de `src/ui/gestures.ts`. Le mouvement continu de chaque thème est en CSS, dans les mêmes feuilles ; `Ambient`, dans `src/ui/Signs.tsx`, en dessine une partie. `src/ui/sounds.ts` fabrique les sons de Noël ; seule la voix du père Noël est un fichier, « Santa Claus, Oh Oh Oh #4 » de BigSoundBank (CC0).
- `src/lib/reading.ts` : bilan et badges, calculés à partir des livres. Les paliers sont dans `LEVELS`. Seule la liste des badges déjà fêtés est gardée, sur chaque téléphone.
- `identite-visuelle/` : fichiers d'origine, à ne pas modifier.
- Informations sur les livres : catalogue de la BnF (Licence Ouverte), complété par Open Library. Google Books est écarté, car il demande une clé qui serait visible dans le navigateur.
- Sauvegarde : un fichier `.json` qui contient tout, photos comprises.
