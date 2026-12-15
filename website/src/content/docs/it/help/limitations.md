---
title: Limitazioni note
description: Cosa non coprono le liste dei percorsi e le squadre avversarie, e da dove provengono i dati.
sidebar:
  order: 1
---

I Pokémon selvatici dei luoghi e le squadre degli avversari compaiono solo in una run giocata **senza randomizer**; con un randomizer sarebbero sbagliati. Quasi tutti i limiti sotto dipendono dalle fonti dei dati, non da bug. Hai trovato un errore non elencato? [Apri una segnalazione](https://github.com/smiei/lockstep/issues).

## Da dove arrivano i dati

| Giochi | Pokémon selvatici | Allenatori |
| --- | --- | --- |
| Generazioni 1–5 | [PokéAPI](https://pokeapi.co/) | dati dei giochi stessi |
| Generazioni 6–7 | PokéAPI | scontri dei level cap dai dati dei giochi, gli altri allenatori da [PokéWiki](https://www.pokewiki.de/) |
| Spada, Scudo, Diamante Lucente/Perla Splendente, Scarlatto/Violetto | [pokemondb.net](https://pokemondb.net/location) | scontri dei level cap da PokéWiki |
| ROM hack | dati degli hack stessi | dati degli hack stessi |
| Infinite Fusion | dati del gioco stesso | dati del gioco stesso |

I dati letti da un ROM hack corrispondono esattamente alla versione da cui sono stati estratti; una versione più recente dell'hack può differire.

## Solo gli scontri dei level cap

Questi giochi elencano Palestre, rivali, cattivi e Lega, ma non i normali allenatori sui percorsi. L'app lo indica sotto la lista degli allenatori:

- Spada, Scudo, Diamante Lucente/Perla Splendente, Scarlatto/Violetto
- Rising Ruby, Sinking Sapphire
- Infinite Fusion

## Lotte senza squadra

| Gioco | Lotta |
| --- | --- |
| Infinite Fusion | Furio, Jasmine |
| Blaze Black 2 / Volt White 2 Redux (1.0) | Silvano, Aloè, Sanzo, Porta |
| Glazed, Blazed Glazed | gli scontri di Rankor, Cameron |
| Inclement Emerald | la maggior parte delle lotte (le squadre nei dati non corrispondono ai cap documentati) |
| Tutti i giochi | Pokémon dominanti di Alola e Paldea (boss selvatici, senza allenatore) |

## Dettagli omessi dalle liste

- **Nature** nei giochi di generazione 3 e 5, che le ricavano in un modo che l'app non riproduce.
- **Abilità** in generazione 3, e in generazione 5 dove la squadra non ne imposta una.
- **Meteo** nelle Terre Selvagge di Spada/Scudo.
- **Probabilità** nei giochi Switch: riportano i valori di rarità della fonte; Scarlatto/Violetto raggruppa i Pokémon per bioma.
- **Alberi da Bottintesta** e regali in Sacred Gold, Storm Silver e Renegade Platinum.
- **Pokémon Odyssey:** mancano gli scambi nel gioco, gli scontri di allenamento di Talrega, le rivincite dopo i titoli di coda al Lixin's Café e l'Abyssal God; le probabilità del Superamo vengono dal foglio del hack.
- **Pokémon FireRed: Rocket Edition:** i Pokémon rubati non hanno una lista propria (uno conta come l'incontro del percorso in cui si trova il suo allenatore), i capipalestra facoltativi sono allenatori della loro città senza level cap, e mancano i fossili e gli scambi nel gioco.
- **Pokémon Gaia:** mancano gli scambi nel gioco, Lotta e cattura non offre le Cura, Velox, Scuro, Pregio, Parco e Antica Ball aggiunte dall'hack, e gli insegnanti di mosse non hanno una lista di compatibilità (solo le loro mosse).

## Immagini

- **Copertine:** Heart & Soul, Modern Emerald, New Generations, Platinum Kaizo, Pokémon Odyssey, Pokémon FireRed: Rocket Edition, Pokémon Gaia e Run & Bun non hanno ancora una copertina e mostrano una tessera disegnata. Gli altri ROM hack e Infinite Fusion prendono la loro da SteamGridDB; un'istanza self-hosted ha bisogno per questo di una propria chiave API ([copertine dei ROM hack](https://github.com/smiei/lockstep/blob/master/docs/self-hosting.md#rom-hack-covers)).
- **I Pokémon propri di un ROM hack** (in Radical Red, Blazing Emerald, Blaze Black 2 / Volt White 2 Redux e Pokémon Odyssey) non hanno uno sprite e mostrano un segnaposto.
- **Le immagini degli allenatori** vengono da Pokémon Showdown. I personaggi propri di un hack (per esempio in Unbound, Pokémon Odyssey e Pokémon Gaia) e gli allenatori senza immagine su Showdown mostrano invece la loro iniziale.

## Tracciamento automatico dal gioco

- **Verificato con giochi reali:** Rosso Fuoco, Smeraldo, Oro HeartGold e Platino tramite RetroArch, mGBA e BizHawk. Rubino, Zaffiro, Verde Foglia, Diamante, Perla, Argento SoulSilver e gli hack usano la stessa tecnica ma non sono ancora stati giocati dall'inizio alla fine; DeSmuME è [sperimentale](../../tracking/desmume/).
- **ROM hack:** si possono riprendere solo gli hack elencati in [giochi](../../tracking/overview/#giochi); gli hack GBA, Heart & Soul e Platinum Kaizo no.
- **Le medaglie di Kanto in Oro HeartGold/Argento SoulSilver**, e in generazione 4 i rivali, i cattivi e la Lega, non vengono spuntati dal tracciamento automatico e restano manuali.
- **I giochi randomizzati** generano più avvisi che chiedono il percorso, perché la specie non rivela più quale voce di un luogo intendere.
- **Le uova schiuse** portano come luogo d'incontro quello della schiusa; Lockstep potrebbe suggerirle lì.
