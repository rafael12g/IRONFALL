# IRONFALL — Medieval Warfare

Version locale 0.1 pour clavier et souris. Une arène 3D, deux camps, duels, bataille en équipe, survie coopérative et bac à sable. Le navigateur doit prendre en charge WebGL 2. Les joueurs ouvrent simplement l’adresse du serveur.

## Démarrage Windows

Node.js 22.18 ou plus récent sur la machine hôte. Versions testées dans ce dossier avec Node 26.15.0. Dans PowerShell, depuis le projet déjà installé et compilé, lancer simplement la commande suivante.

```powershell
Set-Location 'C:\Users\0565r\Desktop\jeu_medieval'
npm.cmd start
```

Ouvrir [http://127.0.0.1:5173](http://127.0.0.1:5173). Pour une copie neuve, exécuter les commandes suivantes avec accès au registre npm.

```powershell
npm.cmd install --ignore-scripts
npm.cmd run build
npm.cmd start
```

Pour travailler sur les sources, utiliser `npm.cmd run dev`. Recharger la page après une modification. Redémarrer le processus si les règles serveur changent. Alternative dans une session où l’exécution des scripts locaux est permise, lancer `.\scripts\start.ps1` ou `.\scripts\start.ps1 -Production`. Arrêt avec Ctrl+C. Aucun changement de stratégie PowerShell requis.

Les dépendances de cette session ont été installées depuis le cache local pnpm. Le verrou pnpm-lock.yaml correspond à Windows x64. Utiliser npm pour les builds Linux, notamment pour la résolution des dépendances binaires spécifiques à la plateforme.

## Jouer

- **Jouer** démarre un duel contre un soldat, en trois éliminations. **Solo** permet de configurer le mode et la difficulté. Le bac à sable à zéro bot permet de découvrir la carte.
- **Personnalisation** propose six classes, dix armes de mêlée, un arc et une arbalète. Le chevalier et le fantassin portent un bouclier avec les armes compatibles. La molette alterne entre l’arme principale et une arme de secours.
- **Multijoueur** permet de créer un salon. Échap ouvre le menu pour copier l’invitation. Dans une deuxième fenêtre privée, ouvrir le lien, choisir le pseudo et cliquer sur Rejoindre par code. Le duel démarre au deuxième joueur. Choisir Spectateur pour observer. Cliquer pour changer de cible.
- En **survie multijoueur**, l’hôte appuie sur Entrée quand les alliés sont prêts. Tous les combattants humains jouent en azur. Les morts reviennent à la vague suivante s’il reste un allié. Un boss apparaît toutes les trois vagues.
- En ligne, Échap laisse la simulation continuer. La reconnexion automatique conserve la place pendant 45 secondes si l’onglet reste ouvert. Quitter volontairement libère la place. Seul l’hôte peut relancer une partie en ligne terminée.
- Le serveur écoute par défaut sur la machine locale. Pour deux ordinateurs sur un réseau de confiance, lancer la production avec la variable HOST définie à l’adresse LAN de l’hôte. Ouvrir cette adresse sur les deux postes pour obtenir un lien d’invitation utilisable. Ne pas partager un lien 127.0.0.1 entre ordinateurs. Le code du salon fonctionne aussi quand la copie de lien est indisponible.
- Les effets sonores démarrent au premier clic. Les options, la personnalisation et les statistiques solo restent dans le stockage local du navigateur.

| Commande physique | Action |
|---|---|
| ZQSD ou WASD, souris | Marche, direction et hauteur de visée |
| Clic gauche, maintenu puis relâché | Taille légère, attaque chargée |
| Clic droit | Garde. Une parade dans les 190 dernières millisecondes avant impact ouvre une riposte rapide |
| X, C ou clic molette | Frappe haute, estoc |
| R, F, Alt gauche | Feinte pendant la préparation, coup de pied, esquive |
| E | Ramasser une arme tombée près de soi |
| Maj, Espace, Ctrl gauche | Sprint, saut, accroupissement |
| V, Tab, M, Échap | Perspective, scores, plein écran, menu |

Les positions physiques sont communes aux deux dispositions. Le menu Commandes affiche les codes de touche QWERTY et permet la réaffectation. Pour reprendre la souris après refus du verrouillage, cliquer dans le jeu.

## Validation

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run e2e
```

Le test Playwright en ligne de commande lance un processus de production sur 127.0.0.1:5199, puis le ferme. Il recherche Brave ou Edge sous Windows. Pour un autre navigateur Chromium installé, définir BROWSER_PATH. À défaut, installer le navigateur de test avec `npx.cmd playwright install chromium`. Cela ne concerne que le poste de développement. Les captures et les états sont écrits dans output/playwright. Le rendu logiciel peut prendre plusieurs minutes pour les deux contextes. Les tests réseau portent sur le loopback.

## Ressources et déploiement

Les ressources par défaut sont fournies. `npm.cmd run assets` tente de récupérer trois ressources CC0 de Poly Haven avant recompilation. Cette étape facultative exige un accès externe et n’a pas pu être validée sur ce poste. Voir [licences](ASSET_LICENSES.md), [déploiement Linux](docs/DEPLOY.md) et [état du développement](PROGRESS.md). Aucun hébergement externe n’est configuré par défaut.

## Contrôles complémentaires

Avec le serveur de production actif, exécuter `node tests/assets.mjs` pour comparer les fichiers HTTP au build ou `node scripts/capture.mjs` pour vérifier une bataille à huit combattants. Le second script utilise Playwright et enregistre la capture et son état dans output/playwright.

## Historique de cette livraison

Le répertoire .git créé à la racine est protégé en écriture dans la session de développement. Les commits sont conservés dans le fichier autonome output/IRONFALL.bundle. Pour obtenir une copie de travail avec historique dans un nouveau dossier, utiliser la commande suivante depuis le dossier de livraison.

```powershell
git clone .\output\IRONFALL.bundle ..\ironfall-avec-historique
```

La copie inclut les sources et les ressources, sans dépendances installées, captures ou build. Les commandes d’installation pour une copie neuve s’appliquent.
