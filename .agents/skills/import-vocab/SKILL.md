---
name: import-vocab
description: >-
  Convert one or more photos (or text lists) of an English vocabulary textbook
  into modular JSON unit files for this vocabulary practice web app, update
  data/catalog.json, and validate all data integrity. Use whenever the parent
  uploads textbook photos, adds a new semester's vocabulary book, or adds/edits
  vocabulary units.
---

# Vocabulary Photo-to-JSON Import Skill

This skill standardizes how new semester vocabulary books or units are added to
the `vocabulary-practice` web app from textbook photos, ensuring consistent
quality for a 10-year-old learner in Taiwan and zero regressions in the app.

## Project Data Layout

- `data/catalog.json`: Master bookshelf index (books, semester tags, collapsible
  sections, unit metadata, and default book/unit).
- `data/<book-slug>/<unit-slug>.json`: One JSON file per unit.
- `scripts/validate-data.mjs`: Automated validator (run via `node scripts/validate-data.mjs`).

## Step-by-Step Procedure

### 1. Clarify Target Child, Book & Scope (Only If Ambiguous)
If the user has not already stated it, briefly confirm:
- **Which child** this book is for: `victoria`, `amelia`, or both (`["victoria", "amelia"]`).
- **Book title & semester** (e.g. `To The Top 1`, `2026 下學期`, or adding to an existing book).
- Whether previous semester books for that child should be marked `"archived": true` (still accessible via "顯示歷年教材" in the drawer) and whether the new book should become `defaultBookId`.

### 2. Extract Words Accurately from Photos
When reading one or more photos of textbook vocabulary pages:
- Read every unit header (e.g., `1a`, `Unit 1`, `Module 2`) and every vocabulary word/phrase carefully.
- Preserve proper capitalization (countries, nationalities, days/months, school subjects like `Math`, `Geography`, `Taiwan`).
- Double-check common OCR pitfalls (`l` vs `I`, `rn` vs `m`, missing apostrophes like `o'clock`, hyphens, plural forms).
- If any word in a photo is blurry or cut off, flag it explicitly in the verification table so the parent can confirm.

### 3. Generate 10-Year-Old Friendly Fields
For each word or phrase, produce an object matching this schema:

```json
{
  "word": "library",
  "pos": "n.",
  "enDef": "A quiet place where people read and borrow books.",
  "zh": "圖書館",
  "sentence": "I read storybooks in the library after school."
}
```

Guidelines for each field:
- **`word`**: The exact target word or phrase from the textbook.
- **`pos`**: Concise part-of-speech tag (`n.`, `v.`, `adj.`, `adv.`, `prep.`, `conj.`, `phr.`, `v. phr.`, `n. phr.`, `adj. phr.`, `sent. pattern`).
- **`enDef`**: One short, clear English sentence written for a 10-year-old ESL learner (CEFR A1–A2). **Do not include the target word itself** inside `enDef` (it would spoil Practice 1!).
- **`zh`**: Natural Traditional Chinese (Taiwan usage, e.g., 腳踏車、公車、餅乾、圖書館). Keep concise.
- **`sentence`**: One natural, everyday sentence relevant to a 10-year-old's life (school, family, hobbies, food, trips) that contains the exact target word so Practice 2 can automatically blank it out.
- **Special blanking cases (IMPORTANT)**:
  - If the sentence uses a conjugated form (e.g., target is `go` but sentence says `went`) OR the word is a discontinuous phrase (e.g., `take ... for a walk`) OR a sentence pattern (e.g., `It's (minute) to (hour)`):
    - Prefer writing a sentence that uses the base form directly when natural.
    - Otherwise, add `"answerOverride"` (exact substring to blank & expect in Practice 2) and, when needed for sentence patterns, `"displaySentence"` (the exact sentence prompt with `______` and a short Traditional Chinese cue).
  - Optional `"acceptedAnswers"`: string array of alternate valid answers if applicable (e.g. `["favorite", "favourite"]`).
  - Optional `"ukNote"`: short British/American usage note displayed on Study Cards (e.g. `"英式拼法：colour"`).
  - Optional `"sentences"`: array of 2–3 distinct example sentences (strings or `{ "text": "...", "answerOverride": "..." }`) so Practice 3 (Sentence Fill-in-the-Blank) automatically rotates a different sentence on retries and Study Cards offer a "換例句" toggle. For polysemous words (e.g. `break`, `change`, `watch`, `play`), showcase different meanings across sentences! Every sentence in `sentences` must contain the exact target word (or its `answerOverride`) as a whole word.

### 4. Show Parent Verification Table First
Before writing files (or right before finalizing a large multi-page batch), present a compact Markdown table listing each unit and its words (`# | Word | POS | 中文 | Notes/Uncertain`) so the parent can spot any photo misreads quickly.
- If the user explicitly asks to write files immediately without waiting, write them directly and still highlight any uncertain readings clearly.

### 5. Write Modular JSON Files & Update `data/catalog.json`

#### Slug conventions
- `<book-slug>`: lowercase kebab-case ASCII, e.g. `to-the-top-1`, `school-g5-s1`.
- `<section-id>`: lowercase kebab-case, e.g. `module-1`, `unit-1`, `midterm-1`.
- `<unit-slug>`: lowercase kebab-case, e.g. `1a`, `1-top`, `week-01`.
- `badge`: short uppercase display pill, e.g. `1A`, `1 TOP`, `W1`.
- `title`: **Do NOT copy copyrighted textbook lesson titles** into the repo — simply set `title` equal to `badge` (e.g. `"1A"`, `"1B"`, `"1 TOP"`). The web app automatically formats it cleanly as `單元 1A`.

#### Unit file schema (`data/<book-slug>/<unit-slug>.json`)
```json
{
  "id": "1a",
  "badge": "1A",
  "title": "1A",
  "bookId": "to-the-top-1",
  "sectionId": "module-1",
  "words": [
    {
      "word": "example",
      "pos": "n.",
      "enDef": "Something that shows what other things of the same kind are like.",
      "zh": "例子",
      "sentence": "This sentence is a clear example."
    }
  ]
}
```

#### Catalog entry schema (`data/catalog.json`)
Add or update the book inside `books[]`, ensuring `wordCount` matches `words.length` and `file` is the repo-relative path (`data/<book-slug>/<unit-slug>.json`):

```json
{
  "id": "to-the-top-1",
  "title": "To The Top 1",
  "subtitle": "2026 下學期 · Module 1–8",
  "semester": "2026 下學期",
  "for": ["victoria"],
  "archived": false,
  "defaultUnitId": "1a",
  "sections": [
    {
      "id": "module-1",
      "title": "Module 1",
      "units": [
        {
          "id": "1a",
          "badge": "1A",
          "title": "1A",
          "wordCount": 12,
          "file": "data/to-the-top-1/1a.json"
        }
      ]
    }
  ]
}
```

### 6. Validate Data Integrity
Always run:
```bash
node scripts/validate-data.mjs
```
- Fix any errors (missing files, invalid JSON, `wordCount` mismatch, missing fields).
- Review every warning (sentences where the target word failed whole-word blanking) and fix the sentence or add `answerOverride` / `displaySentence` so zero blanks are broken.

### 7. Remind About Git Push
Once validation passes, summarize the added/updated units and remind the parent (or offer to run `git add` / `git commit` / `git push` if they confirm) so GitHub Pages updates and the iPad receives the new units on refresh.
