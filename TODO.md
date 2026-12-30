# À faire

Effort : **S** petit, **M** moyen, **L** gros chantier. Les points cochés sont en place.

## Reste à faire

- [ ] À décider : poteaux et câbles (section 4), agrandir la carte ou ajouter une île (section 7).
- [ ] Grottes : un minerai qu'on ne trouve que sous terre. Aujourd'hui, chaque salle a des cristaux, une géode et une épave à prise unique, sans gisement à exploiter. **M**
- [ ] Écran étroit (390 px) : le bouton Pause sort de l'écran, la barre du haut est trop large. **S**
- [ ] Essayer sur un vrai écran tactile, et écouter la musique et les sons de biome.
- [ ] Jouer une partie entière à la main : l'équilibre des paliers 7 à 10 n'est que calculé.

## 1. Confort de construction

- [x] Pipette, copie des réglages, annulation, export. **M**
- [x] Réglages : volume, sensibilité de la souris, champ de vision, touches. **M**
- [x] Démonter ou copier toute une zone, puis des plans réutilisables. **L**

## 2. Logistique et statistiques

- [x] Coffre : une réserve posée sur un convoyeur. **M**
- [x] Répartiteur à filtre : choisir l'objet qui sort de chaque côté. **M**
- [x] Convoyeur rapide (acier), en plus de l'amélioration trouvée dans une épave. **M**
- [x] Foreuse avancée : plus de débit par gisement. **S**
- [x] Panneau de production : objets par minute, produits et consommés. **M**
- [x] Signaler les machines arrêtées et la raison (entrée vide, sortie pleine, courant), sur place et sur la carte. **M**

## 3. Suite de l'histoire, après la fusée

- [x] Paliers 7 à 10, avec un nouveau but : une station en orbite, assemblée en plusieurs lancements. **M**
- [x] Nouveaux minerais, un par biome, pour donner une raison de s'y installer. **M**
  - Désert : quartz → silice → verre, puis circuits (avec du câble)
  - Marais : pétrole → plastique, carburant
  - Montagnes : bauxite → aluminium
  - Forêt géante : résine → caoutchouc
- [x] Machine à trois ou quatre entrées pour les objets complexes : ordinateur, moteur de fusée. **M**
- [x] Commandes sans fin après le dernier palier, payées en améliorations. **M**

## 4. Énergie

Le courant est global et sans fil.

- [x] Panneaux solaires, meilleurs dans le désert. **S**
- [x] Éoliennes, meilleures en altitude. **S**
- [x] Batteries. **S**
- [x] Centrale à carburant, une fois le pétrole en place. **M**
- [ ] À décider : poteaux et câbles. Plus réaliste, mais plus contraignant pour le joueur. **L**

## 5. Grottes

Le terrain est une grille de hauteurs : il ne peut contenir ni plafond ni tunnel. Une grotte sera donc un lieu séparé, avec une entrée dans l'île.

- [x] Une première grotte dans les montagnes : entrée, salle, lampe frontale, cristaux. **L**
- [ ] Gisements rares et épaves qu'on ne trouve que sous terre. **M** Épaves et géodes faites, gisements non.
- [x] Une grotte par biome : sel (désert), racines (forêt), galerie inondée (marais). **L**

## 6. Ambiance

- [x] Cycle jour et nuit, avec lampes à poser et phares du buggy. **L**
- [x] Météo : pluie dans le marais, neige en montagne, tempête de sable dans le désert. **M**
- [x] Musique discrète et sons propres à chaque biome. **M**
- [x] Décoration et circulation : fondations, passerelles, escaliers, murs, panneaux. **M**

## 7. Transport et carte

- [x] Train ou drones de fret entre les biomes et la base. **L**
- [x] Téléporteur ou tyrolienne pour le joueur. **M**
- [x] Repères à placer sur la carte. **S**
- [ ] Agrandir la carte, ou ajouter une deuxième île (volcan). **L** Seulement quand les biomes actuels servent vraiment à la production et que le transport suit.

## À prévoir côté technique

- [x] Regrouper les changements de sauvegarde : version 4, avec 48 numéros d'objet (37 à 47 libres). Les versions 1 à 3 se rechargent.
- [x] Mesurer une usine proche des 4 000 bâtiments (`bench/`). La limite reste à 4 000 : sur un M5 Pro, l'image prend 6 à 13 ms de carte graphique, et les tampons d'affichage seraient trop petits au-delà.
- Agrandir la carte touche la grille (512 × 512 sur 3 étages), le relief (321 × 321 points), la végétation et la sauvegarde.
