export interface HeadlineUnit {
  readonly text: string;
  readonly isGujarati: boolean;
}

export interface HeadlineToken {
  readonly text: string;
  readonly isGujarati: boolean;
  readonly units: readonly HeadlineUnit[];
}

const GUJARATI_PHRASE_OR_SPACE_RE =
  /([\u0A80-\u0AFF]+(?:\s+[\u0A80-\u0AFF]+)*|\s+)/;

const GUJARATI_CHAR_RE = /[\u0A80-\u0AFF]/;

function segmentGraphemes(word: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const SegmenterCtor = Intl.Segmenter as new (
      locales?: string | string[],
      options?: { granularity: 'grapheme' },
    ) => { segment(input: string): Iterable<{ segment: string }> };
    const seg = new SegmenterCtor(undefined, { granularity: 'grapheme' });
    return Array.from(seg.segment(word), (item) => item.segment);
  }
  return Array.from(word);
}

/**
 * Splits a bilingual headline into animated tokens while preserving contiguous
 * Gujarati phrases (such as "કૂલ શિટ") as cohesive unsplit units so Indic vowel
 * marks and conjuncts remain intact during character-level English motion.
 */
export function segmentHeadlineTokens(text: string): HeadlineToken[] {
  const rawParts = text
    .split(GUJARATI_PHRASE_OR_SPACE_RE)
    .filter((part) => part.length > 0 && !/^\s+$/.test(part));

  return rawParts.map((part) => {
    if (GUJARATI_CHAR_RE.test(part)) {
      const normalizedPhrase = part.replace(/\s+/g, ' ').trim();
      return {
        text: normalizedPhrase,
        isGujarati: true,
        units: [{ text: normalizedPhrase, isGujarati: true }],
      };
    }

    return {
      text: part,
      isGujarati: false,
      units: segmentGraphemes(part).map((grapheme) => ({
        text: grapheme,
        isGujarati: false,
      })),
    };
  });
}

