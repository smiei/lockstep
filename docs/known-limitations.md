# Known limitations

What the route lists (wild Pokémon, trainers) and the opponent teams on the Journey do not cover, and why. Most of these are limits of the data sources, not bugs. Found something wrong that is not listed here? Please open an issue.

The route lists show only for a run that plays without a randomizer; with one they would be wrong.

## Which games list what

| Games | Wild Pokémon | Trainers |
| --- | --- | --- |
| Generations 1–7 (Red/Blue to Ultra Sun/Ultra Moon) | yes | every trainer on the route |
| Sword, Shield, Brilliant Diamond/Shining Pearl, Scarlet/Violet | yes | **only the level-cap fights** (gyms, rivals, villains, League) |
| ROM hacks on the GBA and DS (Radical Red, Renegade Platinum, Blaze Black, ...) | yes | every trainer on the route |
| Rising Ruby, Sinking Sapphire | yes | **only the level-cap fights** |
| Infinite Fusion (Classic, Remix) | yes | **only the level-cap fights**, fusions included |

## Where the data comes from

| Games | Wild Pokémon | Trainers |
| --- | --- | --- |
| Generations 1–5 | [PokéAPI](https://pokeapi.co/) | the games' own data (the pret decompilations for Generations 1–3) |
| Generations 6–7 | PokéAPI (Omega Ruby/Alpha Sapphire's water from the games' own data) | level-cap fights from the games' own data, the other trainers from [PokéWiki](https://www.pokewiki.de/)'s place articles |
| Sword, Shield, Brilliant Diamond/Shining Pearl, Scarlet/Violet | [pokemondb.net](https://pokemondb.net/location) | level-cap fights from PokéWiki |
| ROM hacks, Platinum Kaizo | the hacks' own data | the hacks' own data |
| Infinite Fusion | the game's own compiled data, placed by the reference tracker's lists | the game's own data |

The games' own data is as the game has it. PokéAPI, PokéWiki and pokemondb.net are maintained by hand: mostly right, but a wrong level or a missing trainer is possible.

Data read from a ROM hack's files is exactly the version the file was: Redux 1.0 and 1.4.1 each, Inclement Emerald Beta 1.1.3, Blazing Emerald 1.5.1 and 1.6, and so on. A newer release of a hack can differ.

## Only the level-cap fights

These games list the gyms, rivals, villains and the League, but not the ordinary trainers on a route:

- **Sword, Shield, Brilliant Diamond/Shining Pearl, Scarlet/Violet**
- **Rising Ruby, Sinking Sapphire:** the hacks change the trainers, and the wikis describe the original games.
- **Infinite Fusion:** the game's trainer data says nothing about where a trainer stands.

## Fights without a team

| Game | Fight | Why |
| --- | --- | --- |
| Infinite Fusion (Classic, Remix) | Chuck, Jasmine | the pack has no place for Cianwood City or Olivine City |
| Blaze Black 2 / Volt White 2 Redux (1.0) | Brycen, Lenora, Benga, rain trainer Porta | the copy the data was read from has no such fight |
| Glazed, Blazed Glazed | the Rankor fights, Cameron | the pack has no place for them |
| Inclement Emerald | most fights | the copy's teams do not match the documented level caps; only teams within three levels of their cap are linked |
| Every game | Totem Pokémon, Titans | wild bosses, no trainer |

## Details the lists leave out

- **Natures** in the Generation 3 and Generation 5 games: the games derive them in a way the app does not reproduce (Generation 3 from the letters of the trainer's and the Pokémon's names, so they differ between languages).
- **Abilities** in Generation 3, and in Generation 5 where the party does not set one.
- **Weather** in Sword/Shield's Wild Area: the source lists every species without it.
- **Chances** in the Switch games are the source's rarity figures, not the games' encounter slots; Scarlet/Violet groups its Pokémon by biome instead.
- **Headbutt trees** and gifts in Sacred Gold, Storm Silver and Renegade Platinum.
- **Infinite Fusion Remix** places its wild tables by the Classic maps they share, since the reference lists come from an older game version.
- Some **trainer class names** in French, Spanish and Italian come from the current games where the old one could not be found.
- **Pokémon Odyssey:** in-game trades, the Talrega training fights, the post-game rematches in Lixin's Café and the Abyssal God are not listed; the Super Rod's chances come from the hack's own sheet.
- **Pokémon FireRed: Rocket Edition:** stolen Pokémon have no list of their own (one counts as the encounter of the route its trainer stands on), the optional gym leaders are trainers on their towns without a level cap, and the fossils and in-game trades are not listed.
- **Pokémon Gaia:** in-game trades are not listed, the Heal, Quick, Dusk, Cherish, Park and Relic Balls the hack adds are not offered in Battle & Catch, and the move tutors have no compatibility list (only their moves).

## Pictures

- **Covers:** Heart & Soul, Modern Emerald, New Generations, Platinum Kaizo, Pokémon Odyssey, Pokémon FireRed: Rocket Edition, Pokémon Gaia and Run & Bun have no cover yet and show a drawn tile. The other ROM hacks and Infinite Fusion get theirs from SteamGridDB; a self-hosted instance needs its own API key for them ([ROM hack covers](self-hosting.md#rom-hack-covers)).
- **A ROM hack's own Pokémon** (in Radical Red, Blazing Emerald, Blaze Black 2 / Volt White 2 Redux and Pokémon Odyssey) have no sprite and show a placeholder.
- **Trainer pictures** come from Pokémon Showdown. A hack's own characters (in Unbound, Pokémon Odyssey and Pokémon Gaia, for example) and trainers Showdown has no picture for show their initial instead.

## Auto-tracking

- **ROM hacks:** only the hacks named under [supported games](auto-tracking.md#supported-games-and-emulators) can be taken over; the GBA hacks, Heart & Soul and Platinum Kaizo cannot.
