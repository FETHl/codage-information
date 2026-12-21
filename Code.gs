/**
 * Binaire · Décimal · Hexadécimal — du signal analogique au numérique (Première STI2D)
 * Conçu par Fethi KHLIFI, professeur de sciences de l'ingénieur
 *
 * La feuille Google qui contient ce script sert de base de données :
 *   - Config  : code de séance, mot de passe professeur, ouverture, seuil d'entraînement
 *   - Eleves  : une ligne par élève (notes, entraînement, progression)
 *   - Journal : une ligne par action (connexion, étape validée, page quittée…)
 *
 * Parcours : 5 étapes verrouillées l'une après l'autre.
 *   Chaque étape 1 à 4 = cours interactif + entraînement autocorrectif (seuil de réussites) + contrôle noté /20.
 *   Étape 5 = évaluation finale /20 (coefficient 2 dans la moyenne).
 * Les corrigés et les valeurs des contrôles restent ici, côté serveur : jamais envoyés avant validation.
 */

var COLS = ['id', 'nom', 'prenom', 'classe', 'debut', 'derniere_activite', 'exo_ok', 'exo_ko', 'indices',
            'etapes_json', 'note_etape1', 'note_etape2', 'note_etape3', 'note_etape4', 'note_etape5', 'moyenne'];
var IDX = {}; COLS.forEach(function (c, i) { IDX[c] = i + 1; });
var NB = 5;

/* ---------- outils de génération (graine = identifiant de l'élève : mêmes nombres à chaque appel) ---------- */
function rng_(graine) {
  var h = 2166136261; for (var i = 0; i < graine.length; i++) { h ^= graine.charCodeAt(i); h = Math.imul(h, 16777619); }
  var a = h >>> 0;
  return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function ent_(r, a, b) { return a + Math.floor(r() * (b - a + 1)); }
function b_(n, w) { var s = (n >>> 0).toString(2); while (s.length < w) s = '0' + s; return s; }
function h_(n, w) { var s = (n >>> 0).toString(16).toUpperCase(); while (s.length < (w || 1)) s = '0' + s; return s; }
function fr_(s) { return String(s).replace(/(\d)\.(\d)/g, '$1,$2'); }
function p2_(n) { return Math.pow(2, n); }
function poids_(n, w) { var t = []; for (var i = w - 1; i >= 0; i--) if ((n >> i) & 1) t.push(p2_(i)); return t.join(' + ') + ' = ' + n; }
function pop_(n) { var c = 0; while (n) { c += n & 1; n >>= 1; } return c; }
function melange_(a, graine) {
  var b = a.slice(), h = 0; for (var i = 0; i < graine.length; i++) h = (h * 31 + graine.charCodeAt(i)) >>> 0;
  for (var j = b.length - 1; j > 0; j--) { h = (h * 1103515245 + 12345) >>> 0; var k = h % (j + 1); var t = b[j]; b[j] = b[k]; b[k] = t; }
  return b;
}
/* types de questions : num (nombre, tolérance), bin (chaîne binaire exacte), hex (chaîne hexadécimale), qcm (la 1re option est la bonne) */
function num_(l, q, r, e, tol) { return { t: 'num', l: l, q: q, r: r, tol: tol || 0, e: fr_(e) }; }
function bin_(l, q, r, e) { return { t: 'bin', l: l, q: q, r: r, e: e }; }
function hex_(l, q, r, e) { return { t: 'hex', l: l, q: q, r: r, e: e }; }
function qcm_(l, q, bonne, faux, e) {
  var o = [fr_(bonne)];
  faux.forEach(function (f) { f = fr_(f); if (o.indexOf(f) < 0 && o.length < 4) o.push(f); });
  var b = parseFloat(bonne), pad = [b * 2, b * 3, b + 1, b + 2, b * 10, b + 7, b + 11];
  for (var i = 0; i < pad.length && o.length < 4 && !isNaN(b); i++) { var c = fr_(Math.round(pad[i] * 100) / 100); if (o.indexOf(c) < 0 && pad[i] > 0) o.push(c); }
  return { t: 'qcm', l: l, q: q, o: o, e: fr_(e) };
}

/* ---------- les questionnaires : chaque fonction fabrique une question à partir du générateur aléatoire ---------- */
var G = {
  1: [
    function (r) { var n = ent_(r, 3, 9); return num_('Nombre de valeurs', 'Un mot de ' + n + ' bits : combien de valeurs différentes peut-il représenter ?', p2_(n), 'Chaque bit double le nombre de combinaisons : 2^' + n + ' = ' + p2_(n) + '.'); },
    function (r) { var n = ent_(r, 4, 10); return num_('Valeur maximale', 'Quelle est la plus grande valeur décimale que l\'on peut écrire sur ' + n + ' bits (entier positif) ?', p2_(n) - 1, 'Les valeurs vont de 0 à 2^' + n + ' − 1 = ' + (p2_(n) - 1) + '.'); },
    function (r) {
      var N = [6, 20, 50, 100, 200, 1000, 3000][ent_(r, 0, 6)], n = Math.ceil(Math.log(N) / Math.LN2);
      return qcm_('Bits nécessaires', 'On veut coder ' + N + ' états différents (par exemple ' + N + ' niveaux d\'une mesure). Combien de bits faut-il au minimum ?', n, [n - 1, n + 1, n + 2, Math.round(N / 8)], 'Il faut 2^n ≥ ' + N + '. Avec ' + (n - 1) + ' bits : ' + p2_(n - 1) + ' valeurs (insuffisant) ; avec ' + n + ' bits : ' + p2_(n) + ' valeurs.');
    },
    function (r) {
      var c = [1, 2, 3, 4, 5, 6, 7, 8, 9], i, ch = [];
      for (i = 0; i < 4; i++) ch.push(c.splice(Math.floor(r() * c.length), 1)[0]);
      var pos = ent_(r, 1, 3), d = ch[3 - pos], N = ch.join(''), noms = ['', 'des dizaines', 'des centaines', 'des milliers'];
      return qcm_('Poids d\'un chiffre', 'Dans le nombre décimal ' + N + ', quelle valeur représente le chiffre ' + d + ' ?', d * Math.pow(10, pos), [d * Math.pow(10, pos + 1), d * Math.pow(10, pos - 1), d, Math.pow(10, pos)], 'Le chiffre ' + d + ' est le chiffre ' + noms[pos] + ' : il vaut ' + d + ' × 10^' + pos + ' = ' + d * Math.pow(10, pos) + '. C\'est le principe de la numération de position, valable en base 10 comme en base 2.');
    },
    function (r) {
      return { t: 'qcm', l: 'Signal numérique', q: 'Quelle affirmation décrit correctement un signal numérique ?',
        o: ['Il ne prend qu\'un nombre fini de valeurs, codées en binaire', 'Il prend une infinité de valeurs dans un intervalle', 'Il varie toujours de façon continue dans le temps', 'Il ne peut pas être traité par un microcontrôleur'],
        e: 'Un signal analogique est continu (infinité de valeurs) ; un signal numérique est constitué de valeurs en nombre fini, codées par des nombres binaires. C\'est ce que fera le CAN.' };
    },
    function (r) {
      return { t: 'qcm', l: 'Pourquoi le binaire ?', q: 'Pourquoi les circuits numériques utilisent-ils le binaire ?',
        o: ['Un transistor a deux états fiables : bloqué ou passant', 'Le binaire est la seule base connue des ingénieurs', 'Un transistor peut prendre dix états stables', 'Le binaire consomme toujours moins de courant'],
        e: 'Un transistor fonctionnant en commutation est soit bloqué (0), soit passant (1) : deux états faciles à distinguer, même avec du bruit.' };
    },
    function (r) { var k = ent_(r, 2, 4); return num_('Octets et bits', 'Un convertisseur délivre son résultat sur ' + k + ' octets. Combien de bits cela représente-t-il ?', 8 * k, '1 octet = 8 bits, donc ' + k + ' × 8 = ' + 8 * k + ' bits.'); }
  ],
  2: [
    function (r) { var b = ent_(r, 70, 250); return num_('Binaire → décimal', 'Un capteur renvoie l\'octet ' + b_(b, 8) + '. Quelle est sa valeur décimale ?', b, 'Poids : 128, 64, 32, 16, 8, 4, 2, 1. On additionne les poids des bits à 1 : ' + poids_(b, 8) + '.'); },
    function (r) { var d = ent_(r, 70, 250); return bin_('Décimal → binaire', 'Écrire ' + d + ' en binaire sur 8 bits (sans espace).', b_(d, 8), 'On retire les poids de la gauche vers la droite : ' + poids_(d, 8) + ', soit ' + b_(d, 8) + '.'); },
    function (r) {
      var v = 0, noms = []; for (var i = 7; i >= 0; i--) if (r() < 0.5) { v |= 1 << i; noms.push('D' + i); }
      if (noms.length < 2) { v |= 129; noms = ['D7', 'D0']; }
      return num_('Port de LED', 'Un port de microcontrôleur pilote 8 LED (D7 à D0). Une LED allumée vaut 1, éteinte 0. Allumées : ' + noms.join(', ') + '. Quelle est la valeur décimale écrite sur le port ?', v, 'Chaque LED Dn a pour poids 2^n : ' + poids_(v, 8) + '.');
    },
    function (r) { var a = ent_(r, 3, 9), c = ent_(r, 1, Math.min(6, 15 - a)); return bin_('Addition binaire', 'Calculer en binaire, sur 4 bits : ' + b_(a, 4) + ' + ' + b_(c, 4) + ' (écrire le résultat sur 4 bits).', b_(a + c, 4), 'En décimal : ' + a + ' + ' + c + ' = ' + (a + c) + ', soit ' + b_(a + c, 4) + ' en binaire (on peut aussi additionner colonne par colonne avec retenue).'); },
    function (r) { var n = ent_(r, 4, 9); return num_('Puissances de 2', 'Quelle est la valeur décimale du nombre binaire 1 suivi de ' + n + ' zéros (soit ' + '1' + new Array(n + 1).join('0') + ') ?', p2_(n), 'Le 1 se trouve au rang ' + n + ' : il a pour poids 2^' + n + ' = ' + p2_(n) + '.'); },
    function (r) { var d = ent_(r, 70, 250), p = pop_(d); return qcm_('Bits à 1', 'Combien de bits à 1 contient l\'écriture binaire de ' + d + ' (sur 8 bits) ?', p, [p + 1, p - 1, p + 2, 8 - p], d + ' = ' + b_(d, 8) + ', qui contient ' + p + ' bits à 1.'); },
    function (r) {
      return { t: 'qcm', l: 'Parité', q: 'Comment reconnaît-on immédiatement un nombre pair en binaire ?',
        o: ['Son bit de poids faible vaut 0', 'Son bit de poids fort vaut 0', 'Il contient autant de 0 que de 1', 'Il se termine par deux 1'],
        e: 'Tous les poids sauf le premier (2^0 = 1) sont pairs : la parité ne dépend que du bit de poids faible.' };
    }
  ],
  3: [
    function (r) { var b = ent_(r, 32, 255); return hex_('Binaire → hexa', 'Un registre contient l\'octet ' + b_(b >> 4, 4) + ' ' + b_(b & 15, 4) + '. Écrire sa valeur en hexadécimal (2 chiffres).', h_(b, 2), 'On convertit chaque quartet : ' + b_(b >> 4, 4) + ' = ' + h_(b >> 4) + ' et ' + b_(b & 15, 4) + ' = ' + h_(b & 15) + ', soit ' + h_(b, 2) + '.'); },
    function (r) { var v = ent_(r, 32, 255); return bin_('Hexa → binaire', 'Écrire 0x' + h_(v, 2) + ' en binaire sur 8 bits (sans espace).', b_(v, 8), 'Chaque chiffre hexa se convertit en 4 bits : ' + h_(v >> 4) + ' = ' + b_(v >> 4, 4) + ' et ' + h_(v & 15) + ' = ' + b_(v & 15, 4) + '.'); },
    function (r) { var v = ent_(r, 40, 254); return num_('Hexa → décimal', 'Un octet d\'adresse MAC s\'écrit ' + h_(v, 2) + ' en hexadécimal. Quelle est sa valeur décimale ?', v, h_(v, 2) + ' = ' + (v >> 4) + ' × 16 + ' + (v & 15) + ' = ' + v + '.'); },
    function (r) { var d = ent_(r, 40, 254); return hex_('Décimal → hexa', 'Un octet d\'une adresse IP vaut ' + d + '. Écrire sa valeur en hexadécimal (2 chiffres).', h_(d, 2), d + ' = 16 × ' + (d >> 4) + ' + ' + (d & 15) + ', soit ' + h_(d >> 4) + h_(d & 15) + ' en hexadécimal.'); },
    function (r) {
      var c = [ent_(r, 20, 250), ent_(r, 20, 250), ent_(r, 20, 250)], i = ent_(r, 0, 2), col = '#' + h_(c[0], 2) + h_(c[1], 2) + h_(c[2], 2);
      return num_('Couleur web', 'Une couleur web s\'écrit ' + col + ' (RRGGBB). Quelle est la valeur décimale de sa composante ' + ['rouge', 'verte', 'bleue'][i] + ' ?', c[i], 'Le canal ' + ['rouge', 'vert', 'bleu'][i] + ' est ' + h_(c[i], 2) + ' = ' + (c[i] >> 4) + ' × 16 + ' + (c[i] & 15) + ' = ' + c[i] + '.');
    },
    function (r) { var l = ent_(r, 10, 15); return qcm_('Chiffres hexa', 'Quelle est la valeur décimale du chiffre hexadécimal ' + h_(l) + ' ?', l, [l - 1, l + 1, 16, l + 6], 'Les chiffres hexadécimaux vont de 0 à 9 puis A = 10, B = 11, C = 12, D = 13, E = 14, F = 15. Donc ' + h_(l) + ' = ' + l + '.'); },
    function (r) { var n = [8, 12, 16, 32][ent_(r, 0, 3)]; return qcm_('Hexa et bits', 'Combien de chiffres hexadécimaux faut-il pour écrire un mot de ' + n + ' bits ?', n / 4, [n / 2, n / 8, n, n / 4 + 1], 'Un chiffre hexadécimal code exactement 4 bits : ' + n + ' ÷ 4 = ' + n / 4 + '.'); }
  ],
  4: [
    function (r) { var n = [8, 10, 12][ent_(r, 0, 2)]; return num_('Nombre de codes', 'Un CAN ' + n + ' bits peut délivrer combien de codes différents ?', p2_(n), '2^' + n + ' = ' + p2_(n) + ' codes, de 0 à ' + (p2_(n) - 1) + '.'); },
    function (r) { var n = [8, 10, 12][ent_(r, 0, 2)]; return hex_('Code maximal', 'Un CAN ' + n + ' bits : quel est le plus grand code possible, écrit en hexadécimal ?', h_(p2_(n) - 1), 'Le code maximal est 2^' + n + ' − 1 = ' + (p2_(n) - 1) + ', soit ' + n + ' bits à 1, c\'est-à-dire ' + h_(p2_(n) - 1) + ' en hexadécimal.'); },
    function (r) {
      var V = [3.3, 5][ent_(r, 0, 1)], n = [8, 10, 12][ent_(r, 0, 2)], q = Math.round(V * 1000 / p2_(n) * 100) / 100;
      return num_('Quantum', 'Un CAN de ' + n + ' bits a une tension de référence de ' + fr_(V) + ' V. Calculer son quantum q = Vref ÷ 2^n, en mV (arrondi au centième).', q, 'q = ' + fr_(V) + ' ÷ ' + p2_(n) + ' ≈ ' + fr_(q) + ' mV.', 0.011);
    },
    function (r) { var v = ent_(r, 6, 46), c = Math.floor(v * 256 / 50); return num_('Tension → code', 'CAN 8 bits, Vref = 5 V. La tension d\'entrée vaut ' + fr_(v / 10) + ' V. Quel est le code décimal délivré (partie entière) ?', c, 'q = 5 ÷ 256 ≈ 19,53 mV. Code = ' + fr_(v / 10) + ' ÷ q = ' + fr_(v / 10) + ' × 256 ÷ 5 = ' + fr_(v * 256 / 50) + ', soit ' + c + ' en partie entière.'); },
    function (r) { var v = ent_(r, 6, 46), c = Math.floor(v * 256 / 50); return bin_('Code binaire', 'CAN 8 bits, Vref = 5 V. La tension d\'entrée vaut ' + fr_(v / 10) + ' V. Écrire le code délivré en binaire sur 8 bits.', b_(c, 8), 'Code décimal = ' + fr_(v / 10) + ' × 256 ÷ 5 → ' + c + ', soit ' + b_(c, 8) + ' en binaire.'); },
    function (r) { var c = ent_(r, 40, 230), V = Math.round(c * 5 / 256 * 100) / 100; return num_('Code → tension', 'CAN 8 bits, Vref = 5 V. Le code obtenu est ' + b_(c, 8) + '. Quelle tension d\'entrée ce code représente-t-il, en volts (arrondi au centième) ?', V, b_(c, 8) + ' = ' + c + '. Tension = ' + c + ' × 5 ÷ 256 ≈ ' + fr_(V) + ' V.', 0.011); },
    function (r) {
      var f = [2, 4, 8, 16][ent_(r, 0, 3)], n = Math.round(Math.log(f) / Math.LN2);
      return qcm_('Résolution', 'À Vref identique, on veut un quantum ' + f + ' fois plus petit. Combien de bits supplémentaires faut-il ?', n, [f, n + 1, 2 * n, Math.max(n - 1, 0)], 'Chaque bit supplémentaire divise le quantum par 2. Pour diviser par ' + f + ' = 2^' + n + ', il faut ' + n + ' bit(s) de plus.');
    }
  ]
};
/* évaluation finale : 10 questions piochées dans les quatre étapes (autres valeurs numériques que les contrôles) */
G[5] = [G[1][2], G[2][0], G[2][1], G[3][0], G[3][3], G[3][4], G[4][2], G[4][3], G[4][4], G[4][5]];

function questions_(id, k) {
  var r = rng_(id + '|' + k + '|calc');
  return (G[k] || []).map(function (f) { return f(r); });
}

function doGet(e) {
  var prof = e && e.parameter && e.parameter.prof !== undefined;
  return HtmlService.createHtmlOutputFromFile(prof ? 'Prof' : 'Index')
    .setTitle(prof ? 'Binaire · Tableau de bord' : 'Binaire, décimal, hexadécimal')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ---------- feuilles ---------- */
function feuille_(nom, entete) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(nom);
  if (!sh) { sh = ss.insertSheet(nom); sh.getRange(1, 1, entete.length, entete[0].length).setValues(entete); sh.setFrozenRows(1); }
  return sh;
}
function config_() {
  var sh = feuille_('Config', [['Paramètre', 'Valeur'], ['CODE_SEANCE', 'BINAIRE'], ['MOT_DE_PASSE_PROF', 'changez-moi'],
    ['OUVERT', 'OUI'], ['ETAPES_LIBRES', 'NON'], ['SEUIL_ENTRAINEMENT', '5']]);
  var v = sh.getDataRange().getValues(), o = {};
  for (var i = 1; i < v.length; i++) o[String(v[i][0]).trim()] = String(v[i][1]).trim();
  return o;
}
function eleves_() {
  var sh = feuille_('Eleves', [COLS]);
  if (sh.getRange(1, COLS.length).getValue() !== COLS[COLS.length - 1]) sh.getRange(1, 1, 1, COLS.length).setValues([COLS]);
  return sh;
}
function journal_() { return feuille_('Journal', [['date', 'id', 'prenom', 'nom', 'classe', 'evenement', 'etape', 'detail']]); }

/** À lancer une fois depuis l'éditeur pour créer les trois onglets. */
function installer() { config_(); eleves_(); journal_(); signer(); }

function signer() {
  var texte = "Conçu par Fethi KHLIFI, professeur de sciences de l'ingénieur";
  SpreadsheetApp.getActiveSpreadsheet().getSheets().forEach(function (sh) {
    var v = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0];
    if (v.indexOf(texte) >= 0) return;
    var col = (sh.getName() === 'Eleves' ? COLS.length : Math.max(sh.getLastColumn(), 1)) + 2;
    sh.getRange(1, col).setValue(texte).setFontStyle('italic').setFontWeight('bold').setFontColor('#0a7d8c');
  });
}

function norm_(s) { return String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
function propre_(s, n) { return String(s || '').trim().replace(/\s+/g, ' ').slice(0, n || 30); }
function trouver_(sh, id) {
  var last = sh.getLastRow(); if (last < 2) return 0;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (ids[i][0] === id) return i + 2;
  return 0;
}
function ligne_(sh, r) { var v = sh.getRange(r, 1, 1, COLS.length).getValues()[0], o = {}; COLS.forEach(function (c, i) { o[c] = v[i]; }); return o; }
function ms_(d) { return d instanceof Date ? d.getTime() : (d ? new Date(d).getTime() : 0); }
function libres_(c) { return String(c.ETAPES_LIBRES || 'NON').toUpperCase() === 'OUI'; }
function seuil_(c) { var s = parseInt(c.SEUIL_ENTRAINEMENT, 10); return isNaN(s) ? 5 : s; }
function etat_(o) {
  var e = {}; try { e = o.etapes_json ? JSON.parse(o.etapes_json) : {}; } catch (x) {}
  e.done = e.done || {}; e.notes = e.notes || {}; e.exo = e.exo || {}; e.start = e.start || {}; e.sorties = e.sorties || {};
  return e;
}
function ouverte_(e, k, libre) { return libre || k === 1 || !!e.done[k - 1]; }
function pret_(e, k, c) { return libre_(c) || k === 5 || ((e.exo[k] || {}).ok || 0) >= seuil_(c); }
function pourEleve_(e) {
  var notes = {}; Object.keys(e.notes).forEach(function (k) { var n = e.notes[k]; notes[k] = { note: n.note, bon: n.bon, n: n.n }; });
  return { done: e.done, exo: e.exo, notes: notes };
}
function moyenne_(e) {
  var s = 0, p = 0; Object.keys(e.notes).forEach(function (k) { var w = +k === 5 ? 2 : 1; s += e.notes[k].note * w; p += w; });
  return p ? Math.round(s / p * 10) / 10 : '';
}
function juste_(x, v) {
  v = String(v == null ? '' : v).trim();
  if (x.t === 'qcm') return v === x.o[0];
  if (x.t === 'bin') return v.replace(/[\s_]/g, '').replace(/^0b/i, '') === x.r;
  if (x.t === 'hex') return v.replace(/\s/g, '').replace(/^(0x|#)/i, '').toUpperCase() === x.r;
  if (v === '') return false;
  var n = Number(v.replace(/\s/g, '').replace(',', '.'));
  return !isNaN(n) && Math.abs(n - x.r) <= (x.tol || 0) + 1e-9;
}

/* ---------- appelé par la page des élèves ---------- */
function connexion(nom, prenom, classe, code) {
  var c = config_();
  if (String(c.OUVERT).toUpperCase() !== 'OUI') return { erreur: "Le cours est fermé pour le moment." };
  if (norm_(code) !== norm_(c.CODE_SEANCE)) return { erreur: 'Code de séance incorrect.' };
  nom = propre_(nom); prenom = propre_(prenom); classe = propre_(classe, 12).toUpperCase();
  if (!nom || !prenom || !classe) return { erreur: 'Remplis ton nom, ton prénom et ta classe.' };
  var id = norm_(classe) + '|' + norm_(nom) + '|' + norm_(prenom);
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = eleves_(), r = trouver_(sh, id), o;
    if (!r) {
      var row = COLS.map(function () { return ''; });
      row[0] = id; row[1] = nom; row[2] = prenom; row[3] = classe; row[4] = new Date(); row[5] = new Date();
      sh.appendRow(row);
      journal_().appendRow([new Date(), id, prenom, nom, classe, 'connexion', '', 'première connexion']);
      o = { etapes_json: '' };
    } else { o = ligne_(sh, r); sh.getRange(r, IDX.derniere_activite).setValue(new Date()); }
    return { id: id, nom: nom, prenom: prenom, classe: classe, etapes: pourEleve_(etat_(o)), libre: libres_(c), seuil: seuil_(c) };
  } finally { lock.releaseLock(); }
}

/** Compteurs de l'entraînement autocorrectif d'une étape (réussites, erreurs, indices utilisés). */
function progression(id, k, d) {
  k = +k; if (!(k >= 1 && k <= 4) || !d) return false;
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = eleves_(), r = trouver_(sh, id); if (!r) return false;
    var e = etat_(ligne_(sh, r));
    e.exo[k] = { ok: Math.min(+d.ok || 0, 999), ko: Math.min(+d.ko || 0, 999), h: Math.min(+d.h || 0, 999) };
    var ok = 0, ko = 0, h = 0; Object.keys(e.exo).forEach(function (j) { ok += e.exo[j].ok; ko += e.exo[j].ko; h += e.exo[j].h; });
    sh.getRange(r, IDX.derniere_activite).setValue(new Date());
    sh.getRange(r, IDX.exo_ok, 1, 3).setValues([[ok, ko, h]]);
    sh.getRange(r, IDX.etapes_json).setValue(JSON.stringify(e));
    return true;
  } finally { lock.releaseLock(); }
}

/** Questions du contrôle d'une étape, sans les réponses. */
function quiz(id, k) {
  k = +k; if (!G[k]) return { erreur: 'Étape inconnue.' };
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = eleves_(), r = trouver_(sh, id); if (!r) return { erreur: 'Reconnecte-toi.' };
    var c = config_(), e = etat_(ligne_(sh, r));
    if (e.done[k]) return { erreur: 'Étape déjà validée.' };
    if (!ouverte_(e, k, libres_(c))) return { erreur: "Cette étape n'est pas encore débloquée." };
    if (!pret_(e, k, c)) return { erreur: 'Réussis d\'abord ' + seuil_(c) + ' exercices d\'entraînement.' };
    if (!e.start[k]) { e.start[k] = Date.now(); sh.getRange(r, IDX.etapes_json).setValue(JSON.stringify(e)); }
    return { questions: questions_(id, k).map(function (x, i) { return { i: i, t: x.t, q: x.q, o: x.o ? melange_(x.o, id + '|' + k + '|' + i) : null }; }) };
  } finally { lock.releaseLock(); }
}

/** Correction cachée : la note est calculée ici et enregistrée. */
function validerEtape(id, k, rep) {
  k = +k; if (!G[k]) return { erreur: 'Étape inconnue.' };
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = eleves_(), r = trouver_(sh, id); if (!r) return { erreur: 'Reconnecte-toi.' };
    var c = config_(), o = ligne_(sh, r), e = etat_(o);
    if (e.done[k]) return { erreur: 'Étape déjà validée.' };
    if (!ouverte_(e, k, libres_(c)) || !pret_(e, k, c)) return { erreur: "Cette étape n'est pas encore accessible." };
    rep = rep || [];
    var Q = questions_(id, k), jus = Q.map(function (x, i) { return juste_(x, rep[i]) ? 1 : 0; });
    var bon = jus.reduce(function (a, b) { return a + b; }, 0), note = Math.round(bon / Q.length * 20 * 2) / 2;
    var sec = e.start[k] ? Math.round((Date.now() - e.start[k]) / 1000) : 0;
    e.done[k] = new Date().toISOString();
    e.notes[k] = { note: note, bon: bon, n: Q.length, quiz: jus, reponses: rep.slice(0, Q.length).map(function (v) { return propre_(v, 40); }), sec: sec, sortie: e.sorties[k] || 0 };
    var moy = moyenne_(e);
    sh.getRange(r, IDX.etapes_json).setValue(JSON.stringify(e));
    sh.getRange(r, IDX['note_etape' + k]).setValue(note);
    sh.getRange(r, IDX.moyenne).setValue(moy);
    sh.getRange(r, IDX.derniere_activite).setValue(new Date());
    journal_().appendRow([new Date(), id, o.prenom, o.nom, o.classe, 'étape validée', k, bon + '/' + Q.length + ' · ' + note + '/20 · ' + sec + ' s']);
    return { ok: true, note: note, bon: bon, n: Q.length, done: e.done };
  } finally { lock.releaseLock(); }
}

/** Correction détaillée, disponible une fois l'étape validée. */
function correction(id, k) {
  k = +k; if (!G[k]) return { erreur: 'Étape inconnue.' };
  var sh = eleves_(), r = trouver_(sh, id); if (!r) return { erreur: 'Reconnecte-toi.' };
  var e = etat_(ligne_(sh, r));
  if (!e.done[k]) return { erreur: "Valide d'abord l'étape pour voir la correction." };
  var n = e.notes[k] || {}, rep = n.reponses || [], jus = n.quiz || [];
  return { note: n.note, bon: n.bon, n: n.n, items: questions_(id, k).map(function (x, i) {
    return { q: x.q, rep: rep[i] || '', ok: !!jus[i], juste: x.t === 'qcm' ? x.o[0] : String(x.r), expl: x.e || '' };
  }) };
}

/** L'élève a quitté la page pendant un contrôle : on garde la trace (aucune pénalité automatique). */
function sortie(id, k) {
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = eleves_(), r = trouver_(sh, id); if (!r) return false;
    var o = ligne_(sh, r), e = etat_(o);
    if (e.done[k]) return true;
    e.sorties[k] = (e.sorties[k] || 0) + 1;
    sh.getRange(r, IDX.etapes_json).setValue(JSON.stringify(e));
    journal_().appendRow([new Date(), id, o.prenom, o.nom, o.classe, 'page quittée', k, 'pendant le contrôle']);
    return true;
  } finally { lock.releaseLock(); }
}

/* ---------- appelé par le tableau de bord du professeur ---------- */
function tableau(mdp) {
  var c = config_();
  if (String(mdp) !== c.MOT_DE_PASSE_PROF) return { erreur: 'Mot de passe incorrect.' };
  var sh = eleves_(), last = sh.getLastRow(), rows = [], labels = {};
  for (var k = 1; k <= NB; k++) labels[k] = questions_('modele', k).map(function (x) { return x.l; });
  if (last >= 2) {
    rows = sh.getRange(2, 1, last - 1, COLS.length).getValues().map(function (x) {
      var e = etat_({ etapes_json: x[IDX.etapes_json - 1] }), et = {};
      for (var j = 1; j <= NB; j++) {
        var n = e.notes[j];
        et[j] = n ? { note: n.note, bon: n.bon, n: n.n, quiz: n.quiz || [], sec: n.sec || 0, sortie: n.sortie || 0, date: e.done[j] } : null;
      }
      return { id: x[0], nom: x[1], prenom: x[2], classe: x[3], debut: ms_(x[4]), der: ms_(x[5]), ok: +x[6] || 0, ko: +x[7] || 0, ind: +x[8] || 0, et: et, exo: e.exo, moy: x[IDX.moyenne - 1] === '' ? null : +x[IDX.moyenne - 1] };
    });
  }
  return { now: Date.now(), rows: rows, code: c.CODE_SEANCE, ouvert: String(c.OUVERT).toUpperCase() === 'OUI', libres: libres_(c), seuil: seuil_(c), labels: labels };
}

function reinitialiser(mdp, id) {
  if (String(mdp) !== config_().MOT_DE_PASSE_PROF) return { erreur: 'Mot de passe incorrect.' };
  var lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    var sh = eleves_(), r = trouver_(sh, id);
    if (r) sh.deleteRow(r);
    journal_().appendRow([new Date(), id, '', '', '', 'réinitialisé par le professeur', '', '']);
    return true;
  } finally { lock.releaseLock(); }
}
function reglage_(mdp, cle, val) {
  if (String(mdp) !== config_().MOT_DE_PASSE_PROF) return { erreur: 'Mot de passe incorrect.' };
  var sh = feuille_('Config', []), v = sh.getDataRange().getValues();
  for (var i = 1; i < v.length; i++) if (String(v[i][0]).trim() === cle) { sh.getRange(i + 1, 2).setValue(val); return true; }
  sh.appendRow([cle, val]); return true;
}
function etapesLibres(mdp, oui) { return reglage_(mdp, 'ETAPES_LIBRES', oui ? 'OUI' : 'NON'); }
function ouvrir(mdp, oui) { return reglage_(mdp, 'OUVERT', oui ? 'OUI' : 'NON'); }
