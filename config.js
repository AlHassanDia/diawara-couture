/* =========================================================
   RÉGLAGES DIAWARA COUTURE
   C'est le seul fichier à modifier à la main (une seule fois).
   Tout le reste (produits, prix, annonces, livraison) se
   change dans le Google Sheet, sans toucher au site.
   ========================================================= */
window.DC_CONFIG = {
  nom: "Diawara Couture",

  // Numéro WhatsApp qui reçoit les commandes (format international, sans + ni espaces)
  whatsapp: "2250758093913",

  facebook: "https://www.facebook.com/share/1AHcpJXdLz/",
  tiktok: "https://www.tiktok.com/@diawara.couture",

  mapsLien: "https://maps.app.goo.gl/VnBDw8tmiHX3K3kK8",
  adresse: "19 Rue la Bergerie, Abobo, Abidjan, Côte d'Ivoire",

  // Identifiant du Google Sheet (le long code dans l'adresse du Sheet,
  // entre /d/ et /edit). Laisser vide = le site utilise le catalogue
  // intégré (data/catalogue.js).
  googleSheetId: "1w0smuq__4Y9FhUCm3_NEi0I7N8hMpfudUKRYVGJEZEU",

  // Tailles proposées sur chaque fiche produit
  tailles: ["S", "M", "L", "XL", "XXL", "XXXL", "Sur mesure"],

  // Moyens de paiement affichés et proposés dans la commande
  paiements: ["Wave", "Orange Money", "MTN MoMo", "Espèces à la livraison"]
};
