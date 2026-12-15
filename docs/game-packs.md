# Game packs

Each game the tracker supports is a **game pack**: a small set of JSON files in `data/games/<id>/`.

A pack holds **no encounter tables and no trainer teams**. You enter catches yourself, so the app only needs:
- the routes in the order you visit them;
- the boss fights with their level caps;
- a few settings for the game.

The Pokémon themselves (names in every language, types, stats, moves) come from the shared data and need nothing per game.

There are two ways to add a game:

- **Import it in the app.** New Run → *Import your own game*. It works on your own server only and needs no pull request. See [Importing a pack in the app](#importing-a-pack-in-the-app).
- **Contribute it to the repository.** Then everyone gets it. See [Contributing a pack](#contributing-a-pack).

## Files

| File | Required | What it holds |
| --- | --- | --- |
| `game.json` | yes | Name, generation, Pokédex range, sprites, move data |
| `routes.json` | yes | Every place you can get an encounter, in play order |
| `levelcaps.json` | yes | Every boss fight, in play order, with its level cap |
| `evolution-overrides.json` | no | Evolutions a ROM hack or randomizer changes |
| `encounters.json` | no | The wild Pokémon of each place, from the game data |
| `trainers.json` | no | The trainers of each place and their teams, from the game data |
| `locations.json` | no | The game's own location numbers mapped to route ids, for the auto-tracking from RetroArch |

### game.json

```json
{
  "id": "radical-red",
  "sort": 20,
  "kind": "romhack",
  "generation": 3,
  "dataGeneration": 9,
  "dexLimit": 386,
  "spriteSet": "emerald",
  "versionGroup": "emerald",
  "names": { "de": "Radical Red", "en": "Radical Red" }
}
```

| Field | Meaning |
| --- | --- |
| `id` | Folder name: lowercase letters, digits and dashes. An imported pack's id starts with `custom-`; that prefix is reserved for imports. |
| `sort` | Position in the game list. |
| `kind` | `official`, `romhack` or `fangame`. The game list is grouped by it. |
| `generation` | The game **engine**: the catch formula and the Poké Balls (1–9). |
| `dataGeneration` | Optional. The **data era**: the type chart, stats and move names. Set it when a hack runs modern data on an old engine, e.g. `generation: 3` and `dataGeneration: 9` for Fairy types on a FireRed base. Missing = same as `generation`. |
| `dexLimit` | The highest national-dex number you can catch. Pick lists stop there. |
| `spriteSet` | Which sprites the app downloads: `red-blue`, `crystal`, `emerald`, `firered-leafgreen`, `platinum`, `heartgold-soulsilver`, `black-white`, or `modern` (current sprites for every Pokémon). Pokémon and forms the chosen set does not have, such as a Gen 8 Pokémon in a Gen 3 hack, come from `modern`. |
| `versionGroup` | Which move and TM data the app uses: one of the main games (`red-blue`, `crystal`, `ruby-sapphire`, `emerald`, `firered-leafgreen`, `diamond-pearl`, `platinum`, `heartgold-soulsilver`, `black-white`, `black-2-white-2`, `x-y`, `omega-ruby-alpha-sapphire`, `sun-moon`, `ultra-sun-ultra-moon`, `sword-shield`, `brilliant-diamond-and-shining-pearl`, `scarlet-violet`), or `modern` (each Pokémon's moves from the newest game that has them, for hacks on current data). |
| `regionalForms` | Optional. `true` when Alolan, Galarian, Hisuian or Paldean forms are caught on routes: they are then listed beside the species when you enter a catch. Without it they can still be switched into on the Team tab, as long as `dataGeneration` is new enough. |
| `forms` | Optional. The alternate formes the game really has, as `pokemon.json` ids (10001 and up), for example `[10001, 10002, 10003]` for Deoxys' formes. Without it every forme of the game's species is offered, Alolan Raichu included; `[]` means none. |
| `missingBalls` | Optional. Balls of the generation's (or engine's) list that this game does not have, as ball ids, e.g. `["sport"]`. The catch calculator leaves them out. |
| `textLanguage` | Optional, ROM hacks only. The language of a hack translated from English (`de`, `fr`, `es` or `it`): its places, bosses and badges carry the translation's names under that language's key, every other key keeps the English ones. |
| `family` | Optional. Groups versions of one game (a translation, a difficulty, a mode, another hack version) that are separate packs: the New Run page shows them as one card with a version list. Every pack of the group has the same `family`, for example `"modern-emerald"`. A run keeps the pack it was made with. |
| `variant` | Required with `family`. This version's label in the version list, as a names object, for example `{ "de": "Deutsch", "en": "German" }`. |
| `variantOrder` | Optional, with `family`. The version's place in the list, low first (default 0). The first version is the one an English page picks; a page in another language picks the version whose `textLanguage` matches. |
| `familyNames` | Optional, with `family`. The card's name, when the first version's own name carries its version (`"Blazing Emerald v1.6"` → `"Blazing Emerald"`). Without it the card shows the first version's name. |
| `trainerSet` | Optional. The folder under `public/trainers/` for trainer pictures (default: the id). |
| `names` | The game's name. `de` and `en` are required; `fr`, `es` and `it` are optional and fall back to English. |

### routes.json

```json
[
  { "id": 1, "names": { "de": "Starter", "en": "Starter" }, "type": "static" },
  { "id": 2, "names": { "de": "Route 1", "en": "Route 1" }, "type": "route" },
  { "id": 3, "names": { "de": "Azuria-Höhle", "en": "Cerulean Cave" }, "type": "route", "postgame": true }
]
```

- `type: "route"` is a wild encounter. `"static"` is a gift, fossil, purchase or legendary; statics are exempt from the Species Clause.
- `postgame: true` hides the place behind the Encounter tab's post-game toggle.
- `region: "kanto"` marks a place in a second region the run may leave out (HeartGold/SoulSilver's Kanto). Such a game gets the rule "Include Kanto": on, these places get their own section and count towards the progress bar; off, they count as post-game. The same field on a level cap leaves that fight out of the Journey progress bar while Kanto is excluded.
- `optional: true` (static places only) marks a fixed encounter the game offers as a house rule, like Pokémon Odyssey's F.O.E.s. Such a game gets the rule "Optional statics" (off by default): on, these places count like every other static location; off, they are left out.
- **The order of the list is the play order** and may be changed at any time.
- **Ids are permanent.** Saved runs point at them. Never renumber or reuse an id; a new route gets the next free one, wherever it sits in the list.

### levelcaps.json

```json
[
  {
    "id": 1,
    "names": { "de": "Rocko", "en": "Brock" },
    "location": { "de": "Marmoria City", "en": "Pewter City" },
    "badge": { "de": "Felsorden", "en": "Boulder Badge" },
    "max_level": 14
  },
  {
    "id": 9,
    "names": { "de": "Lorelei", "en": "Lorelei" },
    "location": { "de": "Top Vier", "en": "Elite Four" },
    "badge": null,
    "max_level": 54
  }
]
```

- **Order:** one entry per boss fight, in play order.
- **`max_level`:** the level cap, which is the highest level on the boss's team. It is `null` for a fight without a cap, such as a rival battle in some rulesets.
- **`kind`:** optional: `"gym"`, `"league"` or `"other"`. The run rule "Level caps only for gyms and the League" keeps the caps of gyms and the League and shows every other fight without a level. Without the field a fight with a `badge` is a gym, the Elite Four block is the League and everything else is `other`, so it is only needed where that is wrong: a gym without a badge, a boss that stands in for a gym (kahunas, totem Pokémon), or a champion outside the Elite Four block.
- **`badge`:** the gym badge, or `null`.
- **Elite Four and Champion:** they use `"location": { "en": "Elite Four", ... }` and follow each other without gaps. The progress bar marks that block.
- **`sprite`:** optional. The German file name of the trainer picture when it differs from the German name.

### evolution-overrides.json

Evolutions a hack or randomizer changes, e.g. trade evolutions turned into level-ups:

```json
[
  { "from": 64, "to": 65, "comment": "Kadabra -> Alakazam", "category": "impossible", "method": { "kind": "level", "level": 37 } }
]
```

- **`category`:** one of `impossible` (trade evolutions replaced), `easier` (lowered levels), `timeBased` (day/night conditions dropped) or `noTrade` (the game's own option to evolve trade evolutions without trading, such as the German Modern Emerald translation's "Ohne Tausch"). Each has a switch in the Rules tab, shown only when the pack has changes in that category.
- **`category: "game"`:** how the game itself evolves the Pokémon, e.g. a ROM hack that turned Kadabra's trade into level 36. These always apply and have no switch. An entry for an evolution the shared table lacks adds it (a hack that gives a Pokémon a new evolution, or a new pre-evolution); `from` and `to` must belong to the same evolution family. The randomizer categories apply on top of them.
- For Gen 1-7 games, `node scripts/generate-randomizer-evolutions.mjs <gameId> --write` writes the list the Universal Pokemon Randomizer ZX's three evolution options produce; without `--write` it compares with the existing file.
- **`method.kind`:** `level` (`level`), `item` (`item`), `levelHeld` (`item`), `levelWith` (`name`), `levelMove` (`move`), `levelParty` (`species`), `levelLocation` (`location`), `happiness`, `trade`, `shed`, `beauty` or `other`. The field in brackets is required for that kind.

### encounters.json and trainers.json

What each place offers and who fights there, keyed by the route id of `routes.json`. A run sees them only when it plays the game without a randomizer (the New Run question, changeable on the Rules tab); with a randomizer they would be wrong.

```json
{ "12": [ { "method": "walk", "pokemonId": 16, "minLevel": 3, "maxLevel": 5, "chance": 20, "time": "day", "version": "firered" } ] }
```

- **`method`:** `walk`, `dark-grass`, `rustling`, `surf`, `rippling-surf`, `old-rod`, `good-rod`, `super-rod`, `rippling-fish`, `rock-smash`, `headbutt`, `honey`, `swarm`, `radar`, `radio` (HeartGold/SoulSilver's Hoenn/Sinnoh sound), `hidden-grotto`, `horde`, `sos`, `roaming`, `static`, `gift`, `egg`, `trade` or `other`.
- **Optional:** `chance` (percent of that method's encounters), `time` (`morning`, `day`, `night`), `season` (`spring`, `summer`, `autumn`, `winter`), `version` (a version-exclusive in a two-version pack) and `area` (`{ "en": "1F" }`, a part of a merged route).

```json
{ "7": [ { "name": { "en": "Roark" }, "class": { "en": "Leader" }, "levelCapId": 2, "variant": "starter-grass",
           "team": [ { "pokemonId": 95, "level": 14, "moves": ["rock-tomb"], "item": "sitrus-berry", "ability": "sturdy", "nature": "adamant" } ] } ] }
```

- **`levelCapId`:** the fight in `levelcaps.json` this trainer is (bosses only).
- **`variant`:** `starter-grass`, `starter-fire` or `starter-water` for a rival whose team depends on the player's starter (the team for the player who picked that starter); anything else names a hack's difficulty or split.
- **Optional:** `class`, `double`, `optional` (can be skipped), `partner` (a multi battle's ally). Per Pokémon: `moves` (up to 4), `item`, `ability`, `nature` - slugs as in `data/moves.json`, `data/items.json`, `data/abilities.json`, `data/natures.json` - and `bodyId` for an Infinite Fusion fusion (`pokemonId` is then its head). Leave out what the game does not have.
- **Ticks:** a run ticks a trainer as beaten by its class, name, variant and team. A pack update that leaves a trainer as it was keeps its tick; a changed trainer starts unticked.
- Names need English; other languages are optional.

### locations.json

Only Generation 3 and 4 packs need it, for the [auto-tracking](auto-tracking.md). A caught Pokémon carries the number of the place it was met (Gen 3: the map section, Gen 4: the location name's index); this file says which of the pack's routes that is:

```json
{ "source": "game data: HeartGold (German)", "sourceVersion": "game-data", "locations": { "177": [3], "180": [10, 11] } }
```

A number with several routes (a place with floors, a town with two gifts) lets the app pick by the caught species, or ask. The local tool that reads the names from the game data and matches them against `routes.json` lives outside the repository; a pack without the file simply has no auto-tracking.

### ROM hacks: their own stats, types and moves

The built-in ROM-hack packs carry more files:
- `data/shared/<id>-species.json`, referenced from `game.json` as `"speciesData"`, holds the Pokémon whose stats or types the hack changes; a second version of a hack can share the first one's own Pokémon with `"fakemonPack": "<id>"` (Blazing Emerald v1.6 uses v1.5.1's);
- `move-overrides.json` holds the moves whose power, accuracy, PP, type or category it changes (`accuracy: null` = never misses); fields it leaves out keep the base game's value for the pack's generation;
- `type-chart.json` is the hack's own type chart in the shape of `data/effectiveness.json` (German type names, `defender -> attacker -> multiplier`, neutral pairs left out). It wins over the data era's chart. It may name a hack's own type the app knows (Pokémon Odyssey's `Aether`), which then appears in the type lists of that pack only; a type the app does not know needs a code change; a chart without Fairy (Modern Emerald's Soullink mode plays modern data on the Gen III chart) also takes Fairy out of the type lists;
- `movesets.json` (`{ "<dex id>": [[level, "move-slug"], ...] }`) and `tm-compat.json` (`{ "move-slug": { "machine": { "kind": "tm" | "hm", "ids": [...] }, "tutor": [...] } }`) are the hack's own level-up moves and TM/HM/tutor compatibility, formes (ids from 10001) included where the game gives them their own list. They replace the version group's `data/movesets/<vg>.json` and `data/tm-compat/<vg>.json` for that pack, because hacks rewrite learnsets and reuse old move slots for new moves. The type coverage on the Overview and Kampf & Fang tabs is then built from `movesets.json`, with `move-overrides.json` deciding each move's type. A pack without them keeps the version group's tables.
- `custom-moves.json` holds moves only the hack has (New Generations' Ultra-punch, Unbound's Leech Fang, ...), in the shape of a `data/moves.json` entry: `type`, `damageClass`, `damaging`, `power`, `accuracy`, `pp`, `names` and `flavor` (the game's own description; both English only, other languages fall back to them). The pack's movesets and TM lists may name them; no other pack sees them. `custom-items.json` does the same for items only the hack has (`{ "<slug>": { "names": { "en": "..." } } }`), which its `trainers.json` may name. Official moves no version group here teaches (Let's Go's, Celebrate, Hold Back, ...) go into `data/moves.json` instead: `node scripts/generate-learnsets.mjs --add-moves <slug>...` fetches them from PokeAPI with all five languages.

The species files, movesets and TM lists of the hacks whose game data was checked come from that data; the rest come from nuzlocke.app's data via `node scripts/import-nuzlocke-app.mjs`. A rerun only creates missing files: an existing pack file is left alone (its generated version goes to the ignored `tmp/nuzlocke-app-import/` for comparing), since most were corrected by hand or from the game data since; `--overwrite` replaces them. A hack's changed evolutions sit in its `evolution-overrides.json` as `"game"` entries (see above). Pokémon only a hack has (Radical Red's Sevii forms, Blazing Emerald's Hoenn forms and new species, the Redux robots) live in `data/fakemon.json`, generated by the same script; they can be picked in their own pack only; a hack's form of a real species shows that species' sprite, marked as a placeholder, and a new species shows none. Packs you import or contribute cannot carry species data yet; open an issue if your hack needs it.

### Official games from the same source

Ruby/Sapphire, Diamond/Pearl, Black 2/White 2 and the games from X/Y to Scarlet/Violet are generated by the same script (`node scripts/import-nuzlocke-app.mjs official`). Their bosses and badges get their names in all five languages from two tables the script reads:
- **bosses:** `data/shared/trainer-names.json`, from PokéWiki (`scripts/generate-trainer-names.mjs`);
- **badges:** `data/shared/badge-names.json`, from PokéWiki (`scripts/generate-badge-names.mjs`).

### Place names of the official games

Every official game's routes and places carry their official names in all five languages. After an import, run `node scripts/localize-places.mjs`:
- it reads `data/shared/place-names.json` (PokéWiki, `node scripts/generate-place-names.mjs`), picks each place in the game's region and, where a place was renamed, the name of that game;
- numbered routes, Pokémon in a name ("Union Cave (Lapras)") and the route lists' own words ("Starter", "Roaming") follow rules in the script;
- labels that are not one place ("Totem Trial", "Driftveil Tournament Round 1") come from the hand-made `data/shared/place-name-overrides.json`, with the pages each one was checked against;
- it writes a report of every change and of every name it found nothing for; read it before committing.

`placeNames.test.ts` fails if an official game has a place name left in English only.

### ROM hacks are English

ROM hacks exist in English only, so their packs name places, bosses and badges in English in every language, as the player reads them in the game, and the app says so when one is picked. A boss keeps its trainer picture through `sprite` (the picture's file is named after the base game's German name).

## Writing a pack as a text list

You don't have to write JSON by hand. A plain text list works too; see [`docs/examples/game-pack-example.txt`](examples/game-pack-example.txt):

```text
[game]
id = example-hack
name = Example Hack
kind = romhack
generation = 3
dataGeneration = 9
dexLimit = 386
spriteSet = emerald
versionGroup = emerald
sort = 50

[routes]
# English ; German ; flags (static, postgame)
Starter ; Starter ; static
Route 1
Viridian Forest ; Vertania-Wald

[levelcaps]
# Boss (en ; de) | Place (en ; de) | Badge (en ; de) | Level cap
Brock ; Rocko | Pewter City ; Marmoria City | Boulder Badge ; Felsorden | 14
Lorelei | Elite Four ; Top Vier | | 54
```

The German name may be left out, and then the English one is used.

```bash
npm run pack -- from-text my-game.txt --out my-game.json   # text list -> pack file
npm run pack -- unbundle my-game.json                      # pack file -> data/games/<id>/
npm run pack -- bundle data/games/firered --out fr.json    # pack folder -> pack file (e.g. as a template)
npm run validate:packs                                     # check every pack
```

## Importing a pack in the app

1. Build a pack file: from a text list with `npm run pack -- from-text`, or by hand in the format above.
2. Give it an id starting with `custom-`, e.g. `"custom-radical-red"`.
3. In the app go to **New Run → Import your own game** and pick the file.
   - The app checks the file first and lists anything wrong.
   - Once accepted, the game appears in the list under *Your own games*.

**Where it is saved:**
- **On the server:** in a `custom-games` folder next to the database, so it survives updates. With Docker that is inside the `/app/db` volume.
- **In backups:** a run's backup carries its custom game along, and importing that backup on another server installs the game there too.
- **Public instance:** importing is not available there.

## Contributing a pack

1. Write the pack as a text list or as JSON and turn it into `data/games/<id>/` with `npm run pack -- unbundle`. Use an id without `custom-`.
2. Run `npm run validate:packs`. The same check runs automatically on every pull request.
3. Open a pull request and name your sources. The template has a checklist.

Not ready to write a pack? Open an issue with the *Add a game or ROM hack* template.

**Data from other projects:**
- Route lists and level caps are facts about a game, but a project's files can still carry a license.
- Copy from another tracker only if its license allows it (MIT, BSD and similar), and name the project in your pull request so it can be credited in `THIRD_PARTY_NOTICES.md`.
- Without a license, use such a source only to check your own list.
