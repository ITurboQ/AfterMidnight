/**
 * Chapter 1 — "00:00"
 *
 * The cold open, the amnesia, and Ellis. This chapter establishes the two things the rest of the
 * game runs on: the clock, and the fact that somebody in this city was expecting you.
 *
 * Branching in this chapter:
 *  - cosmetic — how you first react (remember / pockets / listen) changes the following line
 *  - gating   — checking your pockets is the only way to find the ticket stub, and the ticket is
 *               what opens the theater route in Chapter 4. A player who never checks simply never
 *               sees that scene, which is the point of a gating choice.
 *  - relationship — taking or refusing Ellis's hand moves trust, and Chapter 3 splits on it
 */

import type { Chapter } from '../../types/story';

export const chapter1: Chapter = {
  id: 'ch1',
  index: 1,
  title: '00:00',
  subtitle: 'You wake on wet asphalt with no name and no way back.',
  entry: 'c1_open',
  nodes: {
    /* -------------------------------------------------------------- *
     * Cold open
     * -------------------------------------------------------------- */
    c1_open: {
      id: 'c1_open',
      type: 'narration',
      scene: { location: 'nightStreet', weather: 'rain', light: 'dark' },
      effects: [{ kind: 'clock', set: 0 }],
      text:
        'Cold first. Then the sound — rain on stone, a long way off a car that never arrives, and ' +
        'somewhere behind all of it a voice that stops the moment you listen for it.',
      next: 'c1_open2',
    },
    c1_open2: {
      id: 'c1_open2',
      type: 'narration',
      text:
        'Your own heartbeat arrives late, as though it had to be sent for. The world comes back ' +
        'out of focus: a smear of amber overhead that resolves, slowly, into a streetlight with a ' +
        'dying ballast.',
      next: 'c1_open3',
    },
    c1_open3: {
      id: 'c1_open3',
      type: 'narration',
      scene: { location: 'nightStreet', weather: 'rain', light: 'lamplit' },
      effects: [{ kind: 'diary', entry: 'd_waking' }],
      text:
        'You are lying on your side on a wet pavement. Your shoulder has been in the water long ' +
        'enough to have stopped being cold. Four storeys of dark windows lean over the street on ' +
        'both sides, and not one of them is lit.',
      next: 'c1_wake',
    },
    c1_wake: {
      id: 'c1_wake',
      type: 'dialogue',
      speaker: 'player',
      mood: 'afraid',
      text: 'Where am I... Why don\'t I remember anything?',
      next: 'c1_first_choice',
    },

    /* -------------------------------------------------------------- *
     * First choice — cosmetic in the short term, one branch gates Ch.4
     * -------------------------------------------------------------- */
    c1_first_choice: {
      id: 'c1_first_choice',
      type: 'choice',
      prompt: 'The street is not going anywhere. You have a moment, and it is the only one.',
      options: [
        {
          id: 'remember',
          label: 'Try to remember',
          effects: [{ kind: 'flag', flag: 'c1_tried_to_remember', value: true }],
          next: 'c1_flash1',
        },
        {
          id: 'pockets',
          label: 'Check your pockets',
          effects: [{ kind: 'flag', flag: 'c1_checked_pockets', value: true }],
          next: 'c1_pockets',
        },
        {
          id: 'listen',
          label: 'Lie still and listen',
          effects: [{ kind: 'flag', flag: 'c1_listened', value: true }],
          next: 'c1_listen',
        },
      ],
    },

    /* --- branch: try to remember ---------------------------------- */
    c1_flash1: {
      id: 'c1_flash1',
      type: 'narration',
      text:
        'You reach for it the way you would reach for a step in the dark, expecting the floor to ' +
        'be where floors are.',
      next: 'c1_flash2',
    },
    c1_flash2: {
      id: 'c1_flash2',
      type: 'narration',
      text:
        'A room with the furniture taken out, still holding the shape of the furniture. Six people ' +
        'on a set of steps, none of them with faces. A hand over yours on a table. Someone saying ' +
        'a name in a tone that means they have said it a thousand times.',
      next: 'c1_flash3',
    },
    c1_flash3: {
      id: 'c1_flash3',
      type: 'narration',
      text:
        'The name goes past too fast to catch. You try to hold the steps instead, and the steps ' +
        'come apart in your hands like wet paper.',
      next: 'c1_nothing',
    },
    c1_nothing: {
      id: 'c1_nothing',
      type: 'narration',
      effects: [{ kind: 'diary', entry: 'd_nothing' }],
      text: 'You remember nothing.',
      next: 'c1_sit_up',
    },

    /* --- branch: check pockets (gates the Ch.4 theater route) ------ */
    c1_pockets: {
      id: 'c1_pockets',
      type: 'narration',
      text:
        'Coat pockets first, because your hands go there without being asked — which tells you ' +
        'the coat is yours, and tells you nothing else.',
      next: 'c1_ticket',
    },
    c1_ticket: {
      id: 'c1_ticket',
      type: 'narration',
      effects: [
        { kind: 'diary', entry: 'd_ticket' },
        { kind: 'flag', flag: 'has_ticket', value: true },
      ],
      text:
        'Left side, soft with age: a theater ticket. The print is perfectly clear. The date on it ' +
        'is in 1997, and the seat number is thirteen.',
      next: 'c1_ticket_react',
    },
    c1_ticket_react: {
      id: 'c1_ticket_react',
      type: 'dialogue',
      speaker: 'player',
      mood: 'wary',
      text: 'Nineteen ninety-seven. That is not... that cannot be a ticket I bought.',
      next: 'c1_nothing_short',
    },
    c1_nothing_short: {
      id: 'c1_nothing_short',
      type: 'narration',
      effects: [{ kind: 'diary', entry: 'd_nothing' }],
      text:
        'You go looking for the memory that would explain it, and find the same absence waiting ' +
        'for you. You remember nothing.',
      next: 'c1_sit_up',
    },

    /* --- branch: listen ------------------------------------------- */
    c1_listen: {
      id: 'c1_listen',
      type: 'narration',
      text:
        'You stay down and let the street talk. Rain on stone. Water moving in a drain. The ' +
        'streetlight ticking as it flickers.',
      next: 'c1_listen2',
    },
    c1_listen2: {
      id: 'c1_listen2',
      type: 'narration',
      text:
        'And under it, patient, unhurried, from the direction you have not looked in yet: ' +
        'footsteps that are not going anywhere. Somebody is standing very still, close by, ' +
        'shifting their weight because they have been standing a long time.',
      next: 'c1_nothing_short2',
    },
    c1_nothing_short2: {
      id: 'c1_nothing_short2',
      type: 'narration',
      effects: [{ kind: 'diary', entry: 'd_nothing' }],
      text:
        'You reach for any memory that would tell you whether that is good news. You remember ' +
        'nothing.',
      next: 'c1_sit_up',
    },

    /* -------------------------------------------------------------- *
     * Getting up, and the street itself
     * -------------------------------------------------------------- */
    c1_sit_up: {
      id: 'c1_sit_up',
      type: 'narration',
      effects: [{ kind: 'clock', advance: 4 }],
      text:
        'You get yourself upright. Nothing is broken. There is no blood, no bruise, no bag, no ' +
        'phone, and no explanation for a person to be lying in the road in the rain.',
      next: 'c1_street',
    },
    c1_street: {
      id: 'c1_street',
      type: 'narration',
      scene: { location: 'nightStreet', weather: 'rain', light: 'lamplit', detail: 'busShelter' },
      effects: [{ kind: 'diary', entry: 'd_street' }],
      text:
        'One lamp working out of nine. A bus shelter across the road with a timetable still lit ' +
        'behind scratched plastic. You cross to it, because a timetable is a fact and you would ' +
        'like one.',
      next: 'c1_timetable',
    },
    c1_timetable: {
      id: 'c1_timetable',
      type: 'narration',
      text:
        'Every departure listed on it is 00:13. Not a column of times. One time, printed forty ' +
        'times down the length of the board, for every route.',
      next: 'c1_ellis_arrives',
    },

    /* -------------------------------------------------------------- *
     * Ellis
     * -------------------------------------------------------------- */
    c1_ellis_arrives: {
      id: 'c1_ellis_arrives',
      type: 'narration',
      effects: [
        { kind: 'meet', npc: 'ellis' },
        { kind: 'clock', advance: 3 },
      ],
      text:
        'A man is standing under the awning two doors down. He is not sheltering — the awning has ' +
        'a hole in it and he is standing under the hole. He has been there the whole time.',
      next: 'c1_ellis_hello',
    },
    c1_ellis_hello: {
      id: 'c1_ellis_hello',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'knowing',
      text: '{name}. You are up. Good — the ground here takes longer off you the longer you lie on it.',
      next: 'c1_name_shock',
    },
    c1_name_shock: {
      id: 'c1_name_shock',
      type: 'dialogue',
      speaker: 'player',
      mood: 'afraid',
      text: 'You know my name.',
      next: 'c1_ellis_explains',
    },
    c1_ellis_explains: {
      id: 'c1_ellis_explains',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'neutral',
      effects: [{ kind: 'diary', entry: 'd_ellis' }],
      text: 'Because you told me. You will have told me. Ellis Vance — and no, that does not help either.',
      next: 'c1_hand_choice',
    },

    /* -------------------------------------------------------------- *
     * The relationship choice — Chapter 3 splits on the trust it sets
     * -------------------------------------------------------------- */
    c1_hand_choice: {
      id: 'c1_hand_choice',
      type: 'choice',
      prompt: 'He puts out a hand. Rain is running off the cuff of his coat.',
      options: [
        {
          id: 'take',
          label: 'Take his hand',
          effects: [
            { kind: 'trust', npc: 'ellis', delta: 3 },
            { kind: 'warmth', npc: 'ellis', delta: 1 },
            { kind: 'flag', flag: 'took_ellis_hand', value: true },
            { kind: 'diary', entry: 'd_dec_hand' },
          ],
          next: 'c1_took',
        },
        {
          id: 'refuse',
          label: 'Step back out of reach',
          effects: [
            { kind: 'trust', npc: 'ellis', delta: -2 },
            { kind: 'flag', flag: 'took_ellis_hand', value: false },
            { kind: 'diary', entry: 'd_dec_hand' },
          ],
          next: 'c1_refused',
        },
        {
          id: 'demand',
          label: '"Tell me what happened to me first."',
          effects: [
            { kind: 'trust', npc: 'ellis', delta: 1 },
            { kind: 'flag', flag: 'pushed_ellis', value: true },
            { kind: 'diary', entry: 'd_dec_hand' },
          ],
          next: 'c1_demanded',
        },
      ],
    },

    c1_took: {
      id: 'c1_took',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'warm',
      text:
        'There. That is the first thing tonight that has gone the way it is supposed to. Most ' +
        'people take longer.',
      next: 'c1_converge',
    },
    c1_refused: {
      id: 'c1_refused',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'wary',
      text:
        'Sensible. I would not take it either. He withdraws the hand without hurrying, as though ' +
        'the offer is still standing somewhere behind him.',
      next: 'c1_converge',
    },
    c1_demanded: {
      id: 'c1_demanded',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'knowing',
      text:
        'Fair. What happened to you is that you arrived. I know that is not an answer. It is the ' +
        'only one that is true and short at the same time.',
      next: 'c1_converge',
    },

    /* -------------------------------------------------------------- *
     * Converge, and the slogan
     * -------------------------------------------------------------- */
    c1_converge: {
      id: 'c1_converge',
      type: 'narration',
      effects: [{ kind: 'clock', advance: 5 }],
      text:
        'He looks up the street the way you look at weather you have already decided to walk in.',
      next: 'c1_slogan',
    },
    c1_slogan: {
      id: 'c1_slogan',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'neutral',
      effects: [{ kind: 'diary', entry: 'd_phrase_found' }],
      text: 'Some cities don\'t want to be found. And this one has got very good at it.',
      next: 'c1_ask',
    },
    c1_ask: {
      id: 'c1_ask',
      type: 'choice',
      prompt: 'The rain has not let up. He is waiting for you to ask something.',
      options: [
        {
          id: 'where',
          label: '"Where are we?"',
          effects: [{ kind: 'flag', flag: 'asked_where', value: true }],
          next: 'c1_answer_where',
        },
        {
          id: 'who',
          label: '"Who am I?"',
          effects: [{ kind: 'flag', flag: 'asked_who', value: true }],
          next: 'c1_answer_who',
        },
        {
          id: 'ticket',
          label: 'Show him the ticket',
          // Gating: only a player who checked their pockets can take this route.
          condition: { kind: 'flag', flag: 'has_ticket' },
          lockedHint: 'You have nothing to show him.',
          effects: [
            { kind: 'trust', npc: 'ellis', delta: 2 },
            { kind: 'flag', flag: 'showed_ticket', value: true },
          ],
          next: 'c1_answer_ticket',
        },
      ],
    },

    c1_answer_where: {
      id: 'c1_answer_where',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'neutral',
      text:
        'New York. That part is honest. It is the rest of the address that has got unreliable.',
      next: 'c1_close',
    },
    c1_answer_who: {
      id: 'c1_answer_who',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'sad',
      text:
        'Someone who was here before. I am sorry — I know how that lands. Ask me again in a few ' +
        'nights and I will have to give you a longer answer.',
      next: 'c1_close',
    },
    c1_answer_ticket: {
      id: 'c1_answer_ticket',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'afraid',
      text:
        'He does not take it. He looks at it for a long moment and something behind his face ' +
        'closes. "Keep that. Keep it somewhere you will not lose it. Seat thirteen."',
      next: 'c1_close',
    },

    c1_close: {
      id: 'c1_close',
      type: 'narration',
      scene: { location: 'nightStreet', weather: 'rain', light: 'anomaly' },
      effects: [
        { kind: 'clock', advance: 1 },
        { kind: 'location', location: 'centralSquare' },
      ],
      text:
        'Somewhere over the rooftops a clock begins to strike, and stops after the first stroke, ' +
        'as though it thought better of it.',
      next: 'c1_end',
    },
    c1_end: {
      id: 'c1_end',
      type: 'end',
      effects: [{ kind: 'flag', flag: 'ch1_complete', value: true }],
      text:
        'Ellis is already walking. Not fast, and not without looking back — which is its own kind ' +
        'of invitation.\n\nThe street behind you is exactly as empty as it was. The rain has not ' +
        'changed. Only the time has, and it has changed in the wrong direction.',
    },
  },
};
