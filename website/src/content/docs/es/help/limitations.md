---
title: Limitaciones conocidas
description: Qué no cubren las listas de rutas ni los equipos rivales, y de dónde proceden los datos.
sidebar:
  order: 1
---

Los Pokémon salvajes de cada lugar y los equipos rivales solo se muestran en runs jugados **sin randomizer**; con uno serían incorrectos. La mayoría de limitaciones de abajo vienen de las fuentes de datos, no de errores. ¿Has encontrado algo mal que no figure aquí? Por favor, [abre un issue](https://github.com/smiei/lockstep/issues).

## De dónde proceden los datos

| Juegos | Pokémon salvajes | Entrenadores |
| --- | --- | --- |
| Generaciones 1–5 | [PokéAPI](https://pokeapi.co/) | datos propios de los juegos |
| Generaciones 6–7 | PokéAPI | combates de límite de nivel de los datos propios de los juegos; el resto de entrenadores de [PokéWiki](https://www.pokewiki.de/) |
| Espada, Escudo, Diamante Brillante/Perla Reluciente, Escarlata/Púrpura | [pokemondb.net](https://pokemondb.net/location) | combates de límite de nivel de PokéWiki |
| ROM hacks | datos propios de los hacks | datos propios de los hacks |
| Infinite Fusion | datos propios del juego | datos propios del juego |

Los datos leídos de un ROM hack corresponden exactamente a la versión de la que se extrajeron; una versión posterior del hack puede variar.

## Solo los combates de límite de nivel

Estos juegos listan los gimnasios, rivales, villanos y la Liga, pero no a los entrenadores corrientes de una ruta. La app lo indica bajo la lista de entrenadores:

- Espada, Escudo, Diamante Brillante/Perla Reluciente, Escarlata/Púrpura
- Rising Ruby, Sinking Sapphire
- Infinite Fusion

## Combates sin equipo

| Juego | Combate |
| --- | --- |
| Infinite Fusion | Aníbal, Yasmina |
| Blaze Black 2 / Volt White 2 Redux (1.0) | Junco, Aloe, Guayo, Porta |
| Glazed, Blazed Glazed | los combates de Rankor, Cameron |
| Inclement Emerald | la mayoría de combates (los equipos en los datos no coinciden con los límites documentados) |
| Todos los juegos | Pokémon dominantes de Alola y Paldea (jefes salvajes, sin entrenador) |

## Detalles que omiten las listas

- **Naturalezas** en los juegos de 3.ª y 5.ª generación, que las calculan de un modo que la app no reproduce.
- **Habilidades** en la 3.ª generación, y en la 5.ª cuando el equipo no fija una.
- **Clima** en el Área Silvestre de Espada/Escudo.
- **Probabilidades** en los juegos de Switch: son las cifras de rareza de la fuente; Escarlata/Púrpura agrupa sus Pokémon por bioma.
- **Árboles de Golpe Cabeza** y regalos en Sacred Gold, Storm Silver y Renegade Platinum.
- **Pokémon Odyssey:** no aparecen los intercambios del juego, los combates de entrenamiento de Talrega, las revanchas tras los créditos en el Lixin's Café ni el Abyssal God; las probabilidades de la Supercaña vienen de la hoja del propio hack.
- **Pokémon FireRed: Rocket Edition:** los Pokémon robados no tienen lista propia (uno cuenta como el encuentro de la ruta donde está su entrenador), los líderes de gimnasio opcionales son entrenadores de su ciudad sin límite de nivel y no aparecen los fósiles ni los intercambios del juego.
- **Pokémon Gaia:** no aparecen los intercambios del juego, Combate y captura no ofrece las Sana, Veloz, Ocaso, Gloria, Parque y Reliquia Ball que añade el hack, y los tutores de movimientos no tienen lista de compatibilidad (solo sus movimientos).

## Imágenes

- **Portadas:** Heart & Soul, Modern Emerald, New Generations, Platinum Kaizo, Pokémon Odyssey, Pokémon FireRed: Rocket Edition, Pokémon Gaia y Run & Bun aún no tienen portada y muestran un mosaico dibujado. Los demás ROM hacks e Infinite Fusion la toman de SteamGridDB; una instancia autoalojada necesita para ello su propia clave de API ([portadas de los ROM hacks](https://github.com/smiei/lockstep/blob/master/docs/self-hosting.md#rom-hack-covers)).
- **Los Pokémon propios de un ROM hack** (en Radical Red, Blazing Emerald, Blaze Black 2 / Volt White 2 Redux y Pokémon Odyssey) no tienen sprite y muestran un marcador.
- **Las imágenes de entrenadores** vienen de Pokémon Showdown. Los personajes propios de un hack (por ejemplo en Unbound, Pokémon Odyssey y Pokémon Gaia) y los entrenadores sin imagen en Showdown muestran su inicial en su lugar.

## Seguimiento automático desde el juego

- **Probado con juegos reales:** Rojo Fuego, Esmeralda, Oro HeartGold y Platino con RetroArch, mGBA y BizHawk. Rubí, Zafiro, Verde Hoja, Diamante, Perla, Plata SoulSilver y los hacks usan la misma técnica, pero aún no se han jugado enteros; DeSmuME es [experimental](../../tracking/desmume/).
- **ROM hacks:** solo se pueden tomar del juego los hacks que aparecen en [juegos](../../tracking/overview/#juegos); los hacks de GBA, Heart & Soul y Platinum Kaizo no.
- **Las medallas de Kanto en Oro HeartGold/Plata SoulSilver**, y en la 4.ª generación los rivales, villanos y la Liga, no se marcan solos con el seguimiento automático; siguen siendo manuales.
- **Los juegos aleatorizados** generan más avisos pidiendo la ruta, porque la especie ya no permite deducir a cuál de las entradas de un lugar corresponde.
- **Los huevos criados** llevan como lugar de encuentro el sitio donde eclosionaron; Lockstep puede sugerirlos allí.
