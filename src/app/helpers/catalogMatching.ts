// Pure helpers to compare vehicle catalog names (brands, models, types, colors).
// Used by both the client-side ANPR match and the server-side catalog resolver,
// so every comparison in the app follows the same rules.

import { DropdownOption } from "../types";

/** Minimum length of the shorter key for a leading-words match ("ram" ↔ "Ram 1500") */
const MIN_PREFIX_MATCH_LENGTH = 3;

/** Maximum length accepted for a catalog name */
export const MAX_CATALOG_NAME_LENGTH = 50;

/**
 * Groups of names that refer to the same thing but share no common pattern
 * a regex could detect (abbreviations, nicknames, spelling variants).
 * Values are catalog keys (output of `toCatalogKey`).
 */
const CATALOG_ALIAS_GROUPS: string[][] = [
  ["volkswagen", "vw"],
  ["chevrolet", "chevy"],
  ["mercedesbenz", "mercedes", "benz"],
  ["gray", "grey"],
  ["pickup", "pickuptruck", "truck"],
];

/**
 * Reduces a name to its comparison key: no accents, lowercase,
 * no spaces, symbols or special characters.
 *   "Mercedes-Benz" → "mercedesbenz"
 *   "CR-V"          → "crv"
 *   "Citroën"       → "citroen"
 */
export const toCatalogKey = (name: string): string =>
  (name || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** Every key considered equivalent to the given one (itself + aliases) */
const getEquivalentKeys = (key: string): string[] => {
  const group = CATALOG_ALIAS_GROUPS.find((g) => g.includes(key));
  return group ? group : [key];
};

/** Keys of each word in a name: "F-150 Raptor" → ["f", "150", "raptor"] */
const toWordKeys = (name: string): string[] =>
  (name || "")
    .split(/[^A-Za-z0-9À-ɏ]+/)
    .map(toCatalogKey)
    .filter(Boolean);

/**
 * True when `shortKey` equals the leading whole words of `longName`.
 *   "mercedes" ↔ "Mercedes Benz" ✓     "f150" ↔ "F-150 Raptor" ✓
 *   "mini"     ↔ "Minivan"       ✗ (not a whole word)
 */
const isLeadingWordsMatch = (shortKey: string, longName: string): boolean => {
  if (shortKey.length < MIN_PREFIX_MATCH_LENGTH) return false;
  let joined = "";
  for (const word of toWordKeys(longName)) {
    joined += word;
    if (joined === shortKey) return true;
    if (joined.length >= shortKey.length) return false;
  }
  return false;
};

const isPrefixRelated = (
  key: string,
  name: string,
  entryKey: string,
  entryName: string
): boolean =>
  key.length <= entryKey.length
    ? isLeadingWordsMatch(key, entryName)
    : isLeadingWordsMatch(entryKey, name);

/**
 * Finds the catalog entry equivalent to `name`.
 * Priority: exact key / alias → prefix relationship (closest length wins).
 * When duplicates exist, the lowest id wins so all tickets point to the same record.
 */
export const matchCatalogEntry = <T extends DropdownOption>(
  name: string,
  entries: T[] | undefined
): T | null => {
  const key = toCatalogKey(name);
  if (!key || !entries?.length) return null;

  const candidates = getEquivalentKeys(key);
  const byLowestId = (a: T, b: T) => Number(a.id) - Number(b.id);

  const exact = entries
    .filter((e) => candidates.includes(toCatalogKey(e.name)))
    .sort(byLowestId);
  if (exact.length) return exact[0];

  const related = entries
    .map((e) => ({ entry: e, entryKey: toCatalogKey(e.name) }))
    .filter(
      ({ entry, entryKey }) =>
        !!entryKey && isPrefixRelated(key, name, entryKey, entry.name)
    )
    .sort(
      (a, b) =>
        Math.abs(a.entryKey.length - key.length) -
          Math.abs(b.entryKey.length - key.length) ||
        byLowestId(a.entry, b.entry)
    );

  return related.length ? related[0].entry : null;
};

/**
 * Cleans a detected name before it is stored in the catalog:
 * trims, collapses spaces, removes characters other than letters, digits,
 * spaces, "-", "&", "." and "'", and title-cases all-lowercase input
 * (keeps casing like "RAV4" or "CR-V" untouched).
 * Returns "" when nothing usable remains.
 */
export const cleanCatalogName = (name: string): string => {
  // Latin letters (incl. accented: À-ɏ), digits and the allowed separators
  const cleaned = (name || "")
    .replace(/[^A-Za-z0-9À-ɏ\s\-&.']/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_CATALOG_NAME_LENGTH);

  if (!/[A-Za-z0-9À-ɏ]/.test(cleaned)) return "";

  const isAllLowercase = cleaned === cleaned.toLowerCase();
  return isAllLowercase
    ? cleaned.replace(
        /(^|[\s-])([a-zß-ɏ])/g,
        (_, sep: string, ch: string) => sep + ch.toUpperCase()
      )
    : cleaned;
};
