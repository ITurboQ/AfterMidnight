/**
 * Motion, privacy and compliance audit.
 *
 * The brief has a handful of rules that are easy to state, easy to satisfy today, and very easy
 * to break in six months with one convenient import. Each becomes a check that fails loudly:
 *
 *   1. No spring physics. "Avoid bouncy and springy animations" is a direct instruction, and
 *      `withSpring` is the single import that would reintroduce it.
 *   2. No transform overshoot. A scale above 1.0 is a bounce even without a spring driving it.
 *   3. No network calls. The game must work in airplane mode and collect nothing.
 *   4. No account or auth surface. No login, no sign-up, no OAuth.
 *   5. No camera, location, contacts or advertising identifiers.
 *   6. Every hex colour lives in the theme layer.
 *
 * Run with `npm run audit:motion`. Exits non-zero on any violation.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'src');

function walk(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
  }
  return files;
}

const violations = [];

function report(file, line, rule, detail) {
  violations.push({
    file: path.relative(ROOT, file),
    line,
    rule,
    detail: detail.trim().slice(0, 110),
  });
}

/* ------------------------------------------------------------------ *
 * Line-level rules
 * ------------------------------------------------------------------ */

const LINE_RULES = [
  {
    rule: 'no-spring',
    // `withSpring`, and the spring-only config keys that come with it.
    pattern:
      /\bwithSpring\b|\buseSpring\b|\bstiffness\s*:|\bdamping\s*:|\bovershootClamping\b|\bEasing\.(bounce|elastic|back)\b/,
    message: 'spring or bounce motion',
  },
  {
    rule: 'no-network',
    pattern: /\bfetch\s*\(|\baxios\b|\bXMLHttpRequest\b|\bWebSocket\b|\bEventSource\b|https?:\/\/(?!www\.w3\.org)/,
    message: 'network access',
  },
  {
    rule: 'no-auth',
    pattern:
      /\b(signIn|signUp|signOut|logIn|logOut|loginWith|OAuth|firebaseAuth|GoogleSignin|AppleAuthentication)\b/,
    message: 'account or auth surface',
  },
  {
    rule: 'no-sensors',
    pattern:
      /\bexpo-(camera|location|contacts|media-library|image-picker|tracking-transparency)\b|\bImagePicker\b|\bgetCurrentPositionAsync\b/,
    message: 'camera, location or contacts access',
  },
  {
    rule: 'no-tracking',
    pattern:
      /\bAdvertisingId\b|\bgetAdvertisingId\b|\bAD_ID\b|\bappsflyer\b|\bfacebook-sdk\b|\bmixpanel\b|\bamplitude\b|\bsentry\b|\bfirebase\/analytics\b/i,
    message: 'analytics or advertising identifier',
  },
];

/** A scale that ends above 1.0 is an overshoot — a bounce, spring or not. */
const SCALE_PATTERN = /scale:\s*([0-9]*\.?[0-9]+)/g;

/** Hex colours are allowed only in the theme and in the scene art that is parameterised by it. */
const HEX_PATTERN = /#[0-9a-fA-F]{3,8}\b/;
const COLOR_ALLOWED = [
  path.join('src', 'theme'),
  path.join('src', 'components', 'scene', 'palette.ts'),
  path.join('src', 'components', 'scene', 'locationArt.tsx'),
  path.join('src', 'components', 'scene', 'Portrait.tsx'),
  path.join('src', 'content', 'appearance.ts'),
];

/* ------------------------------------------------------------------ *
 * Run
 * ------------------------------------------------------------------ */

const files = walk(SRC);
let scaleChecks = 0;
let colourChecks = 0;

for (const file of files) {
  const relative = path.relative(ROOT, file);
  const isTest = relative.includes('__tests__');
  const colourExempt = COLOR_ALLOWED.some((allowed) => relative.startsWith(allowed));

  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);

  lines.forEach((line, index) => {
    const lineNumber = index + 1;

    // A line that is only a comment cannot introduce a violation, and the comments in this repo
    // deliberately name the things they forbid.
    const stripped = line.replace(/^\s*(\/\/|\*|\/\*).*$/, '');
    if (stripped.trim().length === 0) return;

    for (const { rule, pattern, message } of LINE_RULES) {
      // The audit tool's own rule table is not a violation, and neither is a test asserting one.
      if (isTest && (rule === 'no-network' || rule === 'no-auth')) continue;
      if (pattern.test(stripped)) report(file, lineNumber, rule, `${message}: ${stripped}`);
    }

    let match;
    SCALE_PATTERN.lastIndex = 0;
    while ((match = SCALE_PATTERN.exec(stripped)) !== null) {
      scaleChecks += 1;
      if (parseFloat(match[1]) > 1) {
        report(file, lineNumber, 'no-overshoot', `scale above 1.0: ${stripped}`);
      }
    }

    if (!colourExempt && !isTest) {
      colourChecks += 1;
      if (HEX_PATTERN.test(stripped)) {
        report(file, lineNumber, 'theme-colours', `hex colour outside the theme: ${stripped}`);
      }
    }
  });
}

/* ------------------------------------------------------------------ *
 * Report
 * ------------------------------------------------------------------ */

if (violations.length === 0) {
  console.log(`audit: ${files.length} files clean\n`);
  console.log('  no-spring                     ok  (no withSpring, no bounce/elastic easing)');
  console.log(`  no-overshoot                  ok  (${scaleChecks} scale values, none above 1.0)`);
  console.log('  no-network                    ok  (no fetch, axios, sockets or http urls)');
  console.log('  no-auth                       ok  (no sign-in surface of any kind)');
  console.log('  no-sensors                    ok  (no camera, location or contacts)');
  console.log('  no-tracking                   ok  (no analytics or advertising ids)');
  console.log(`  theme-colours                 ok  (${colourChecks} lines, all colours from the theme)`);
  process.exit(0);
}

console.error(`audit: ${violations.length} violation(s)\n`);
for (const v of violations) {
  console.error(`  ${v.rule.padEnd(16)} ${v.file}:${v.line}`);
  console.error(`  ${' '.repeat(16)} ${v.detail}\n`);
}
process.exit(1);
