# Ressources et licences

## Créations pour IRONFALL

Les ressources graphiques originales de cette version sont mises à disposition sous [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), sans attribution requise. Auteur de la génération et des compositions originales dans ce projet, Codex pour IRONFALL. Cette déclaration exclut le code des dépendances, les polices et les ressources tierces.

| Ressource | Provenance | Contenu |
|---|---|---|
| wall, mud, oak, plate, linen, links | scripts/materials.py | Pour chaque matériau, couleur .jpg, normale -n.jpg, occlusion, rugosité et métal -orm.jpg. Calcul numérique original, 1024 × 1024. |
| storm.jpg | scripts/materials.py | Ciel panoramique procédural 2048 × 1024, plage dynamique standard |
| seal.svg et emblèmes | assets/seal.svg et apps/client/forge.ts | Dessins vectoriels et textures Canvas |
| Modèles et animation | apps/client/arena.ts, forge.ts, knight.ts | Géométries, armures, équipements, environnement et effets générés localement |
| Audio | apps/client/audio.ts | Motif musical, souffle, bruitages et percussions synthétisés. Aucun échantillon tiers. |

Les textures sont fournies prêtes à utiliser. Python, Pillow, NumPy et SciPy ne sont nécessaires que pour les recalculer.

## Éléments tiers embarqués

Les mentions et textes complets des licences se trouvent dans [assets/NOTICE.txt](assets/NOTICE.txt). Les conserver avec toute redistribution du build.

| Ressource | Auteur et origine | Licence et obligations |
|---|---|---|
| Cormorant Garamond latin 700 | [The Cormorant Project Authors](https://github.com/CatharsisFonts/Cormorant), via @fontsource/cormorant-garamond 5.3.0 | SIL OFL 1.1, conserver copyright et licence, ne pas vendre la police seule |
| Manrope latin 600 | [The Manrope Project Authors](https://github.com/sharanda/manrope), via @fontsource/manrope 5.3.0 | SIL OFL 1.1, mêmes obligations |
| Three.js et modules complémentaires | [three.js authors](https://github.com/mrdoob/three.js), three 0.180.0 | MIT, conserver licence et mentions |
| Rapier WebAssembly | [Dimforge et contributeurs](https://github.com/dimforge/rapier.js), @dimforge/rapier3d-compat 0.12.0 | Apache 2.0, conserver licence, mentions et signaler les modifications éventuelles |
| ws côté serveur | [Einar Otto Stangvik, Arnout Kazemier, Luigi Pinca et contributeurs](https://github.com/websockets/ws), ws 8.21.3 | MIT, conserver licence et mentions |

## Lot de remplacement facultatif, non téléchargé dans cette session

[Poly Haven](https://polyhaven.com/license) publie les assets ci-dessous sous CC0, sans attribution obligatoire. Le script scripts/haven.mjs consulte les métadonnées publiques, choisit les liens du fournisseur et valide les empreintes des fichiers. Les crédits apparaissent en jeu lorsque le lot est présent. Les sources exactes sont alors conservées dans assets/haven/manifest.json.

- [Rock Wall 02](https://polyhaven.com/a/rock_wall_02) par Rob Tuytel, cartes Diffuse, nor_gl et arm.
- [Aerial Mud 1](https://polyhaven.com/a/aerial_mud_1) par Rob Tuytel, cartes Diffuse, nor_gl et arm.
- [Kloofendal 48d Partly Cloudy, Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) par Greg Zaal, retouche du ciel par Jarod Guest, fichier HDR.

Le manifeste est créé seulement après le dernier téléchargement. La détection se fait au démarrage de Vite ou au build. Aucun appel vers Poly Haven n’est effectué depuis le navigateur.
