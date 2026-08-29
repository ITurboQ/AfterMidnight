/**
 * Story text interpolation.
 *
 * Chapter prose is written with `{name}` where the player's name belongs. Doing the substitution
 * here rather than in the chapter data means the content stays static and testable, and a save
 * loaded after the player renamed nothing still renders correctly.
 */

import type { PlayerCharacter } from '../types/game';
import { DEFAULT_NAME } from '../content/appearance';

/** Tokens a chapter line may contain. Anything else is left alone rather than blanked. */
const TOKEN = /\{(name|they|them|their|theirs|themself)\}/g;

interface Pronouns {
  they: string;
  them: string;
  their: string;
  theirs: string;
  themself: string;
}

/**
 * Pronouns by gender.
 *
 * `unspecified` gets singular they, and so does anything unrecognised — guessing from a name
 * would be worse than the neutral default, and the neutral default is always correct enough to
 * ship.
 */
const PRONOUNS: Record<string, Pronouns> = {
  woman: { they: 'she', them: 'her', their: 'her', theirs: 'hers', themself: 'herself' },
  man: { they: 'he', them: 'him', their: 'his', theirs: 'his', themself: 'himself' },
  unspecified: {
    they: 'they',
    them: 'them',
    their: 'their',
    theirs: 'theirs',
    themself: 'themself',
  },
};

/**
 * Replaces tokens in a story line.
 *
 * Case is preserved for a capitalised token: `{They}` is not a token, but a token at the start of
 * a sentence still needs a capital, so a token that begins a sentence is capitalised from context
 * by the caller writing `{they}` only mid-sentence. Keeping that rule in the content is simpler
 * than inferring sentence boundaries here and getting it wrong on an abbreviation.
 */
export function interpolate(text: string, character: PlayerCharacter | null): string {
  const name = character?.name?.trim() || DEFAULT_NAME;
  const pronouns = PRONOUNS[character?.appearance.gender ?? 'unspecified'] ?? PRONOUNS.unspecified;

  return text.replace(TOKEN, (match, token: string) => {
    if (token === 'name') return name;
    return pronouns[token as keyof Pronouns] ?? match;
  });
}

/**
 * Splits a line into paragraphs on a blank line.
 *
 * The story screen renders each paragraph as its own block with spacing between, rather than one
 * text node with newlines, so the typewriter reveal can run paragraph by paragraph without
 * reflowing everything above it.
 */
export function paragraphs(text: string): string[] {
  return text
    .split(/\n\s*\n|\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

/** Total characters in a line, for sizing the typewriter reveal's duration. */
export function revealLength(text: string): number {
  return text.replace(/\s+/g, ' ').trim().length;
}
