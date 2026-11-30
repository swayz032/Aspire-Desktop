import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// Explicit source photographs only. Completed UI references are never cropped or used.
const downloads = path.join(process.env.USERPROFILE, "Downloads");
const taxSource = process.argv[2];
const prefix = "ChatGPT Image Nov 17, 2026, 07_05_";
const sources = {
  "my-money": prefix + "24 PM-1.png",
  "needs-attention": prefix + "48 PM-3.png",
  "my-future": prefix + "36 PM-4.png",
  "money-today": prefix + "27 PM-4.png",
  "week-ahead": prefix + "26 PM-3.png",
  keeping: prefix + "25 PM-2.png",
  "get-paid": prefix + "49 PM-4.png",
  "pay-team": prefix + "47 PM-2.png",
  "books-ready": prefix + "44 PM-1.png",
  taxes: taxSource,
  cushion: prefix + "36 PM-3.png",
  "next-move": prefix + "35 PM-2.png",
};
const manifestPath = "assets/finance-story/manifest.json";
const previousManifest = JSON.parse(await fs.readFile(manifestPath, "utf8"));
const masters = path.resolve("assets/finance-story/originals"),
  web = path.resolve("public/finance-story");
await fs.mkdir(masters, { recursive: true });
await fs.mkdir(web, { recursive: true });
const assets = [];
for (const [id, name] of Object.entries(sources)) {
  const dest = path.join(masters, id + ".png");
  const source = name
    ? path.isAbsolute(name) ? name : path.join(downloads, name)
    : dest;
  if (path.resolve(source) !== dest) await fs.copyFile(source, dest);
  const metadata = await sharp(dest).metadata();
  const derivatives = [];
  for (const width of [640, 1280, 1920]) {
    const target = path.join(web, `${id}-${width}.webp`);
    await sharp(dest)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 88, effort: 5 })
      .toFile(target);
    const info = await sharp(target).metadata();
    derivatives.push({
      file: `/finance-story/${id}-${width}.webp`,
      width: info.width,
      height: info.height,
      bytes: (await fs.stat(target)).size,
    });
  }
  assets.push({
    id,
    sourceName: name
      ? path.basename(source)
      : previousManifest.assets.find((asset) => asset.id === id)?.sourceName ?? path.basename(dest),
    original: `assets/finance-story/originals/${id}.png`,
    width: metadata.width,
    height: metadata.height,
    native4K: metadata.width >= 3840 && metadata.height >= 2160,
    derivatives,
  });
}
// Optional concept is preserved separately; it never enters the nine-story configuration.
await fs.copyFile(
  path.join(downloads, prefix + "34 PM-1.png"),
  path.join(masters, "optional-roadway.png"),
);
await fs.writeFile(
  manifestPath,
  JSON.stringify(
    {
      notes:
        "Original dimensions preserved. No upscaling, screenshot crops, photographic edits or artificial blur. Filename widths are derivative ceilings; manifest records actual dimensions. November 17 owner images replace the three stage heroes and eight matching stories. The existing tax scene is retained unless a replacement is supplied. The optional roadway concept is kept separately.",
      assets,
    },
    null,
    2,
  ),
);
console.log(
  JSON.stringify(
    assets.map(({ id, width, height, native4K }) => ({
      id,
      width,
      height,
      native4K,
    })),
  ),
);
