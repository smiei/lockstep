import { readFileSync, readdirSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  BUNDLE_FORMAT,
  SPRITE_SET_IDS,
  formatIssue,
  validateBundle,
  validatePackParts,
  type PackContext,
} from "@/lib/gamePack";

// Every pack in data/games/ must pass the same validator the in-app import
// uses. This file is what `npm run validate:packs` and the validate-packs
// GitHub Action run, so a contributed pack is checked on every pull request.
const root = process.cwd();
const gamesDir = path.join(root, "data", "games");
const read = (file: string) => JSON.parse(readFileSync(file, "utf-8"));

const pokemon = read(path.join(root, "data", "pokemon.json")) as { id: number; baseId?: number }[];
const ctx: PackContext = {
  maxDexId: Math.max(...pokemon.filter((p) => p.baseId === undefined).map((p) => p.id)),
  versionGroups: readdirSync(path.join(root, "data", "movesets")).map((f) => f.replace(/\.json$/, "")),
};

// What a pack's encounters.json/trainers.json may name: its species (national
// dex up to dexLimit, their formes, every pack-own Pokémon) and its moves.
const allMoves = Object.keys(read(path.join(root, "data", "moves.json")));
const allFakemon = (read(path.join(root, "data", "fakemon.json")).fakemon as { id: number }[]).map((f) => f.id);
const slugs = (file: string, key: string) => new Set(Object.keys(read(path.join(root, "data", file))[key]));
const itemIds = slugs("items.json", "items");
const abilityIds = slugs("abilities.json", "abilities");
const natureIds = slugs("natures.json", "natures");
function packContext(dir: string, game: { dexLimit: number }): PackContext {
  const species = new Set<number>(allFakemon);
  for (const p of pokemon) if ((p.baseId ?? p.id) <= game.dexLimit) species.add(p.id);
  const custom = path.join(dir, "custom-moves.json");
  const moves = new Set([...allMoves, ...(existsSync(custom) ? Object.keys(read(custom)) : [])]);
  const ownItems = path.join(dir, "custom-items.json");
  const items = existsSync(ownItems) ? new Set([...itemIds, ...Object.keys(read(ownItems))]) : itemIds;
  return { ...ctx, speciesIds: species, moveIds: moves, itemIds: items, abilityIds, natureIds };
}

describe("game packs in data/games", () => {
  for (const id of readdirSync(gamesDir)) {
    it(`${id} is a valid pack`, () => {
      const dir = path.join(gamesDir, id);
      const optional = (file: string) => (existsSync(path.join(dir, file)) ? read(path.join(dir, file)) : undefined);
      const game = read(path.join(dir, "game.json"));
      const issues = validatePackParts(
        {
          game,
          routes: read(path.join(dir, "routes.json")),
          levelcaps: read(path.join(dir, "levelcaps.json")),
          evolutionOverrides: optional("evolution-overrides.json"),
          encounters: optional("encounters.json"),
          trainers: optional("trainers.json"),
          locations: optional("locations.json"),
        },
        packContext(dir, game),
      );
      const errors = issues.filter((issue) => issue.level === "error").map(formatIssue);
      expect(errors).toEqual([]);
      expect(read(path.join(dir, "game.json")).id).toBe(id);
    });
  }

  it("lists exactly the sprite sets download-sprites.mjs can fetch", () => {
    const script = readFileSync(path.join(root, "scripts", "download-sprites.mjs"), "utf-8");
    const block = script.slice(script.indexOf("const SPRITE_SETS = {"), script.indexOf("};", script.indexOf("const SPRITE_SETS = {")));
    const keys = [...block.matchAll(/^\s+"?([a-z-]+)"?: \{/gm)].map((m) => m[1]);
    expect([...keys].sort()).toEqual([...SPRITE_SET_IDS].sort());
  });
});

describe("validateBundle", () => {
  const good = () => ({
    format: BUNDLE_FORMAT,
    version: 1,
    game: {
      id: "custom-test-hack",
      sort: 100,
      kind: "romhack",
      generation: 3,
      dataGeneration: 9,
      dexLimit: 386,
      spriteSet: "emerald",
      versionGroup: "emerald",
      names: { de: "Test", en: "Test" },
    },
    routes: [
      { id: 1, names: { de: "Route 1", en: "Route 1" }, type: "route" },
      { id: 2, names: { de: "Geschenk", en: "Gift" }, type: "static" },
    ],
    levelcaps: [
      { id: 1, names: { de: "A", en: "A" }, location: { de: "X", en: "X" }, badge: null, max_level: 12 },
      { id: 2, names: { de: "B", en: "B" }, location: { de: "Top Vier", en: "Elite Four" }, badge: null, max_level: 60 },
    ],
  });
  const custom: PackContext = { ...ctx, custom: true, builtInIds: ["firered"] };

  it("accepts a well-formed custom pack", () => {
    expect(validateBundle(good(), custom).filter((i) => i.level === "error")).toEqual([]);
  });

  it("rejects what would break the app", () => {
    const bad = good();
    bad.game.id = "firered";
    bad.game.spriteSet = "gameboy";
    bad.routes[1].id = 1;
    (bad.routes[0].names as Record<string, string>).en = "";
    bad.levelcaps[0].max_level = 250;
    const messages = validateBundle(bad, custom).filter((i) => i.level === "error").map((i) => `${i.file}:${i.at}`);
    expect(messages).toEqual(
      expect.arrayContaining([
        "game:id",
        "game:spriteSet",
        "routes:routes[1].id",
        "routes:routes[0].names.en",
        "levelcaps:levelcaps[0].max_level",
      ]),
    );
  });

  it("accepts encounter and trainer tables keyed by the pack's own ids", () => {
    const pack = {
      ...good(),
      encounters: {
        "1": [
          { method: "walk", pokemonId: 16, minLevel: 2, maxLevel: 4, chance: 20, time: "day", version: "firered" },
          { method: "surf", pokemonId: 72, minLevel: 5, maxLevel: 40, area: { en: "North" } },
        ],
      },
      trainers: {
        "1": [
          { name: { en: "Joey" }, class: { en: "Youngster" }, team: [{ pokemonId: 19, level: 4 }] },
          {
            name: { en: "Roark" },
            levelCapId: 1,
            variant: "starter-grass",
            double: false,
            team: [{ pokemonId: 95, level: 12, moves: ["rock-tomb"], item: "sitrus-berry", ability: "sturdy", nature: "adamant" }],
          },
        ],
      },
    };
    const known: PackContext = { ...custom, speciesIds: new Set([16, 19, 72, 95]), moveIds: new Set(["rock-tomb"]) };
    expect(validateBundle(pack, known).filter((i) => i.level === "error").map(formatIssue)).toEqual([]);
  });

  it("names every broken encounter and trainer entry", () => {
    const pack = {
      ...good(),
      encounters: {
        "9": [],
        "1": [{ method: "fly", pokemonId: 999, minLevel: 9, maxLevel: 3, chance: 0, time: "dusk" }],
      },
      trainers: {
        "2": [
          { name: { de: "Nur Deutsch" }, levelCapId: 7, team: [] },
          { name: { en: "Ace" }, variant: "Starter Grass", team: [{ pokemonId: 19, level: 0, moves: ["a", "b", "c", "d", "e"] }] },
          { name: { en: "Ace" }, team: [{ pokemonId: 19, level: 5, moves: ["tackle", "made-up"], item: "Sitrus Berry" }] },
        ],
      },
    };
    const known: PackContext = { ...custom, speciesIds: new Set([19]), moveIds: new Set(["tackle"]) };
    const at = validateBundle(pack, known).filter((i) => i.level === "error").map((i) => `${i.file}:${i.at}`);
    expect(at).toEqual(
      expect.arrayContaining([
        "encounters:9",
        "encounters:1[0].method",
        "encounters:1[0].pokemonId",
        "encounters:1[0].maxLevel",
        "encounters:1[0].chance",
        "encounters:1[0].time",
        "trainers:2[0].name.en",
        "trainers:2[0].levelCapId",
        "trainers:2[0].team",
        "trainers:2[1].variant",
        "trainers:2[1].team[0].level",
        "trainers:2[1].team[0].moves",
        "trainers:2[2].team[0].moves[1]",
        "trainers:2[2].team[0].item",
      ]),
    );
  });

  it("refuses a file that is not a pack at all", () => {
    expect(validateBundle({ runs: [] }, custom)[0].at).toBe("format");
  });

  it("keeps the custom- prefix for imports and out of the repository", () => {
    const repoPack = good();
    expect(validateBundle(repoPack, ctx).some((i) => i.at === "id" && i.level === "error")).toBe(true);
    repoPack.game.id = "test-hack";
    expect(validateBundle(repoPack, custom).some((i) => i.at === "id" && i.level === "error")).toBe(true);
  });
});

describe("npm run pack -- from-text", () => {
  it("turns the documented example list into a valid pack", () => {
    const out = execFileSync(process.execPath, ["scripts/pack-tool.mjs", "from-text", "docs/examples/game-pack-example.txt"], {
      cwd: root,
      encoding: "utf-8",
    });
    const pack = JSON.parse(out);
    const errors = validateBundle(pack, ctx).filter((issue) => issue.level === "error").map(formatIssue);
    expect(errors).toEqual([]);
    expect(pack.routes).toHaveLength(6);
    expect(pack.levelcaps[1]).toMatchObject({ names: { en: "Brock", de: "Rocko" }, max_level: 14 });
    expect(pack.levelcaps[0].badge).toBeNull();
  });

  it("round-trips a repository pack through bundle", () => {
    const out = execFileSync(process.execPath, ["scripts/pack-tool.mjs", "bundle", "data/games/firered"], { cwd: root, encoding: "utf-8" });
    expect(validateBundle(JSON.parse(out), ctx).filter((issue) => issue.level === "error")).toEqual([]);
  });
});

describe("ROM-hack extras (move-overrides.json, speciesData)", () => {
  const moves = read(path.join(root, "data", "moves.json")) as Record<string, unknown>;
  // a hack's own Pokémon (data/fakemon.json) count too: species data and movesets may name them
  const fakemonIds = (read(path.join(root, "data", "fakemon.json")).fakemon as { id: number }[]).map((f) => f.id);
  const ids = new Set([...pokemon.map((p) => p.id), ...fakemonIds]);
  for (const id of readdirSync(gamesDir)) {
    const dir = path.join(gamesDir, id);
    const game = read(path.join(dir, "game.json"));
    const overrides = path.join(dir, "move-overrides.json");
    if (existsSync(overrides)) {
      it(`${id}: move overrides name real moves with sane values`, () => {
        for (const [name, change] of Object.entries(read(overrides) as Record<string, Record<string, unknown>>)) {
          expect(moves[name], name).toBeDefined();
          if (change.power !== undefined) expect(Number.isInteger(change.power) && (change.power as number) >= 0, name).toBe(true);
          if (change.damageClass !== undefined) expect(["physical", "special", "status"]).toContain(change.damageClass);
          if (change.pp !== undefined) expect(Number.isInteger(change.pp) && (change.pp as number) > 0, name).toBe(true);
          if (change.accuracy !== undefined && change.accuracy !== null) {
            expect(Number.isInteger(change.accuracy) && (change.accuracy as number) > 0 && (change.accuracy as number) <= 100, name).toBe(true);
          }
        }
      });
    }
    const customFile = path.join(dir, "custom-moves.json");
    const custom = existsSync(customFile) ? (read(customFile) as Record<string, Record<string, unknown>>) : {};
    const known = (slug: string) => moves[slug] !== undefined || custom[slug] !== undefined;
    if (existsSync(customFile)) {
      it(`${id}: its own moves are new and complete`, () => {
        for (const [slug, move] of Object.entries(custom)) {
          expect(moves[slug], `${slug} shadows a shared move`).toBeUndefined();
          expect(typeof (move.names as Record<string, string>)?.en, slug).toBe("string");
          expect(typeof move.type, slug).toBe("string");
          expect(["physical", "special", "status"]).toContain(move.damageClass);
          expect(move.damaging, slug).toBe(move.damageClass !== "status");
          expect(Number.isInteger(move.pp) && (move.pp as number) > 0, slug).toBe(true);
        }
      });
    }
    const movesets = path.join(dir, "movesets.json");
    if (existsSync(movesets)) {
      it(`${id}: own movesets list real moves for real Pokemon`, () => {
        const table = read(movesets) as Record<string, [number, string][]>;
        expect(Object.keys(table).length).toBeGreaterThan(100);
        for (const [pid, list] of Object.entries(table)) {
          expect(ids.has(Number(pid)), pid).toBe(true);
          for (const [level, slug] of list) {
            expect(known(slug), `${pid} ${slug}`).toBe(true);
            expect(Number.isInteger(level) && level >= 1 && level <= 100, `${pid} ${slug} ${level}`).toBe(true);
          }
        }
      });
    }
    const tmCompat = path.join(dir, "tm-compat.json");
    if (existsSync(tmCompat)) {
      it(`${id}: own TM/tutor compatibility names real moves and Pokemon`, () => {
        type Entry = { machine?: { kind: string; ids: number[] }; tutor?: number[] };
        for (const [slug, entry] of Object.entries(read(tmCompat) as Record<string, Entry>)) {
          expect(known(slug), slug).toBe(true);
          if (entry.machine) expect(["tm", "hm"]).toContain(entry.machine.kind);
          for (const pid of [...(entry.machine?.ids ?? []), ...(entry.tutor ?? [])]) expect(ids.has(pid), `${slug} ${pid}`).toBe(true);
        }
      });
    }
    const typeChart = path.join(dir, "type-chart.json");
    if (existsSync(typeChart)) {
      it(`${id}: its own type chart covers every type with real multipliers`, () => {
        const chart = read(typeChart) as Record<string, Record<string, number>>;
        // A modern chart (with Fairy) or a Gen II-V one (Modern Emerald's Soullink mode), never half of each.
        // A hack's own type (Pokémon Odyssey's Aether) comes on top of either.
        const base = Object.keys(read(path.join(root, "data", "Fee" in chart ? "effectiveness-gen6.json" : "effectiveness.json")));
        const types = [...base, ...["Aether"].filter((type) => type in chart)];
        expect(Object.keys(chart).sort()).toEqual([...types].sort());
        for (const [defender, row] of Object.entries(chart)) {
          for (const [attacker, value] of Object.entries(row)) {
            expect(types, `${attacker} -> ${defender}`).toContain(attacker);
            expect([0, 0.5, 2], `${attacker} -> ${defender}`).toContain(value);
          }
        }
      });
    }
    if (game.speciesData) {
      it(`${id}: species data exists and covers known Pokemon`, () => {
        const file = path.join(root, "data", "shared", `${game.speciesData}-species.json`);
        expect(existsSync(file)).toBe(true);
        for (const entry of read(file).species as { id: number; types: string[]; stats: Record<string, number> }[]) {
          expect(ids.has(entry.id), String(entry.id)).toBe(true);
          expect(entry.types.length).toBeGreaterThan(0);
          expect(entry.stats.Summe).toBeGreaterThan(0);
        }
      });
    }
  }
});
