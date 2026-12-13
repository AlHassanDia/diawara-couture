/* Diawara Couture — boutique (aucune dépendance) */
(function () {
  "use strict";
  var C = window.DC_CONFIG || {};
  var PAGE = document.body.getAttribute("data-page") || "";
  var CLE_PANIER = "dc-panier-v1";

  /* ---------- Outils ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function prix(n) { return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " FCFA"; }
  function num(v) { var n = parseInt(String(v || "").replace(/[^\d]/g, ""), 10); return isNaN(n) ? 0 : n; }
  function oui(v) { return /^(oui|o|yes|y|1|x|vrai|true)$/i.test(String(v || "").trim()); }
  function non(v) { return /^(non|n|no|0|faux|false|epuise|épuisé)$/i.test(String(v || "").trim()); }
  function param(n) { return new URLSearchParams(location.search).get(n) || ""; }
  function sansAccent(s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }

  /* Lien Google Drive de partage -> lien d'image direct */
  function photoUrl(u) {
    u = String(u || "").trim();
    var m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
    if (m) return "https://lh3.googleusercontent.com/d/" + m[1] + "=w1600";
    return u;
  }

  /* ---------- Lecture CSV (Google Sheet) ---------- */
  function csv(t) {
    var rows = [], row = [], f = "", q = false;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(f); f = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
      else f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    var head = (rows.shift() || []).map(function (h) { return sansAccent(h).trim().replace(/\s+/g, "_"); });
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim(); }); }).map(function (r) {
      var o = {}; head.forEach(function (h, k) { o[h] = (r[k] || "").trim(); }); return o;
    });
  }
  function onglet(nom) {
    var url = "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(C.googleSheetId) +
      "/gviz/tq?tqx=out:csv&headers=1&sheet=" + encodeURIComponent(nom);
    return fetch(url, { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(csv);
  }

  /* ---------- Chargement du catalogue ---------- */
  var DATA = null;
  function charger() {
    if (DATA) return Promise.resolve(DATA);
    var source;
    if (C.googleSheetId) {
      source = Promise.all(["Produits", "Categories", "Annonces", "Livraison"].map(function (n) {
        return onglet(n).catch(function () { return null; });
      })).then(function (t) {
        if (!t[0] || !t[0].length) throw new Error("Sheet vide");
        var secours = window.DC_CATALOGUE || {};
        return { produits: t[0], categories: t[1] || secours.categories || [], annonces: t[2] || [], livraison: t[3] || [] };
      }).catch(function (e) {
        console.warn("Google Sheet illisible, catalogue intégré utilisé :", e);
        return window.DC_CATALOGUE;
      });
    } else source = Promise.resolve(window.DC_CATALOGUE);
    return source.then(function (d) { DATA = normaliser(d || {}); return DATA; });
  }
  function normaliser(d) {
    var cats = (d.categories || []).map(function (c, i) {
      return { slug: String(c.slug || "").trim(), nom: c.nom || c.slug, rubrique: c.rubrique || "Hommes", prix: num(c.prix), photo: photoUrl(c.photo), ordre: num(c.ordre) || i + 1 };
    }).filter(function (c) { return c.slug; }).sort(function (a, b) { return a.ordre - b.ordre; });
    var parSlug = {}; cats.forEach(function (c) { parSlug[c.slug] = c; });
    var prods = (d.produits || []).map(function (p, i) {
      var cat = parSlug[String(p.categorie || "").trim()];
      var photos = String(p.photos || p.photo || "").split(/[\s,;|]+/).filter(Boolean).map(photoUrl);
      return {
        id: String(p.id || "p" + i).trim(), nom: p.nom || "Modèle " + (i + 1), categorie: cat ? cat.slug : "", cat: cat,
        prix: num(p.prix) || (cat ? cat.prix : 0), ancien: num(p.ancien_prix), photos: photos,
        description: p.description || "", couleurs: p.couleurs || "",
        nouveau: oui(p.nouveau), dispo: !non(p.disponible), rang: i
      };
    }).filter(function (p) { return p.photos.length && p.prix; });
    cats.forEach(function (c) {
      var ps = prods.filter(function (p) { return p.categorie === c.slug; });
      c.n = ps.length; if (!c.photo && ps[0]) c.photo = ps[0].photos[0];
      if (!c.prix && ps.length) c.prix = Math.min.apply(null, ps.map(function (p) { return p.prix; }));
    });
    var annonces = (d.annonces || []).filter(function (a) { return a.texte && !non(a.actif); });
    var livraison = (d.livraison || []).filter(function (z) { return z.zone; }).map(function (z) { return { zone: z.zone, prix: String(z.prix || "").trim() === "" ? null : num(z.prix), delai: z.delai || "" }; });
    return { produits: prods, categories: cats, parSlug: parSlug, annonces: annonces, livraison: livraison };
  }
  function produit(id) { return DATA.produits.filter(function (p) { return p.id === id; })[0]; }

  /* ---------- Panier ---------- */
  function lirePanier() { try { return JSON.parse(localStorage.getItem(CLE_PANIER)) || []; } catch (e) { return []; } }
  function ecrirePanier(l) { try { localStorage.setItem(CLE_PANIER, JSON.stringify(l)); } catch (e) {} majPastilles(); }
  function ajouter(id, taille, qte) {
    var l = lirePanier(), x = l.filter(function (i) { return i.id === id && i.taille === taille; })[0];
    if (x) x.qte = Math.min(20, x.qte + qte); else l.push({ id: id, taille: taille, qte: qte });
    ecrirePanier(l);
  }
  function nbArticles() { return lirePanier().reduce(function (s, i) { return s + i.qte; }, 0); }
  function majPastilles() { var n = nbArticles(); $$(".pastille").forEach(function (b) { b.textContent = n; b.setAttribute("data-vide", n ? "0" : "1"); }); }

  /* ---------- Icônes ---------- */
  var ICO = {
    accueil: '<path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    cats: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    panier: '<path d="M2 3h2.6l2.6 11.3a1.2 1.2 0 0 0 1.2.9h9.3a1.2 1.2 0 0 0 1.2-.9L21 7H5.4"/><circle cx="9.5" cy="19.5" r="1.6"/><circle cx="17.5" cy="19.5" r="1.6"/>',
    boutique: '<path d="M3.5 9.5 5 4h14l1.5 5.5a2.6 2.6 0 0 1-5 .8 2.6 2.6 0 0 1-5 0 2.6 2.6 0 0 1-5-.8"/><path d="M5 11v9h14v-9"/><path d="M10 20v-5h4v5"/>',
    lieu: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    horloge: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    wa: '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2z"/>',
    camion: '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
    metre: '<path d="M3 15 15 3l6 6L9 21z"/><path d="M7 11l2 2M10 8l2 2M13 5l2 2"/>',
    carte: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
    echange: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    loupe: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    tel: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'
  };
  var MARQUES = {
    facebook: '<path d="M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.4V21z"/>',
    tiktok: '<path d="M16.2 3c.3 2.2 1.7 3.7 3.8 4v3.1c-1.4 0-2.8-.4-3.9-1.2v6.3a5.9 5.9 0 1 1-5.9-5.9h.6v3.2h-.6a2.7 2.7 0 1 0 2.7 2.7V3z"/>'
  };
  function marque(n) { return '<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' + MARQUES[n] + "</svg>"; }
  function ico(n, cls) { return '<svg class="' + (cls || "ico") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICO[n] + "</svg>"; }
  function ouvrir(url) { var a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); }
  function waLien(texte) { return "https://wa.me/" + C.whatsapp + (texte ? "?text=" + encodeURIComponent(texte) : ""); }

  /* ---------- En-tête, barre du bas, pied ---------- */
  function cadre() {
    var cur = function (p) { return PAGE === p ? ' aria-current="page"' : ""; };
    var annonce = (DATA.annonces.filter(function (a) { return /bandeau/i.test(a.type || ""); })[0]);
    var h = "";
    if (annonce) h += '<div class="annonce">' + (annonce.lien ? '<a href="' + esc(annonce.lien) + '">' + esc(annonce.texte) + "</a>" : esc(annonce.texte)) + "</div>";
    h += '<header class="entete"><div class="wrap">' +
      '<a class="marque" href="index.html"><img src="img/logo.jpg" alt="" width="44" height="44"><span>Diawara Couture<small>Atelier de couture, Abobo</small></span></a>' +
      '<a class="entete-mobile-panier" href="panier.html" aria-label="Panier">' + ico("panier") + '<span class="pastille" data-vide="1">0</span></a>' +
      '<form class="recherche" action="boutique.html" role="search"><label class="sr-only" for="q">Rechercher un modèle</label>' +
      '<input id="q" name="q" type="search" placeholder="Tunique, chemise pagne, pantalon…" value="' + esc(param("q")) + '" autocomplete="off">' +
      '<button type="submit" aria-label="Rechercher">' + ico("loupe") + "</button></form>" +
      '<nav class="entete-liens" aria-label="Menu principal"><a href="boutique.html"' + cur("boutique") + ">" + ico("boutique") + 'Boutique</a><a href="a-propos.html"' + cur("apropos") + ">" + ico("info") + 'À propos</a><a href="contact.html"' + cur("contact") + ">" + ico("tel") + "Contact</a>" +
      '<a class="btn-panier" href="panier.html"' + cur("panier") + ">" + ico("panier") + 'Panier <span class="pastille" data-vide="1">0</span></a></nav>' +
      "</div></header>";
    var haut = document.createElement("div"); haut.innerHTML = h;
    document.body.insertBefore(haut, document.body.firstChild);

    var bas = document.createElement("nav");
    bas.className = "barre-bas"; bas.setAttribute("aria-label", "Navigation");
    bas.innerHTML = '<a href="index.html"' + cur("accueil") + ">" + ico("accueil") + "Accueil</a>" +
      '<a href="boutique.html"' + (PAGE === "boutique" || PAGE === "categorie" ? ' aria-current="page"' : "") + ">" + ico("boutique") + "Boutique</a>" +
      '<a href="panier.html"' + cur("panier") + ">" + ico("panier") + 'Panier<span class="pastille" data-vide="1">0</span></a>' +
      '<a href="a-propos.html"' + cur("apropos") + ">" + ico("info") + "À propos</a>" +
      '<a class="wa" href="' + waLien("Bonjour Diawara Couture, ") + '" target="_blank" rel="noopener">' + ico("wa") + "WhatsApp</a>";
    document.body.appendChild(bas);

    var catsLiens = DATA.categories.map(function (c) { return '<li><a href="categorie.html?c=' + encodeURIComponent(c.slug) + '">' + esc(c.nom) + "</a></li>"; }).join("");
    var pied = document.createElement("footer"); pied.className = "pied";
    pied.innerHTML = '<div class="wrap"><div><div class="marque-pied"><img class="logo-pied" src="img/logo.jpg" alt=""><span>Diawara Couture</span></div>' +
      "<p>Tenues cousues par notre atelier d'Abobo. Commande simple sur WhatsApp.</p><p class=\"adresse-pied\"><a href=\"" + esc(C.mapsLien || ("https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(C.adresse))) + "\" target=\"_blank\" rel=\"noopener\" title=\"Voir sur Google Maps\">" + ico("lieu") + "<span>" + esc(C.adresse) + "</span></a></p></div>" +
      '<div><h2>Catégories</h2><ul>' + catsLiens + "</ul></div>" +
      '<div><h2>La boutique</h2><ul class="liens-ico"><li><a href="boutique.html">' + ico("cats") + 'Tous les modèles</a></li><li><a href="a-propos.html">' + ico("info") + 'À propos</a></li><li><a href="conditions.html">' + ico("camion") + 'Livraison, paiement et retours</a></li><li><a href="contact.html">' + ico("tel") + "Contact</a></li></ul></div>" +
      '<div><h2>Nous suivre</h2><ul class="liens-ico"><li><a href="' + esc(waLien()) + '" target="_blank" rel="noopener">' + ico("wa") + 'WhatsApp</a></li><li><a href="' + esc(C.facebook) + '" target="_blank" rel="noopener">' + marque("facebook") + 'Facebook</a></li><li><a href="' + esc(C.tiktok) + '" target="_blank" rel="noopener">' + marque("tiktok") + "TikTok</a></li></ul></div></div>" +
      '<div class="bas-pied">© ' + new Date().getFullYear() + " Diawara Couture, Abidjan</div>";
    document.body.appendChild(pied);

    var t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite"); t.id = "toast";
    document.body.appendChild(t);
    majPastilles();
  }
  var toastTimer;
  function toast(html) { var t = $("#toast"); t.innerHTML = html; t.classList.add("visible"); clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove("visible"); }, 3500); }

  /* ---------- Morceaux réutilisables ---------- */
  function carte(p) {
    return '<a class="carte' + (p.dispo ? "" : " epuisee") + '" href="produit.html?id=' + encodeURIComponent(p.id) + '">' +
      (p.dispo ? (p.nouveau ? '<span class="badge">Nouveau</span>' : "") : '<span class="badge badge-epuise">Épuisé</span>') +
      '<div class="photo"><img src="' + esc(p.photos[0]) + '" alt="' + esc(p.nom) + '" loading="lazy" decoding="async"></div>' +
      '<div class="infos"><p class="nom">' + esc(p.nom) + '</p><span class="prix">' + prix(p.prix) + (p.ancien > p.prix ? "<s>" + prix(p.ancien) + "</s>" : "") + "</span></div></a>";
  }
  var RUBRIQUES_A_VENIR = ["Femmes", "Enfants"];
  function ronds(actif) {
    var h = DATA.categories.map(function (c) {
      return '<a class="rond" href="categorie.html?c=' + encodeURIComponent(c.slug) + '"' + (actif === c.slug ? ' aria-current="page"' : "") + '><div class="cercle"><img src="' + esc(c.photo) + '" alt="" loading="lazy"></div><span>' + esc(c.nom) + "</span></a>";
    }).join("");
    var presentes = DATA.categories.map(function (c) { return c.rubrique; });
    RUBRIQUES_A_VENIR.filter(function (r) { return presentes.indexOf(r) < 0; }).forEach(function (r) {
      h += '<a class="rond" href="boutique.html?r=' + encodeURIComponent(r) + '"><div class="cercle"><div class="bientot">' + r[0] + "</div></div><span>" + r + " (bientôt)</span></a>";
    });
    return '<nav class="ronds" aria-label="Catégories">' + h + "</nav>";
  }
  function trier(liste, mode) {
    var l = liste.slice();
    if (mode === "prix-asc") l.sort(function (a, b) { return a.prix - b.prix || a.rang - b.rang; });
    else if (mode === "prix-desc") l.sort(function (a, b) { return b.prix - a.prix || a.rang - b.rang; });
    else if (mode === "nouveautes") l.sort(function (a, b) { return (b.nouveau - a.nouveau) || a.rang - b.rang; });
    return l;
  }

  /* ---------- Page : accueil ---------- */
  function pageAccueil() {
    var m = $("#contenu"), P = DATA.produits;
    var choix = function (slug, i) { var ps = P.filter(function (p) { return p.categorie === slug; }); return ps[i] || ps[0] || P[0]; };
    var h1 = choix("tuniques-brodees", 3), h2 = choix("tuniques-hommes", 12), h3 = choix("tuniques-couples", 8);
    var nouveautes = P.filter(function (p) { return p.nouveau && p.dispo; }).slice(0, 10);
    var cartes = DATA.annonces.filter(function (a) { return !/bandeau/i.test(a.type || ""); });
    var h = '<section class="heros"><div class="wrap"><div>' +
      "<h1>Tuniques, chemises et ensembles cousus à Abobo</h1>" +
      "<p>Choisissez un modèle, indiquez votre taille ou vos mesures, et validez la commande sur WhatsApp. Notre atelier s'occupe du reste.</p>" +
      '<div class="actions"><a class="btn btn-or" href="boutique.html">Voir tous les modèles</a><a class="btn btn-clair" href="categorie.html?c=tuniques-couples">Tenues couples</a></div>' +
      '<div class="sous"><span>Du S au XXXL, ou sur mesure</span><span>Paiement Wave, Orange Money, MTN MoMo</span></div></div>' +
      '<div class="heros-photos">' + [h1, h2, h3].filter(Boolean).map(function (p, i) { return '<a href="produit.html?id=' + encodeURIComponent(p.id) + '"><img src="' + esc(p.photos[0]) + '" alt="' + esc(p.nom) + '"' + (i ? ' loading="lazy"' : ' fetchpriority="high"') + "></a>"; }).join("") + "</div></div></section>";
    h += '<div class="section-blanche">' + ronds() + "</div>";
    if (nouveautes.length) h += '<section class="section"><div class="wrap"><div class="titre-section"><h2>Nouveautés</h2><a href="boutique.html?tri=nouveautes">Tout voir</a></div><div class="rangee">' + nouveautes.map(carte).join("") + "</div></div></section>";
    if (cartes.length) h += '<section class="section" style="padding-top:0"><div class="wrap"><h2 class="sr-only">Annonces</h2><div class="annonces">' + cartes.map(function (a) {
      var m2 = /c=([\w-]+)/.exec(a.lien || ""), c = m2 && DATA.parSlug[m2[1]];
      var img = a.photo ? photoUrl(a.photo) : (c ? c.photo : "");
      return '<a class="carte-annonce" href="' + esc(a.lien || "boutique.html") + '">' + (img ? '<img src="' + esc(img) + '" alt="" loading="lazy">' : "<span></span>") + "<div><strong>" + esc(a.texte) + "</strong><span>Découvrir</span></div></a>";
    }).join("") + "</div></div></section>";
    DATA.categories.forEach(function (c, i) {
      var ps = P.filter(function (p) { return p.categorie === c.slug; }).slice(0, 10);
      if (!ps.length) return;
      h += '<section class="section' + (i % 2 ? "" : " section-blanche") + '"><div class="wrap"><div class="titre-section"><div><h2>' + esc(c.nom) + "</h2><p>À partir de " + prix(c.prix) + '</p></div><a href="categorie.html?c=' + encodeURIComponent(c.slug) + '">Voir les ' + c.n + " modèles</a></div>" +
        '<div class="rangee">' + ps.map(carte).join("") + "</div></div></section>";
    });
    h += '<section class="section section-blanche"><div class="wrap"><h2 class="sr-only">Pourquoi commander chez nous</h2><div class="atouts">' +
      '<div class="atout">' + ico("metre") + "<div><strong>Toutes les tailles</strong><span>Du S au XXXL, ou sur vos mesures</span></div></div>" +
      '<div class="atout">' + ico("wa") + "<div><strong>Commande sur WhatsApp</strong><span>Un conseiller confirme chaque commande</span></div></div>" +
      '<div class="atout">' + ico("carte") + "<div><strong>Paiement mobile</strong><span>" + esc(C.paiements.join(", ")) + "</span></div></div>" +
      '<div class="atout">' + ico("camion") + '<div><strong>Livraison dès 1 000 FCFA</strong><span>Prête en 3 jours. <a href="conditions.html">Zones et tarifs</a></span></div></div>' +
      "</div></div></section>";
    m.innerHTML = h;
  }

  /* ---------- Liste filtrable (boutique et catégorie) ---------- */
  function liste(base, opts) {
    var zone = $("#liste"), etat = { tri: param("tri") || "", nouv: false, cat: opts.cat || "", q: opts.q || "", n: 24 };
    function calc() {
      var l = base;
      if (etat.cat) l = l.filter(function (p) { return p.categorie === etat.cat; });
      if (etat.q) {
        var mots = sansAccent(etat.q).split(/\s+/).filter(Boolean);
        l = l.filter(function (p) { var t = sansAccent(p.nom + " " + (p.cat ? p.cat.nom + " " + p.cat.rubrique : "") + " " + p.description + " " + p.couleurs); return mots.every(function (m) { return t.indexOf(m.replace(/s$/, "")) >= 0; }); });
      }
      if (etat.nouv) l = l.filter(function (p) { return p.nouveau; });
      return trier(l, etat.tri);
    }
    function rendu() {
      var l = calc();
      $("#compte").textContent = l.length + (l.length > 1 ? " modèles" : " modèle");
      if (!l.length) {
        zone.innerHTML = '<div class="vide"><h2>' + (opts.videTitre || "Aucun modèle trouvé") + "</h2><p>" + (opts.videTexte || "Essayez un autre mot, ou demandez directement le modèle qui vous intéresse sur WhatsApp.") + '</p><p><a class="btn btn-wa" target="_blank" rel="noopener" href="' + esc(waLien("Bonjour Diawara Couture, je cherche " + (etat.q || opts.rubrique || "un modèle") + ".")) + '">' + ico("wa") + "Demander sur WhatsApp</a></p></div>";
        return;
      }
      zone.innerHTML = '<div class="grille grille-large">' + l.slice(0, etat.n).map(carte).join("") + "</div>" +
        (l.length > etat.n ? '<div class="plus"><button class="btn btn-contour" id="voir-plus" type="button">Voir plus de modèles (' + (l.length - etat.n) + ")</button></div>" : "");
      var vp = $("#voir-plus"); if (vp) vp.onclick = function () { etat.n += 24; rendu(); };
    }
    var f = $("#filtres");
    var puces = opts.puces ? '<div class="puces" role="group" aria-label="Filtrer par catégorie"><button type="button" class="puce" data-cat="" aria-pressed="' + (!etat.cat) + '">Tout</button>' +
      DATA.categories.map(function (c) { return '<button type="button" class="puce" data-cat="' + esc(c.slug) + '" aria-pressed="' + (etat.cat === c.slug) + '">' + esc(c.nom) + "</button>"; }).join("") + "</div>" : "";
    f.innerHTML = puces + '<label class="sr-only" for="tri">Trier</label><select id="tri"><option value="">Trier : pertinence</option><option value="prix-asc">Prix croissant</option><option value="prix-desc">Prix décroissant</option><option value="nouveautes">Nouveautés d\'abord</option></select>' +
      '<label class="case"><input type="checkbox" id="nouv"> Nouveautés seulement</label><span class="compte" id="compte" aria-live="polite"></span>';
    $("#tri").value = etat.tri;
    $("#tri").onchange = function () { etat.tri = this.value; etat.n = 24; rendu(); };
    $("#nouv").onchange = function () { etat.nouv = this.checked; etat.n = 24; rendu(); };
    $$(".puce", f).forEach(function (b) {
      b.onclick = function () { etat.cat = b.getAttribute("data-cat"); etat.n = 24; $$(".puce", f).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); rendu(); };
    });
    rendu();
  }

  function pageBoutique() {
    var q = param("q"), r = param("r"), base = DATA.produits, titre = "Tous les modèles", sous = "Choisissez une catégorie ou cherchez un modèle.";
    if (r) { base = base.filter(function (p) { return p.cat && p.cat.rubrique === r; }); titre = r; sous = ""; }
    if (q) { titre = "Résultats pour « " + q + " »"; sous = ""; }
    document.title = titre + " | Diawara Couture";
    $("#contenu").innerHTML = '<div class="tete-page"><div class="wrap"><div class="fil"><a href="index.html">Accueil</a> / Boutique</div><h1>' + esc(titre) + "</h1>" + (sous ? "<p>" + sous + "</p>" : "") + "</div></div>" +
      '<div class="section-blanche">' + ronds() + '</div><div class="wrap"><div class="filtres" id="filtres"></div><div id="liste"></div></div>';
    liste(base, { q: q, puces: !r, rubrique: r, videTitre: r ? "Les modèles " + r.toLowerCase() + " arrivent bientôt" : null, videTexte: r ? "Notre atelier coud aussi pour " + r.toLowerCase() + ". Envoyez-nous le modèle souhaité sur WhatsApp, nous vous faisons un prix." : null });
  }

  function pageCategorie() {
    var c = DATA.parSlug[param("c")];
    if (!c) { location.replace("boutique.html"); return; }
    document.title = c.nom + " | Diawara Couture";
    $("#contenu").innerHTML = '<div class="tete-page"><div class="wrap"><div class="fil"><a href="index.html">Accueil</a> / <a href="boutique.html">Boutique</a> / ' + esc(c.nom) + "</div>" +
      '<div class="tete-cat"><img src="' + esc(c.photo) + '" alt=""><div><h1>' + esc(c.nom) + "</h1><p>" + esc(c.rubrique) + ", " + c.n + ' modèles, toutes tailles ou sur mesure</p></div></div><span class="prix-cat">' + prix(c.prix) + " le modèle</span></div></div>" +
      '<div class="section-blanche">' + ronds(c.slug) + '</div><div class="wrap"><div class="filtres" id="filtres"></div><div id="liste"></div></div>';
    liste(DATA.produits, { cat: c.slug });
  }

  /* ---------- Page : fiche produit ---------- */
  function pageProduit() {
    var p = produit(param("id"));
    if (!p) { $("#contenu").innerHTML = '<div class="wrap"><div class="vide" style="margin-top:24px"><h2>Ce modèle n\'est plus en ligne</h2><p>Il a peut-être été retiré du catalogue.</p><a class="btn btn-principal" href="boutique.html">Voir les autres modèles</a></div></div>'; return; }
    document.title = p.nom + " | Diawara Couture";
    var c = p.cat, tailles = C.tailles || ["S", "M", "L", "XL", "XXL", "XXXL"];
    var desc = p.description || "Modèle confectionné par l'atelier Diawara Couture à Abobo. Disponible dans toutes les tailles, du S au XXXL, ou sur mesure.";
    var couleurs = p.couleurs || "Comme sur la photo. Une autre couleur de tissu est possible sur demande.";
    var h = '<div class="wrap"><div class="fil" style="margin-top:14px"><a href="index.html">Accueil</a> / ' + (c ? '<a href="categorie.html?c=' + encodeURIComponent(c.slug) + '">' + esc(c.nom) + "</a> / " : "") + esc(p.nom) + "</div>" +
      '<div class="fiche"><div class="galerie"><div class="principale"><img id="photo-principale" src="' + esc(p.photos[0]) + '" alt="' + esc(p.nom) + '"></div>' +
      (p.photos.length > 1 ? '<div class="vignettes">' + p.photos.map(function (u, i) { return '<button type="button" aria-pressed="' + (i === 0) + '" data-src="' + esc(u) + '" aria-label="Photo ' + (i + 1) + '"><img src="' + esc(u) + '" alt=""></button>'; }).join("") + "</div>" : "") + "</div>" +
      '<div class="fiche-infos"><h1>' + esc(p.nom) + '</h1><span class="prix">' + prix(p.prix) + (p.ancien > p.prix ? "<s>" + prix(p.ancien) + "</s>" : "") + "</span>" +
      '<span class="dispo' + (p.dispo ? "" : " non") + '">' + (p.dispo ? "Disponible" : "Épuisé pour le moment") + "</span>" +
      '<form id="form-ajout" novalidate><div class="bloc"><h2 aria-hidden="true">Taille</h2><fieldset class="tailles"><legend class="sr-only">Taille</legend>' +
      tailles.map(function (t) { return '<label><input type="radio" name="taille" value="' + esc(t) + '"><span>' + esc(t) + "</span></label>"; }).join("") +
      '</fieldset><p class="erreur" id="err-taille" hidden>Choisissez une taille pour continuer.</p><p class="note-mesure" id="note-mesure" hidden>Après la commande, envoyez vos mesures (tour de poitrine, épaules, longueur, tour de taille, longueur de pantalon) sur WhatsApp.</p></div>' +
      '<div class="bloc"><h2>Quantité</h2><div class="quantite"><button type="button" id="moins" aria-label="Retirer un">−</button><output id="qte" aria-live="polite">1</output><button type="button" id="plus" aria-label="Ajouter un">+</button></div></div>' +
      '<div class="actions-fiche"><button class="btn btn-principal btn-large" type="submit" id="ajouter"' + (p.dispo ? "" : " disabled") + ">" + ico("panier") + "Ajouter au panier</button>" +
      '<button class="btn btn-wa btn-large" type="button" id="direct"' + (p.dispo ? "" : " disabled") + ">" + ico("wa") + "Commander sur WhatsApp</button></div></form>" +
      '<div class="bloc" style="margin-top:16px"><h2>Description</h2><p class="description">' + esc(desc) + "</p><h2>Couleur</h2><p class=\"description\">" + esc(couleurs) + "</p>" +
      '<p class="description" style="font-size:.9rem">Référence : ' + esc(p.id) + '. <a href="conditions.html">Livraison, paiement et retours</a></p></div></div></div>';
    var sim = DATA.produits.filter(function (x) { return x.categorie === p.categorie && x.id !== p.id; }).slice(0, 10);
    if (sim.length) h += '<section class="section" style="padding-top:0"><div class="titre-section"><h2>Dans la même catégorie</h2>' + (c ? '<a href="categorie.html?c=' + encodeURIComponent(c.slug) + '">Tout voir</a>' : "") + '</div><div class="rangee">' + sim.map(carte).join("") + "</div></section>";
    h += "</div>";
    $("#contenu").innerHTML = h;

    var qte = 1, out = $("#qte");
    $("#moins").onclick = function () { qte = Math.max(1, qte - 1); out.textContent = qte; };
    $("#plus").onclick = function () { qte = Math.min(20, qte + 1); out.textContent = qte; };
    $$('input[name="taille"]').forEach(function (r) { r.onchange = function () { $("#err-taille").hidden = true; $("#note-mesure").hidden = !/mesure/i.test(r.value); }; });
    $$(".vignettes button").forEach(function (b) { b.onclick = function () { $("#photo-principale").src = b.getAttribute("data-src"); $$(".vignettes button").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); }); }; });
    function taille() { var t = $('input[name="taille"]:checked'); if (!t) { $("#err-taille").hidden = false; $(".tailles input").focus(); return null; } return t.value; }
    $("#form-ajout").onsubmit = function (e) {
      e.preventDefault(); var t = taille(); if (!t) return;
      ajouter(p.id, t, qte);
      toast("Ajouté au panier (" + esc(t) + ') <a href="panier.html">Voir le panier</a>');
    };
    $("#direct").onclick = function () {
      var t = taille(); if (!t) return;
      var msg = "Bonjour Diawara Couture, je souhaite commander :\n\n• " + p.nom + " (réf. " + p.id + ")\n   Taille : " + t + ", quantité : " + qte + "\n   " + prix(p.prix * qte) +
        (location.protocol.indexOf("http") === 0 ? "\n   " + location.href : "") + (/mesure/i.test(t) ? "\n\nJe vous envoie mes mesures." : "") + "\n\nMerci de me confirmer la disponibilité et les frais de livraison.";
      ouvrir(waLien(msg));
    };
  }

  /* ---------- Page : panier ---------- */
  function pagePanier() {
    var m = $("#contenu");
    function rendu() {
      var l = lirePanier().filter(function (i) { return produit(i.id); });
      if (!l.length) {
        m.innerHTML = '<div class="wrap"><div class="vide" style="margin:24px 0"><h1 style="font-size:1.8rem;margin-bottom:8px">Votre panier est vide</h1><p>Ajoutez un ou plusieurs modèles, puis envoyez la commande sur WhatsApp en un clic.</p><a class="btn btn-principal" href="boutique.html">Choisir un modèle</a></div></div>';
        return;
      }
      var sous = l.reduce(function (s, i) { return s + produit(i.id).prix * i.qte; }, 0);
      var zones = DATA.livraison;
      var saved = JSON.parse(sessionStorage.getItem("dc-client") || "{}");
      m.innerHTML = '<div class="wrap"><div class="fil" style="margin-top:14px"><a href="index.html">Accueil</a> / Panier</div><h1 style="font-size:2rem;margin-top:6px">Mon panier</h1><div class="panier"><div class="lignes">' +
        l.map(function (i, k) {
          var p = produit(i.id);
          return '<div class="ligne"><img src="' + esc(p.photos[0]) + '" alt=""><div><a class="nom" href="produit.html?id=' + encodeURIComponent(p.id) + '">' + esc(p.nom) + '</a><div class="meta">Taille ' + esc(i.taille) + ", " + prix(p.prix) + " l'unité</div>" +
            '<div class="bas"><div class="quantite"><button type="button" data-k="' + k + '" data-d="-1" aria-label="Retirer un">−</button><span>' + i.qte + '</span><button type="button" data-k="' + k + '" data-d="1" aria-label="Ajouter un">+</button></div><span class="prix">' + prix(p.prix * i.qte) + '</span></div><button type="button" class="retirer" data-x="' + k + '">Retirer</button></div></div>';
        }).join("") + "</div>" +
        '<form class="recap" id="commande" novalidate><h2>Récapitulatif</h2><div class="total"><span>Sous-total (' + nbArticles() + " article" + (nbArticles() > 1 ? "s" : "") + ")</span><span>" + prix(sous) + "</span></div>" +
        '<div class="total"><span>Livraison</span><span id="liv-prix">Selon la zone</span></div><div class="total grand"><span>Total</span><span id="total">' + prix(sous) + "</span></div>" +
        '<div class="champ"><label for="nom">Votre nom</label><input id="nom" name="nom" autocomplete="name" required value="' + esc(saved.nom || "") + '"></div>' +
        (zones.length ? '<div class="champ"><label for="zone">Zone de livraison</label><select id="zone" name="zone" required><option value="">Choisir une zone</option>' + zones.map(function (z, k) { return '<option value="' + k + '"' + (String(saved.zone) === String(k) ? " selected" : "") + ">" + esc(z.zone) + (z.prix != null ? " (" + (z.prix ? prix(z.prix) : "gratuit") + ")" : "") + "</option>"; }).join("") + "</select></div>" : "") +
        '<div class="champ"><label for="quartier">Commune et quartier</label><input id="quartier" name="quartier" autocomplete="address-level2" placeholder="Ex. Abobo Avocatier, près de la pharmacie" value="' + esc(saved.quartier || "") + '"></div>' +
        '<div class="champ"><span style="font-weight:600;font-size:.92rem" id="lbl-pay">Paiement souhaité</span><div class="paiements" role="radiogroup" aria-labelledby="lbl-pay">' + C.paiements.map(function (x, k) { return '<label><input type="radio" name="paiement" value="' + esc(x) + '"' + ((saved.paiement ? saved.paiement === x : k === 0) ? " checked" : "") + "><span>" + esc(x) + "</span></label>"; }).join("") + "</div></div>" +
        '<div class="champ"><label for="note">Précision (facultatif)</label><textarea id="note" name="note" rows="2" placeholder="Couleur souhaitée, date de cérémonie, mesures…">' + esc(saved.note || "") + "</textarea></div>" +
        '<p class="erreur" id="err-cmd" hidden></p><button class="btn btn-wa btn-large" type="submit">' + ico("wa") + "Envoyer la commande sur WhatsApp</button>" +
        '<ol class="etapes"><li>WhatsApp s\'ouvre avec votre commande déjà écrite.</li><li>Envoyez le message tel quel.</li><li>Nous confirmons la disponibilité, la livraison et le paiement.</li></ol></form></div></div>';

      $$(".quantite button", m).forEach(function (b) { b.onclick = function () { var L = lirePanier(), it = L[+b.getAttribute("data-k")]; it.qte = Math.max(1, Math.min(20, it.qte + (+b.getAttribute("data-d")))); ecrirePanier(L); rendu(); }; });
      $$(".retirer", m).forEach(function (b) { b.onclick = function () { var L = lirePanier(); L.splice(+b.getAttribute("data-x"), 1); ecrirePanier(L); rendu(); }; });
      function majLiv() {
        var s = $("#zone"), z = s && s.value !== "" && s.value !== "retrait" ? zones[+s.value] : null, t = sous;
        $("#liv-prix").textContent = !s || s.value === "" ? "Selon la zone" : s.value === "retrait" ? "Gratuit" : z.prix == null ? "À confirmer" : z.prix ? prix(z.prix) : "Gratuit";
        if (z && z.prix) t += z.prix; $("#total").textContent = prix(t) + (z && z.prix == null ? " + livraison" : "");
      }
      if ($("#zone")) { $("#zone").onchange = majLiv; majLiv(); }
      $("#commande").onsubmit = function (e) {
        e.preventDefault();
        var f = e.target, err = $("#err-cmd"), nom = f.nom.value.trim(), s = $("#zone");
        if (!nom) { err.textContent = "Indiquez votre nom pour que nous puissions vous répondre."; err.hidden = false; f.nom.focus(); return; }
        if (s && s.value === "") { err.textContent = "Choisissez une zone de livraison."; err.hidden = false; s.focus(); return; }
        err.hidden = true;
        var pay = (f.querySelector('input[name="paiement"]:checked') || {}).value || "";
        sessionStorage.setItem("dc-client", JSON.stringify({ nom: nom, zone: s ? s.value : "", quartier: f.quartier.value, paiement: pay, note: f.note.value }));
        var L = lirePanier().filter(function (i) { return produit(i.id); }), total = 0;
        var lignes = L.map(function (i, k) { var p = produit(i.id); total += p.prix * i.qte; return (k + 1) + ". " + p.nom + " (réf. " + p.id + ")\n   Taille " + i.taille + " x " + i.qte + " = " + prix(p.prix * i.qte); }).join("\n");
        var z = s && s.value !== "" && s.value !== "retrait" ? zones[+s.value] : null, livTxt = !s ? "à préciser" : s.value === "retrait" ? "Retrait à l'atelier" : z.zone + (z.prix == null ? " (frais à confirmer)" : " (" + (z.prix ? prix(z.prix) : "gratuit") + ")");
        if (z && z.prix) total += z.prix;
        var msg = "Bonjour Diawara Couture, voici ma commande :\n\n" + lignes + "\n\nLivraison : " + livTxt + "\nTotal : " + prix(total) + (z && z.prix == null ? " + livraison" : "") +
          "\n\nNom : " + nom + (f.quartier.value.trim() ? "\nCommune / quartier : " + f.quartier.value.trim() : "") + (pay ? "\nPaiement : " + pay : "") + (f.note.value.trim() ? "\nPrécision : " + f.note.value.trim() : "") +
          (L.some(function (i) { return /mesure/i.test(i.taille); }) ? "\n\nJe vous envoie mes mesures pour le sur mesure." : "") + "\n\nMerci de me confirmer la commande.";
        ouvrir(waLien(msg));
      };
    }
    rendu();
  }

  /* ---------- Pages de texte : remplir les liens ---------- */
  function pageTexte() {
    $$("[data-ico]").forEach(function (e) { var n = e.getAttribute("data-ico"); e.innerHTML = MARQUES[n] ? marque(n) : ico(n); });
    $$("[data-wa]").forEach(function (a) { a.href = waLien(a.getAttribute("data-wa")); a.target = "_blank"; a.rel = "noopener"; });
    $$("[data-fb]").forEach(function (a) { a.href = C.facebook; });
    $$("[data-tt]").forEach(function (a) { a.href = C.tiktok; });
    $$("[data-adresse]").forEach(function (a) { a.textContent = C.adresse; });
    $$("[data-paiements]").forEach(function (a) { a.textContent = C.paiements.join(", "); });
    var zl = $("#zones-livraison");
    if (zl) zl.innerHTML = DATA.livraison.map(function (z) { return "<li><strong>" + esc(z.zone) + "</strong> : " + (z.prix == null ? '<span class="a-confirmer">tarif à confirmer</span>' : z.prix ? prix(z.prix) : "gratuit") + (z.delai ? ", " + esc(z.delai) : "") + "</li>"; }).join("");
    var cl = $("#liste-categories");
    if (cl) cl.innerHTML = DATA.categories.map(function (c) { return '<li><a href="categorie.html?c=' + encodeURIComponent(c.slug) + '">' + esc(c.nom) + "</a> : " + prix(c.prix) + "</li>"; }).join("");
  }

  /* ---------- Démarrage ---------- */
  var main = $("#contenu");
  if (main && !main.innerHTML.trim()) main.innerHTML = '<div class="chargeur" role="status"><div class="chargeur-rond"><span class="chargeur-anneau"></span><img src="img/logo.jpg" alt="" width="72" height="72"></div><span class="sr-only">Chargement de la boutique</span></div>';
  charger().then(function () {
    cadre();
    ({ accueil: pageAccueil, boutique: pageBoutique, categorie: pageCategorie, produit: pageProduit, panier: pagePanier }[PAGE] || pageTexte)();
  }).catch(function (e) {
    console.error(e);
    if (main) main.innerHTML = '<div class="wrap"><div class="vide" style="margin-top:24px"><h2>Le catalogue n\'a pas pu se charger</h2><p>Vérifiez votre connexion internet puis rechargez la page.</p><button class="btn btn-principal" onclick="location.reload()">Recharger</button></div></div>';
  });
})();
