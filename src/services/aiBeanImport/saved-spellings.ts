import { Bean } from '../../classes/bean/bean';

/** Words that labels often leave out at the end of a roaster name. */
const OPTIONAL_ROASTER_WORDS =
  /^( (coffees?|cafe|co|company|roasters?|roastery|s ?l( ?u)?|gmbh|ltd|com|es))*$/;

const ORIGIN_FIELDS = [
  'country',
  'region',
  'farm',
  'farmer',
  'variety',
  'processing',
] as const;

/** Lower-case words without accents and punctuation: "Café, S.L." → "cafe s l" */
function toWords(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
}

/**
 * Key to compare names, also ignores spaces: "SL-28" = "SL 28" = "SL28".
 * Numbers stay separate: "Lot 1-2" is not "Lot 12".
 */
function toKey(name: string): string {
  // Remove every space with a non-digit before it (kept as $1) or after it.
  // Not written as a lookbehind, iOS 16.0-16.3 does not support it.
  return toWords(name).replace(/(\P{N}) | (?=\P{N})/gu, '$1');
}

function isSameName(a: string, b: string): boolean {
  return toKey(a) === toKey(b);
}

/**
 * One name may be a shorter form of the other: "Luna" = "Luna Coffee S.L.".
 * "Luna Coffee" and "Luna Roasters" can be two roasters and stay different.
 */
function isSameRoaster(a: string, b: string): boolean {
  const [short, long] = [toWords(a), toWords(b)].sort(
    (x, y) => x.length - y.length,
  );
  return (
    isSameName(a, b) ||
    (long.startsWith(short) &&
      OPTIONAL_ROASTER_WORDS.test(long.slice(short.length)))
  );
}

/**
 * Return the most used saved spelling of a name, or the name itself if new.
 * On a tie the first saved spelling wins.
 */
function mostUsedSpelling(
  name: string,
  savedNames: string[],
  isSame = isSameName,
): string {
  if (!toKey(name)) {
    return name;
  }

  const uses = new Map<string, number>();
  for (const savedName of savedNames) {
    // Old saved beans can have missing fields
    if (typeof savedName === 'string' && isSame(name, savedName)) {
      uses.set(savedName, (uses.get(savedName) ?? 0) + 1);
    }
  }
  const [mostUsed] = [...uses].sort((a, b) => b[1] - a[1]);
  return mostUsed ? mostUsed[0] : name;
}

/**
 * Spell the names of an imported bean like in the beans the user already has,
 * because labels and models vary: "CAFÉ LUNA", "Cafe Luna", "Café Luna".
 */
export function applySavedSpellings(bean: Bean, savedBeans: Bean[]): void {
  bean.name = mostUsedSpelling(
    bean.name,
    savedBeans.map((saved) => saved.name),
  );
  bean.roaster = mostUsedSpelling(
    bean.roaster,
    savedBeans.map((saved) => saved.roaster),
    isSameRoaster,
  );

  const savedOrigins = savedBeans.flatMap(
    (saved) => saved.bean_information ?? [],
  );
  for (const origin of bean.bean_information) {
    for (const field of ORIGIN_FIELDS) {
      origin[field] = mostUsedSpelling(
        origin[field],
        savedOrigins.map((saved) => saved[field]),
      );
    }
  }
}
