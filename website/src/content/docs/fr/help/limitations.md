---
title: Limites connues
description: Ce que les listes de routes et les équipes adverses ne couvrent pas, et d’où viennent leurs données.
sidebar:
  order: 1
---

Les Pokémon sauvages des lieux et les équipes adverses ne s’affichent que pour un run joué **sans randomizer** ; avec un randomizer, ils seraient faux. La plupart des limites ci-dessous viennent des sources de données, pas de bugs. Tu as repéré une erreur qui n’est pas listée ici ? N’hésite pas à [ouvrir une issue](https://github.com/smiei/lockstep/issues).

## D’où viennent les données

| Jeux | Pokémon sauvages | Dresseurs |
| --- | --- | --- |
| Générations 1–5 | [PokéAPI](https://pokeapi.co/) | les données propres aux jeux |
| Générations 6–7 | PokéAPI | combats de level cap issus des jeux, les autres Dresseurs issus de [PokéWiki](https://www.pokewiki.de/) |
| Épée, Bouclier, Diamant Étincelant/Perle Scintillante, Écarlate/Violet | [pokemondb.net](https://pokemondb.net/location) | combats de level cap issus de PokéWiki |
| ROM hacks | les données propres aux hacks | les données propres aux hacks |
| Infinite Fusion | les données propres au jeu | les données propres au jeu |

Les données lues depuis un ROM hack correspondent exactement à la version dont elles ont été extraites ; une version plus récente du hack peut différer.

## Uniquement les combats de level cap

Ces jeux listent les Arènes, les rivaux, les méchants et la Ligue, mais pas les Dresseurs ordinaires des routes. L’application l’indique sous la liste des Dresseurs :

- Épée, Bouclier, Diamant Étincelant/Perle Scintillante, Écarlate/Violet
- Rising Ruby, Sinking Sapphire
- Infinite Fusion

## Combats sans équipe

| Jeu | Combat |
| --- | --- |
| Infinite Fusion | Chuck, Jasmine |
| Blaze Black 2 / Volt White 2 Redux (1.0) | Zhu (Brycen), Aloé (Lenora), Guayo (Benga), Porta |
| Glazed, Blazed Glazed | les combats de Rankor, Cameron |
| Inclement Emerald | la plupart des combats (les équipes dans les données ne correspondent pas aux caps documentés) |
| Tous les jeux | Pokémon Dominants d’Alola et de Paldea (boss sauvages, pas de Dresseur) |

## Détails absents des listes

- **Les natures** dans les jeux de 3e et 5e générations, qui les calculent d’une manière que l’application ne reproduit pas.
- **Les talents** en 3e génération, et en 5e génération lorsque l’équipe n’en fixe aucun.
- **La météo** dans les Terres Sauvages d’Épée/Bouclier.
- **Les probabilités** dans les jeux Switch sont les indices de rareté de la source ; Écarlate/Violet regroupe ses Pokémon par biome.
- **Les arbres à Coup d’Boule** et cadeaux dans Sacred Gold, Storm Silver et Renegade Platinum.
- **Pokémon Odyssey :** les échanges en jeu, les combats d’entraînement de Talrega, les revanches d’après-générique au Lixin’s Café et l’Abyssal God ne sont pas listés ; les chances de la Super Canne viennent du tableau du hack.
- **Pokémon FireRed: Rocket Edition :** les Pokémon volés n’ont pas de liste à eux (un vol compte comme la rencontre de la route où se tient son dresseur), les champions d’arène facultatifs sont des dresseurs de leur ville sans level cap, et les fossiles et échanges en jeu ne sont pas listés.
- **Pokémon Gaia :** les échanges en jeu ne sont pas listés, les Soin, Rapide, Sombre, Mémoire, Parc et Rétro Balls ajoutées par le hack ne sont pas proposées dans Combat & capture, et les maîtres des capacités n’ont pas de liste de compatibilité (seulement leurs capacités).

## Images

- **Jaquettes :** Heart & Soul, Modern Emerald, New Generations, Platinum Kaizo, Pokémon Odyssey, Pokémon FireRed: Rocket Edition, Pokémon Gaia et Run & Bun n’ont pas encore de jaquette et affichent une tuile dessinée. Les autres ROM hacks et Infinite Fusion prennent la leur sur SteamGridDB ; une instance auto-hébergée a besoin de sa propre clé d’API pour cela ([jaquettes des ROM hacks](https://github.com/smiei/lockstep/blob/master/docs/self-hosting.md#rom-hack-covers)).
- **Les Pokémon propres à un ROM hack** (dans Radical Red, Blazing Emerald, Blaze Black 2 / Volt White 2 Redux et Pokémon Odyssey) n’ont pas de sprite et affichent un espace réservé.
- **Les images de Dresseurs** viennent de Pokémon Showdown. Les personnages propres à un hack (par exemple dans Unbound, Pokémon Odyssey et Pokémon Gaia) et les Dresseurs sans image sur Showdown affichent leur initiale à la place.

## Suivi automatique depuis le jeu

- **Testé sur de vrais jeux :** Rouge Feu, Émeraude, Or HeartGold et Platine avec RetroArch, mGBA et BizHawk. Rubis, Saphir, Vert Feuille, Diamant, Perle, Argent SoulSilver et les hacks utilisent la même technique mais n’ont pas encore été joués de bout en bout ; DeSmuME est [expérimental](../../tracking/desmume/).
- **ROM hacks :** seuls les hacks cités sous [jeux](../../tracking/overview/#jeux) peuvent être repris ; les hacks GBA, Heart & Soul et Platinum Kaizo non.
- **Les badges de Kanto dans Or HeartGold/Argent SoulSilver**, ainsi qu’en 4e génération les rivaux, les méchants et la Ligue, ne sont pas cochés par le suivi automatique ; ils restent manuels.
- **Les jeux randomisés** génèrent plus de notes demandant la route, car l’espèce ne permet plus de savoir quelle entrée d’un lieu est concernée.
- **Les œufs issus de la pension** portent le lieu où ils ont éclos comme lieu de rencontre ; Lockstep peut donc les proposer à cet endroit.
