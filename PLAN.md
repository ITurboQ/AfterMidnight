# AFTER MIDNIGHT: The City Remembers — Build Plan

> *"Some cities don't want to be found."*

A mobile visual novel / interactive fiction game. The player wakes at night on an unfamiliar
New York street with no memory, builds a character, and reads through four branching chapters
whose choices move relationships, unlock scenes, and circle a mystery centred on the time **00:13**.

Everything below is a commitment, not a sketch. No screen in this plan ships as a placeholder.

---

## 1. Product shape

| | |
|---|---|
| Store title | After Midnight: The City Remembers |
| Slogan | Some cities don't want to be found. |
| Package | `com.aftermidnight.novel` |
| Category | Games -> Adventure (interactive fiction) |
| Rating target | Everyone 10+ (mild mystery themes, no violence, no explicit romance) |
| Network | **None.** INTERNET permission stripped from the release manifest. |
| Accounts | None. First launch goes straight to the main menu. |

## 2. Tech stack (fixed)

- Expo SDK **54.0.8**, React Native 0.81.4, TypeScript strict.
- `expo-sqlite` behind a **repository interface** — the same interface a future FastAPI backend
  implements, so swapping storage never touches a screen.
- `react-native-reanimated` 4 with the native driver. Timing curves only.
- `react-native-svg` for **all** art: portraits, locations, icons, store assets. No bitmap
  illustration in the repo, so the character creator can actually recolour what it draws.
- `lucide-react-native` for interface icons (per brief).
- FastAPI + SQLAlchemy backend in `backend/` — real models, endpoints and migrations, but
  strictly an optional future sync layer. The app never calls it.

## 3. Visual language

Cinematic, minimal, wet-asphalt night. No Material components — every control is custom.

```
ink        #07080E   base black
night      #0D1120   deep navy
slate      #151B2C   panel
fog        #232C42   raised panel / border
haze       #3A465F   muted divider
plum       #7C6394   accent — the city, the anomaly
plumBright #A98CC9   accent highlight
amber      #E0A44F   lantern / window glow, the 00:13 clock
amberSoft  #F0C889   amber text
text       #E9E7F1   primary
textMuted  #98A0B8   secondary
```

Motion rules (enforced by `npm run audit:motion`):
- **No springs, no bounce, no elastic/back easing.** Fades and cross-dissolves only.
- No transform scale above `1.0` — an overshoot is a bounce even without a spring.
- Scene changes are cross-dissolves; backgrounds carry a slow parallax drift, never a snap.

## 4. Architecture

```
src/
  app/          providers: Settings, Audio, Game (session state), Repository injection
  components/   custom UI primitives (Buttons, Panels, Typography, StateViews)
  components/scene/  layered SVG: Backdrop, RainLayer, FogLayer, Portrait, CityClock
  content/      chapters 1-4, characters, locations, diary definitions — pure data
  data/         driver (expo-sqlite) + schema + repositories/ + RepositoryProvider
  domain/       story engine: conditions, effects, relationships, clock, diary indexing
  hooks/        useEntrance, useResponsive, useHaptics, useAsyncData
  navigation/   RootNavigator + route types
  screens/      the seven screens
  theme/        palette, spacing, type scale, motion constants
  types/        shared domain types
```

**Dependency rule:** screens -> domain -> data. Content is inert data validated by tests.
Nothing in `domain/` imports React; it is tested on plain Node.

## 5. Story engine

A chapter is a map of **nodes**. Each node is one of:

- `narration` — prose beat, optional speaker, optional location redress
- `dialogue` — speaker + line + portrait mood
- `choice` — 2-4 options, each with optional `condition` and `effects`
- `jump` — conditional branch resolved from flags/relationships without player input
- `end` — chapter completion

Effects a node/choice can apply, all persisted:
`setFlag`, `relationship(npc, delta)`, `diary(entryId)`, `unlockLocation`, `setClock`, `goto`.

Conditions read: flags, relationship thresholds, chapter completion, diary possession.
Both **cosmetic** choices (change the next line only) and **gating** choices (open or close a
whole scene) ship in the content — the tests assert that at least one of each exists per chapter.

## 6. The 00:13 hook

An in-fiction clock is part of session state. Scenes advance it. When it reads **00:13**, the
engine raises an anomaly: the backdrop redresses (colour shift, rain stalls, a window lights),
a diary entry is offered, and one NPC reacts differently. The mystery is **never resolved** —
Chapter 4 ends on a wider question than it opened with.

## 7. Relationship system

Three NPCs, each carrying a signed trust value and a warmth value:

- **Ellis Vance** — the stranger who knows the player's name. Trust gates Ch.3's alternate route.
- **Marguerite "Margo" Okafor** — cafe owner, the city's memory. Warmth gates a Ch.4 confession.
- **Detective Ruth Sandoval** — investigating a disappearance from 1997. Trust gates evidence.

At least one alternate line **and** one alternate scene must be reachable in the shipped build
purely by relationship value. Tests assert reachability of both branches.

## 8. Chapters

| # | Title | Beats | Gate |
|---|---|---|---|
| 1 | 00:00 | cold open, amnesia, first choice, Ellis appears | none (always open) |
| 2 | The Stranger | cafe, Margo, the first 00:13 event | Ch.1 complete |
| 3 | House Number Thirteen | the house, Ruth, split route on Ellis trust | Ch.2 complete |
| 4 | The Photograph | library, subway, theatre, the photo from 1997 | Ch.3 complete |

Each chapter loads independently through a `loadChapter(id)` boundary with a styled loading
state, and is fully playable start to finish.

## 9. Locations

Ten reusable SVG sets, each **redressable** by `(weather, light, detail)` rather than redrawn:
Night Street, Central Square, Cafe, Library, Subway, Park, Abandoned Theater, Apartment,
Strange Alley, House No. 13.

## 10. Screens

1. **Main Menu** — title, slogan, Continue / New Story / Characters / Diary / Settings
2. **Character Creator** — gender, name, hair colour + style, eye colour, skin tone, outfit,
   accessory. Applied to the portrait for the rest of the game.
3. **Story** — core loop: backdrop, portrait, text with typewriter reveal, choice panel
4. **Diary** — search + filter (chapter / type / character) + sort. The meaningful-interaction
   mechanic and the search requirement in one screen.
5. **Characters** — relationship overview with per-NPC detail
6. **Chapter Select** — progress, gating, load-by-chapter
7. **Settings** — audio, text speed, save management, reset

## 11. Required states

- **Loading** — on-brand chapter loader (rain + fading title), never a bare spinner
- **Empty** — Diary with no entries; Characters before any NPC has appeared
- **Error** — corrupted/missing save detection with a real recovery flow (repair or restart)

## 12. Persistence

One SQLite database. Tables: `settings`, `character`, `save_slot`, `flags`, `relationships`,
`diary_entries`, `chapter_progress`, `choice_log`. Everything survives close/reopen with zero
server dependency. `choice_log` is what makes "Continue" resume mid-chapter, not merely at the
chapter's first node.

## 13. Compliance (non-negotiable)

No data collection, analytics, ads, trackers. No camera, location, contacts, ad-id. No login.
No financial or crypto features. All text and code comments in English. Release manifest ships
without INTERNET. Icon identical in-app and in every store asset (both generated from one SVG).

## 14. Verification gates

`npm run verify` = `typecheck` + `audit:motion` + `test`. Beyond that:
- Unit tests for the story engine (conditions, effects, branch reachability, no orphan nodes)
- Repository tests against real SQLite via sql.js on Node
- Content validation: every `goto` target exists, every diary id is defined, every chapter is
  completable, both branch types exist
- Render smoke test
- **Install the APK on the `sprout_pixel` AVD and walk every screen by hand.** A green suite has
  previously hidden a layout bug; the emulator walk is the real gate.

## 15. Deliverables

Signed `.aab` + keystore in `release/`, `release/info.txt` store listing, README with the
Android Studio / JDK path to the AAB, store assets in `store/`, **screenshots and a screen
recording of the game running end to end**, git history.

## 16. Build order

1. theme -> components -> data -> domain (tested before any screen exists)
2. content (chapters written against the engine, validated by tests)
3. scene SVG art
4. screens -> navigation
5. app.json / plugins / assets / audio
6. backend
7. verify -> prebuild -> AAB -> emulator walk -> screenshots + demo -> store assets -> docs
