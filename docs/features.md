# Features in detail

[← Back to the README](../README.md)

The tracker is organised in tabs. Every tab works on the run currently selected in the header, and every device that has that run open sees changes live.

## Encounter

Catch one Pokémon per route and player.

- **Per entry:** the catch-time status (Caught / Killed / Fled) and an optional nickname, limited to the in-game 10 characters.
- **Route list:**
  - Static locations (gifts, fossils, legendaries) are pre-marked from the game data.
  - Post-game areas are collapsed by default.
  - HeartGold/SoulSilver, Gold/Silver, Sacred Gold and Storm Silver show Johto and Kanto as their own sections. With the rule **Include Kanto** off, Kanto counts as post-game: it collapses here, comes after everything else on the Journey tab and leaves the progress bars, badges and next level cap.
  - "Open only" hides finished routes, but keeps two in view: the route you are editing, and the route of the newest catch. Evolving or renaming a Pokémon on the Team tab does not count as a new entry.
  - A search field narrows the list. It ignores accents and also finds a place by its English name.
  - Every route is a tray whose frame and badge show its outcome: open (dashed), waiting for a player, caught, or lost.
- **Species Clause:** conflicts show a warning and never block a save.
- **Buttons on each entry:**
  - the bin clears a mistaken entry;
  - the *i* opens the Pokémon's detail card;
  - the sparkle marks a catch as shiny when the Shiny Clause is on. A shiny is exempt from the Species Clause and does not lock its family for others.
- **Custom routes** add places a game pack does not list.
- **What a place offers and who fights there**, under each route, for a run that plays without a randomizer (asked when the run is created, changeable on the Rules tab):
  - "Found here" lists the wild Pokémon by method (grass, surf, rods, swarm, Poké Radar, HeartGold/SoulSilver's radio, gifts ...) with levels, chances and time of day; a species the Species Clause has used up is greyed out.
  - A tap on a species there enters it for the route, as picking it in the search field does: solo at once, with two or more players after choosing whom it is for; replacing a player's entry asks first. The small "i" beside it opens its info card.
  - "Trainers" lists the route's trainers with their teams, opening to item, ability, nature and moves. Each trainer can be ticked as beaten (one tick for the whole run, kept in backups); the list counts beaten/all ("Trainer · 1/3"). Blindflug hides moves and abilities. In a game that lists only its level-cap fights, the trainer list says so.
  - Which games have which lists:
    - wild Pokémon: every main game, the ROM hacks and Infinite Fusion (Scarlet/Violet by biome; Sword/Shield's Wild Area without its weather);
    - every trainer: generations 1-7 and the ROM hacks on the GBA and DS;
    - **only the level-cap fights** (gyms, rivals, villains, League): Sword, Shield, Brilliant Diamond/Shining Pearl, Scarlet/Violet, Rising Ruby, Sinking Sapphire and Infinite Fusion, where a fused opponent shows as its fusion.
  - Generations 1-5 and the ROM hacks come from the games' own data; the 3DS games' route trainers and the Switch games' lists from PokéWiki and pokemondb.net. What the lists leave out: [known limitations](known-limitations.md).
  - Natures are missing for Generation 3 and 5 games, which derive them in a way the app does not reproduce.

## Team

A drawer of six team slots, and below it the **Box** (alive, off the team) and the **Memorial** (dead). Each slot holds a whole link: its Pokémon side by side with their specimen label (route number, collectors, types, base stats).

- **Mark as dead:**
  - In SoulLink you pick which player lost their Pokémon, with undo, and can record a cause of death for the Memorial.
  - The catch-time status stays untouched.
- **Evolve and devolve**, with the evolution method. The evolve button glows when a level evolution is reachable within the level cap you have earned. Devolving is in the Box (with "Show team" also for the team), not on the team's trays.
- **Sorting and filtering:**
  - for the Box and Memorial column: an "evolvable only" filter and a type filter;
  - "Show team" lists the team members in the Box too, framed in green and marked with their slot, so one sort ranks every living link;
  - sorting by encounter order, by current base-stat total (BST), or by the BST once fully evolved.
- **Filling the team:** new links and solo catches join a free team slot automatically while the team is not full.
- **Broken pairs** (one player caught, the other fled or killed) never appear here, because that link never formed. The surviving catch stays on the Encounter tab.
- **Free team mode** turns the tab into a plain team builder for runs that are not a Nuzlocke at all.
- **Battle sets and the damage calc:**
  - every Pokémon gets a "Battle set" button: level, nature, ability, held item, four moves, IVs and EVs, limited to what the game's generation has (DVs and no natures before Gen 3);
  - the auto-tracking fills them in from the game (Gen 3 to 5); a correction by hand stays until the game shows new values;
  - "Damage calc" next to the team heading shows each player's team in Showdown's text format, copies it and links to calc.pokemonshowdown.com in the game's generation. Pokémon without a set go with species and the next level cap; a fusion goes as its head.

## Battle & Catch

Enter a Pokémon once per card, then switch between **Wild** and **Trainer**. A **+** adds another independent card.

**Wild** is a catch-chance calculator.
- **Inputs:** ball, HP, level and status condition.
- **Formula:** the run's own generation (Gen 1, Gen 2, Gen 3/4, Gen 5 to 9, or Infinite Fusion's own code). From Gen 5 a ball's chance is about (rate ÷ 255)^0.75, kinder than before.
- **Ball list:** depends on the game. HeartGold/SoulSilver bring back the Gen 2 Apricorn balls, Sun/Moon add the Beast Ball, Brilliant Diamond/Shining Pearl keep Diamond/Pearl's list; every game from Gen 4 on has the Cherish Ball.
- **ROM hacks with their own capture engine:** Radical Red and Unbound (Complete FireRed Upgrade) and Run & Bun and Inclement Emerald (pokeemerald-expansion) offer every ball up to Gen 8 (Unbound has no Sport Ball) and use their engine's own capture code, critical captures included. On Radical Red and Unbound a Pokémon above your own level is caught at ×0.1 until the League is beaten (a switch on the card).
- **Ultra Beasts:** the Beast Ball gives ×5 against them, every other ball only ×0.1. The calculator recognizes them by itself.
- **Gen 8 and 9:** a bonus against wild Pokémon below level 20 (Gen 8) or 13 (Gen 9), and a field for your badges, filled in from the run's defeated gym leaders.
  - Sword/Shield and BDSP: without the eighth badge, a wild Pokémon above your own Pokémon's level is caught at only ×0.1. Sword/Shield also refuse the throw altogether above level 20 + 5 per badge.
  - Scarlet/Violet: more than 5 levels above your obedience limit, ×0.8 per badge you would still need.
- **Conditional balls** (Repeat, Dusk, Dive, Fast, Love, Moon, …) have a "condition met?" checkbox, so their bonus only counts when it applies.
- **Recording a catch:** "Pokémon caught?" records the Pokémon as caught on an open route, once per player in SoulLink.

**Trainer** is a battle scout. It shows:
- the opponent's types and its damaging attack types by level;
- the full type matrix, Gen 1 chart included; tapping a type at the top or on the left highlights its column or row (again to undo);
- a team-matchup table: how well each of your Pokémon takes that opponent's attacks (under blind flight it gives way to your team as a row of pictures, each opening that Pokémon's info card);
- a ⚠ warning for Self-Destruct and Explosion learners.

**The fight in your game** (with [auto-tracking](auto-tracking.md), Generation 3 to 5; Gen 5 without the status condition): while you fight, a line at the top shows the opponent's species, level, HP and status. **Use** puts it on a card (wild: the catch calculator, trainer: the scout), and the card follows the game for this Pokémon, this fight or always, until you change it yourself or press **Stop**. In a SoulLink each device takes one player's fight.

## TMs

Pick a move **by name** and see which of your living Pokémon can learn it by TM, HM or move tutor.

- **Why by name:** TM numbers are reshuffled by randomizers.
- **What the data is:** the original game data, not the ROM's actual mapping. A randomizer re-rolls TM compatibility, so this is a clean reference, or a house rule ("TM compatibility follows the original games"). ROM hacks show their own TM, HM and tutor lists, taken from the hack's own game data.
- **Display:** split per player in SoulLink, with TM, HM and tutor labelled.

## Pokédex

A sortable table with rank by base-stat total, a search, and filters for available, locked (Species Clause) and legendary Pokémon.

Each row opens a detail card with:
- types, base stats and rank;
- type weaknesses;
- evolutions with their conditions;
- the full level-up move list with localized move names.
- in a run with the Species Clause: whether the family is already used up, for which players, and by whose encounter on which route.

## Journey

Boss battles with their level caps and trainer pictures, laid out as a route: gym leaders, the rival, Team Rocket and the Elite Four as stations on one line, gyms as their badge, with "you are here" before the next open fight.

- Below the route the next fight is shown large, with its cap, the team level and a button to mark it as beaten; beside it the last fight won (with the date and the team that won it) and the next three.
- Click a station to mark it as defeated, or to undo that. The app notes when, and with which team, for the Statistics page.
- By default only gym leaders and the League set a level cap; rivals and villains stay on the route as stations to tick off, with their level small and in brackets. The rule and the team's distance to the cap are on the Rules tab.
- Every entry that grants a badge lights it up on the Overview tab.
- For a run without a randomizer whose pack knows the teams (every main game, the ROM hacks and Infinite Fusion), the next fight shows the opponent's team below it; a rival's team follows the players' starters. A few fights of some hacks have no team, where the copy the data was read from does not have them.

## Overview

A per-run dashboard. In a SoulLink run every number also breaks down per player. From top to bottom:

1. **Run sheet:**
   - the next level cap, big, with the fight's name and place, the team level and the last cap reached;
   - progress bars for routes and the journey, and the badges earned so far;
   - a table per player: catches, deaths, team BST and bank BST (everything caught and alive but off the team), each now and once fully evolved.
2. **Team score:** per player 0–100 from strength (base stat total per team slot, empty slots count 0), defence (types someone resists, shared weaknesses) and offence (how many of the game's Pokémon, with both their types, at least two team members hit super-effectively, from the moves in each battle set or else those learnable by the last cap reached). Where the pack has the next level-cap fight's team and the run plays unrandomized, a second score rates the team against it and names the opponents nobody hits super-effectively. Hidden under Blindflug.
3. **Team coverage:**
   - defensive weaknesses (a table per player, folded until opened);
   - offensive gaps: types nobody on the team hits super-effectively, judged against the last level cap you reached.
4. **Memorial:** every fallen Pokémon by nickname, with who lost it, the cause, and the fight that was next on the journey when it died.
5. **Evolution items:** per player, every item (stones, held and trade items) the living Pokémon on the team and in the box still need for the rest of their evolution line, grouped by item. Branches (Eevee, Gloom) are marked as one option. Each entry jumps to the Pokémon on the Team tab.

A **Statistics** page (button in the Overview's header) reads like the screen after a match: a banner with the verdict (victory, defeat or still on the road, since when) and the fights won; per player a scorecard with catches, missed encounters (fled or defeated) and deaths in large figures, the catch rate as a bar and a curve of the catches along the journey with every death as a red dot; in SoulLink **awards** for the most catches, the fewest deaths and the best catch rate; and a **hall of fame** with every fight, the team it was won with and what each player caught, missed and lost on the stretch up to it. Teams are recorded from 6.0 on; fights won before that show their date only.

## Rules

Per-run rule toggles, grouped by theme (catching and clauses, level caps, Blindflug, randomizer, run and game) under a label that lists the rules in force. They are informational: they drive warnings and visibility, and never block a save. Available rules:
- **Species Clause.** In SoulLink it can apply per player, optionally with "caught links lock for everyone".
- **Shiny Clause** and **nicknames.**
- **Primary Type Rule** (off by default): no primary type twice on the team, across all players; the Pokémon of one pair may share it. The Team tab marks a clash on the team and on Box cards that would cause one.
- **Randomizer evolution options** (PokeRandoZX's "impossible evolutions changed", "evolutions made easier" and "time-based evolutions removed"), for every official Gen 1–7 game and generated from the randomizer's own code; a game without such a list (the Switch games, ROM hacks) does not show them. Off for a run that has nothing to copy its rules from (the first run of a fresh install); a new run otherwise takes the rules of the run it was created from.
- **A ROM hack's own evolutions** (Kadabra at level 36 in Renegade Platinum, Poliwhirl to Politoed with King's Rock in Blaze Black, ...) come from the hack's own game data and always apply in its pack; the evolve button and the Pokédex show the hack's method.
- **Static encounters** and their clause exemption.
- **Level caps only for gyms and the League** (on by default) and the **team's distance to the cap**: one Pokémon may reach the cap, the rest stay that many levels below it (0–10, default 2).
- **Include Kanto** (only in games with Kanto as a second region, see the Encounter tab).
- **Optional statics** (only in games that offer fixed encounters as a house rule, like Pokémon Odyssey's F.O.E.s; off by default).

On top of the toggles:
- **Blind flight** hides everything the app works out for you: type matchups, move lists and descriptions. **Lock blind flight** (nested under it) keeps it on for runs played without any help: the header button can no longer switch it off for a quick peek, only the rule itself can. **Hide Pokémon types too** (also nested under it, and settable in advance while blind flight is off) takes away the Pokémon's own types as well - on the team, in the Pokédex (its type column), in Battle & Catch, and the Team tab's type filter - leaving the encounter and link tracking and the plain type chart.
- **Player names** replace "Player 1 / Player 2" everywhere.
- **House rules** are a Markdown section, edited in the browser.
- **Rule presets** carry a rule set from one playthrough to the next.
- **A guided tour** explains the Rules tab group by group. It is offered on the first visit and can be started again from the tab's header or from Settings.
- **Encounter order export:** the order in which routes were first entered is always recorded; the Rules tab exports it as a report for correcting a game pack's route list.

## Runs, games and players

- **Start page:** the house icon next to the logo opens the collection: every run as a card with its game's cover, its team, route progress, badges, next level cap and deaths, played-last first. Each card can mark its run as won - it becomes a Hall of Fame entry with a gold seal, frame and label dated the day it was won - or lost (greyed out, struck through, a red frame and a red "Lost" stamp across its team). Either way it keeps its place in the list, "Open only" at the top hides both, and "Resume" takes the mark back. Deleting a run takes two clicks on its card: Delete, then Delete for good. A fresh install starts there with a short welcome instead of an empty run. A link without a run (and the installed app) opens the run played last.
- **Runs and players:** any number of runs, each a SoulLink for 2, 3 or 4 players or a solo run, chosen at creation.
- **New Run page:** the games as a grid of covers, grouped into official games, ROM hacks, fan games and your own, with a search field and a generation filter. Versions of one game (a German translation, a Hard mode, another hack version) are one card with the number of versions on it; a click picks the version in the page's language, and a Version field switches it. Beside it the run's name, mode, players and the run whose rules it starts with (or the default rules). Every new run answers whether the game is randomized: the route lists and opponent teams are shown only for a run that plays it unrandomized, and an older run is asked once when its game has such lists.
- **Guided tour:** a device that has not seen it is offered a short tour through the tabs, and a second one about fusions once an Infinite Fusion run is open. Both can be declined and started again from Settings.
- **Game covers** show in the game picker, on the start page and on the Overview. A pack of two games (Red/Blue, X/Y, Scarlet/Violet, ...) shows both covers in one, split diagonally. They are downloaded on the first start; a ROM hack without a cover shows a drawn tile, or your own picture (see [self-hosting](self-hosting.md#game-covers)).
- **Game packs:** each run plays one game pack: every main-series game from Red/Blue/Yellow to Scarlet/Violet, 33 ROM hack packs (Blazing Emerald as v1.5.1 and v1.6, Modern Emerald on Normal and Hard, in English and in a German translation, which also comes in its Soullink mode, Heart & Soul, Unbound and Pokémon Gaia in English and in a German translation, Pokémon Odyssey on Normal and Hard), and the fan game Pokémon Infinite Fusion (Classic and Remix). The full list is in the [README](../README.md#supported-games).
- **Your own games:** New Run → *Import your own game* adds a ROM hack or any other game from a pack file (route list + boss level caps, see [game packs](game-packs.md)). It is checked before it is saved, appears under *Your own games*, and travels inside the backups of runs that play it.
- **Checked against the games:** route lists (statics, gifts and legendaries included; places with only water or fishing encounters come after the rod or Surf), level caps, and each ROM hack's species data, evolutions, moves, level-up moves, TMs and tutors were checked against the games' own data where it was available. A hack's own moves show with the game's own description, in English.
- **Generation-aware mechanics:** the type chart (Gen 1 quirks included), the catch formula and balls, which Pokémon are obtainable, and era-appropriate sprites.
- **Historical values:** these are something PokéAPI cannot give you, because it only serves today's values. Correction tables roll back:
  - the Gen 6 Fairy re-typings;
  - the base-stat buffs;
  - later catch-rate changes;
  - moves that were renamed or re-typed after the era being played.
- **Gen 1** keeps its single Special stat.

## Pokémon Infinite Fusion

- **Fusing:** two of your catches can be fused into one battle unit: fuse, swap head and body, split. The result has the fused name, types and stats and the community's fusion sprite.
- **Wild fusions:** a catch can already *be* a fusion: "caught as a fusion" on the Encounter tab, or always on with the randomizer rule "Fuse everything".
- **One unit:** fusions die, take team slots and appear in the Memorial as one unit.
- **SoulLink:** a pairing stays tied to the route.
- **Game data:** stats, types, catch rates, move lists, TM compatibility, level caps and the capture formula with the game's 40 balls all come from the game's own data files.

## Professor Oak Challenge

- **A run option** (New Run → More): before each badge, catch and evolve every Pokémon the game lets you get by then. The Encounter tab shows the list instead of the routes.
- **Mewlax's lists**, from their [Professor Oak Challenge Guides](https://www.reddit.com/r/ProfessorOak/comments/bj6yeh/professor_oak_challenge_guides/), used with their permission: every official game, each edition on its own (HeartGold/SoulSilver without the Pokéwalker, Sword/Shield with the Expansion Pass), and Emerald Kaizo, Inclement Emerald and Radical Red (read from the guides' text, marked approximate). Notes in English as in the guide, section titles in all five languages.
- **Per player**, synced live and kept in backups; catches from the run count by themselves, with the stages they evolved through. Once a choice (starter, fossil) is started, the other options are greyed out.

## Auto-tracking from the game

- **From the emulator:** RetroArch (mGBA and melonDS DS cores), or a Lua script in mGBA, BizHawk or DeSmuME; Generation 3 to 5, every Western language version: catches, evolutions, nicknames, the team and badges are entered from the running game; deaths and catches it cannot place come as notes to confirm.
- **Your choice per run:** catches, badges and deaths each automatically, only as a suggestion, or not at all. Scripts download filled in; BizHawk gets a starter file. Switching on mid-run matches what you entered by hand.
- **Only reads**, on a self-hosted Lockstep only; addresses limited to this computer, the home network and Tailscale. Details: [auto-tracking](auto-tracking.md).

## Stream overlay

- **For OBS:** team, graveyard with a death counter per player, badges with the next fight, counters and "Run / Best", live, on a see-through page. Made for one to three players.
- **Its own link:** a read-only key per run that works without logging in; replacing it makes the old one stop working.
- **Builder:** pick widgets, players, layout, size and language with a live preview; each widget can be its own browser source. Details: [stream overlay](overlay.md).

## Installable app (PWA)

- **Install:** add it to the home screen on Android and iOS, or install it on the desktop. It gets its own icon and no browser chrome.
- **Caching:** a service worker caches sprites and badges, but never run data, which is always live.
- **Requirement:** installing needs HTTPS. See [self-hosting](self-hosting.md#https-and-installing-the-app).

## Backup and import

- **Export:** the current run or all runs as a file.
- **Import:** adds the runs it contains without ever overwriting existing ones.
- **Rule presets** travel with every backup. An import adds the presets this server does not have yet; one with the same name stays as it is.

## Appearance

- **Accounts (optional):** a self-hosted installation can ask people to log in, so that everybody lists only their own runs. A fresh installation asks once; friends register with an invite code, and a run's link is the invitation to play along. See [self-hosting](self-hosting.md#accounts-optional).
- **Settings** (the gear) is a page of its own: the open run (rename, copy its link, back it up, delete it), theme, shell colour, UI size, language, tab order, backups, installing the app, the version, and links to report a bug or suggest a feature. The theme switch also sits beside the gear.
- **Shell colour:** bottle green, Poké Ball red, blue or yellow, chosen per device in Settings (the gear). The side rail, the buttons and the page's tint follow, and so does the logo in the rail. The server can set the colour every device starts with (`DEFAULT_SHELL_COLOR`, see [self-hosting](self-hosting.md#environment-variables)).
- **Side rail:** on a desktop it carries the tabs and the next level cap with the team level beside it ("24 / 22"; the phone's top bar shows the same), and under it the old cap: the team level of the last fight won. An arrow at its foot folds it away, a small tab on the left edge brings it back; remembered per device.
- **Light and dark** follow the device until switched by hand. Switching back to the device's own mode follows the device again.

## Languages

The interface, Pokémon, routes, trainers and badges are available in German, English, French, Spanish and Italian. The picker is in Settings, and a fresh install also offers it on the welcome page, each language named in its own words. Until someone picks one, a browser tab uses the server's `DEFAULT_LANGUAGE` (or else the device language), and the installed app uses the phone's language. A device in none of the five languages gets English.

German and English are reviewed by hand. French, Spanish and Italian are **machine-translated** in the interface and may contain mistakes there. The app says so once per device and under the language buttons. **Pokémon names are official in every language**, because they come from PokéAPI, and so are the **place names of the official games**, taken from PokéWiki for each game.

**ROM hacks** exist in English only, so the app names their places, trainers and badges in English in every language, exactly as the game shows them, and says so on the New Run page and on the Encounter tab.
