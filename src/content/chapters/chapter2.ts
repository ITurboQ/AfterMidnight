/**
 * Chapter 2 — "The Stranger"
 *
 * Margo, the cafe, and the first time the player sees 00:13 do something. This is where the
 * anomaly stops being a coincidence about a timetable and becomes a thing that happens to the
 * world while you are standing in it.
 *
 * Branching in this chapter:
 *  - cosmetic — which table you sit at changes Margo's opening line only
 *  - gating   — telling Margo the truth about the amnesia is what opens her Chapter 4 confession;
 *               lying to her closes it for the rest of the run
 *  - relationship — the honesty choice moves warmth hard in both directions
 *  - state-gated line — a player who showed Ellis the ticket in Ch.1 gets an extra beat here
 */

import type { Chapter } from '../../types/story';

export const chapter2: Chapter = {
  id: 'ch2',
  index: 2,
  title: 'The Stranger',
  subtitle: 'A cafe that is open at an hour no cafe is open, and a cup already poured.',
  requires: { kind: 'chapterDone', chapter: 'ch1' },
  entry: 'c2_open',
  nodes: {
    /* -------------------------------------------------------------- *
     * Central Square
     * -------------------------------------------------------------- */
    c2_open: {
      id: 'c2_open',
      type: 'narration',
      scene: { location: 'centralSquare', weather: 'rain', light: 'lamplit' },
      effects: [{ kind: 'clock', set: 9 }],
      text:
        'Ellis walks the way people walk in a city they have stopped being impressed by. Four ' +
        'blocks, no conversation, and then the buildings step back and let you into a square.',
      next: 'c2_square',
    },
    c2_square: {
      id: 'c2_square',
      type: 'narration',
      effects: [{ kind: 'diary', entry: 'd_square' }],
      text:
        'It is empty. Not late-night empty — empty in the way that means nobody has walked across ' +
        'it for hours and the rain has had the whole surface to itself.',
      next: 'c2_clock',
    },
    c2_clock: {
      id: 'c2_clock',
      type: 'narration',
      scene: { location: 'centralSquare', weather: 'rain', light: 'lamplit', detail: 'clockTower' },
      text:
        'The public clock on the north side is lit, and running, and reading five past midnight. ' +
        'You have been awake for what feels like an hour. You were on the ground for longer than ' +
        'that before you woke up.',
      next: 'c2_clock_q',
    },
    c2_clock_q: {
      id: 'c2_clock_q',
      type: 'choice',
      prompt: 'Ellis has stopped walking and is letting you look at it.',
      options: [
        {
          id: 'ask_clock',
          label: '"That clock is wrong."',
          effects: [{ kind: 'trust', npc: 'ellis', delta: 1 }],
          next: 'c2_clock_wrong',
        },
        {
          id: 'say_nothing',
          label: 'Say nothing about it',
          effects: [{ kind: 'flag', flag: 'c2_quiet_about_clock', value: true }],
          next: 'c2_clock_quiet',
        },
      ],
    },
    c2_clock_wrong: {
      id: 'c2_clock_wrong',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'knowing',
      text:
        'It is not wrong. It is early. There is a difference, and you are going to hate learning ' +
        'what it is.',
      next: 'c2_to_cafe',
    },
    c2_clock_quiet: {
      id: 'c2_clock_quiet',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'neutral',
      text:
        'He watches you not ask. "Good. People who ask about the clock on the first night tend to ' +
        'ask about it every night after."',
      next: 'c2_to_cafe',
    },

    /* -------------------------------------------------------------- *
     * The cafe
     * -------------------------------------------------------------- */
    c2_to_cafe: {
      id: 'c2_to_cafe',
      type: 'narration',
      scene: { location: 'cafe', weather: 'rain', light: 'lamplit' },
      effects: [
        { kind: 'clock', advance: 2 },
        { kind: 'location', location: 'cafe' },
        { kind: 'diary', entry: 'd_cafe' },
      ],
      text:
        'One lit window on a dead block. Twelve tables behind the glass, a hand-written OPEN card ' +
        'with no hours under it, and the smell of coffee reaching the pavement.',
      next: 'c2_bell',
    },
    c2_bell: {
      id: 'c2_bell',
      type: 'narration',
      effects: [{ kind: 'meet', npc: 'margo' }],
      text:
        'The bell over the door goes. A woman behind the counter looks up, says "Oh — you," and ' +
        'puts a second cup down on the pass before you have crossed the room.',
      next: 'c2_seat_choice',
    },

    /* --- cosmetic branch: which table ----------------------------- */
    c2_seat_choice: {
      id: 'c2_seat_choice',
      type: 'choice',
      prompt: 'Twelve tables and nobody at any of them.',
      options: [
        {
          id: 'window',
          label: 'Take the table by the window',
          effects: [{ kind: 'flag', flag: 'c2_sat_window', value: true }],
          next: 'c2_sat_window',
        },
        {
          id: 'counter',
          label: 'Sit at the counter',
          effects: [{ kind: 'warmth', npc: 'margo', delta: 1 }],
          next: 'c2_sat_counter',
        },
        {
          id: 'back',
          label: 'Take the table at the back',
          effects: [{ kind: 'flag', flag: 'c2_sat_back', value: true }],
          next: 'c2_sat_back',
        },
      ],
    },
    c2_sat_window: {
      id: 'c2_sat_window',
      type: 'dialogue',
      speaker: 'margo',
      mood: 'warm',
      text: 'The window. Of course the window. Everyone sits at the window the first time.',
      next: 'c2_margo_intro',
    },
    c2_sat_counter: {
      id: 'c2_sat_counter',
      type: 'dialogue',
      speaker: 'margo',
      mood: 'warm',
      text:
        'The counter. Good. I can hear you from here, and I have got tired of shouting across my ' +
        'own room.',
      next: 'c2_margo_intro',
    },
    c2_sat_back: {
      id: 'c2_sat_back',
      type: 'dialogue',
      speaker: 'margo',
      mood: 'knowing',
      text:
        'The back table. With your shoulders to the wall and a view of the door. She sets the cup ' +
        'down without another word, and something in the set of her mouth says she approves.',
      next: 'c2_margo_intro',
    },

    c2_margo_intro: {
      id: 'c2_margo_intro',
      type: 'narration',
      effects: [{ kind: 'diary', entry: 'd_margo' }],
      text:
        'Marguerite Okafor. Everyone calls her Margo. Nineteen years on this corner, she says, in ' +
        'the tone of someone quoting a figure they have stopped checking.',
      next: 'c2_cup',
    },
    c2_cup: {
      id: 'c2_cup',
      type: 'narration',
      effects: [{ kind: 'diary', entry: 'd_cup' }],
      text:
        'The cup she put down was already poured. There is a name on the side of it in marker. It ' +
        'is your name, and it is not her handwriting.',
      next: 'c2_cup_react',
    },
    c2_cup_react: {
      id: 'c2_cup_react',
      type: 'dialogue',
      speaker: 'player',
      mood: 'wary',
      text: 'Have we met before?',
      next: 'c2_not_yet',
    },
    c2_not_yet: {
      id: 'c2_not_yet',
      type: 'dialogue',
      speaker: 'margo',
      mood: 'neutral',
      text: 'Not yet.',
      next: 'c2_ticket_beat',
    },

    /* --- state-gated extra beat, from a Chapter 1 choice ---------- */
    c2_ticket_beat: {
      id: 'c2_ticket_beat',
      type: 'jump',
      branches: [{ condition: { kind: 'flag', flag: 'showed_ticket' }, next: 'c2_margo_ticket' }],
      fallback: 'c2_question',
    },
    c2_margo_ticket: {
      id: 'c2_margo_ticket',
      type: 'dialogue',
      speaker: 'margo',
      mood: 'afraid',
      effects: [{ kind: 'warmth', npc: 'margo', delta: 1 }],
      text:
        'Her eyes go to your coat pocket before you touch it. "You found the ticket already. That ' +
        'is early. That is very early." She does not explain which of those two things worries her.',
      next: 'c2_question',
    },

    /* -------------------------------------------------------------- *
     * The gating choice — this decides Margo's Chapter 4 confession
     * -------------------------------------------------------------- */
    c2_question: {
      id: 'c2_question',
      type: 'narration',
      text:
        'She pulls the stool round on her side of the counter and sits, which is not something a ' +
        'person does when they are about to take an order.',
      next: 'c2_truth_choice',
    },
    c2_truth_choice: {
      id: 'c2_truth_choice',
      type: 'choice',
      prompt: '"So. What do you remember?"',
      options: [
        {
          id: 'truth',
          label: 'Tell her the truth — nothing at all',
          effects: [
            { kind: 'warmth', npc: 'margo', delta: 3 },
            { kind: 'trust', npc: 'margo', delta: 2 },
            { kind: 'flag', flag: 'told_margo_truth', value: true },
            { kind: 'diary', entry: 'd_dec_told' },
          ],
          next: 'c2_truth',
        },
        {
          id: 'lie',
          label: 'Say you are just lost',
          effects: [
            { kind: 'warmth', npc: 'margo', delta: -2 },
            { kind: 'flag', flag: 'told_margo_truth', value: false },
            { kind: 'diary', entry: 'd_dec_told' },
          ],
          next: 'c2_lie',
        },
        {
          id: 'deflect',
          label: 'Ask her what she remembers instead',
          effects: [
            { kind: 'trust', npc: 'margo', delta: 1 },
            { kind: 'flag', flag: 'deflected_margo', value: true },
            { kind: 'diary', entry: 'd_dec_told' },
          ],
          next: 'c2_deflect',
        },
      ],
    },

    c2_truth: {
      id: 'c2_truth',
      type: 'dialogue',
      speaker: 'margo',
      mood: 'sad',
      text:
        'She nods slowly, the way you nod at a diagnosis you had already guessed. "Right. Then ' +
        'you will want to write things down, starting tonight. Everything. Especially the small ' +
        'things — those are the ones it takes first."',
      next: 'c2_keeps',
    },
    c2_lie: {
      id: 'c2_lie',
      type: 'dialogue',
      speaker: 'margo',
      mood: 'wary',
      text:
        'Lost. She repeats it without any weight on it at all, and goes back to the counter. ' +
        '"Then you will be wanting directions, and I do not give those."',
      next: 'c2_keeps',
    },
    c2_deflect: {
      id: 'c2_deflect',
      type: 'dialogue',
      speaker: 'margo',
      mood: 'knowing',
      text:
        'Something almost like respect crosses her face. "Everything. That is my whole problem, ' +
        'love. I remember everything, and some of it has not happened."',
      next: 'c2_keeps',
    },

    c2_keeps: {
      id: 'c2_keeps',
      type: 'dialogue',
      speaker: 'margo',
      mood: 'neutral',
      effects: [
        { kind: 'diary', entry: 'd_phrase_keeps' },
        { kind: 'clock', advance: 3 },
      ],
      text: 'The city keeps what it\'s given. It is very polite about it. It always leaves something behind in the place where they were.',
      next: 'c2_pre_anomaly',
    },

    /* -------------------------------------------------------------- *
     * The first 00:13
     * -------------------------------------------------------------- */
    c2_pre_anomaly: {
      id: 'c2_pre_anomaly',
      type: 'narration',
      text:
        'Ellis, who has not sat down, and who has not been offered a cup, says your name once, ' +
        'quietly, and tips his head at the window.',
      next: 'c2_anomaly',
    },
    c2_anomaly: {
      id: 'c2_anomaly',
      type: 'narration',
      scene: { location: 'cafe', weather: 'rain', light: 'anomaly', detail: 'stoppedRain' },
      // The clock is *set* here rather than advanced — it goes backwards to reach 00:13, which is
      // the whole hook, and the engine raises an anomaly event the moment it lands.
      effects: [
        { kind: 'clock', set: 13 },
        { kind: 'diary', entry: 'd_first_thirteen' },
      ],
      text:
        'The rain stops. Not eases — stops. Every drop between the awning and the pavement stays ' +
        'exactly where it is, and the light coming through the window turns the colour of a bruise.',
      next: 'c2_anomaly2',
    },
    c2_anomaly2: {
      id: 'c2_anomaly2',
      type: 'narration',
      text:
        'It lasts as long as a held breath. Then the drops finish falling, all at once, and the ' +
        'street is only wet again.\n\nMargo has not looked up. She is wiping a table that was ' +
        'already clean.',
      next: 'c2_reaction_choice',
    },
    c2_reaction_choice: {
      id: 'c2_reaction_choice',
      type: 'choice',
      prompt: 'Nobody in the room is going to mention it unless you do.',
      options: [
        {
          id: 'margo',
          label: 'Ask Margo what that was',
          effects: [{ kind: 'flag', flag: 'asked_margo_anomaly', value: true }],
          next: 'c2_margo_answer',
        },
        {
          id: 'ellis',
          label: 'Ask Ellis what that was',
          effects: [{ kind: 'trust', npc: 'ellis', delta: 1 }],
          next: 'c2_ellis_answer',
        },
        {
          id: 'clock',
          label: 'Look at the clock on the wall',
          effects: [{ kind: 'flag', flag: 'saw_cafe_clock', value: true }],
          next: 'c2_wall_clock',
        },
      ],
    },
    c2_margo_answer: {
      id: 'c2_margo_answer',
      type: 'dialogue',
      speaker: 'margo',
      mood: 'neutral',
      text:
        'Still not looking up. "That was thirteen minutes past. It comes round. You will get used ' +
        'to it, and the getting used to it is the part you should be frightened of."',
      next: 'c2_close',
    },
    c2_ellis_answer: {
      id: 'c2_ellis_answer',
      type: 'dialogue',
      speaker: 'ellis',
      mood: 'sad',
      text:
        'That was the city checking. It does it at the same minute every time, and it does not ' +
        'find everyone. Tonight it found you.',
      next: 'c2_close',
    },
    c2_wall_clock: {
      id: 'c2_wall_clock',
      type: 'narration',
      text:
        'The clock over the pass reads 00:13. So does the till. So, when you check it, does the ' +
        'timetable in the bus shelter across the square, which you can see from here, and which ' +
        'you already knew.',
      next: 'c2_close',
    },

    c2_close: {
      id: 'c2_close',
      type: 'narration',
      effects: [
        { kind: 'location', location: 'alley' },
        { kind: 'clock', advance: 6 },
      ],
      text:
        'Ellis is at the door with his collar already up. He says there is somewhere you need to ' +
        'stand before the night turns over, and that it is four minutes away down an alley that ' +
        'is shorter coming back.',
      next: 'c2_end',
    },
    c2_end: {
      id: 'c2_end',
      type: 'end',
      effects: [{ kind: 'flag', flag: 'ch2_complete', value: true }],
      text:
        'Behind you, Margo turns the OPEN card over without being asked, and stands in her own ' +
        'lit window watching the two of you go.\n\nShe is still watching when the block bends and ' +
        'takes the cafe out of sight.',
    },
  },
};
