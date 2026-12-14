---
title: Tutti gli interruttori delle regole
description: Ogni interruttore nella scheda Regole, cosa fa e il suo valore predefinito.
sidebar:
  order: 8
---

La scheda **Regole** raccoglie le regole della run, raggruppate per tema. Un'etichetta in alto riassume cosa è attivo. Tutti gli interruttori sono **informativi**: gestiscono avvisi e visualizzazione, ma non ti impediscono mai di salvare. Tutti i giocatori della run li condividono.

## Catture e clausole

| Interruttore | Predefinito | Cosa fa |
|---|---|---|
| Species Clause | attivo | Avvisa quando una famiglia evolutiva è già stata usata. Dettagli: [clausole](../clauses/). |
| Species Clause per giocatore | disattivo | Ogni giocatore ha la propria clausola (SoulLink). |
| I link catturati bloccano per tutti | disattivo | Con «per giocatore»: un link formato esaurisce le sue famiglie per tutti. |
| Clausola Shiny | attivo | Uno shiny è esente dalla Species Clause. |
| Statici esenti dalla Species Clause | attivo | Nessun avviso della clausola su regali, fossili e leggendari. |
| Soprannomi | attivo | Campo soprannome nella scheda Incontri, soprannomi mostrati ovunque. |
| Regola del tipo primario | disattivo | Nessun tipo primario (il primo tipo di un Pokémon) due volte nella squadra, contando tutti i giocatori; una coppia può condividerlo. La scheda Squadra segnala i conflitti. |

## Level cap

| Interruttore | Predefinito | Cosa fa |
|---|---|---|
| Limiti di livello solo per Palestre e Lega | attivo | Rivali e cattivi restano tappe senza cap. Vedi [level cap](../level-caps/). |
| Distanza della squadra dal limite | 2 | Il resto della squadra resta di questi livelli sotto il cap. |

## Volo cieco

| Interruttore | Predefinito | Cosa fa |
|---|---|---|
| Volo cieco | disattivo | Nasconde efficacia dei tipi, liste delle mosse e descrizioni. Vedi [volo cieco](../blindflug/). |
| Blocca il volo cieco | disattivo | Lo tiene sempre attivo; il pulsante nell'intestazione non può disattivarlo. |
| Nascondi anche i tipi dei Pokémon | disattivo | Nasconde anche i tipi propri dei Pokémon. |

## Randomizer

| Interruttore | Predefinito | Cosa fa |
|---|---|---|
| Gioco randomizzato | richiesto | Chiesto alla creazione della run. Solo una run non randomizzata mostra i Pokémon selvatici dei luoghi e le squadre avversarie. |
| Evoluzioni impossibili modificate | dalla run di origine | La sostituzione di Universal Pokémon Randomizer ZX per le evoluzioni tramite scambio e altre evoluzioni impossibili. |
| Evoluzioni facilitate | dalla run di origine | I livelli di evoluzione abbassati dal randomizer. |
| Evoluzioni a tempo rimosse | dalla run di origine | Condizioni giorno/notte rimosse. |

I tre interruttori delle evoluzioni esistono per ogni gioco ufficiale dalla Gen 1 alla 7 e replicano il comportamento del randomizer. Le modifiche alle evoluzioni di un ROM hack si applicano sempre nel suo pacchetto.

## Run e gioco

| Interruttore | Predefinito | Cosa fa |
|---|---|---|
| Incontri statici | attivo | I luoghi statici compaiono nella scheda Incontri e contano per l'avanzamento. |
| Squadra libera (senza Nuzlocke) | disattivo | Per una partita normale: la scheda Squadra riceve il pulsante «Aggiungi Pokémon». |
| Includi Kanto | attivo | Oro/Argento, Oro HeartGold/Argento SoulSilver e i loro hack: la run continua a Kanto. |
| Statici opzionali | disattivato | Pokémon Odyssey: i suoi F.O.E. e boss marini contano come luoghi statici. |
| Opzione del gioco: evoluzioni per scambio senza scambio | attivo | Pacchetti il cui gioco ha questa opzione (la traduzione tedesca di Modern Emerald): le evoluzioni per scambio avvengono salendo di livello, quelle semplici dal livello 37, le altre tenendo il loro strumento. |

Infinite Fusion aggiunge quattro interruttori propri: vedi [Infinite Fusion](../fusion/).

## Altro nella scheda Regole

- **Nomi dei giocatori** sostituiscono «Giocatore 1 / Giocatore 2» ovunque.
- **Regole della casa**: le regole del tuo gruppo in formato testo (Markdown). «Carica predefinito» inserisce un regolamento comune da adattare.
- **Regolamenti**: salva interruttori e regole della casa e caricali nella run successiva con un clic (senza i nomi dei giocatori).
- **Esportazione dell'ordine degli incontri**: l'ordine in cui hai inserito i percorsi per la prima volta, come report per correggere la lista dei percorsi di un gioco.
- **Un tour guidato** spiega la scheda gruppo per gruppo.
