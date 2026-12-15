Original prompt: IRONFALL — MEDIEVAL WARFARE. Développer un jeu 3D médiéval jouable dans un navigateur Windows, solo et multijoueur privé, PvP et coopération, une arène prioritaire, tests réels et déploiement local sans publication. Demande complète en conversation du 15 décembre 2026.

## Fondation
Dossier initial limité à trois distributions de skills. Git initialisé. Accès registre et téléchargements directs refusés. Three.js et ws disponibles localement à la place de Babylon et Colyseus. Direction visuelle prévue autour du métal gravé, de la brume et des feux dans une cour de pierre. Menu en surimpression, choix de session puis combat, éclairage mobile et étoffes animées.

## Simulation
Huit tests de combat réussis en local. Rapier pour les tonneaux, solveur cinématique partagé pour les joueurs. Le dossier .git est en lecture seule après git init, index.lock refusé. Utiliser npm.cmd pour exécuter les scripts dans cet environnement.

## Version 0.1 du 15 décembre 2026

### Jouable

- The King’s Arena. Cour fortifiée, deux accès latéraux surélevés, gradins, tours, bannières animées, feux, fumée, particules, pluie optionnelle et tonneaux. Les tours et tribunes sont des décors. Déplacements avec saut, esquive, sprint et accroupissement. Caméra d’épaule ou subjective.
- Six classes, douze armes, boucliers selon équipement, emblèmes et finitions. Préparation, charge, frappe, récupération, garde directionnelle, fenêtre de contre, feinte, interruption, choc des lames, coup de pied, désarmement, ramassage, souffle, dégâts par zone et projectiles avec trajectoire. Les volumes corporels restent approximatifs. Les boucliers utilisent un secteur de garde.
- Duel, bataille en équipes, survie par vagues avec boss toutes les trois vagues et bac à sable. Cinq difficultés. Décisions des bots par état, portée, ressources et risque. Évitement local, sans navigation globale précalculée.
- Salons privés avec code et lien, pseudo, équipe, spectateur, reconnexion sur le même onglet et tableau de scores. La survie attend le signal de l’hôte. Le serveur fixe une limite de seize places, spectateurs compris. Les tests valident deux clients de jeu sur le même PC.
- Options FR et EN, changement de touches, sensibilité, FOV, cinq niveaux de résolution et ombres, diagnostic, musique et sons synthétisés. XP, niveau, victoires, éliminations et record de vague en solo dans localStorage.

### Décisions et contrôles

- Three.js 0.180.0 en WebGL 2, Vite 7.3.7, TypeScript 5.9.3 et Node 26.15.0. Bibliothèques retrouvées dans le cache pnpm du poste après le refus réseau EACCES. Les deux polices libres sont embarquées. Les créations 3D sont des maillages paramétriques originaux, assemblés en groupes articulés. Textures PBR et ciel obtenus par calcul local. Le script optionnel Poly Haven a rencontré le même refus réseau. Aucune ressource externe n’est requise pendant le jeu.
- Rapier 0.12.0 pilote les corps des tonneaux. Le solveur cinématique, les collisions de lames échantillonnées sur chaque pas, les projectiles, les bots et les règles de match sont partagés. Pas de 1/60 s. WebSocket ws 8.21.3, entrées nominales à 40 Hz, états à 20 Hz. Les positions et scores ne sont pas acceptés depuis le client. Taille et fréquence des messages limitées. Prédiction simple avec rejeu borné et correction progressive. Aucune simulation rétrospective des coups pour les connexions lentes.
- Tests locaux via Playwright 1.64.1, Brave et SwiftShader. Vérification du verrouillage souris, des deux caméras, des commandes, de la parade, des bots, des dégâts, de la mort, de la réapparition et du jeu après mise hors ligne du contexte. Contrôle du chargement d’un archer, d’un tir et du changement d’arme. Défaite et revanche. Deux contextes indépendants, invitation, accord des positions et des dégâts, fermeture de la connexion WebSocket et reprise, coopération. Les tests d’intégration vérifient que deux clients infligent tous deux des dégâts au même bot et passent à la vague suivante. Client du skill develop-web-game exécuté en complément, avec le chemin du navigateur local.
- 20 tests Vitest réussis, build TypeScript et Vite réussi. Avertissement de taille du fichier JS unique avec Rapier intégré, environ 2,65 Mo avant compression et 918 ko après gzip. Tous les 28 fichiers du build servis et comparés octet par octet. La vérification a fait corriger le type MIME WOFF. Serveur de développement contrôlé par HTTP et ouverture de salon WebSocket, arrêt propre vérifié. Syntaxe PowerShell contrôlée. Docker indisponible.
- Comparaison de deux captures de scripts/capture.mjs, même profil High et fenêtre 1600 × 900, une personne contre des bots avec trois alliés IA et quatre adversaires IA. Avant regroupement des pièces d’armure, 531 appels de dessin et 378 937 triangles. Après regroupement, 203 appels et 390 845 triangles. Les positions diffèrent légèrement entre les deux exécutions. Compteurs de rendu, aucune extrapolation aux FPS sur Intel Arc. Les noms ont été espacés et les particules proches de la caméra réduites. Les captures JPEG, états JSON et rapport sont dans output/playwright.
- Dépôt racine initialisé puis écriture de .git/index.lock refusée. Historique produit séparément dans .qa/ironfall-history et livré sous forme de bundle Git autonome dans output. Aucun push ni déploiement.

### À poursuivre

1. Vérifier la réactivité et le budget de rendu sur une A530M réelle à 1080p. Réduire les triangles lointains, les appels d’ombres, la taille du JS et le coût mémoire. Ajouter des niveaux de détail et étudier WebGPU.
2. Améliorer le réalisme des personnages et l’animation par des modèles squelettiques sous licence vérifiée. Le rendu procédural actuel ne satisfait pas le photoréalisme demandé. Le ciel de base est en plage standard. Ajouter des sons enregistrés et des réactions plus variées.
3. Affiner les volumes de collision, les trajectoires et les interactions du décor. Ajouter ragdolls, mobilier, armes improvisées, destruction et cartes supplémentaires. Le siège, la capture de drapeau, la taverne et les autres cartes sont absents.
4. Tester sur deux machines, mesurer latence et pertes, valider la charge à seize joueurs, durcir le service avant exposition publique, éprouver Docker et le reverse proxy. Pas de classement persistant, de déblocages ou de comptes multijoueurs.
