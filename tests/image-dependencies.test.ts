import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const astroRequire = createRequire(require.resolve("astro/package.json"));
const sharp = astroRequire("sharp");
const lock = JSON.parse(readFileSync(new URL("../package-lock.json", import.meta.url), "utf8")) as {
  packages: Record<string, { version?: string }>;
};

function assertMinimum(version: string, minimum: readonly number[], name: string): void {
  assert.match(version, /^\d+\.\d+\.\d+$/, `${name} doit utiliser une version stable`);
  const parts = version.split(".").map(Number);
  for (let index = 0; index < minimum.length; index += 1) {
    if (parts[index]! > minimum[index]!) return;
    assert.ok(parts[index]! >= minimum[index]!, `${name} ${version} est antérieur au correctif ${minimum.join(".")}`);
  }
}

test("le verrou exclut les versions affectées d’Astro, Sharp, css-what, domutils et semver, copies imbriquées incluses", () => {
  // AVIF, GHSA-mh32-jxcr-mh9f, GHSA-r3h5-4585-7x3w et GHSA-rfgr-cjwv-66j6.
  const requirements = [
    { path: /(?:^|\/)node_modules\/astro$/, minimum: [7, 4, 7] },
    { path: /(?:^|\/)node_modules\/css-what$/, minimum: [8, 1, 0] },
    { path: /(?:^|\/)node_modules\/domutils$/, minimum: [4, 1, 0] },
    { path: /(?:^|\/)node_modules\/semver$/, minimum: [7, 8, 6] },
    { path: /(?:^|\/)node_modules\/sharp$/, minimum: [0, 35, 4] },
    { path: /(?:^|\/)node_modules\/@img\/sharp-(?!libvips-)/, minimum: [0, 35, 4] },
    { path: /(?:^|\/)node_modules\/@img\/sharp-libvips-/, minimum: [1, 3, 3] },
  ];
  for (const { path, minimum } of requirements) {
    const entries = Object.entries(lock.packages).filter(([name]) => path.test(name));
    assert.ok(entries.length > 0, `Dépendance attendue absente : ${path}`);
    for (const [name, entry] of entries) {
      assert.equal(typeof entry.version, "string");
      assertMinimum(entry.version!, minimum, name);
    }
  }
});

test("SVGO et css-select chargent le correctif et préservent les styles du SVG", () => {
  const svgoRequire = createRequire(astroRequire.resolve("svgo"));
  const selectRequire = createRequire(svgoRequire.resolve("css-select"));
  for (const from of [svgoRequire, selectRequire]) {
    assertMinimum(from("css-what/package.json").version, [8, 1, 0], "css-what chargé");
    const { parse } = from("css-what");
    assert.throws(() => parse("path["));
    assert.throws(() => parse("svg > :not("));
  }
  const { optimize } = astroRequire("svgo");
  const { data } = optimize('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><style>g > path.mark{fill:red}</style><g><path class="mark" d="M1 1h8v8H1z"/></g></svg>');
  assert.match(data, /<path\b[^>]*fill(?::|=")red/);
});

test("le service image charge Sharp, semver et libheif corrigés", () => {
  const sharpRequire = createRequire(astroRequire.resolve("sharp"));
  assertMinimum(sharpRequire("semver/package.json").version, [7, 8, 6], "semver chargé par Sharp");
  assertMinimum(require("astro/package.json").version, [7, 4, 7], "Astro chargé");
  assertMinimum(sharp.versions.sharp, [0, 35, 4], "Sharp chargé par Astro");
  assertMinimum(sharp.versions.heif, [1, 23, 2], "libheif chargé par Sharp");
});

test("le décodage AVIF normal fonctionne et les images invalides sont refusées", async () => {
  const png = await sharp({ create: { width: 16, height: 12, channels: 3, background: "#226e5d" } }).png().toBuffer();
  const avif = await sharp(png).avif().toBuffer();
  const decoded = await sharp(avif).png().toBuffer();
  const metadata = await sharp(decoded).metadata();
  assert.equal(metadata.format, "png");
  assert.equal(metadata.width, 16);
  assert.equal(metadata.height, 12);
  await assert.rejects(sharp(avif.subarray(0, 12)).png().toBuffer());
  await assert.rejects(sharp(Buffer.from("not an image")).png().toBuffer());
});
