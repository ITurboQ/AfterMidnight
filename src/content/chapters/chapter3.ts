/**
 * Chapter 3 — "House Number Thirteen"
 *
 * The chapter that proves relationship values do something. Partway through, the route splits on
 * how much Ellis trusts you:
 *
 *   trust >= 4  ->  he comes inside, and tells you what he has not told anyone (`d_ellis_secret`)
 *   trust <  4  ->  he waits on the step, and you go in with Ruth instead
 *
 * These are genuinely different scenes with different dialogue and different diary entries, not
 * one scene with a line swapped. `story.test.ts` asserts both are reachable from a fresh save.
 */

import type { Chapter } from '../../types/story';

/** The trust needed to take Ellis inside. Exported so the tests assert against one number. */
export const ELLIS_INSIDE_TRUST = 4;

export const chapter3: Chapter = {
  id: 'ch3',
  index: 3,
  title: 'House Number Thirteen',
  subtitle: 'On a street where the numbers go twelve, fourteen.',
  requires: { kind: 'chapterDone', chapter: 'ch2' },
  entry: 'c3_open',
  nodes: {
    /* -------------------------------------------------------------- *
     * The alley
     * -------------------------------------------------------------- */
    c3_open: {
      id: 'c3_open',
      type: 'narration',
      scene: { location: 'alley', weather: 'fog', light: 'dark' },
      effects: [{ kind: 'clock', set: 19 }],
      text:
        'The alley takes forty paces. You count them, because counting is the only instrument you ' +
        'have left and because Ellis told you to.',
      next: 'c3_alley2',
    },
    c3_alley2: {
      id: 'c3_alley2',
      type: 'narration',
      effects: [{ kind: 'diary', entry: 'd_alley' }],
      text:
        'Brick on both sides, a fire escape that stops one floor short of the ground, and fog ' +
        'sitting in it like something that was poured. At the far end the street opens up again ' +
        'and the fog does not follow you out.',
      next: 'c3_street',
    },

    /* -------------------------------------------------------------- *
     * The gap in the numbers
     * -------------------------------------------------------------- */
    c3_street: {
      id: 'c3_street',
      type: 'narration',
      scene: { location: 'houseThirteen', weather: 'fog', light: 'lamplit' },
      effects: [{ kind: 'location', location: 'houseThirteen' }],
      text:
        'A row of narrow houses with their numbers on enamel plates beside the doors. Eleven. ' +
        'Twelve. Fourteen. Fifteen.',
      next: 'c3_gap',
    },
    c3_gap: {
      id: 'c3_gap',
      type: 'narration',
      text:
        'Between twelve and fourteen there is a house. It is not squeezed in and the row is not ' +
        'crowded. There is simply a house there, with a step and a door and a plate beside the ' +
        'door, and the plate says thirteen.',
      next: 'c3_ruth_arrives',
    },
    c3_ruth_arrives: {
      id: 'c3_ruth_arrives',
      type: 'narration',
      effects: [
        { kind: 'meet', npc: 'ruth' },
        { kind: 'diary', entry: 'd_house' },
      ],
      text:
        'There is a woman on the step with a torch and a folder under her arm. She hears you come ' +
        'out of the alley and she does not reach for anything, which tells you what she was ' +
        'expecting to meet here.',
      next: 'c3_ruth_hello',
    },
    c3_ruth_hello: {
      id: 'c3_ruth_hello',
      type: 'dialogue',
      speaker: 'ruth',
      mood: 'wary',
      effects: [{ kind: 'diary', entry: 'd_ruth' }],
      text:
        'Sandoval. Detective. Before you ask — no, I am not here officially, and no, nobody knows ' +
        'I am here.',
      next: 'c3_ruth_numbers',
    },
    c3_ruth_numbers: {
      id: 'c3_ruth_numbers',
      type: 'dialogue',
      speaker: 'ruth',
      mood: 'neutral',
      effects: [{ kind: 'diary', entry: 'd_phrase_ruth' }],
      text:
        'Twelve, fourteen, fifteen. I have stood on this pavement eleven times in two years. ' +
        'Tonight is the first time there is a door.',
      next: 'c3_ruth_choice',
    },

    /* -------------------------------------------------------------- *
     * How you handle Ruth — moves her trust, which gates the file
     * -------------------------------------------------------------- */
    c3_ruth_choice: {
      id: 'c3_ruth_choice',
      type: 'choice',
      prompt: 'She is deciding what you are. You get one move.',
      options: [
        {
          id: 'honest',
          label: 'Tell her you woke up tonight with no memory',
          effects: [
            { kind: 'trust', npc: 'ruth', delta: 3 },
            { kind: 'flag', flag: 'told_ruth_truth', value: true },
          ],
          next: 'c3_ruth_honest',
        },
        {
          id: 'careful',
          label: 'Give her nothing and ask about the file',
          effects: [
            { kind: 'trust', npc: 'ruth', delta: -1 },
            { kind: 'flag', flag: 'stonewalled_ruth', value: true },
          ],
          next: 'c3_ruth_careful',
        },
        {
          id: 'ellis',
          label: 'Point at Ellis and let him explain',
          effects: [
            { kind: 'trust', npc: 'ellis', delta: 1 },
            { kind: 'trust', npc: 'ruth', delta: 1 },
          ],
          next: 'c3_ruth_ellis',
        },
      ],
    },
    c3_ruth_honest: {
      id: 'c3_ruth_honest',
      type: 'dialogue',
      speaker: 'ruth',
      mood: 'sad',
      text:
        'She writes nothing down, which from a detective is a kind of compliment. "Third one this ' +
        'year who has told me that sentence. The other two I cannot find any more."',
      next: 'c3_file',
    },
    c3_ruth_careful: {
      id: 'c3_ruth_careful',
      type: 'dialogue',
      speaker: 'ruth',
      mood: 'wary',
      text:
        'Right. We are doing it that way. She shifts the folder to the arm furthest from you. ' +
        '"Then you can look at the outside of it, same as everyone."',
      next: 'c3_file',
    },
    c3_ruth_ellis: {
      id: 'c3_ruth_ellis',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'neutral',
      text:
        'Ellis Vance. She has been chasing a file, I have been chasing the thing in the file, and ' +
        'our friend here arrived tonight with nothing at all. Detective — you are the only one of ' +
        'the three of us who chose to be here.',
      next: 'c3_file',
    },

    /* -------------------------------------------------------------- *
     * The 1997 file
     * -------------------------------------------------------------- */
    c3_file: {
      id: 'c3_file',
      type: 'narration',
      effects: [{ kind: 'diary', entry: 'd_file' }],
      text:
        'The folder is thinner than twenty-eight years should be. One report. Two statements. ' +
        'Something stiff at the back that she keeps her hand over.',
      next: 'c3_file_ask',
    },
    c3_file_ask: {
      id: 'c3_file_ask',
      type: 'choice',
      prompt: 'Her hand has not moved off the back of the folder.',
      options: [
        {
          id: 'photo',
          label: 'Ask what she is covering',
          // Gated on trust: a detective does not show that to someone she has just stonewalled.
          condition: { kind: 'trust', npc: 'ruth', min: 2 },
          lockedHint: 'She has no reason to show you anything yet.',
          effects: [{ kind: 'flag', flag: 'asked_about_photo', value: true }],
          next: 'c3_photo_deferred',
        },
        {
          id: 'name',
          label: 'Ask whose file it is',
          effects: [{ kind: 'flag', flag: 'asked_file_name', value: true }],
          next: 'c3_file_name',
        },
        {
          id: 'door',
          label: 'Look at the door instead',
          next: 'c3_door_intro',
        },
      ],
    },
    c3_photo_deferred: {
      id: 'c3_photo_deferred',
      type: 'dialogue',
      speaker: 'ruth',
      mood: 'afraid',
      effects: [{ kind: 'trust', npc: 'ruth', delta: 1 }],
      text:
        'A photograph. And you are not seeing it on a doorstep in the fog at midnight. You will ' +
        'see it when I have somewhere to put it down and something to put under you when you sit.',
      next: 'c3_door_intro',
    },
    c3_file_name: {
      id: 'c3_file_name',
      type: 'dialogue',
      speaker: 'ruth',
      mood: 'neutral',
      text:
        'Reported missing in November 1997 from the theater two streets from here. No surname on ' +
        'the report. The officer who filed it wrote "unable to establish" in the box, and that is ' +
        'not a box you get to leave like that.',
      next: 'c3_door_intro',
    },

    /* -------------------------------------------------------------- *
     * The key
     * -------------------------------------------------------------- */
    c3_door_intro: {
      id: 'c3_door_intro',
      type: 'narration',
      effects: [{ kind: 'clock', advance: 4 }],
      text:
        'The door of number thirteen has no letterbox, no bell, and a lock that somebody has kept ' +
        'oiled.',
      next: 'c3_pocket',
    },
    c3_pocket: {
      id: 'c3_pocket',
      type: 'narration',
      effects: [
        { kind: 'diary', entry: 'd_key' },
        { kind: 'flag', flag: 'has_key', value: true },
      ],
      text:
        'Your hand is in your coat pocket before you have decided to put it there. There is a key ' +
        'in it. There was no key in it on the street tonight, and you checked that pocket ' +
        'properly.',
      next: 'c3_split',
    },

    /* -------------------------------------------------------------- *
     * THE SPLIT — on Ellis's trust
     * -------------------------------------------------------------- */
    c3_split: {
      id: 'c3_split',
      type: 'jump',
      branches: [
        {
          condition: { kind: 'trust', npc: 'ellis', min: ELLIS_INSIDE_TRUST },
          next: 'c3_with_ellis',
        },
      ],
      fallback: 'c3_without_ellis',
    },

    /* --- Route A: Ellis comes in ---------------------------------- */
    c3_with_ellis: {
      id: 'c3_with_ellis',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'warm',
      scene: { location: 'houseThirteen', weather: 'fog', light: 'lamplit', detail: 'openDoor' },
      effects: [{ kind: 'flag', flag: 'ellis_came_inside', value: true }],
      text:
        'He puts his hand flat on the door above the lock, the way you steady something you are ' +
        'about to hurt. "I am coming in with you. I have not been inside one of these. I would ' +
        'rather the first time was with someone who will remember it."',
      next: 'c3_a_inside',
    },
    c3_a_inside: {
      id: 'c3_a_inside',
      type: 'narration',
      scene: { location: 'houseThirteen', weather: 'clear', light: 'dark', detail: 'interior' },
      effects: [{ kind: 'clock', advance: 3 }],
      text:
        'Inside: a hallway, a stair, and dust lying evenly on everything except a single track ' +
        'along the middle of the floor, where somebody has been walking for a very long time.',
      next: 'c3_a_secret_setup',
    },
    c3_a_secret_setup: {
      id: 'c3_a_secret_setup',
      type: 'narration',
      text:
        'Ellis stops at the foot of the stair. Ruth has gone up. For the length of the time it ' +
        'takes her boots to cross the landing above, the two of you are alone in the house.',
      next: 'c3_a_secret',
    },
    c3_a_secret: {
      id: 'c3_a_secret',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'sad',
      effects: [
        { kind: 'diary', entry: 'd_ellis_secret' },
        { kind: 'warmth', npc: 'ellis', delta: 2 },
      ],
      text:
        'I have been here eleven years. I keep a photograph of myself from the year I arrived, in ' +
        'my wallet, and I take it out most nights. For the first two years I could see the ' +
        'difference. I have not been able to see it since.',
      next: 'c3_a_response',
    },
    c3_a_response: {
      id: 'c3_a_response',
      type: 'choice',
      prompt: 'Upstairs, Ruth has stopped moving.',
      options: [
        {
          id: 'kind',
          label: '"You are not going to disappear on me."',
          effects: [{ kind: 'warmth', npc: 'ellis', delta: 2 }],
          next: 'c3_a_kind',
        },
        {
          id: 'blunt',
          label: '"How many nights have you done this?"',
          effects: [{ kind: 'trust', npc: 'ellis', delta: 1 }],
          next: 'c3_a_blunt',
        },
      ],
    },
    c3_a_kind: {
      id: 'c3_a_kind',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'warm',
      text:
        'He laughs, once, with no cruelty in it anywhere. "That is a promise you cannot make and ' +
        'I am going to hold you to it regardless."',
      next: 'c3_converge',
    },
    c3_a_blunt: {
      id: 'c3_a_blunt',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'knowing',
      text: 'Enough of them that I have stopped counting on purpose. That is the honest answer.',
      next: 'c3_converge',
    },

    /* --- Route B: Ellis stays out --------------------------------- */
    c3_without_ellis: {
      id: 'c3_without_ellis',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'wary',
      scene: { location: 'houseThirteen', weather: 'fog', light: 'lamplit', detail: 'openDoor' },
      effects: [{ kind: 'flag', flag: 'ellis_stayed_outside', value: true }],
      text:
        'He steps back off the pavement into the road. "I will be here. You have not given me a ' +
        'reason to be in a small room with you, and I am not going to pretend otherwise."',
      next: 'c3_b_inside',
    },
    c3_b_inside: {
      id: 'c3_b_inside',
      type: 'narration',
      scene: { location: 'houseThirteen', weather: 'clear', light: 'dark', detail: 'interior' },
      effects: [{ kind: 'clock', advance: 3 }],
      text:
        'Inside: a hallway, a stair, and dust lying evenly on everything except a single track ' +
        'along the middle of the floor. Ruth goes first, torch low, the way she has clearly done ' +
        'this in worse places.',
      next: 'c3_b_ruth',
    },
    c3_b_ruth: {
      id: 'c3_b_ruth',
      type: 'dialogue',
      speaker: 'ruth',
      mood: 'neutral',
      text:
        'Your friend out there. How long have you known him? Because he stood on that step like a ' +
        'man who has been told the rules and I would very much like to know who told him.',
      next: 'c3_b_answer',
    },
    c3_b_answer: {
      id: 'c3_b_answer',
      type: 'choice',
      prompt: 'The torch beam is on the stair, not on you. That is deliberate.',
      options: [
        {
          id: 'tonight',
          label: '"About an hour."',
          effects: [{ kind: 'trust', npc: 'ruth', delta: 2 }],
          next: 'c3_b_hour',
        },
        {
          id: 'defend',
          label: 'Defend him',
          effects: [
            { kind: 'trust', npc: 'ellis', delta: 2 },
            { kind: 'trust', npc: 'ruth', delta: -1 },
          ],
          next: 'c3_b_defend',
        },
      ],
    },
    c3_b_hour: {
      id: 'c3_b_hour',
      type: 'dialogue',
      speaker: 'ruth',
      mood: 'afraid',
      effects: [{ kind: 'trust', npc: 'ruth', delta: 1 }],
      text:
        'An hour. She stops on the second stair. "And he knew your name when he met you. I am ' +
        'going to write that down, and I am going to hate having written it."',
      next: 'c3_converge',
    },
    c3_b_defend: {
      id: 'c3_b_defend',
      type: 'dialogue',
      speaker: 'ruth',
      mood: 'wary',
      text:
        'Loyal. Fast, too — you have known him one night. She goes up two more stairs before she ' +
        'says the rest. "People here get loyal very quickly. I have noticed that. I have written ' +
        'that down as well."',
      next: 'c3_converge',
    },

    /* -------------------------------------------------------------- *
     * Converge — the upstairs room
     * -------------------------------------------------------------- */
    c3_converge: {
      id: 'c3_converge',
      type: 'narration',
      effects: [
        { kind: 'clock', advance: 5 },
        { kind: 'diary', entry: 'd_dec_door' },
      ],
      text:
        'The upstairs room at the front has one chair, facing the window, and a clean rectangle on ' +
        'the sill where something rectangular sat for years and was taken away recently.',
      next: 'c3_window',
    },
    c3_window: {
      id: 'c3_window',
      type: 'narration',
      text:
        'From the chair you can see the street, the alley mouth, and the exact patch of pavement ' +
        'four streets away where you woke up tonight. It is the only thing the window is angled ' +
        'at.',
      next: 'c3_final_choice',
    },
    c3_final_choice: {
      id: 'c3_final_choice',
      type: 'choice',
      prompt: 'Ruth has stopped in the doorway. She is letting you decide what this room is.',
      options: [
        {
          id: 'sit',
          label: 'Sit in the chair',
          effects: [
            { kind: 'flag', flag: 'sat_in_chair', value: true },
            { kind: 'warmth', npc: 'ruth', delta: 1 },
          ],
          next: 'c3_sat',
        },
        {
          id: 'sill',
          label: 'Examine the clean rectangle',
          effects: [{ kind: 'flag', flag: 'examined_sill', value: true }],
          next: 'c3_sill',
        },
        {
          id: 'leave',
          label: 'Get out of the house',
          effects: [{ kind: 'flag', flag: 'fled_house', value: true }],
          next: 'c3_left',
        },
      ],
    },
    c3_sat: {
      id: 'c3_sat',
      type: 'narration',
      text:
        'The seat is worn through on the left side, the way a chair goes when the same person ' +
        'favours the same hip in it for years. You fit the hollow exactly. You would rather you ' +
        'did not.',
      next: 'c3_end',
    },
    c3_sill: {
      id: 'c3_sill',
      type: 'narration',
      effects: [{ kind: 'flag', flag: 'knows_frame_missing', value: true }],
      text:
        'Dust on three sides and none on the fourth: whatever stood here was picked up and carried ' +
        'out, not knocked over. It was about the size of a photograph in a frame. Ruth, behind ' +
        'you, has gone very quiet.',
      next: 'c3_end',
    },
    c3_left: {
      id: 'c3_left',
      type: 'narration',
      text:
        'You are on the pavement before you have decided to be. Nobody stops you, and nobody ' +
        'comments on it afterwards, which is somehow worse than if they had.',
      next: 'c3_end',
    },

    c3_end: {
      id: 'c3_end',
      type: 'end',
      effects: [
        { kind: 'flag', flag: 'ch3_complete', value: true },
        { kind: 'location', location: 'library' },
        { kind: 'location', location: 'theater' },
        { kind: 'location', location: 'apartment' },
      ],
      text:
        'Ruth closes the folder against her chest on the step and says she will show you the ' +
        'photograph tomorrow night, somewhere with a table and a light.\n\nBehind you the door of ' +
        'number thirteen is shut. You do not remember shutting it, and the key is no longer in ' +
        'your pocket.',
    },
  },
};
