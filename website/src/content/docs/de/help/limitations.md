---
title: Bekannte Grenzen
description: Was die Routenlisten und Gegnerteams nicht abdecken, und woher ihre Daten kommen.
sidebar:
  order: 1
---

Die wilden Pokémon der Orte und die Teams der Gegner erscheinen nur in einem Run **ohne Randomizer**; mit einem wären sie falsch. Die meisten Grenzen unten kommen von den Datenquellen, nicht von Fehlern. Etwas falsch, das hier nicht steht? Bitte [ein Issue öffnen](https://github.com/smiei/lockstep/issues).

## Woher die Daten kommen

| Spiele | Wilde Pokémon | Trainer |
| --- | --- | --- |
| Generationen 1–5 | [PokéAPI](https://pokeapi.co/) | die eigenen Daten der Spiele |
| Generationen 6–7 | PokéAPI | Level-Cap-Kämpfe aus den eigenen Daten der Spiele, die übrigen Trainer aus dem [PokéWiki](https://www.pokewiki.de/) |
| Schwert, Schild, Strahlender Diamant/Leuchtende Perle, Karmesin/Purpur | [pokemondb.net](https://pokemondb.net/location) | Level-Cap-Kämpfe aus dem PokéWiki |
| ROM-Hacks | die eigenen Daten der Hacks | die eigenen Daten der Hacks |
| Infinite Fusion | die eigenen Daten des Spiels | die eigenen Daten des Spiels |

Daten aus einem ROM-Hack entsprechen genau der Version, aus der sie gelesen wurden; eine neuere Version des Hacks kann abweichen.

## Nur die Level-Cap-Kämpfe

Diese Spiele führen Arenen, Rivalen, Schurken und die Liga, aber nicht die normalen Trainer auf den Routen. Die App sagt das unter der Trainerliste:

- Schwert, Schild, Strahlender Diamant/Leuchtende Perle, Karmesin/Purpur
- Rising Ruby, Sinking Sapphire
- Infinite Fusion

## Kämpfe ohne Team

| Spiel | Kampf |
| --- | --- |
| Infinite Fusion | Chuck, Jasmine (Infinite Fusion nennt sie englisch) |
| Blaze Black 2 / Volt White 2 Redux (1.0) | Brycen, Lenora, Benga, Porta |
| Glazed, Blazed Glazed | die Rankor-Kämpfe, Cameron |
| Inclement Emerald | die meisten Kämpfe (die Teams in den Daten passen nicht zu den dokumentierten Caps) |
| Jedes Spiel | Herrscher-Pokémon und Titanen (wilde Bosse, kein Trainer) |

## Was die Listen weglassen

- **Wesen** in Spielen der Generationen 3 und 5, die sie auf eine Weise ableiten, die die App nicht nachbildet.
- **Fähigkeiten** in Generation 3, und in Generation 5, wo das Team keine festlegt.
- **Wetter** in der Naturzone von Schwert/Schild.
- **Chancen** in den Switch-Spielen sind die Seltenheitsangaben der Quelle; Karmesin/Purpur ordnet seine Pokémon nach Biom.
- **Kopfnuss-Bäume** und Geschenke in Sacred Gold, Storm Silver und Renegade Platinum.
- **Pokémon Odyssey:** Tausche im Spiel, die Trainingskämpfe in Talrega, die Revanchen nach dem Abspann im Lixin's Café und der Abyssal God fehlen; die Chancen der Superangel stammen aus der Tabelle des Hacks.
- **Pokémon FireRed: Rocket Edition:** Gestohlene Pokémon haben keine eigene Liste (eins zählt als Begegnung der Route, auf der sein Trainer steht), die optionalen Arenaleiter stehen ohne Level-Cap als Trainer in ihrer Stadt, Fossilien und Tausche im Spiel fehlen.
- **Pokémon Gaia:** Tausche im Spiel fehlen, die Heil-, Flott-, Finster-, Jubel-, Park- und Relikt-Bälle des Hacks bietet Kampf & Fang nicht an, und für die Attacken-Lehrer gibt es keine Liste, wer was lernen kann (nur ihre Attacken).

## Bilder

- **Cover:** Heart & Soul, Modern Emerald, New Generations, Platinum Kaizo, Pokémon Odyssey, Pokémon FireRed: Rocket Edition, Pokémon Gaia und Run & Bun haben noch kein Cover und zeigen eine gezeichnete Kachel. Die anderen ROM-Hacks und Infinite Fusion bekommen ihres von SteamGridDB; eine selbst gehostete Instanz braucht dafür einen eigenen API-Schlüssel ([Cover der ROM-Hacks](https://github.com/smiei/lockstep/blob/master/docs/self-hosting.md#rom-hack-covers)).
- **Die eigenen Pokémon eines ROM-Hacks** (in Radical Red, Blazing Emerald, Blaze Black 2 / Volt White 2 Redux und Pokémon Odyssey) haben kein Sprite und zeigen einen Platzhalter.
- **Trainerbilder** kommen von Pokémon Showdown. Eigene Figuren eines Hacks (etwa in Unbound, Pokémon Odyssey und Pokémon Gaia) und Trainer, für die Showdown kein Bild hat, zeigen stattdessen ihren Anfangsbuchstaben.

## Aus dem Spiel übernehmen

- **Im echten Spiel geprüft** sind Feuerrot, Smaragd, HeartGold und Platin über RetroArch, mGBA und BizHawk. Rubin, Saphir, Blattgrün, Diamant, Perl, SoulSilver und die Hacks nutzen dieselbe Technik, sind aber noch nicht durchgespielt; DeSmuME ist [experimentell](../../tracking/desmume/).
- **ROM-Hacks:** übernehmen lassen sich nur die Hacks, die unter [Spiele](../../tracking/overview/#spiele) stehen; die GBA-Hacks, Heart & Soul und Platinum Kaizo nicht.
- **Kanto-Orden in HeartGold/SoulSilver** und in Generation 4 Rivalen, Schurken und die Liga hakt die Übernahme nicht ab; das bleibt Handarbeit.
- **Randomisierte Spiele** bringen mehr Meldungen zur Routenwahl, weil die Art nicht verrät, welcher Eintrag eines Ortes gemeint ist.
- **Selbst gezüchtete Eier** tragen als Fundort den Ort, an dem sie geschlüpft sind; Lockstep kann sie dort vorschlagen.
