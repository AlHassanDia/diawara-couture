# Boutique Diawara Couture : mode d'emploi

## Ce que contient le dossier

| Fichier | À quoi il sert |
|---|---|
| `index.html` | Page d'accueil |
| `boutique.html` | Tous les modèles, recherche et filtres |
| `categorie.html` | Une page par catégorie (ex. `categorie.html?c=tuniques-brodees`) |
| `produit.html` | Fiche d'un modèle (taille, quantité, panier, WhatsApp) |
| `panier.html` | Panier et envoi de la commande sur WhatsApp |
| `a-propos.html`, `contact.html`, `conditions.html` | Pages d'information |
| `config.js` | Numéro WhatsApp, Facebook, TikTok, adresse, tailles, paiements, identifiant du Google Sheet |
| `data/catalogue.js` | Catalogue de secours (les 157 modèles actuels) |
| `img/produits/` | Les photos des modèles |
| `Catalogue-Diawara-Couture.xlsx` | Le modèle du Google Sheet, à importer une seule fois |

Pour voir le site sur l'ordinateur, double-cliquez sur `index.html`.

## Brancher le Google Sheet (une seule fois, 10 minutes)

1. Ouvrez Google Drive, cliquez sur **Nouveau > Importer un fichier** et choisissez `Catalogue-Diawara-Couture.xlsx`.
2. Ouvrez-le, puis cliquez sur **Fichier > Enregistrer au format Google Sheets**.
3. Cliquez sur **Partager**. Dans « Accès général », choisissez **Tous les utilisateurs disposant du lien**, rôle **Lecteur**.
4. Copiez l'adresse du Sheet. Elle ressemble à `https://docs.google.com/spreadsheets/d/1AbCdEf.../edit`. Le code entre `/d/` et `/edit` est l'identifiant.
5. Ouvrez `config.js` avec un éditeur de texte et collez l'identifiant entre les guillemets de `googleSheetId: ""`.
6. Remettez le site en ligne une dernière fois. Ensuite, tout se modifie depuis le Sheet.

Ne renommez pas les onglets (Produits, Categories, Annonces, Livraison) ni les titres de colonnes.

## Mettre à jour la boutique depuis le téléphone

Installez l'application **Google Sheets** et ouvrez le catalogue. Les changements apparaissent sur le site en 1 à 5 minutes.

### Onglet Produits (une ligne = un modèle)

| Colonne | Quoi mettre |
|---|---|
| `id` | Un code unique, sans espace. Ex. `tunique-brodee-15` |
| `nom` | Le nom affiché. Ex. `Tunique brodée bleu nuit` |
| `categorie` | Le code de la catégorie, copié de l'onglet Categories (colonne `slug`) |
| `prix` | Laisser vide = prix de la catégorie. Sinon, le prix en chiffres : `30000` |
| `ancien_prix` | Pour une promo : l'ancien prix, qui sera barré |
| `photos` | Le lien de la photo. Pour plusieurs photos, séparez les liens par un espace |
| `description` | Facultatif |
| `couleurs` | Facultatif. Ex. `Bleu nuit, blanc, vert` |
| `nouveau` | `oui` pour l'afficher dans les Nouveautés |
| `disponible` | `non` pour l'afficher « Épuisé ». Pour retirer un modèle, supprimez la ligne |

### Onglet Categories

Une ligne par catégorie : `slug` (code sans espace ni accent), `nom`, `rubrique` (Hommes, Couples, Femmes, Enfants), `prix` (le prix de la catégorie, comme dans vos noms de dossiers), `photo`, `ordre` (1 = en premier).

Quand vous ajouterez une catégorie Femmes ou Enfants, la mention « bientôt » disparaîtra toute seule.

### Onglet Annonces

- `type` = `bandeau` : la phrase en haut de toutes les pages (une seule).
- `type` = `carte` : les encadrés sur la page d'accueil.
- `actif` = `non` pour cacher une annonce sans l'effacer.

### Onglet Livraison

Une ligne par zone avec son prix. Si le prix est vide, le client voit « à confirmer ». `0` = gratuit.

## Ajouter une photo

Le plus simple est **Google Drive** :

1. Mettez la photo dans un dossier Drive.
2. Appui long sur la photo > **Partager** > « Tous les utilisateurs disposant du lien ».
3. **Copier le lien** et collez-le dans la colonne `photos`. Le site transforme ce lien tout seul.

Pour plus de rapidité et une meilleure qualité, **Cloudinary** (gratuit) est encore mieux : on envoie la photo, on copie son lien, on le colle dans le Sheet.

Conseil photo : photo verticale, prise à la lumière du jour, au moins 1200 pixels de haut, fond simple.

## Les commandes

Le client choisit sa taille, ajoute au panier, remplit son nom, sa zone et son mode de paiement, puis appuie sur « Envoyer la commande sur WhatsApp ». WhatsApp s'ouvre sur le 07 58 09 39 13 avec ce message déjà écrit :

```
Bonjour Diawara Couture, voici ma commande :

1. Tunique homme n°7 (réf. tuniques-hommes-07)
   Taille XL x 2 = 50 000 FCFA

Livraison : Abobo (1 000 FCFA)
Total : 51 000 FCFA

Nom : Awa K.
Commune / quartier : Abobo Avocatier
Paiement : Wave
```

## Ce qui reste à compléter

- Quelques mots sur Diawara Aboubacar Siriki dans `a-propos.html` (encadré jaune).
- Conditions de retour : c'est une proposition, à valider (`conditions.html`).

Déjà intégré : livraison (Abobo et Anyama 1 000 F, Bingerville et Port-Bouët 2 000 F, autres communes d'Abidjan 1 500 F, autres villes 2 000 F), horaires, délai de 3 jours, acompte de 50 %, paiement en espèces à la livraison, création de l'atelier en 2008.

## Mise en ligne

Le site est statique : il s'héberge gratuitement sur GitHub Pages ou Cloudflare Pages. On le met en ligne une fois. Ensuite, le Google Sheet suffit et il n'y a plus de redéploiement à faire, sauf pour ajouter des photos dans `img/produits/` (préférez Drive ou Cloudinary).
