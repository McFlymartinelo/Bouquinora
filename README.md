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

`dist/` est un site statique qui fonctionne sur tout hébergement **HTTPS**, même dans un sous-dossier. HTTPS est obligatoire pour la caméra et l'installation. Exemple avec Cloudflare Pages (compte gratuit) :

```powershell
npm run build
```

```powershell
npx wrangler pages deploy dist --project-name bouquinora --branch main
```

**Choisissez l'adresse une fois pour toutes.** Les livres sont liés à l'adresse du site : si elle change, il faut faire une sauvegarde avant, puis la restaurer à la nouvelle adresse.

## Mettre à jour

Relancez les deux commandes ci-dessus. Le téléphone télécharge la nouvelle version à l'ouverture suivante et l'utilise une fois l'application complètement fermée puis rouverte. Les livres ne sont pas touchés.

Pour changer la structure des données, ajoutez une étape à la fin de `UPGRADES` dans `src/lib/db.ts`, sans jamais modifier les étapes existantes. Une étape qui échoue est annulée en entier.

## Repères

- `src/lib` : logique sans interface. `src/pages` : écrans. `src/themes.css` : toutes les couleurs.
- `identite-visuelle/` : fichiers d'origine, à ne pas modifier.
- Informations sur les livres : catalogue de la BnF (Licence Ouverte), complété par Open Library. Google Books est écarté, car il demande une clé qui serait visible dans le navigateur.
- Sauvegarde : un fichier `.json` qui contient tout, photos comprises.
