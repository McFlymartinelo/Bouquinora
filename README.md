# Bouquinora

Bibliothèque personnelle installable sur Android (PWA). Les livres restent sur le téléphone : pas de compte, pas de serveur, aucune clé.

Pour la personne qui l'utilise : [GUIDE.md](GUIDE.md).

## Lancer

Il faut Node 24.

```powershell
npm install
```

```powershell
npm run dev
```

| Commande | Rôle |
| --- | --- |
| `npm run build` | vérifie les types et compile dans `dist/` |
| `npm run preview` | sert la version compilée, avec le mode hors connexion |
| `npm test` | tests de la logique (ISBN, doublons, recherche, sauvegarde, thèmes) |
| `npm run e2e` | parcours complets dans Chrome au format téléphone, après un `build` |

Pour essayer aussi les vrais catalogues : `$env:RESEAU=1; npm run e2e`.

## Publier

L'application est servie sur <https://bouquinora.martylab.fr> par un conteneur, derrière le tunnel `OCI_martylab`. La route du tunnel vise `http://bouquinora:3000`. Aucun port n'est ouvert et il n'y a pas de `.env`.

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
| La compilation s'arrête à `npm ci` | un téléchargement a échoué : relancer la même commande |
| `network apex-grid_default not found` | chercher le réseau de `cloudflared` : `docker ps --format '{{.Names}} {{.Networks}}'` |
| Erreur `502` | conteneur arrêté, ou absent du réseau de `cloudflared` |

**Ne changez plus l'adresse ensuite.** Les livres sont liés à elle : si elle change, il faut faire une sauvegarde avant, puis la restaurer à la nouvelle adresse.

Ne placez pas Cloudflare Access devant ce domaine : il gênerait l'installation et les mises à jour. Le site ne contient aucune donnée personnelle.

## Mettre à jour

```bash
cd /srv/docker/Bouquinora
git pull
docker compose up -d --build
```

Le téléphone télécharge la nouvelle version à l'ouverture suivante et l'utilise une fois l'application complètement fermée puis rouverte. Les livres ne sont pas touchés.

Pour changer la structure des données, ajoutez une étape à la fin de `UPGRADES` dans `src/lib/db.ts`, sans jamais modifier les étapes existantes. Une étape qui échoue est annulée en entier.

## Repères

- `src/lib` : logique sans interface. `src/pages` : écrans. `src/themes.css` : toutes les couleurs.
- `identite-visuelle/` : fichiers d'origine, à ne pas modifier.
- Informations sur les livres : catalogue de la BnF (Licence Ouverte), complété par Open Library. Google Books est écarté, car il demande une clé qui serait visible dans le navigateur.
- Sauvegarde : un fichier `.json` qui contient tout, photos comprises.
