import fs from "fs/promises";
import path from "path";
import PDFDocument from "pdfkit";

const ROOT = process.cwd();
const OUTPUT_DIR = path.join(ROOT, "public", "research-pdfs");
const CACHE_DIR = path.join(ROOT, ".cache", "research-pdf-images");

function plainText(value, maxChars = 520) {
  if (!value) return "-";
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars).trim()}...`;
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function readJson(filePath) {
  const content = await fs.readFile(filePath, "utf8");
  return JSON.parse(content);
}

async function loadInatMediaMap() {
  const mediaFile = path.join(ROOT, "data", "inat-species-media.ts");
  const source = await fs.readFile(mediaFile, "utf8");
  const match = source.match(/export const inatSpeciesMediaBySlug: Record<string, InatSpeciesMedia> = (\{[\s\S]*\});\s*$/);
  if (!match) throw new Error("Unable to parse iNaturalist media map.");
  const objectSource = match[1];
  return Function(`"use strict"; return (${objectSource});`)();
}

function localImagePathFromPublicUrl(url) {
  if (!url || !url.startsWith("/")) return null;
  return path.join(ROOT, "public", url.slice(1));
}

function isSupportedImageUrl(url) {
  return /\.(jpe?g|png)(\?|$)/i.test(url || "");
}

function hashKey(value) {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return `img-${Math.abs(hash)}`;
}

async function downloadImageWithCache(url) {
  const extMatch = url.match(/\.(jpe?g|png)(\?|$)/i);
  const ext = extMatch ? extMatch[1].toLowerCase() : "jpg";
  const cachePath = path.join(CACHE_DIR, `${hashKey(url)}.${ext}`);

  try {
    await fs.access(cachePath);
    return cachePath;
  } catch {
    // continue
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) return null;
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    await fs.writeFile(cachePath, buffer);
    return cachePath;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function resolveSpeciesImages(species, mediaEntry) {
  const selected = [];

  const pushImage = (url, attribution, license) => {
    if (!url || selected.some((item) => item.url === url)) return;
    selected.push({ url, attribution: attribution || "iNaturalist contributor", license: license || "" });
  };

  if (mediaEntry?.cover_image_url) {
    pushImage(mediaEntry.cover_image_url, mediaEntry.cover_image_attribution, mediaEntry.cover_image_license);
  }

  for (const image of mediaEntry?.inat_additional_images || []) {
    if (selected.length >= 3) break;
    pushImage(image.url, image.attribution, image.license);
  }

  const resolved = [];
  for (const image of selected) {
    if (!isSupportedImageUrl(image.url)) continue;
    const local = image.url.startsWith("/") ? localImagePathFromPublicUrl(image.url) : await downloadImageWithCache(image.url);
    if (!local) continue;
    resolved.push({ ...image, path: local });
    if (resolved.length >= 3) break;
  }

  if (resolved.length === 0 && species.image?.startsWith("/")) {
    const fallbackPath = localImagePathFromPublicUrl(species.image);
    if (fallbackPath && /\.(jpe?g|png)$/i.test(fallbackPath)) {
      resolved.push({
        url: species.image,
        attribution: "Local project image",
        license: "Internal",
        path: fallbackPath,
      });
    }
  }

  return resolved;
}

function renderSummaryTable(doc, section) {
  doc.fontSize(11).fillColor("#374151");
  const startX = 56;
  const widths = [170, 170, 90, 80];
  const headers = ["Species", "Scientific Name", "Native Status", "Page"];
  const rowHeight = 22;

  let y = doc.y + 6;

  doc.fillColor("#6c4f75");
  doc.rect(startX, y, widths.reduce((a, b) => a + b, 0), rowHeight).fill();
  doc.fillColor("white").font("Helvetica-Bold").fontSize(10);

  let x = startX;
  headers.forEach((header, index) => {
    doc.text(header, x + 8, y + 6, { width: widths[index] - 16, ellipsis: true });
    x += widths[index];
  });

  y += rowHeight;

  section.species.forEach((species, index) => {
    const isEven = index % 2 === 0;
    doc.fillColor(isEven ? "#efefef" : "#d9d9d9");
    doc.rect(startX, y, widths.reduce((a, b) => a + b, 0), rowHeight).fill();

    doc.fillColor("#1f2937").font("Helvetica").fontSize(9);
    const rowValues = [
      species.commonName,
      species.scientificName,
      species.nativeStatusRaw || species.nativeStatus,
      String(index + 2),
    ];

    x = startX;
    rowValues.forEach((value, cellIndex) => {
      doc.text(value, x + 8, y + 6, { width: widths[cellIndex] - 16, ellipsis: true });
      x += widths[cellIndex];
    });

    y += rowHeight;
  });

  doc.moveDown(1.2);
}

async function generateSectionPdf(section, mediaBySlug) {
  const outputPath = path.join(ROOT, "public", section.pdfPath.replace(/^\//, ""));

  const doc = new PDFDocument({ autoFirstPage: false, margin: 50 });
  const stream = (await fs.open(outputPath, "w")).createWriteStream();

  const finishPromise = new Promise((resolve, reject) => {
    stream.on("finish", resolve);
    stream.on("error", reject);
  });

  doc.pipe(stream);

  doc.addPage({ size: "LETTER", margin: 50 });
  doc.font("Helvetica-Bold").fontSize(25).fillColor("#1f4f3a").text(`${section.title} Field Reference`, { align: "left" });
  doc.moveDown(0.3);
  doc.font("Helvetica").fontSize(11).fillColor("#374151").text(
    `Source: ${section.sourceFile} | Species count: ${section.species.length} | Generated from project research data + iNaturalist media.`
  );
  doc.moveDown(0.8);
  renderSummaryTable(doc, section);

  doc
    .font("Helvetica")
    .fontSize(10)
    .fillColor("#4b5563")
    .text(
      "Each species profile starts on a new page and includes 1-3 images. Photo credits are listed at the bottom of each species page.",
      { align: "left" }
    );

  for (const species of section.species) {
    doc.addPage({ size: "LETTER", margin: 50 });

    doc.font("Helvetica-Bold").fontSize(20).fillColor("#123f2e").text(species.commonName);
    doc.moveDown(0.15);
    doc.font("Helvetica-Oblique").fontSize(13).fillColor("#4b5563").text(species.scientificName);
    doc.moveDown(0.25);

    doc.font("Helvetica").fontSize(10).fillColor("#1f2937").text(`Status: ${species.nativeStatusRaw || species.nativeStatus}`);
    doc.moveDown(0.15);
    doc.text(`Group: ${species.subcategory || species.category}`);
    doc.moveDown(0.6);

    const images = await resolveSpeciesImages(species, mediaBySlug[species.slug]);
    const imageTop = doc.y;
    const imageWidth = 160;
    const imageHeight = 118;
    const gap = 16;

    for (let i = 0; i < Math.max(images.length, 1); i += 1) {
      const x = 50 + i * (imageWidth + gap);
      const y = imageTop;

      if (!images[i]) {
        doc.rect(x, y, imageWidth, imageHeight).lineWidth(1).strokeColor("#c7c7c7").stroke();
        doc.font("Helvetica").fontSize(9).fillColor("#6b7280").text("Image unavailable", x + 35, y + 52);
        continue;
      }

      try {
        doc.rect(x, y, imageWidth, imageHeight).lineWidth(1).strokeColor("#d1d5db").stroke();
        doc.image(images[i].path, x + 2, y + 2, {
          fit: [imageWidth - 4, imageHeight - 4],
          align: "center",
          valign: "center",
        });
      } catch {
        doc.rect(x, y, imageWidth, imageHeight).lineWidth(1).strokeColor("#c7c7c7").stroke();
        doc.font("Helvetica").fontSize(9).fillColor("#6b7280").text("Image render failed", x + 30, y + 52);
      }
    }

    doc.y = imageTop + imageHeight + 18;

    doc.font("Helvetica-Bold").fontSize(11).fillColor("#1f2937").text("Description");
    doc.font("Helvetica").fontSize(10).fillColor("#374151").text(plainText(species.summary, 420), {
      lineGap: 1,
    });

    doc.moveDown(0.35);
    doc.font("Helvetica-Bold").fontSize(11).fillColor("#1f2937").text("Habitat");
    doc.font("Helvetica").fontSize(10).fillColor("#374151").text(plainText(species.habitat, 360), {
      lineGap: 1,
    });

    doc.moveDown(0.35);
    doc.font("Helvetica-Bold").fontSize(11).fillColor("#1f2937").text("Park Placement");
    doc.font("Helvetica").fontSize(10).fillColor("#374151").text(plainText(species.parkLocation, 320), {
      lineGap: 1,
    });

    doc.moveDown(0.35);
    doc.font("Helvetica-Bold").fontSize(11).fillColor("#1f2937").text("Ecological Role");
    doc.font("Helvetica").fontSize(10).fillColor("#374151").text(plainText(species.ecologicalRole, 340), {
      lineGap: 1,
    });

    const creditsY = 728;
    doc.font("Helvetica-Bold").fontSize(8).fillColor("#1f2937").text("Photo credits", 50, creditsY);
    doc.font("Helvetica").fontSize(7).fillColor("#4b5563");

    if (images.length === 0) {
      doc.text("1) No iNaturalist image available for this species in the current dataset.", 50, creditsY + 11, {
        width: 510,
      });
    } else {
      images.forEach((image, index) => {
        doc.text(`${index + 1}) ${image.attribution}${image.license ? ` | License: ${image.license}` : ""}`, 50, creditsY + 11 + index * 10, {
          width: 510,
          ellipsis: true,
        });
      });
    }

    doc.fontSize(7).fillColor("#6b7280").text(`Source URL: ${section.pdfPath}#page=${section.species.indexOf(species) + 2}`, 50, creditsY + 42, {
      width: 510,
      ellipsis: true,
    });
  }

  doc.end();
  await finishPromise;
}

async function run() {
  await ensureDir(OUTPUT_DIR);
  await ensureDir(CACHE_DIR);

  const sections = await readJson(path.join(ROOT, "data", "research-sections.json"));
  const allSpecies = await readJson(path.join(ROOT, "exports", "species.json"));
  const mediaBySlug = await loadInatMediaMap();

  for (const section of sections) {
    const species = section.speciesSlugs
      .map((slug) => allSpecies.find((item) => item.slug === slug))
      .filter(Boolean)
      .slice(0, 12);

    const sectionWithSpecies = {
      ...section,
      species,
    };

    await generateSectionPdf(sectionWithSpecies, mediaBySlug);
    console.log(`Generated ${section.pdfPath} with ${species.length} species.`);
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
