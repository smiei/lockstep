---
title: Tous les interrupteurs de règles
description: Chaque interrupteur de l’onglet Règles, son effet et sa valeur par défaut.
sidebar:
  order: 8
---

L’onglet **Règles** rassemble les règles du run, regroupées par thème. Une étiquette en haut résume ce qui est actif. Tous les interrupteurs sont **informatifs** : ils pilotent les avertissements et l’affichage de l’application, sans jamais empêcher d’enregistrer. Tous les joueurs du run les partagent.

## Captures et clauses

| Interrupteur | Par défaut | Ce qu’il fait |
|---|---|---|
| Species Clause | activé | Avertit quand une famille d’évolution a déjà été utilisée. Détails : [clauses](../clauses/). |
| Species Clause par joueur | désactivé | Chaque joueur a sa propre clause (SoulLink). |
| Les liens capturés bloquent pour tous | désactivé | Avec « par joueur » : un lien formé épuise ses familles pour tout le monde. |
| Clause Chromatique | activé | Un chromatique est exempté de la Species Clause. |
| Statiques exemptés de la Species Clause | activé | Aucun avertissement de clause sur les cadeaux, fossiles et légendaires. |
| Surnoms | activé | Champ de surnom dans l’onglet Rencontres, surnoms affichés partout. |
| Règle du type principal | désactivé | Aucun type principal (le premier type d’un Pokémon) deux fois dans l’équipe, tous joueurs confondus ; une paire peut le partager. L’onglet Équipe signale les conflits. |

## Level caps

| Interrupteur | Par défaut | Ce qu’il fait |
|---|---|---|
| Limites de niveau uniquement pour les Arènes et la Ligue | activé | Les rivaux et méchants restent des étapes sans plafond. Voir [level caps](../level-caps/). |
| Écart de l’équipe par rapport à la limite | 2 | Le reste de l’équipe reste ce nombre de niveaux sous le plafond. |

## Vol à l’aveugle

| Interrupteur | Par défaut | Ce qu’il fait |
|---|---|---|
| Vol à l’aveugle | désactivé | Masque les comparaisons de types, listes et descriptions d’attaques. Voir [vol à l’aveugle](../blindflug/). |
| Verrouiller le vol à l’aveugle | désactivé | Le garde actif ; le bouton de l’en-tête ne peut pas le désactiver. |
| Masquer aussi les types des Pokémon | désactivé | Masque également les propres types des Pokémon. |

## Randomizer

| Interrupteur | Par défaut | Ce qu’il fait |
|---|---|---|
| Jeu randomisé | demandé | Demandé à la création du run. Seul un run non randomisé affiche les Pokémon sauvages des lieux et les équipes adverses. |
| Randomizer : évolutions impossibles modifiées | du run source | Les remplacements d’Universal Pokémon Randomizer ZX pour les évolutions par échange et autres évolutions impossibles. |
| Randomizer : évolutions facilitées | du run source | Les niveaux d’évolution abaissés par le randomizer. |
| Randomizer : évolutions temporelles supprimées | du run source | Conditions jour/nuit retirées. |

Les trois interrupteurs d’évolution existent pour tous les jeux officiels de la 1re à la 7e génération et reproduisent ce que fait le randomizer. Les changements d’évolution propres à un ROM hack s’appliquent toujours dans son pack.

## Run et jeu

| Interrupteur | Par défaut | Ce qu’il fait |
|---|---|---|
| Rencontres statiques | activé | Les lieux statiques apparaissent dans l’onglet Rencontres et comptent dans la progression. |
| Équipe libre (sans Nuzlocke) | désactivé | Pour une partie ordinaire : l’onglet Équipe reçoit un bouton « Ajouter un Pokémon ». |
| Inclure Kanto | activé | Or/Argent, Or HeartGold/Argent SoulSilver et leurs hacks : le run continue à Kanto. |
| Statiques optionnels | désactivé | Pokémon Odyssey : ses F.O.E. et boss marins comptent comme lieux statiques. |
| Option du jeu : évolutions par échange sans échange | activé | Packs dont le jeu a cette option (la traduction allemande de Modern Emerald) : les évolutions par échange se font en montant de niveau, les simples dès le niveau 37, les autres en tenant leur objet. |

Infinite Fusion ajoute quatre interrupteurs propres : voir [Infinite Fusion](../fusion/).

## Aussi dans l’onglet Règles

- **Noms des joueurs** : remplace « Joueur 1 / Joueur 2 » partout.
- **Règles maison** : les règles de ton groupe en texte (Markdown). « Charger le modèle » insère un règlement courant à adapter.
- **Règlements** : enregistre les interrupteurs et les règles maison, puis charge-les dans le run suivant en un clic (sans les noms des joueurs).
- **Export de l’ordre des rencontres** : l’ordre dans lequel tu as saisi les routes pour la première fois, en rapport pour corriger la liste de routes d’un jeu.
- **Une visite guidée** explique l’onglet groupe par groupe.
