---
title: Known limitations
description: What the route lists and opponent teams do not cover, and where their data comes from.
sidebar:
  order: 1
---

The places' wild Pokémon and the opponents' teams show only for a run played **without a randomizer**; with one they would be wrong. Most limits below come from the data sources, not from bugs. Found something wrong that is not listed? Please [open an issue](https://github.com/smiei/lockstep/issues).

## Where the data comes from

| Games | Wild Pokémon | Trainers |
| --- | --- | --- |
| Generations 1–5 | [PokéAPI](https://pokeapi.co/) | the games' own data |
| Generations 6–7 | PokéAPI | level-cap fights from the games' own data, the other trainers from [PokéWiki](https://www.pokewiki.de/) |
| Sword, Shield, Brilliant Diamond/Shining Pearl, Scarlet/Violet | [pokemondb.net](https://pokemondb.net/location) | level-cap fights from PokéWiki |
| ROM hacks | the hacks' own data | the hacks' own data |
| Infinite Fusion | the game's own data | the game's own data |

Data read from a ROM hack is exactly the version it was read from; a newer release of the hack can differ.

## Only the level-cap fights

These games list the gyms, rivals, villains and the League, but not the ordinary trainers on a route. The app says so under the trainer list:

- Sword, Shield, Brilliant Diamond/Shining Pearl, Scarlet/Violet
- Rising Ruby, Sinking Sapphire
- Infinite Fusion

## Fights without a team

| Game | Fight |
| --- | --- |
| Infinite Fusion | Chuck, Jasmine |
| Blaze Black 2 / Volt White 2 Redux (1.0) | Brycen, Lenora, Benga, Porta |
| Glazed, Blazed Glazed | the Rankor fights, Cameron |
| Inclement Emerald | most fights (the teams in the data do not match the documented caps) |
| Every game | Totem Pokémon and Titans (wild bosses, no trainer) |

## Details the lists leave out

- **Natures** in Generation 3 and 5 games, which derive them in a way the app does not reproduce.
- **Abilities** in Generation 3, and in Generation 5 where the team does not set one.
- **Weather** in Sword/Shield's Wild Area.
- **Chances** in the Switch games are the source's rarity figures; Scarlet/Violet groups its Pokémon by biome.
- **Headbutt trees** and gifts in Sacred Gold, Storm Silver and Renegade Platinum.
- **Pokémon Odyssey:** in-game trades, the Talrega training fights, the post-game rematches in Lixin's Café and the Abyssal God are not listed; the Super Rod's chances come from the hack's own sheet.
- **Pokémon FireRed: Rocket Edition:** stolen Pokémon have no list of their own (one counts as the encounter of the route its trainer stands on), the optional gym leaders are trainers on their towns without a level cap, and the fossils and in-game trades are not listed.
- **Pokémon Gaia:** in-game trades are not listed, the Heal, Quick, Dusk, Cherish, Park and Relic Balls the hack adds are not offered in Battle & Catch, and the move tutors have no compatibility list (only their moves).

## Pictures

- **Covers:** Heart & Soul, Modern Emerald, New Generations, Platinum Kaizo, Pokémon Odyssey, Pokémon FireRed: Rocket Edition, Pokémon Gaia and Run & Bun have no cover yet and show a drawn tile. The other ROM hacks and Infinite Fusion get theirs from SteamGridDB; a self-hosted instance needs its own API key for them ([ROM hack covers](https://github.com/smiei/lockstep/blob/master/docs/self-hosting.md#rom-hack-covers)).
- **A ROM hack's own Pokémon** (in Radical Red, Blazing Emerald, Blaze Black 2 / Volt White 2 Redux and Pokémon Odyssey) have no sprite and show a placeholder.
- **Trainer pictures** come from Pokémon Showdown. A hack's own characters (in Unbound, Pokémon Odyssey and Pokémon Gaia, for example) and trainers Showdown has no picture for show their initial instead.

## Auto-tracking from the game

- **Checked with real games:** FireRed, Emerald, HeartGold and Platinum through RetroArch, mGBA and BizHawk. Ruby, Sapphire, LeafGreen, Diamond, Pearl, SoulSilver and the hacks use the same technique but have not been played through yet; DeSmuME is [experimental](../../tracking/desmume/).
- **ROM hacks:** only the hacks named under [games](../../tracking/overview/#games) can be taken over; the GBA hacks, Heart & Soul and Platinum Kaizo cannot.
- **Kanto badges in HeartGold/SoulSilver**, and in Generation 4 rivals, villains and the League, are not ticked off by auto-tracking; they stay manual.
- **Randomized games** bring more notes asking for the route, because the species no longer tells which of a place's entries is meant.
- **Bred eggs** carry the place they hatched as their met location; Lockstep may suggest them there.
