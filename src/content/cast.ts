/**
 * The cast and the map.
 *
 * Both are small, static tables. They live apart from the chapters because the Characters screen,
 * the Diary filters and the backdrop renderer all need them without needing any chapter loaded.
 */

import type { LocationDef, LocationId, NpcDef, NpcId } from '../types/story';

export const NPCS: Record<NpcId, NpcDef> = {
  ellis: {
    id: 'ellis',
    name: 'Ellis Vance',
    role: 'The stranger who knew your name',
    bio:
      'He was waiting under the awning before you knew you were going to walk that way. He knew ' +
      'your name before you did. Ellis talks about the city the way a doctor talks about a ' +
      'patient he has known too long to be objective about — fond, tired, and unwilling to say ' +
      'out loud how bad it has got.',
    accent: 'plum',
  },
  margo: {
    id: 'margo',
    name: 'Marguerite Okafor',
    role: 'Keeps the only cafe still open',
    bio:
      'Everyone calls her Margo. She has run the same twelve tables on the same corner for ' +
      'nineteen years, and she remembers every face that has ever sat at them — including, she ' +
      'says, some that have not come in yet. Margo does not find this strange. That is the part ' +
      'that should worry you.',
    accent: 'amber',
  },
  ruth: {
    id: 'ruth',
    name: 'Ruth Sandoval',
    role: 'Detective, working a case older than her career',
    bio:
      'A missing-persons file from 1997 that nobody reassigned when the man who opened it ' +
      'retired. Ruth kept it. She will tell you it is because the paperwork was never closed. ' +
      'The truth is that she has seen the photograph, and once you have seen the photograph you ' +
      'do not get to put it down.',
    accent: 'plum',
  },
};

export const NPC_ORDER: NpcId[] = ['ellis', 'margo', 'ruth'];

/**
 * The ten sets.
 *
 * Every scene in the game is one of these redressed by weather, light and a detail prop — there
 * is no location that appears once. That constraint is what keeps four chapters of art down to
 * ten drawings, and it is also why the city feels like it is repeating itself, which happens to
 * be the point.
 */
export const LOCATIONS: Record<LocationId, LocationDef> = {
  nightStreet: {
    id: 'nightStreet',
    name: 'Night Street',
    blurb: 'Wet asphalt, one working streetlight, and no idea how you got here.',
  },
  centralSquare: {
    id: 'centralSquare',
    name: 'Central Square',
    blurb: 'A public clock that is wrong in a very specific way.',
  },
  cafe: {
    id: 'cafe',
    name: "Margo's Cafe",
    blurb: 'Twelve tables, one lit window, open at hours no health inspector has ever checked.',
  },
  library: {
    id: 'library',
    name: 'Reading Room',
    blurb: 'Microfilm, municipal records, and a newspaper that should not exist.',
  },
  subway: {
    id: 'subway',
    name: 'Platform 3',
    blurb: 'A line that runs at night to a stop that is not on any map.',
  },
  park: {
    id: 'park',
    name: 'Hollow Park',
    blurb: 'Benches, fog, and the sense of being counted.',
  },
  theater: {
    id: 'theater',
    name: 'Abandoned Theater',
    blurb: 'Closed since 1997. The marquee still has power.',
  },
  apartment: {
    id: 'apartment',
    name: 'Your Apartment',
    blurb: 'The key fits. That is the frightening part.',
  },
  alley: {
    id: 'alley',
    name: 'Strange Alley',
    blurb: 'Shorter on the way back than it was on the way in.',
  },
  houseThirteen: {
    id: 'houseThirteen',
    name: 'House No. 13',
    blurb: 'On a street where the numbers go twelve, fourteen.',
  },
};

export const LOCATION_ORDER: LocationId[] = [
  'nightStreet',
  'centralSquare',
  'cafe',
  'library',
  'subway',
  'park',
  'theater',
  'apartment',
  'alley',
  'houseThirteen',
];
