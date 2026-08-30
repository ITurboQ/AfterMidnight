# After Midnight: The City Remembers

> *Some cities don't want to be found.*

A mobile visual novel. You wake at night on an unfamiliar New York street with no memory, build a
character, and read through four branching chapters whose choices move relationships, unlock
scenes, and circle a mystery centred on the time **00:13**.

Expo SDK 54 · React Native 0.81 · TypeScript · SQLite · **fully offline, no account, no tracking**

---

## What is in the build

- **Four chapters**, all playable start to finish — "00:00", "The Stranger", "House Number
  Thirteen", "The Photograph". Roughly 12,000 words.
- **Real branching.** Cosmetic choices change the next line; gating choices open and close whole
  scenes. Both kinds ship, and the tests assert it.
- **A relationship system** over three NPCs on two axes (trust, warmth). Chapter 3 splits into two
  genuinely different scenes on Ellis's trust; Chapter 4's confession from Margo needs warmth.
- **A diary** of 32 collectable entries with search, three filters and five sorts.
- **The 00:13 hook.** An in-fiction clock. When it reads 00:13 the scene re-grades, the rain
  stops, and an NPC reacts. The mystery is never resolved.
- **A character creator** whose output is drawn — the portrait is layered SVG parameterised by
  your choices, so what you build is what you see for the rest of the game.
- **Seven screens**, all with real loading, empty and error states.

Everything is drawn in-app with `react-native-svg`. There is no bitmap art in the repository except
the launcher icon, and that is generated from the same code.

---

## Running it

```bash
npm install
npm start          # Expo dev server
npm run android    # build and install a debug build on a device or emulator
```

### Verification

```bash
npm run verify     # typecheck + motion/privacy audit + all tests
```

| Command | What it checks |
|---|---|
| `npm run typecheck` | TypeScript, strict, no unused locals |
| `npm run audit:motion` | no springs, no overshoot, no network, no auth, no sensors, no trackers, no stray hex colours |
| `npm test` | 132 tests — story engine, content integrity, repositories against real SQLite, and a render smoke test |

The content tests are the interesting ones. They walk the actual chapter graphs and fail on a
dangling `next`, an orphan node, a chapter that cannot be completed, a diary id nobody awards, or a
locked choice with no explanation. `engine.test.ts` then *plays* all four chapters programmatically
and asserts that both sides of every gated branch are reachable.

---

## Producing the AAB locally

Everything needed is already wired. You need **JDK 21** (Android Studio ships one) and the Android
SDK.

```bash
npm install
npm run prebuild                     # generates android/ and applies the release patches
cd android
./gradlew bundleRelease              # -> app/build/outputs/bundle/release/app-release.aab
```

On Windows, point Gradle at Android Studio's JDK first:

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_SDK_ROOT = "C:\Android\Sdk"
```

> The SDK path matters. The NDK's clang cannot compile from a directory containing non-Latin
> characters, so an SDK under a Cyrillic user profile will fail with an opaque error. Keep it at
> `C:\Android\Sdk`.

### What `npm run prebuild` does beyond `expo prebuild`

`android/` is generated and is **not** in git, so these are re-applied automatically every time by
`tools/postprebuild.js`:

1. **Release signing.** Expo's template signs release builds with the *debug* key. Play rejects
   that, and rejects it late — after the upload. The patch wires a real `release` signing config
   and throws at configure time if the keystore is missing, rather than falling back.
2. **A pinned SDK path** in `local.properties`, preferring an ASCII one.
3. **INTERNET removed from the release manifest.** The game makes no network calls, so the shipped
   build declares no networking permission at all. That turns "works offline, collects nothing"
   from a claim in the listing into something the OS enforces. Debug keeps it, because Metro needs
   it to serve the bundle.

### Signing material

`release/keystore.properties` and `release/aftermidnight-release.keystore` are **not committed**
(see `.gitignore`). They are on the build machine and must be backed up somewhere else: Play binds
an app permanently to the key that first signs it, so a lost keystore means the listing can never
be updated again.

To generate a fresh one:

```bash
keytool -genkeypair -v \
  -keystore release/aftermidnight-release.keystore \
  -alias aftermidnight -keyalg RSA -keysize 2048 -validity 10000
```

Then write `release/keystore.properties`:

```properties
storeFile=aftermidnight-release.keystore
storePassword=...
keyAlias=aftermidnight
keyPassword=...
```

---

## Opening it in Android Studio

1. `npm install && npm run prebuild`
2. Android Studio → **Open** → select the `android/` folder (not the repo root)
3. Let Gradle sync. The JDK is already correct if you opened it from Android Studio.
4. **Build → Generate Signed Bundle / APK** is *not* needed — signing is already configured, so
   **Build → Build Bundle(s) / APK(s) → Build Bundle(s)** produces an upload-ready AAB.

---

## Assets

Both the launcher icon and the store icon come from one drawing, so they cannot drift apart:

```bash
npm run assets   # icon, adaptive icon, splash mark, favicon, store icon, feature graphic
npm run audio    # the ambience bed, heartbeat, 00:13 sting and UI sounds
```

The audio is synthesised arithmetically by `tools/generate-audio.js` — no third-party samples, so
there is no licensing question about anything the app ships.

Screenshots and the demo recording are driven against the real signed build:

```bash
npm run shots    # store/screenshots/*.png
npm run demo     # release/AfterMidnight-demo.mp4
```

Both resolve their taps from the accessibility tree rather than hardcoded coordinates, so they do
not silently drift when a layout changes.

---

## Architecture

```
src/
  app/          providers: Settings, Audio, Game (the save), version
  components/   custom UI primitives — no Material components anywhere
  components/scene/  layered SVG: backdrops, the ten locations, portraits, the clock
  content/      chapters 1-4, cast, diary definitions, creator options — pure data
  data/         driver + schema + repositories/ (the storage seam)
  domain/       story engine, state, diary querying, text — no React, tested on Node
  hooks/        entrance animations, typewriter, responsive, haptics
  navigation/   the stack
  screens/      the seven screens
  theme/        the only place a colour is defined
  types/        shared types
backend/        FastAPI + SQLAlchemy save-sync service (optional, unused by the app)
```

**The dependency rule is `screens → domain → data`.** `domain/` imports no React and no native
module, which is why the engine tests run on plain Node in about four seconds.

### The repository seam

Screens never touch SQL. They talk to the interfaces in `src/data/repositories/index.ts`, which
have three implementations in this repo:

| Implementation | Where | Used by |
|---|---|---|
| `createSqliteRepositories` | `data/repositories/sqlite.ts` | the app |
| `createMemoryRepositories` | `data/__tests__/memoryRepositories.ts` | the render test |
| FastAPI + SQLAlchemy | `backend/` | nothing yet — the future sync layer |

Every method is `async` even though SQLite is synchronous underneath, precisely so an HTTP-backed
implementation can drop in without a single call site changing.

### The story engine

A chapter is a bag of nodes and the engine walks it. Three pure functions do all the work:

- `evaluate(condition, state)` — exhaustive over a closed union, so a new condition kind that
  nobody taught the engine to read is a compile error rather than a branch that silently locks
- `applyEffects(state, effects)` — returns new state plus the events the UI should react to
- `advance(chapter, node, state, optionId)` — resolves `jump` chains before returning, so a
  "route by relationship, then route again by flag" costs one render rather than one per hop

---

## The backend

A real FastAPI + SQLAlchemy service with models, endpoints, Alembic migrations and 11 tests.

**The shipped app never calls it.** It exists so cloud save can be added later without redesigning
the client. It has no accounts — a player id is an opaque string the client generates, and there is
no email, password or personal data anywhere in the schema, because adding sync must not quietly
turn a no-data game into one that collects data.

```bash
python -m venv backend/.venv
backend/.venv/Scripts/python -m pip install -r backend/requirements.txt
backend/.venv/Scripts/python -m pytest backend/test_api.py
uvicorn backend.main:app --reload      # docs at /docs
```

---

## Privacy

No data collection. No analytics. No ads. No trackers. No login. No camera, location or contacts.
No in-app purchases. No crypto or financial features.

Everything is stored in one SQLite file on the device. The release build ships **without the
INTERNET permission**, so it physically cannot send anything anywhere. The only permission in the
manifest is `VIBRATE`, for the haptics you can turn off in Settings.

"Reset all progress" in Settings erases everything from the device.

---

## Licence

All code and all content — prose, art and audio — are original to this project.
