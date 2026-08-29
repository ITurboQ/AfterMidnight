/**
 * Post-prebuild patches.
 *
 * `expo prebuild` regenerates `android/` from `app.json`, which means anything hand-edited inside
 * it is temporary. These changes are required for a release build and cannot be expressed in
 * `app.json`, so they are applied here and re-applied automatically every time the native project
 * is regenerated:
 *
 *   1. Release signing — wire a real `release` signing config in place of the debug key React
 *      Native leaves behind. An AAB signed with the debug key is an instant Play rejection, and
 *      the failure only surfaces after upload.
 *
 *   2. A pinned SDK path, so a machine with both `ANDROID_HOME` and `ANDROID_SDK_ROOT` set to
 *      different directories still builds — preferring an ASCII path, because the NDK's clang
 *      cannot compile from a directory containing non-Latin characters.
 *
 *   3. Remove INTERNET from the release manifest. This game makes no network calls at all, so the
 *      shipped build declares no networking permission. That turns "works offline, collects
 *      nothing" from a claim in the store listing into something the OS enforces, and it is the
 *      strongest possible support for the Data Safety declaration. Debug keeps the permission,
 *      because Metro needs it to serve the bundle during development.
 *
 * Every edit is idempotent: running this twice changes nothing the second time.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const ANDROID = path.join(ROOT, 'android');
const KEYSTORE_NAME = 'aftermidnight-release.keystore';

function fail(message) {
  console.error(`postprebuild: ${message}`);
  process.exit(1);
}

if (!fs.existsSync(ANDROID)) {
  fail('android/ does not exist. Run `expo prebuild --platform android` first.');
}

/* ------------------------------------------------------------------ *
 * 1. Copy the keystore and its properties into the native project
 * ------------------------------------------------------------------ */

function installKeystore() {
  const propsSource = path.join(ROOT, 'release', 'keystore.properties');
  const keystoreSource = path.join(ROOT, 'release', KEYSTORE_NAME);

  if (!fs.existsSync(propsSource) || !fs.existsSync(keystoreSource)) {
    console.warn('  keystore            MISSING — release builds cannot be signed.');
    console.warn('                      See README.md, "Generate a release keystore".');
    return false;
  }

  fs.copyFileSync(propsSource, path.join(ANDROID, 'keystore.properties'));
  fs.copyFileSync(keystoreSource, path.join(ANDROID, 'app', KEYSTORE_NAME));
  console.log(`  keystore            android/keystore.properties + app/${KEYSTORE_NAME}`);
  return true;
}

/* ------------------------------------------------------------------ *
 * 2. Patch app/build.gradle with the release signing config
 * ------------------------------------------------------------------ */

const SIGNING_MARKER = '// After Midnight release signing';

const SIGNING_BLOCK = `        ${SIGNING_MARKER}
        release {
            def keystorePropertiesFile = rootProject.file("keystore.properties")
            if (keystorePropertiesFile.exists()) {
                def keystoreProperties = new Properties()
                keystorePropertiesFile.withInputStream { keystoreProperties.load(it) }
                storeFile file(keystoreProperties['storeFile'])
                storePassword keystoreProperties['storePassword']
                keyAlias keystoreProperties['keyAlias']
                keyPassword keystoreProperties['keyPassword']
            } else {
                // Never fall back to the debug key: Play rejects a bundle signed with it, and the
                // rejection arrives long after the build appeared to succeed.
                throw new GradleException("keystore.properties is missing. Run: npm run prebuild")
            }
        }
`;

function patchBuildGradle() {
  const file = path.join(ANDROID, 'app', 'build.gradle');
  let contents = fs.readFileSync(file, 'utf8');

  if (contents.includes(SIGNING_MARKER)) {
    console.log('  build.gradle        already patched');
    return;
  }

  // Add the release signing config inside signingConfigs { ... }.
  const anchor = contents.indexOf('signingConfigs {');
  if (anchor === -1) fail('could not find signingConfigs in app/build.gradle.');

  const debugEnd = contents.indexOf('}', contents.indexOf('debug {', anchor));
  if (debugEnd === -1) fail('could not find the debug signing config in app/build.gradle.');

  const insertAt = debugEnd + 1;
  contents = `${contents.slice(0, insertAt)}\n${SIGNING_BLOCK}${contents.slice(insertAt)}`;

  // Point the release build type at it, replacing the debug key.
  const before = contents;
  contents = contents.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig signingConfigs\.debug/,
    '$1signingConfig signingConfigs.release',
  );
  if (contents === before) {
    fail('could not repoint the release buildType away from the debug signing config.');
  }

  fs.writeFileSync(file, contents);
  console.log('  build.gradle        release signingConfig wired to the upload key');
}

/* ------------------------------------------------------------------ *
 * 3. Pin the SDK path
 * ------------------------------------------------------------------ */

/**
 * Writes `local.properties` with an SDK path the NDK can actually compile from.
 *
 * The default on this machine resolves through a user directory containing Cyrillic characters,
 * which clang cannot open — so an ASCII path is preferred whenever one is available.
 */
function pinSdkPath() {
  const candidates = [
    process.env.ANDROID_SDK_ROOT,
    process.env.ANDROID_HOME,
    'C:\\Android\\Sdk',
  ].filter(Boolean);

  // Prefer a path that is both present on disk and free of non-Latin characters.
  const ascii = candidates.find((p) => /^[\x20-\x7E]+$/.test(p) && fs.existsSync(p));
  const chosen = ascii ?? candidates.find((p) => fs.existsSync(p));

  if (!chosen) {
    console.warn('  local.properties    no Android SDK found; skipping');
    return;
  }

  const file = path.join(ANDROID, 'local.properties');
  fs.writeFileSync(file, `sdk.dir=${chosen.replace(/\\/g, '\\\\')}\n`);
  console.log(`  local.properties    sdk.dir=${chosen}`);
}

/* ------------------------------------------------------------------ *
 * 4. Strip INTERNET from the release manifest
 * ------------------------------------------------------------------ */

const RELEASE_MANIFEST = `<manifest xmlns:android="http://schemas.android.com/apk/res/android"
          xmlns:tools="http://schemas.android.com/tools">

    <!--
      After Midnight makes no network requests. React Native adds INTERNET to every project by
      default; this removes it from the release build so the shipped app physically cannot reach
      the network. Debug builds keep it, because Metro serves the bundle over it.
    -->
    <uses-permission android:name="android.permission.INTERNET" tools:node="remove" />

</manifest>
`;

function stripInternet() {
  const dir = path.join(ANDROID, 'app', 'src', 'release');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'AndroidManifest.xml'), RELEASE_MANIFEST);
  console.log('  release manifest    INTERNET removed from the release build');
}

/* ------------------------------------------------------------------ *
 * Run
 * ------------------------------------------------------------------ */

console.log('postprebuild:');
const signed = installKeystore();
patchBuildGradle();
pinSdkPath();
stripInternet();

console.log('');
if (!signed) {
  console.log('Release signing is NOT configured — `gradlew bundleRelease` will fail.');
  process.exit(0);
}
console.log('Ready. Build the AAB with:');
console.log('  cd android && ./gradlew bundleRelease');
