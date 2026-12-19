// Pixel-art sprites as text grids (Sweetie 16 palette). '.' = transparent.

export const PAL: Record<string, string> = {
  k: "#1a1c2c", p: "#5d275d", r: "#b13e53", o: "#ef7d57", y: "#ffcd75", G: "#a7f070", g: "#38b764",
  t: "#257179", n: "#29366f", b: "#3b5dc9", B: "#41a6f6", c: "#73eff7", w: "#f4f4f4", l: "#94b0c2",
  s: "#566c86", d: "#333c57",
};

export type Sprite = {
  img: HTMLCanvasElement;
  white: HTMLCanvasElement;
  hurt: HTMLCanvasElement;
  w: number;
  h: number;
};

export function buildSprite(rows: string[], swap: Record<string, string> = {}): Sprite {
  const h = rows.length, w = rows[0].length;
  const make = (mode: "normal" | "white" | "hurt") => {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d")!;
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (ch === ".") return;
      const mapped = swap[ch] ?? ch;
      if (mode === "white") ctx.fillStyle = "#ffffff";
      else if (mode === "hurt") ctx.fillStyle = mapped === "k" ? "#5d275d" : "#ef7d57";
      else ctx.fillStyle = PAL[mapped];
      ctx.fillRect(x, y, 1, 1);
    }));
    return c;
  };
  return { img: make("normal"), white: make("white"), hurt: make("hurt"), w, h };
}

// Hero idle + 2-frame walk stride
const HERO_IDLE = [
  "...kkkk...",
  "..kllllk..",
  ".kllwwllk.",
  ".klkkkklk.",
  ".kkcckcck.",
  "..kkkkkk..",
  ".kbbBBbbk.",
  "kybbBBbbyk",
  ".kbbbbbbk.",
  "..kbkkbk..",
  "..kk..kk..",
];
const HERO_WALK_A = [
  "...kkkk...",
  "..kllllk..",
  ".kllwwllk.",
  ".klkkkklk.",
  ".kkcckcck.",
  "..kkkkkk..",
  "kybbBBbbk.",
  ".kbbBBbbyk",
  ".kbbbbbbk.",
  ".kbk..kbk.",
  ".kk....k..",
];
const HERO_WALK_B = [
  "...kkkk...",
  "..kllllk..",
  ".kllwwllk.",
  ".klkkkklk.",
  ".kkcckcck.",
  "..kkkkkk..",
  ".kbbBBbbyk",
  "kybbBBbbk.",
  ".kbbbbbbk.",
  "..kbk.kbk.",
  "..k....kk.",
];

// Slime 2-frame squish/bounce
const SLIME_A = [
  "...kkkk...",
  "..kGGGGk..",
  ".kGGgggGk.",
  ".kgwkgwkk.",
  "kggkkgkkgk",
  "kggggggggk",
  ".kkkkkkkk.",
];
const SLIME_B = [
  "..........",
  "..kkkkkk..",
  ".kGGGGGGk.",
  "kGGggggGGk",
  "kgwkgwgggk",
  "kggggggggk",
  ".kkkkkkkk.",
];

// Bat 2-frame wing flap
const BAT_A = [
  "k..k..k..k",
  "kpk.kk.kpk",
  "kppkrrkppk",
  ".kppwwppk.",
  "..kk..kk..",
];
const BAT_B = [
  "...kkkk...",
  "..kprrpk..",
  ".kppwwppk.",
  "kppkkkkppk",
  "kp......pk",
];

// Beetle 2-frame scuttle
const BEETLE_A = [
  "..k....k..",
  "...kkkk...",
  "..kroork..",
  ".kroyyork.",
  ".krrookrk.",
  ".krrrrrrk.",
  "..kkkkkk..",
  ".k..kk..k.",
];
const BEETLE_B = [
  "..k....k..",
  "...kkkk...",
  "..kroork..",
  ".kroyyork.",
  ".krrookrk.",
  ".krrrrrrk.",
  "..kkkkkk..",
  "..kk..kk..",
];

// Eye 2-frame float/blink
const EYE_A = [
  "..kkkkk..",
  ".kssssk..",
  "kswwwwsk.",
  "kswccwsk.",
  "kswkkwsk.",
  "kswwwwsk.",
  ".kssssk..",
  "..k..k...",
];
const EYE_B = [
  "..kkkkk..",
  ".kssssk..",
  "kswwwwsk.",
  "kswkkwsk.",
  "kswccwsk.",
  "kswwwwsk.",
  ".kssssk..",
  ".k....k..",
];

// Wraith (spectral ghost)
const WRAITH_A = [
  "...kkkk...",
  "..kttttk..",
  ".ktcccckt.",
  ".ktkwwktk.",
  ".ktcccckt.",
  "kttttttttk",
  "kt.kttk.tk",
  "k...kk...k",
];
const WRAITH_B = [
  "...kkkk...",
  "..kttttk..",
  ".ktcccckt.",
  ".ktkwwktk.",
  ".ktcccckt.",
  "kttttttttk",
  ".ktk..ktk.",
  "..k....k..",
];

// Bomber (volatile goblin sapper carrying bomb)
const BOMBER_A = [
  "....yy....",
  "...kook...",
  "..kddddk..",
  ".kdykkydk.",
  ".kdoWWodk.".replace("WW", "ww"),
  "..krrrrk..",
  ".krk..krk.",
  ".kk....kk.",
];
const BOMBER_B = [
  "...oyyo...",
  "...kook...",
  "..kddddk..",
  ".kdykkydk.",
  ".kdowwodk.",
  "..krrrrk..",
  "..krkkrk..",
  "..k....k..",
];

// Shaman (cult necromancer with glowing staff)
const SHAMAN_A = [
  "...kkkk..y",
  "..kppppk.c",
  ".kppkkppky",
  ".kpykkyppk",
  "..kppppk.s",
  ".kppyyppks",
  ".kppppppks",
  "..kp..pk.k",
];
const SHAMAN_B = [
  "...kkkk..c",
  "..kppppk.y",
  ".kppkkppkc",
  ".kpykkyppk",
  "..kppppk.s",
  ".kppyyppks",
  ".kppppppks",
  ".kp....pkk",
];

// Dread Knight (armored heavy melee)
const KNIGHT_A = [
  ".k......k.",
  ".kk.kk.kk.",
  "..kssssk..",
  ".ksllllsk.",
  ".kskrrksk.",
  "kssddddssk",
  "kssddddssk",
  ".ksddddsk.",
  ".ksk..ksk.",
  ".kk....kk.",
];
const KNIGHT_B = [
  ".k......k.",
  ".kk.kk.kk.",
  "..kssssk..",
  ".ksllllsk.",
  ".kskrrksk.",
  "kssddddssk",
  "kssddddssk",
  ".ksddddsk.",
  "..kskksk..",
  "..kk..kk..",
];

// Boss 1: Slime Sovereign (crowned king slime)
const BOSS_SLIME_A = [
  "..k.kyk.k..",
  "..kyyyyyk..",
  "..kkkkkkk..",
  ".kGGGGGGGk.",
  "kGGGgggGGGk",
  "kGgwkgwkgGk",
  "kggkkgkkgkk",
  "kgggggggggk",
  ".kkkkkkkkk.",
];
const BOSS_SLIME_B = [
  "...........",
  "..k.kyk.k..",
  "..kyyyyyk..",
  ".kkkkkkkkk.",
  "kGGGGGGGGGk",
  "kGgwkgwkgGk",
  "kgggggggggk",
  "kgggggggggk",
  ".kkkkkkkkk.",
];

// Boss 2: Arch-Lich Morvex (skull lich)
const SKULL_A = [
  "..k.kyk.k..",
  "..kyyyyyk..",
  ".kkkkkkkkk.",
  ".kwwwwwwwk.",
  "kwwwwwwwwwk",
  "kwkkwwwkkwk",
  "kwkrkwkrkwk",
  "kwwwwkwwwwk",
  ".kwwwwwwwk.",
  "..kwkwkwk..",
  "..kkkkkkk..",
];
const SKULL_B = [
  "..k.kyk.k..",
  "..kyyyyyk..",
  ".kkkkkkkkk.",
  ".kwwwwwwwk.",
  "kwwwwwwwwwk",
  "kwkkwwwkkwk",
  "kwkckwkckwk",
  "kwwwwkwwwwk",
  ".kkkkkkkkk.",
  "..kwkwkwk..",
  "..kkkkkkk..",
];

// Boss 3: Iron Colossus (ember core golem)
const BOSS_GOLEM_A = [
  "..kkkkkkk..",
  ".ksssssssk.",
  "kssllllllsk",
  "ksdkoyyoksk",
  "kssddddddsk",
  "ksddoyyddsk",
  "kssddddddsk",
  ".ksdd.ddsk.",
  ".ksk...ksk.",
  ".kk.....kk.",
];
const BOSS_GOLEM_B = [
  "..kkkkkkk..",
  ".ksssssssk.",
  "kssllllllsk",
  "ksdkryyrksk",
  "kssddddddsk",
  "ksddryyddsk",
  "kssddddddsk",
  ".ksdd.ddsk.",
  "..ksk.ksk..",
  "..kk...kk..",
];

// Boss 4: Crimson Wyrm (winged fire drake)
const BOSS_DRAGON_A = [
  "k...kkk...k",
  "kr.krrrk.rk",
  "krrkoyokrrk",
  "krrrkrkrrrk",
  ".krrooorrk.",
  "..kroyork..",
  "..krrrrrk..",
  "...kr.rk...",
  "...kk.kk...",
];
const BOSS_DRAGON_B = [
  "...kkkkk...",
  "..krrrrrk..",
  ".krkoyokrk.",
  "krrrkrkrrrk",
  "krrrooorrrk",
  "kr.kroyk.rk",
  "k..krrrk..k",
  "...kr.rk...",
  "...kk.kk...",
];

const GEM = [".k.", "kck", ".k."];
const CHEST = [
  ".kkkkkkk.",
  "kyoooooyk",
  "kkkkykkkk",
  "kooookook",
  "kyoooooyk",
  ".kkkkkkk.",
];
const BLADE = [".w.", "wcw", ".w."];
const CROSS_BLADE = [
  "..k..",
  "..y..",
  "kywyk",
  "..y..",
  "..k..",
];
const FLASK = [
  ".kkk.",
  "..w..",
  ".kGk.",
  "kGGGk",
  ".kkk.",
];
const BRAZIER_A = [
  "..oyo..",
  ".yoyoy.",
  "koywyok",
  "ksssssk",
  ".kdddk.",
  "..kkk..",
];
const BRAZIER_B = [
  ".o.y.o.",
  "..yoy..",
  "koywyok",
  "ksssssk",
  ".kdddk.",
  "..kkk..",
];
const COIN = [
  ".kkk.",
  "kywyk",
  "kyoyk",
  ".kkk.",
];
const POUCH = [
  "..kyk..",
  ".kkkkk.",
  "kooyook",
  "koyyyok",
  "koooook",
  ".kkkkk.",
];
const MEAT = [
  "....kk.",
  "..kkwwk",
  ".koook.",
  "koorrrk",
  "krrrrrk",
  ".kkkkk.",
];
const VACUUM = [
  ".kkkkk.",
  "kBBkrrk",
  "kBk.krk",
  "kBk.krk",
  "kcc.wwk",
  ".kk.kk.",
];
const SOLAR_BOMB = [
  "..kyk..",
  ".kywyk.",
  "kywwwyk",
  ".kywyk.",
  "..kok..",
  "..kkk..",
];

// 4-frame death poof animation
const POOF_0 = [
  "..k.k..",
  ".kyyyk.",
  "kywwwyk",
  ".kywwwk",
  "kywwwyk",
  ".kyyyk.",
  "..k.k..",
];
const POOF_1 = [
  ".kk.kk.",
  "kwwkwwk",
  "kwyyywk",
  ".kyyyk.",
  "kwyyywk",
  "kwwkwwk",
  ".kk.kk.",
];
const POOF_2 = [
  ".ll.ll.",
  "lww.wwl",
  "lw...wl",
  ".......",
  "lw...wl",
  "lww.wwl",
  ".ll.ll.",
];
const POOF_3 = [
  ".s...s.",
  "s.....s",
  "..l.l..",
  ".......",
  "..l.l..",
  "s.....s",
  ".s...s.",
];

// World props & decorations
const PROP_FLOWER_Y = [
  ".y.y.",
  "yyoyy",
  ".y.y.",
  "..g..",
  ".ggg.",
];
const PROP_FLOWER_R = [
  ".r.r.",
  "rryrr",
  ".r.r.",
  "..g..",
  ".ggg.",
];
const PROP_TUFT = [
  "G..G..G",
  "gG.g.Gg",
  ".ggggg.",
];
const PROP_MUSHROOM = [
  ".kkkk.",
  "krrwrk",
  "kwrrrk",
  "kkkkkk",
  ".kwwk.",
  "..kk..",
];
const PROP_ROCK = [
  "..kkkkk..",
  ".kllllsk.",
  "kllsssssk",
  "kssddddsk",
  ".kkkkkkk.",
];
const PROP_BUSH = [
  "..kkkkkk..",
  ".kGGggGGk.",
  "kGGgggggGk",
  "kgggtggggk",
  "kttttttttk",
  ".kkkkkkkk.",
];
const PROP_PILLAR = [
  ".kkkkkk.",
  "kllllllk",
  ".kssssk.",
  ".ksddsk.",
  ".klssl..",
  ".ksddsk.",
  "kssssssk",
  "kddddddk",
  ".kkkkkk.",
];
const PROP_TREE = [
  "....kkkk....",
  "...kGGGGk...",
  "..kGGggGGk..",
  ".kGGGGGGGGk.",
  "..kggggggk..",
  ".kGGggggGGk.",
  "kGGggggggGGk",
  "kgggttttgggk",
  ".kkkkkkkkkk.",
  "....kook....",
  "....kddk....",
  "...kkkkkk...",
];

const HERO_SWAPS: Record<string, Record<string, string>> = {
  vanguard: {},
  bladedancer: { b: "g", B: "G", l: "y", c: "y" },
  arcanist: { b: "p", B: "c", l: "s", y: "c" },
  pyromancer: { b: "r", B: "o", l: "d", c: "y" },
};

export function loadSprites(heroId = "vanguard") {
  const hSwap = HERO_SWAPS[heroId] ?? {};
  return {
    hero: [buildSprite(HERO_IDLE, hSwap), buildSprite(HERO_WALK_A, hSwap), buildSprite(HERO_WALK_B, hSwap)],
    slime: [buildSprite(SLIME_A), buildSprite(SLIME_B)],
    tank: [buildSprite(SLIME_A, { G: "o", g: "r" }), buildSprite(SLIME_B, { G: "o", g: "r" })],
    bat: [buildSprite(BAT_A), buildSprite(BAT_B)],
    beetle: [buildSprite(BEETLE_A), buildSprite(BEETLE_B)],
    eye: [buildSprite(EYE_A), buildSprite(EYE_B)],
    wraith: [buildSprite(WRAITH_A), buildSprite(WRAITH_B)],
    bomber: [buildSprite(BOMBER_A), buildSprite(BOMBER_B)],
    shaman: [buildSprite(SHAMAN_A), buildSprite(SHAMAN_B)],
    knight: [buildSprite(KNIGHT_A), buildSprite(KNIGHT_B)],
    bossSlime: [buildSprite(BOSS_SLIME_A), buildSprite(BOSS_SLIME_B)],
    skull: [buildSprite(SKULL_A), buildSprite(SKULL_B)],
    bossGolem: [buildSprite(BOSS_GOLEM_A), buildSprite(BOSS_GOLEM_B)],
    bossDragon: [buildSprite(BOSS_DRAGON_A), buildSprite(BOSS_DRAGON_B)],
    gem: buildSprite(GEM),
    bigGem: buildSprite(GEM, { c: "G" }),
    epicGem: buildSprite(GEM, { c: "y" }),
    chest: buildSprite(CHEST),
    blade: buildSprite(BLADE),
    crossBlade: buildSprite(CROSS_BLADE),
    flask: buildSprite(FLASK),
    brazier: [buildSprite(BRAZIER_A), buildSprite(BRAZIER_B)],
    coin: buildSprite(COIN),
    pouch: buildSprite(POUCH),
    meat: buildSprite(MEAT),
    vacuum: buildSprite(VACUUM),
    solarBomb: buildSprite(SOLAR_BOMB),
    poof: [buildSprite(POOF_0), buildSprite(POOF_1), buildSprite(POOF_2), buildSprite(POOF_3)],
    flatProps: [
      buildSprite(PROP_TUFT),
      buildSprite(PROP_FLOWER_Y),
      buildSprite(PROP_FLOWER_R),
      buildSprite(PROP_MUSHROOM),
    ],
    tallProps: [
      buildSprite(PROP_ROCK),
      buildSprite(PROP_BUSH),
      buildSprite(PROP_PILLAR),
      buildSprite(PROP_TREE),
    ],
  };
}
export type Sprites = ReturnType<typeof loadSprites>;

// 3x5 pixel digits for damage numbers.
const DIGITS = ["111101101101111", "010110010010111", "111001111100111", "111001111001111", "101101111001001",
  "111100111001111", "111100111101111", "111001001001001", "111101111101111", "111101111001111"];

export function drawNumber(ctx: CanvasRenderingContext2D, n: number, x: number, y: number, color: string) {
  const s = String(n);
  const cx0 = Math.round(x - (s.length * 4) / 2), cy0 = Math.round(y);
  for (let pass = 0; pass < 2; pass++) {
    ctx.fillStyle = pass === 0 ? "#1a1c2c" : color;
    const ox = pass === 0 ? 1 : 0, oy = pass === 0 ? 1 : 0;
    let cx = cx0;
    for (const ch of s) {
      const bits = DIGITS[+ch];
      if (bits) {
        for (let i = 0; i < 15; i++) {
          if (bits[i] === "1") ctx.fillRect(cx + (i % 3) + ox, cy0 + ((i / 3) | 0) + oy, 1, 1);
        }
      }
      cx += 4;
    }
  }
}

export function grassTiles(rand: () => number): HTMLCanvasElement[] {
  const tiles: HTMLCanvasElement[] = [];
  for (let v = 0; v < 8; v++) {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const ctx = c.getContext("2d")!;
    // Uniform base color across all 8 variants so 32x32 tile seams never show
    ctx.fillStyle = "#1e3a34";
    ctx.fillRect(0, 0, 32, 32);

    // Organic irregular moss clusters (small scattered pixels instead of rectangles)
    if (v % 2 === 1) {
      ctx.fillStyle = "#19302c";
      const cx = 6 + ((rand() * 20) | 0), cy = 6 + ((rand() * 20) | 0);
      for (let i = 0; i < 12; i++) {
        const ox = ((rand() * 9) | 0) - 4, oy = ((rand() * 7) | 0) - 3;
        ctx.fillRect(cx + ox, cy + oy, 2, 1);
      }
    }

    // Worn ruin flagstones on variant 6
    if (v === 6) {
      ctx.fillStyle = "#333c57";
      ctx.fillRect(9, 11, 5, 3);
      ctx.fillRect(15, 12, 4, 3);
      ctx.fillRect(11, 15, 5, 3);
      ctx.fillStyle = "#566c86";
      ctx.fillRect(10, 11, 3, 1);
      ctx.fillRect(16, 12, 2, 1);
    }

    const blades = 28 + ((rand() * 16) | 0);
    for (let i = 0; i < blades; i++) {
      const r = rand();
      ctx.fillStyle = r < 0.55 ? "#257179" : r < 0.88 ? "#2c5a3e" : "#38b764";
      ctx.fillRect((rand() * 31) | 0, (rand() * 30) | 0, 1, rand() < 0.5 ? 1 : 2);
    }
    if (v < 3 && rand() < 0.5) {
      ctx.fillStyle = "#333c57";
      ctx.fillRect((rand() * 29) | 0, (rand() * 29) | 0, 2, 1);
    }
    tiles.push(c);
  }
  return tiles;
}
