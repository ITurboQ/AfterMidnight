/**
 * Chapter 4 — "The Photograph"
 *
 * The library, the theater (only if you kept the ticket), the subway, and the photograph itself.
 *
 * Branching in this chapter:
 *  - gating       — the theater scene exists only for a player who found the ticket in Ch.1 and
 *                   still has it; there is a different route through the chapter without it
 *  - relationship — Margo's confession (`d_margo_confession`) needs warmth >= 4, which realistically
 *                   requires having told her the truth in Ch.2
 *  - alternate line — Ellis's closing speech differs depending on whether he came inside in Ch.3
 *
 * The chapter deliberately does not resolve anything. It ends on a wider question than it opened
 * with, because the mystery is the product and a tidy answer would be the one thing that spoils it.
 */

import type { Chapter } from '../../types/story';

/** Warmth needed for Margo to say the quiet part. Exported so the tests pin the same number. */
export const MARGO_CONFESSION_WARMTH = 4;

export const chapter4: Chapter = {
  id: 'ch4',
  index: 4,
  title: 'The Photograph',
  subtitle: 'Six people on a set of steps in 1997, and one of them is turning away.',
  requires: { kind: 'chapterDone', chapter: 'ch3' },
  entry: 'c4_open',
  nodes: {
    /* -------------------------------------------------------------- *
     * The reading room
     * -------------------------------------------------------------- */
    c4_open: {
      id: 'c4_open',
      type: 'narration',
      scene: { location: 'library', weather: 'clear', light: 'lamplit' },
      effects: [
        { kind: 'clock', set: 4 },
        { kind: 'diary', entry: 'd_library' },
      ],
      text:
        'The library closes at nine. It is four minutes past midnight, the lights are on, the door ' +
        'is open, and there is a librarian at the desk who does not ask why anyone wants the 1997 ' +
        'run at this hour.',
      next: 'c4_microfilm',
    },
    c4_microfilm: {
      id: 'c4_microfilm',
      type: 'narration',
      text:
        'Ruth threads the microfilm herself. November 1997 goes past in grey rectangles: a transit ' +
        'strike, a cold snap, a theater closing after forty-one years.',
      next: 'c4_paper',
    },
    c4_paper: {
      id: 'c4_paper',
      type: 'narration',
      effects: [{ kind: 'diary', entry: 'd_newspaper' }],
      text:
        'And then a paper that is not from 1997 at all, filed in the same box. Same masthead, same ' +
        'typeface, dated four days from tonight.\n\nPage seven carries a short piece about a ' +
        'disappearance on the street where you woke up. It is written in the past tense.',
      next: 'c4_paper_choice',
    },
    c4_paper_choice: {
      id: 'c4_paper_choice',
      type: 'choice',
      prompt: 'Ruth has read it over your shoulder and has not said anything for some time.',
      options: [
        {
          id: 'read_name',
          label: 'Look for a name in the piece',
          effects: [{ kind: 'flag', flag: 'looked_for_name', value: true }],
          next: 'c4_no_name',
        },
        {
          id: 'take',
          label: 'Take the page',
          effects: [
            { kind: 'flag', flag: 'took_page', value: true },
            { kind: 'trust', npc: 'ruth', delta: -1 },
          ],
          next: 'c4_took_page',
        },
        {
          id: 'ruth',
          label: 'Ask Ruth what she wants to do',
          effects: [{ kind: 'trust', npc: 'ruth', delta: 2 }],
          next: 'c4_ruth_plan',
        },
      ],
    },
    c4_no_name: {
      id: 'c4_no_name',
      type: 'narration',
      text:
        'There is no name. There is a description, and the description is of a coat. It is your ' +
        'coat, down to the tear in the left cuff you have not looked at until this second.',
      next: 'c4_route',
    },
    c4_took_page: {
      id: 'c4_took_page',
      type: 'dialogue',
      speaker: 'ruth',
      mood: 'wary',
      text:
        'She watches you fold a page out of a public archive into your pocket and decides, ' +
        'visibly, not to make it a thing. "For the record, I did not see that."',
      next: 'c4_route',
    },
    c4_ruth_plan: {
      id: 'c4_ruth_plan',
      type: 'dialogue',
      speaker: 'ruth',
      mood: 'neutral',
      text:
        'What I want is a table, a light, and for you to be sitting down. I have carried this ' +
        'photograph for two years and I am not doing it on my feet in a library.',
      next: 'c4_route',
    },

    /* -------------------------------------------------------------- *
     * Route split — the ticket decides whether the theater exists
     * -------------------------------------------------------------- */
    c4_route: {
      id: 'c4_route',
      type: 'jump',
      branches: [{ condition: { kind: 'flag', flag: 'has_ticket' }, next: 'c4_theater_open' }],
      fallback: 'c4_cafe_open',
    },

    /* --- Route A: the theater ------------------------------------- */
    c4_theater_open: {
      id: 'c4_theater_open',
      type: 'narration',
      scene: { location: 'theater', weather: 'rain', light: 'neon' },
      effects: [
        { kind: 'clock', advance: 5 },
        { kind: 'diary', entry: 'd_theater' },
        { kind: 'flag', flag: 'went_to_theater', value: true },
      ],
      text:
        'The theater on the ticket has been closed since 1997 and the marquee still has power. ' +
        'Half the letters are out. The ones that are lit spell nothing.',
      next: 'c4_theater_in',
    },
    c4_theater_in: {
      id: 'c4_theater_in',
      type: 'narration',
      scene: { location: 'theater', weather: 'clear', light: 'dark', detail: 'interior' },
      text:
        'The side door is not locked. Inside, the seats are down and the air is dry, which it has ' +
        'no business being in a building that has been open to the weather for twenty-eight years.',
      next: 'c4_seat',
    },
    c4_seat: {
      id: 'c4_seat',
      type: 'narration',
      text:
        'Third row on the left. Seat thirteen. There is a coat over the back of it — a long dark ' +
        'coat, folded once, the way you fold a coat you are coming back for.',
      next: 'c4_coat_choice',
    },
    c4_coat_choice: {
      id: 'c4_coat_choice',
      type: 'choice',
      prompt: 'Nobody has been in this building for a very long time.',
      options: [
        {
          id: 'touch',
          label: 'Pick the coat up',
          effects: [{ kind: 'flag', flag: 'touched_coat', value: true }],
          next: 'c4_coat_touch',
        },
        {
          id: 'sit',
          label: 'Sit in seat thirteen',
          effects: [{ kind: 'flag', flag: 'sat_seat_thirteen', value: true }],
          next: 'c4_coat_sit',
        },
        {
          id: 'leave',
          label: 'Leave it exactly where it is',
          effects: [{ kind: 'warmth', npc: 'ellis', delta: 1 }],
          next: 'c4_coat_leave',
        },
      ],
    },
    c4_coat_touch: {
      id: 'c4_coat_touch',
      type: 'narration',
      text:
        'It is dry and it is warm, and there is a ticket stub in the outside left pocket. You ' +
        'take it out with two fingers. It is the same date. It is the same seat. It is not the ' +
        'same stub, because yours is still in your own pocket, and you check.',
      next: 'c4_theater_close',
    },
    c4_coat_sit: {
      id: 'c4_coat_sit',
      type: 'narration',
      text:
        'You sit down under it. From here the stage is a grey rectangle and the exit sign is the ' +
        'only lit thing in the building, and you understand, without wanting to, that somebody ' +
        'has sat here recently and looked at exactly this.',
      next: 'c4_theater_close',
    },
    c4_coat_leave: {
      id: 'c4_coat_leave',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'sad',
      text:
        'Thank you. He says it quietly and does not explain it, and he does not take his eyes off ' +
        'the coat until the three of you are back out on the street.',
      next: 'c4_theater_close',
    },
    c4_theater_close: {
      id: 'c4_theater_close',
      type: 'narration',
      effects: [{ kind: 'clock', advance: 3 }],
      text: 'Margo is waiting on the pavement outside. Nobody told her where you would be.',
      next: 'c4_margo_gate',
    },

    /* --- Route B: no ticket, so the cafe instead ------------------ */
    c4_cafe_open: {
      id: 'c4_cafe_open',
      type: 'narration',
      scene: { location: 'cafe', weather: 'rain', light: 'lamplit' },
      effects: [
        { kind: 'clock', advance: 5 },
        { kind: 'flag', flag: 'went_to_cafe', value: true },
      ],
      text:
        'Ruth wants a table and a light, and there is exactly one place in this city that has both ' +
        'at this hour. The OPEN card is turned out again. Margo has the corner table already ' +
        'cleared, which means she knew.',
      next: 'c4_margo_gate',
    },

    /* -------------------------------------------------------------- *
     * Margo's confession — gated on warmth
     * -------------------------------------------------------------- */
    c4_margo_gate: {
      id: 'c4_margo_gate',
      type: 'jump',
      branches: [
        {
          condition: { kind: 'warmth', npc: 'margo', min: MARGO_CONFESSION_WARMTH },
          next: 'c4_margo_confesses',
        },
      ],
      fallback: 'c4_margo_silent',
    },
    c4_margo_confesses: {
      id: 'c4_margo_confesses',
      type: 'dialogue',
      speaker: 'margo',
      mood: 'sad',
      effects: [
        { kind: 'diary', entry: 'd_margo_confession' },
        { kind: 'flag', flag: 'margo_confessed', value: true },
      ],
      text:
        'She waits until Ruth is at the counter. "I did not open this place nineteen years ago. I ' +
        'opened it twenty-eight years ago. Nineteen years is just how long I have been able to ' +
        'keep count." Then, before you can answer: "Do not make me say the rest."',
      next: 'c4_photo_setup',
    },
    c4_margo_silent: {
      id: 'c4_margo_silent',
      type: 'dialogue',
      speaker: 'margo',
      mood: 'neutral',
      text:
        'She puts down four cups for three people, notices, and takes the fourth away again ' +
        'without any expression at all. Whatever she was going to say, she has decided you have ' +
        'not earned it.',
      next: 'c4_photo_setup',
    },

    /* -------------------------------------------------------------- *
     * The photograph
     * -------------------------------------------------------------- */
    c4_photo_setup: {
      id: 'c4_photo_setup',
      type: 'narration',
      effects: [{ kind: 'clock', advance: 4 }],
      text:
        'Ruth puts the folder on the table, and her hand on the folder, and leaves it there long ' +
        'enough that the gesture stops being about the folder.',
      next: 'c4_photo_choice',
    },
    c4_photo_choice: {
      id: 'c4_photo_choice',
      type: 'choice',
      prompt: '"Before I turn this over. Are you sure."',
      options: [
        {
          id: 'yes',
          label: '"Turn it over."',
          effects: [{ kind: 'trust', npc: 'ruth', delta: 1 }],
          next: 'c4_photo',
        },
        {
          id: 'wait',
          label: 'Ask what she saw the first time',
          effects: [{ kind: 'warmth', npc: 'ruth', delta: 2 }],
          next: 'c4_ruth_first',
        },
      ],
    },
    c4_ruth_first: {
      id: 'c4_ruth_first',
      type: 'dialogue',
      speaker: 'ruth',
      mood: 'afraid',
      text:
        'I saw six people who came out for the interval in November 1997. I recognised two of ' +
        'them from this street. That was two years ago, and both of them are still exactly the ' +
        'age they are in it.',
      next: 'c4_photo',
    },
    c4_photo: {
      id: 'c4_photo',
      type: 'narration',
      scene: { location: 'cafe', weather: 'clear', light: 'anomaly', detail: 'photograph' },
      effects: [{ kind: 'diary', entry: 'd_photograph' }],
      text:
        'She turns it over.\n\nSix people on the steps of the theater, caught in a flash, 1997. ' +
        'Fourth from the left is Ellis, in the coat he is wearing tonight. Second from the right ' +
        'is Margo, exactly as old as the woman standing behind you now.',
      next: 'c4_photo2',
    },
    c4_photo2: {
      id: 'c4_photo2',
      type: 'narration',
      effects: [{ kind: 'diary', entry: 'd_face' }],
      text:
        'And on the end, half out of frame, turning away from the camera, is a figure in a long ' +
        'dark coat with a tear in the left cuff.\n\nYou cannot see the face. You look for a long ' +
        'time, and you cannot see the face.',
      next: 'c4_ellis_line',
    },

    /* --- alternate line, from the Chapter 3 route ------------------ */
    c4_ellis_line: {
      id: 'c4_ellis_line',
      type: 'jump',
      branches: [
        { condition: { kind: 'flag', flag: 'ellis_came_inside' }, next: 'c4_ellis_close' },
      ],
      fallback: 'c4_ellis_distant',
    },
    c4_ellis_close: {
      id: 'c4_ellis_close',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'sad',
      effects: [{ kind: 'diary', entry: 'd_phrase_remember' }],
      text:
        'He does not look at the photograph. He looks at you looking at it, and he puts one hand ' +
        'flat on the table between you, the way he put it on the door of number thirteen.\n\n' +
        '"The city remembers. It remembers instead of us. That is the arrangement, and I am sorry ' +
        'that you are only being told now."',
      next: 'c4_apartment',
    },
    c4_ellis_distant: {
      id: 'c4_ellis_distant',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'neutral',
      effects: [{ kind: 'diary', entry: 'd_phrase_remember' }],
      text:
        'He stays by the door with his collar still up, and says it to the window rather than to ' +
        'you.\n\n"The city remembers. It remembers instead of us. You will work out the rest of ' +
        'that on your own, the way I had to."',
      next: 'c4_apartment',
    },

    /* -------------------------------------------------------------- *
     * The apartment
     * -------------------------------------------------------------- */
    c4_apartment: {
      id: 'c4_apartment',
      type: 'narration',
      scene: { location: 'apartment', weather: 'rain', light: 'lamplit' },
      effects: [
        { kind: 'clock', advance: 6 },
        { kind: 'diary', entry: 'd_apartment' },
      ],
      text:
        'There is an address on the back of the photograph in pencil. It is eleven minutes away. ' +
        'The street door is open, the stair light works, and the third-floor flat at the back is ' +
        'not locked.',
      next: 'c4_apartment2',
    },
    c4_apartment2: {
      id: 'c4_apartment2',
      type: 'narration',
      text:
        'A coat on the hook by the door — a second one, identical to yours, and dry. Food in the ' +
        'kitchen that has not turned. A bed that has been slept in and not made.\n\nNo ' +
        'photographs on any surface. Four rectangles on the wall where the paint is a different ' +
        'colour.',
      next: 'c4_final_choice',
    },

    /* -------------------------------------------------------------- *
     * The last choice — deliberately resolves nothing
     * -------------------------------------------------------------- */
    c4_final_choice: {
      id: 'c4_final_choice',
      type: 'choice',
      prompt:
        'Behind you, on the landing, all three of them have stopped at the door. None of them will ' +
        'come in until you say so.',
      options: [
        {
          id: 'invite',
          label: 'Ask them in',
          effects: [
            { kind: 'warmth', npc: 'ellis', delta: 1 },
            { kind: 'warmth', npc: 'margo', delta: 1 },
            { kind: 'warmth', npc: 'ruth', delta: 1 },
            { kind: 'flag', flag: 'invited_them_in', value: true },
            { kind: 'diary', entry: 'd_dec_final' },
          ],
          next: 'c4_invited',
        },
        {
          id: 'alone',
          label: 'Ask them to leave',
          effects: [
            { kind: 'flag', flag: 'sent_them_away', value: true },
            { kind: 'diary', entry: 'd_dec_final' },
          ],
          next: 'c4_alone',
        },
        {
          id: 'station',
          label: 'Go back out to Platform 3 and wait for 00:13',
          effects: [
            { kind: 'flag', flag: 'went_to_platform', value: true },
            { kind: 'location', location: 'subway' },
            { kind: 'diary', entry: 'd_dec_final' },
          ],
          next: 'c4_platform',
        },
      ],
    },

    c4_invited: {
      id: 'c4_invited',
      type: 'narration',
      text:
        'They come in and sit down in a flat none of them has been in and all of them know the ' +
        'shape of. Margo puts the kettle on without being shown where it is.',
      next: 'c4_end',
    },
    c4_alone: {
      id: 'c4_alone',
      type: 'narration',
      text:
        'They go without arguing. Ruth leaves the photograph on the table by the door, face down, ' +
        'which is either a kindness or an instruction.',
      next: 'c4_end',
    },
    c4_platform: {
      id: 'c4_platform',
      type: 'narration',
      scene: { location: 'subway', weather: 'clear', light: 'neon' },
      effects: [
        { kind: 'clock', set: 13 },
        { kind: 'diary', entry: 'd_subway' },
      ],
      text:
        'Platform 3. The board lists a service that has not run since 1997, to a stop that is not ' +
        'on the map, arriving at 00:13.\n\nThere are two other people waiting. Neither of them ' +
        'looks at the board, because if you are waiting for that train you already know.',
      next: 'c4_platform2',
    },
    c4_platform2: {
      id: 'c4_platform2',
      type: 'narration',
      text:
        'Air moves in the tunnel. Somewhere down the line something is coming, and it is on time, ' +
        'and being on time is the worst thing about it.',
      next: 'c4_end',
    },

    c4_end: {
      id: 'c4_end',
      type: 'end',
      effects: [{ kind: 'flag', flag: 'ch4_complete', value: true }],
      text:
        'You have a coat, a key that is gone, a ticket for a seat in a closed theater, and a ' +
        'photograph of six people, one of whom is turning away.\n\nYou still do not know your ' +
        'name. You know three people who do, and not one of them will say it out loud twice.\n\n' +
        'Somewhere over the rooftops the clock reads 00:13, and it is going to go on reading it.\n\n' +
        'THE CITY REMEMBERS.\nCHAPTER ZERO ENDS HERE.',
    },
  },
};
