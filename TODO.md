# À faire

Effort : **S** petit, **M** moyen, **L** gros chantier. Le lot en cours est détaillé en étapes ; les suivants le seront à leur tour.

## En cours : lot 1, premières tâches de confort

Une tâche est finie quand `./test.sh` passe, que `./build.sh` a refait `dist/filon.html`, que l'action a été essayée dans la page et que l'aide des touches est à jour. Un commit par tâche.

**A. Pipette complète** (elle reprend déjà le bâtiment, sans ses réglages)
- [ ] `game/build.blood` : reprendre aussi l'orientation et la recette du bâtiment visé
- [ ] Appliquer cette recette aux machines posées ensuite, tant que l'outil reste en main
- [ ] Garder ce choix hors de la partie sauvegardée, pour ne pas changer `VERSION`
- [ ] Tests : recette et orientation reprises, recette oubliée en changeant d'outil

**B. Copier et coller les réglages d'une machine**
- [ ] Deux touches, copier et coller, sur la machine visée ; passer par `set_recipe`, qui vérifie déjà le type et le palier
- [ ] Prévenir si les machines sont de types différents
- [ ] Test : coller sur une machine d'un autre type ne change rien

**C. Annuler (Ctrl+Z)**
- [ ] Noter les 20 dernières actions, hors sauvegarde : bâtiments posés, démontés ou remplacés
- [ ] Annuler une pose : démonter et rendre les matériaux, tout un tracé de convoyeur d'un coup
- [ ] Cas du croisement : remettre le convoyeur d'origine, avec sa direction
- [ ] Annuler un démontage : reposer avec la recette, si la place est libre et les matériaux présents
- [ ] Vider l'historique au chargement et à la nouvelle partie
- [ ] `web/ui.js` : laisser passer Ctrl+Z et Cmd+Z, ignorés aujourd'hui comme tous les raccourcis Ctrl
- [ ] Tests : stock identique après pose puis annulation, tracé entier, croisement, place reprise entre-temps

**D. Exporter et importer la partie**
- [ ] Bouton « Exporter » dans l'écran de pause : fichier `.filon`, même contenu compressé que la sauvegarde
- [ ] Bouton « Importer » dans le menu principal, avec confirmation si une partie existe
- [ ] Refuser un fichier illisible avec un message, sans toucher à la partie en place
- [ ] Vérifier un aller-retour : exporter, nouvelle partie, importer

## 1. Confort de construction

À faire d'abord : tout le contenu ajouté ensuite en profite.

- [ ] Lot en cours ci-dessus : pipette, copie des réglages, annulation, export. **M**
- [ ] Réglages : volume, sensibilité de la souris, champ de vision, touches. **M**
- [ ] Démonter ou copier toute une zone, puis des plans réutilisables. **L**

## 2. Logistique et statistiques

- [ ] Coffre : une réserve posée sur un convoyeur. **M**
- [ ] Répartiteur à filtre : choisir l'objet qui sort de chaque côté. **M**
- [ ] Convoyeur rapide (acier), en plus de l'amélioration trouvée dans une épave. **M**
- [ ] Foreuse avancée : plus de débit par gisement. **S**
- [ ] Panneau de production : objets par minute, produits et consommés. **M**
- [ ] Signaler les machines arrêtées et la raison (entrée vide, sortie pleine, courant), sur place et sur la carte. **M**

## 3. Suite de l'histoire, après la fusée

Le jeu s'arrête au 6e palier, et le moteur ne sert qu'à la dernière commande.

- [ ] Paliers 7 à 10, avec un nouveau but : une station en orbite, assemblée en plusieurs lancements. **M**
- [ ] Nouveaux minerais, un par biome, pour donner une raison de s'y installer. **M**
  - Désert : quartz → silice → verre, puis circuits (avec du câble)
  - Marais : pétrole → plastique, carburant
  - Montagnes : bauxite → aluminium
  - Forêt géante : résine → caoutchouc
- [ ] Machine à trois ou quatre entrées pour les objets complexes : ordinateur, moteur de fusée. **M**
- [ ] Commandes sans fin après le dernier palier, payées en améliorations. **M**

## 4. Énergie

Le courant est aujourd'hui global et sans fil, avec le charbon pour seule source à construire.

- [ ] Panneaux solaires, meilleurs dans le désert. **S**
- [ ] Éoliennes, meilleures en altitude. **S**
- [ ] Batteries. **S**
- [ ] Centrale à carburant, une fois le pétrole en place. **M**
- [ ] À décider : poteaux et câbles. Plus réaliste, mais plus contraignant pour le joueur. **L**

## 5. Grottes

Le terrain est une grille de hauteurs : il ne peut contenir ni plafond ni tunnel. Une grotte sera donc un lieu séparé, avec une entrée dans l'île.

- [ ] Une première grotte dans les montagnes : entrée, salle, lampe frontale, cristaux. **L**
- [ ] Gisements rares et épaves qu'on ne trouve que sous terre. **M**
- [ ] Une grotte par biome : sel (désert), racines (forêt), galerie inondée (marais). **L**

## 6. Ambiance

- [ ] Cycle jour et nuit, avec lampes à poser et phares du buggy. Le soleil est fixe pour l'instant. **L**
- [ ] Météo : pluie dans le marais, neige en montagne, tempête de sable dans le désert. **M**
- [ ] Musique discrète et sons propres à chaque biome. **M**
- [ ] Décoration et circulation : fondations, passerelles, escaliers, murs, panneaux. **M**

## 7. Transport et carte

- [ ] Train ou drones de fret entre les biomes et la base. **L**
- [ ] Téléporteur ou tyrolienne pour le joueur. **M**
- [ ] Repères à placer sur la carte. **S**
- [ ] Agrandir la carte, ou ajouter une deuxième île (volcan). **L** Seulement quand les biomes actuels servent vraiment à la production et que le transport suit.

## À prévoir côté technique

- [ ] Regrouper les changements de sauvegarde : il reste 4 numéros d'objet libres sur 24 (20 à 23), et agrandir `stock` demande une nouvelle `VERSION` et une conversion dans `game/migrate.blood`.
- [ ] Mesurer une usine proche des 4 000 bâtiments, la limite actuelle, avant de la relever.
- [ ] Agrandir la carte touche la grille (512 × 512 sur 3 étages), le relief (321 × 321 points), la végétation et la sauvegarde.
