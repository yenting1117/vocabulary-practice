import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const catalogPath = path.join(rootDir, "data", "catalog.json");

const errors = [];
const warnings = [];

function fail(msg) {
  errors.push(msg);
}

function warn(msg) {
  warnings.push(msg);
}

if (!fs.existsSync(catalogPath)) {
  console.error("ERROR: data/catalog.json not found.");
  process.exit(1);
}

let catalog;
try {
  catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
} catch (err) {
  console.error(`ERROR: Failed to parse data/catalog.json: ${err.message}`);
  process.exit(1);
}

if (!Array.isArray(catalog.books) || catalog.books.length === 0) {
  fail("catalog.json must contain a non-empty 'books' array.");
}

const bookIds = new Set();
let totalUnits = 0;
let totalWords = 0;

for (const book of catalog.books || []) {
  if (!book.id || !book.title) {
    fail(`Book missing required id or title: ${JSON.stringify(book)}`);
    continue;
  }
  if (bookIds.has(book.id)) {
    fail(`Duplicate book id: ${book.id}`);
  }
  bookIds.add(book.id);

  if (book.for !== undefined) {
    if (!Array.isArray(book.for) || book.for.length === 0) {
      fail(`Book '${book.id}' has an invalid 'for' field; expected a non-empty array like ["victoria"] or ["amelia"].`);
    }
  }

  const unitIdsInBook = new Set();
  for (const section of book.sections || []) {
    if (!section.id || !section.title) {
      fail(`Book '${book.id}' has a section missing id or title.`);
      continue;
    }
    for (const unitMeta of section.units || []) {
      totalUnits++;
      if (!unitMeta.id || !unitMeta.badge || !unitMeta.title || !unitMeta.file) {
        fail(`Book '${book.id}' section '${section.id}' has a unit missing required fields.`);
        continue;
      }
      if (unitIdsInBook.has(unitMeta.id)) {
        fail(`Duplicate unit id '${unitMeta.id}' in book '${book.id}'.`);
      }
      unitIdsInBook.add(unitMeta.id);

      const unitFilePath = path.join(rootDir, unitMeta.file);
      if (!fs.existsSync(unitFilePath)) {
        fail(`Missing unit file: ${unitMeta.file}`);
        continue;
      }

      let unitData;
      try {
        unitData = JSON.parse(fs.readFileSync(unitFilePath, "utf8"));
      } catch (err) {
        fail(`Invalid JSON in ${unitMeta.file}: ${err.message}`);
        continue;
      }

      if (!Array.isArray(unitData.words)) {
        fail(`${unitMeta.file} is missing a 'words' array.`);
        continue;
      }

      if (unitMeta.wordCount !== unitData.words.length) {
        fail(
          `Word count mismatch in ${unitMeta.file}: catalog.json says ${unitMeta.wordCount}, file has ${unitData.words.length}.`
        );
      }

      unitData.words.forEach((item, idx) => {
        totalWords++;
        const loc = `${unitMeta.file} #${idx + 1} (${item.word || "unnamed"})`;
        for (const reqField of ["word", "pos", "enDef", "zh", "sentence"]) {
          if (!item[reqField] || typeof item[reqField] !== "string" || !item[reqField].trim()) {
            fail(`${loc}: missing or empty '${reqField}'.`);
          }
        }

        // Check that sentence blanking will work cleanly (primary sentence + any optional rotating sentences[])
        if (!item.displaySentence && item.sentence && (item.answerOverride || item.word)) {
          const target = item.answerOverride || item.word;
          const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          const regex = new RegExp(`\\b${escaped}\\b`, "i");
          if (!regex.test(item.sentence)) {
            warn(
              `${loc}: target '${target}' was not matched as a whole word in sentence "${item.sentence}". Consider adding 'answerOverride' or 'displaySentence'.`
            );
          }
        }

        if (item.sentences !== undefined) {
          if (!Array.isArray(item.sentences) || item.sentences.length === 0) {
            fail(`${loc}: 'sentences' must be a non-empty array when provided.`);
          } else {
            item.sentences.forEach((sEntry, sIdx) => {
              const sText = typeof sEntry === "string" ? sEntry : sEntry?.text;
              const sOverride = typeof sEntry === "object" ? sEntry?.answerOverride : "";
              const sDisplay = typeof sEntry === "object" ? sEntry?.displaySentence : "";
              if (!sText || typeof sText !== "string" || !sText.trim()) {
                fail(`${loc}: sentences[${sIdx}] is empty or invalid.`);
                return;
              }
              if (!sDisplay) {
                const target = sOverride || item.word;
                const escaped = target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                const regex = new RegExp(`\\b${escaped}\\b`, "i");
                if (!regex.test(sText)) {
                  warn(
                    `${loc}: sentences[${sIdx}] target '${target}' was not matched as a whole word in "${sText}".`
                  );
                }
              }
            });
          }
        }
      });
    }
  }

  if (book.defaultUnitId && !unitIdsInBook.has(book.defaultUnitId)) {
    fail(`Book '${book.id}' defaultUnitId '${book.defaultUnitId}' does not match any unit in that book.`);
  }
}

if (catalog.defaultBookId && !bookIds.has(catalog.defaultBookId)) {
  fail(`catalog.defaultBookId '${catalog.defaultBookId}' does not match any book.`);
}

console.log(`Validated ${bookIds.size} book(s), ${totalUnits} unit(s), ${totalWords} word(s).`);

if (warnings.length > 0) {
  console.log(`\nWarnings (${warnings.length}):`);
  for (const w of warnings) console.log(`  - ${w}`);
}

if (errors.length > 0) {
  console.error(`\nErrors (${errors.length}):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log("\nAll vocabulary data checks passed!");
