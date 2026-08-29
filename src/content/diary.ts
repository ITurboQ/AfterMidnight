/**
 * Diary entry definitions.
 *
 * The player collects these by playing; the ids here are the contract with the chapters. A
 * chapter that awards `d_photograph` and a definition file that does not define it is a content
 * bug, and `content.test.ts` fails on exactly that.
 */

import type { DiaryEntryDef } from '../types/story';

const ENTRY_LIST: DiaryEntryDef[] = [
  /* ---------------------------------------------------------------- *
   * Chapter 1 — 00:00
   * ---------------------------------------------------------------- */
  {
    id: 'd_waking',
    type: 'memory',
    title: 'Waking',
    body:
      'Wet asphalt against my cheek. Rain, not heavy. A streetlight somewhere above me doing that ' +
      'slow flicker that means the ballast is going. I do not know how long I was down there. ' +
      'Long enough that the water had got through to my shoulder.',
    chapter: 'ch1',
    location: 'nightStreet',
  },
  {
    id: 'd_nothing',
    type: 'memory',
    title: 'You remember nothing',
    body:
      'I tried. There is a shape where the memory should be, the way a room you have left the ' +
      'furniture out of still has a shape. Faces without faces. A voice saying a name that might ' +
      'have been mine. Then nothing, and the nothing has edges.',
    chapter: 'ch1',
  },
  {
    id: 'd_street',
    type: 'place',
    title: 'The street with one light',
    body:
      'Four storeys of dark windows on both sides and a single working lamp halfway down. No car ' +
      'has come past. There is a bus shelter with a timetable in it, and every departure on the ' +
      'timetable is 00:13.',
    chapter: 'ch1',
    location: 'nightStreet',
  },
  {
    id: 'd_ticket',
    type: 'item',
    title: 'A ticket stub',
    body:
      'Coat pocket, left side, soft with age. A theater ticket. The date is printed clearly and ' +
      'the date is in 1997. The seat number is thirteen. I do not remember buying it and I do not ' +
      'remember the year on it.',
    chapter: 'ch1',
    location: 'nightStreet',
  },
  {
    id: 'd_ellis',
    type: 'person',
    title: 'Ellis Vance',
    body:
      'He was under the awning before I turned the corner, which means he was waiting for someone ' +
      'to come round it. He used my name. I did not have my name yet. When I asked how he knew ' +
      'it he said, "Because you told me. You will have told me," and did not seem to hear the ' +
      'difference.',
    chapter: 'ch1',
    npc: 'ellis',
    location: 'nightStreet',
  },
  {
    id: 'd_phrase_found',
    type: 'phrase',
    title: '"Some cities don\'t want to be found."',
    body:
      'Ellis said it like a quotation, like he was giving me something he had been carrying. Then ' +
      'he said the rest of it, quieter: "And this one has got very good at it."',
    chapter: 'ch1',
    npc: 'ellis',
  },
  {
    id: 'd_dec_hand',
    type: 'decision',
    title: 'His hand',
    body:
      'He put out a hand to get me off the ground, and I had about two seconds to decide what a ' +
      'stranger who knows your name is. Whatever I chose, he did not look surprised. He looked ' +
      'like he had already seen me choose.',
    chapter: 'ch1',
    npc: 'ellis',
  },

  /* ---------------------------------------------------------------- *
   * Chapter 2 — The Stranger
   * ---------------------------------------------------------------- */
  {
    id: 'd_square',
    type: 'place',
    title: 'Central Square',
    body:
      'Empty in a way a square in this city should never be. The public clock on the north side ' +
      'is lit and running and wrong — not stopped, running, and reading 00:13 while my own sense ' +
      'of the hour says something much later.',
    chapter: 'ch2',
    location: 'centralSquare',
  },
  {
    id: 'd_cafe',
    type: 'place',
    title: "Margo's",
    body:
      'One lit window on a dead block. Twelve tables. A hand-written card in the door that says ' +
      'OPEN with no hours under it, because, Margo says, the hours were never the point.',
    chapter: 'ch2',
    location: 'cafe',
  },
  {
    id: 'd_margo',
    type: 'person',
    title: 'Marguerite Okafor',
    body:
      'Nineteen years on the same corner. She looked up when the bell went, said "Oh — you," and ' +
      'put down a second cup before I had said anything at all. When I asked if we had met she ' +
      'said, "Not yet," and went back to the counter.',
    chapter: 'ch2',
    npc: 'margo',
    location: 'cafe',
  },
  {
    id: 'd_cup',
    type: 'item',
    title: 'The second cup',
    body:
      'Already poured when I came in. My name on the side in marker, in handwriting that is not ' +
      'Margo\'s and is not mine, though I could not tell you what mine looks like.',
    chapter: 'ch2',
    npc: 'margo',
    location: 'cafe',
  },
  {
    id: 'd_first_thirteen',
    type: 'memory',
    title: 'The first 00:13',
    body:
      'The rain stopped. Not eased — stopped, all of it, mid-fall, for the length of a held ' +
      'breath. The lit window went the colour of a bruise. Margo did not look up. She has stopped ' +
      'looking up. That is the detail I keep coming back to.',
    chapter: 'ch2',
    location: 'cafe',
  },
  {
    id: 'd_phrase_keeps',
    type: 'phrase',
    title: '"The city keeps what it\'s given."',
    body:
      'Margo, wiping down a table that was already clean. I asked what it had been given. She ' +
      'said: "People, mostly. It is very polite about it. It always leaves something in the ' +
      'place where they were."',
    chapter: 'ch2',
    npc: 'margo',
  },
  {
    id: 'd_dec_told',
    type: 'decision',
    title: 'What I told Margo',
    body:
      'She asked what I remembered. There was a version of the answer that made me a lost tourist ' +
      'and a version that made me whatever I actually am. I picked one. She poured accordingly.',
    chapter: 'ch2',
    npc: 'margo',
  },

  /* ---------------------------------------------------------------- *
   * Chapter 3 — House Number Thirteen
   * ---------------------------------------------------------------- */
  {
    id: 'd_alley',
    type: 'place',
    title: 'The alley that shortens',
    body:
      'Forty paces in. Twenty-six back. I counted both times because after the first time I did ' +
      'not believe myself. Nothing about it looks wrong. That is the trick of it — nothing about ' +
      'any of this looks wrong.',
    chapter: 'ch3',
    location: 'alley',
  },
  {
    id: 'd_house',
    type: 'place',
    title: 'House No. 13',
    body:
      'The numbers on that street go eleven, twelve, fourteen, fifteen. Everyone can see the gap ' +
      'and no one can see the house, except that I am standing in front of it and it has a door ' +
      'and the door has a number and the number is thirteen.',
    chapter: 'ch3',
    location: 'houseThirteen',
  },
  {
    id: 'd_key',
    type: 'item',
    title: 'A key that fits',
    body:
      'It was in the same pocket as the ticket. I did not have it when I checked that pocket in ' +
      'chapter one, and I checked it properly. It turns in the lock of number thirteen on the ' +
      'first try, which is worse than if it had not.',
    chapter: 'ch3',
    location: 'houseThirteen',
  },
  {
    id: 'd_ruth',
    type: 'person',
    title: 'Detective Ruth Sandoval',
    body:
      'She was on the step with a torch and a folder, and she did not draw anything when I came ' +
      'round the corner, which tells you what she expected to find here. Missing persons. A file ' +
      'from 1997 that she inherited and never gave back.',
    chapter: 'ch3',
    npc: 'ruth',
    location: 'houseThirteen',
  },
  {
    id: 'd_file',
    type: 'item',
    title: 'The 1997 file',
    body:
      'Thin. Thinner than twenty-eight years should be. One report, two statements, and a ' +
      'photograph she would not let me see yet. The reporting officer retired in 2004. Nobody ' +
      'was assigned after him. The case is not cold; it was never lit.',
    chapter: 'ch3',
    npc: 'ruth',
  },
  {
    id: 'd_phrase_ruth',
    type: 'phrase',
    title: '"Twelve, fourteen, fifteen."',
    body:
      'Ruth, reading house numbers off the far side of the street without looking at them, the ' +
      'way you recite something you have checked too many times. Then: "I have stood here ' +
      'eleven times. Tonight is the first time there is a door."',
    chapter: 'ch3',
    npc: 'ruth',
  },
  {
    id: 'd_ellis_secret',
    type: 'memory',
    title: 'What Ellis admitted',
    body:
      'Only because he decided I had earned it. He has been in the city eleven years and he has ' +
      'not aged in nine of them. He knows because he keeps a photograph of himself from the year ' +
      'he arrived and he has stopped being able to tell the difference.',
    chapter: 'ch3',
    npc: 'ellis',
  },
  {
    id: 'd_dec_door',
    type: 'decision',
    title: 'Who went in first',
    body:
      'The door was open and there were two of us and only one of us had a key that should not ' +
      'exist. Somebody had to cross that threshold first, and it mattered which.',
    chapter: 'ch3',
    location: 'houseThirteen',
  },

  /* ---------------------------------------------------------------- *
   * Chapter 4 — The Photograph
   * ---------------------------------------------------------------- */
  {
    id: 'd_library',
    type: 'place',
    title: 'The reading room',
    body:
      'Microfilm, municipal records, and a librarian who did not ask why anyone wanted the 1997 ' +
      'run at this hour. The building closes at nine. The lights were on and the door was open ' +
      'and the date stamp on the desk read a day that has not happened.',
    chapter: 'ch4',
    location: 'library',
  },
  {
    id: 'd_newspaper',
    type: 'item',
    title: 'A newspaper that should not exist',
    body:
      'Same masthead, same typeface, same city. The date is four days from now. Page seven ' +
      'carries a short piece about a disappearance on the street where I woke up, and the piece ' +
      'is written in the past tense.',
    chapter: 'ch4',
    location: 'library',
  },
  {
    id: 'd_subway',
    type: 'place',
    title: 'Platform 3',
    body:
      'The board lists a service that no longer runs to a stop that is not on the map. It arrives ' +
      'at 00:13. Two people were waiting for it and neither of them looked at the board, because ' +
      'if you are waiting for that train you already know.',
    chapter: 'ch4',
    location: 'subway',
  },
  {
    id: 'd_theater',
    type: 'place',
    title: 'The theater on the ticket',
    body:
      'Closed in 1997 and the marquee still has power. Seat thirteen is in the third row on the ' +
      'left and there is a coat over the back of it, and the coat is dry in a building that has ' +
      'been open to the weather for twenty-eight years.',
    chapter: 'ch4',
    location: 'theater',
  },
  {
    id: 'd_photograph',
    type: 'item',
    title: 'The photograph',
    body:
      'Ruth finally turned it over. 1997, the steps of the theater, six people who had come out ' +
      'for the interval. Fourth from the left is Ellis, in the coat he is wearing tonight. ' +
      'Second from the right is Margo, exactly as old as she is now. And on the end, half out of ' +
      'frame, turning away from the camera, is me.',
    chapter: 'ch4',
    location: 'theater',
  },
  {
    id: 'd_face',
    type: 'memory',
    title: 'The face turning away',
    body:
      'I have looked at it for a long time now. The coat is the coat I woke up in. The hands are ' +
      'my hands. I cannot see the face and I am no longer sure I want the photograph to be ' +
      'clearer than it is.',
    chapter: 'ch4',
  },
  {
    id: 'd_margo_confession',
    type: 'memory',
    title: 'What Margo finally said',
    body:
      'She only said it because of how the last few nights had gone between us. "I did not open ' +
      'this place nineteen years ago. I opened it twenty-eight years ago, and nineteen years is ' +
      'just how long I have been able to keep count." Then she asked me not to make her say the ' +
      'rest.',
    chapter: 'ch4',
    npc: 'margo',
    location: 'cafe',
  },
  {
    id: 'd_apartment',
    type: 'place',
    title: 'The apartment the key opens',
    body:
      'Third floor, at the back. My coat on the hook by the door — a second one, identical, dry. ' +
      'Food in the kitchen that has not turned. A bed that has been slept in. No photographs on ' +
      'any surface, and four rectangles on the wall where the paint is a different colour.',
    chapter: 'ch4',
    location: 'apartment',
  },
  {
    id: 'd_phrase_remember',
    type: 'phrase',
    title: '"The city remembers."',
    body:
      'All three of them have now said it to me, in the same order of words, without hearing each ' +
      'other say it. Ellis adds a second half that the others do not: "It remembers instead of ' +
      'us. That is the arrangement."',
    chapter: 'ch4',
  },
  {
    id: 'd_dec_final',
    type: 'decision',
    title: 'What I did at 00:13',
    body:
      'The train came in. The platform clock read what it always reads. Ruth had the file, Margo ' +
      'had already gone back inside, and Ellis stood where he had been standing on the first ' +
      'night, holding the door. Nothing about this chapter closes. I chose anyway.',
    chapter: 'ch4',
    location: 'subway',
  },
];

/** Indexed by id for O(1) lookup from the engine and the diary screen. */
export const DIARY_ENTRIES: Record<string, DiaryEntryDef> = Object.fromEntries(
  ENTRY_LIST.map((entry) => [entry.id, entry]),
);

export const DIARY_ENTRY_LIST = ENTRY_LIST;

/** Total collectable count, shown as "17 / 32" on the diary header. */
export const DIARY_TOTAL = ENTRY_LIST.length;
