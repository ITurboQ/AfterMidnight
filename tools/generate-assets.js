/**
 * Generates every PNG the app and the store listing need, from one drawing.
 *
 * The brief requires the icon in the built app and the icon in the store assets to be identical.
 * The only way to guarantee that is to have one source of truth, so `drawMark()` below is the
 * icon, and the launcher icon, the adaptive icon, the splash mark, the favicon and the store
 * graphics are all renders of it at different sizes.
 *
 * No image dependencies: PNGs are encoded here with Node's zlib. Run with `npm run assets`.
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ASSETS = path.join(__dirname, '..', 'assets');
const STORE = path.join(__dirname, '..', 'store');

/* ------------------------------------------------------------------ *
 * Palette — mirrors src/theme/index.ts
 * ------------------------------------------------------------------ */

const INK = [7, 8, 14];
const NIGHT = [13, 17, 32];
const SLATE = [21, 27, 44];
const PLUM = [124, 99, 148];
const PLUM_BRIGHT = [169, 140, 201];
const AMBER = [224, 164, 79];
const AMBER_SOFT = [240, 200, 137];
const TEXT = [233, 231, 241];

/* ------------------------------------------------------------------ *
 * PNG encoder
 * ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buffer) {
  let crc = -1;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ -1) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData), 0);
  return Buffer.concat([length, typeAndData, crc]);
}

/** Writes RGBA8 as a PNG. */
function writePng(file, canvas) {
  const { width, height, pixels } = canvas;
  const stride = width * 4;
  // One filter byte per scanline; filter 0 (none) keeps the encoder simple and zlib does the work.
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    Buffer.from(pixels.buffer, y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);

  fs.writeFileSync(file, png);
  return png.length;
}

/* ------------------------------------------------------------------ *
 * Drawing
 * ------------------------------------------------------------------ */

function createCanvas(width, height) {
  return { width, height, pixels: new Uint8Array(width * height * 4) };
}

/** Alpha-blends one pixel. */
function blend(canvas, x, y, color, alpha = 1) {
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;
  if (alpha <= 0) return;
  const a = Math.min(1, alpha);
  const i = (y * canvas.width + x) * 4;
  const p = canvas.pixels;
  p[i] = Math.round(p[i] * (1 - a) + color[0] * a);
  p[i + 1] = Math.round(p[i + 1] * (1 - a) + color[1] * a);
  p[i + 2] = Math.round(p[i + 2] * (1 - a) + color[2] * a);
  p[i + 3] = Math.max(p[i + 3], Math.round(255 * a));
}

function fill(canvas, color) {
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) blend(canvas, x, y, color, 1);
  }
}

function rect(canvas, x0, y0, w, h, color, alpha = 1) {
  for (let y = Math.floor(y0); y < Math.ceil(y0 + h); y += 1) {
    for (let x = Math.floor(x0); x < Math.ceil(x0 + w); x += 1) {
      blend(canvas, x, y, color, alpha);
    }
  }
}

/** A vertical gradient across the whole canvas. */
function gradient(canvas, top, bottom) {
  for (let y = 0; y < canvas.height; y += 1) {
    const t = canvas.height <= 1 ? 0 : y / (canvas.height - 1);
    const color = [
      top[0] + (bottom[0] - top[0]) * t,
      top[1] + (bottom[1] - top[1]) * t,
      top[2] + (bottom[2] - top[2]) * t,
    ];
    for (let x = 0; x < canvas.width; x += 1) blend(canvas, x, y, color, 1);
  }
}

/** A filled circle with a one-pixel antialiased edge. */
function disc(canvas, cx, cy, r, color, alpha = 1) {
  for (let y = Math.floor(cy - r - 1); y <= Math.ceil(cy + r + 1); y += 1) {
    for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x += 1) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d <= r - 0.5) blend(canvas, x, y, color, alpha);
      else if (d < r + 0.5) blend(canvas, x, y, color, alpha * (r + 0.5 - d));
    }
  }
}

/** A ring, drawn as the difference of two radii. */
function ring(canvas, cx, cy, r, thickness, color, alpha = 1) {
  const outer = r + thickness / 2;
  const inner = r - thickness / 2;
  for (let y = Math.floor(cy - outer - 1); y <= Math.ceil(cy + outer + 1); y += 1) {
    for (let x = Math.floor(cx - outer - 1); x <= Math.ceil(cx + outer + 1); x += 1) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d >= inner && d <= outer) {
        const edge = Math.min(1, Math.min(d - inner, outer - d) + 0.5);
        blend(canvas, x, y, color, alpha * edge);
      }
    }
  }
}

/** A line of given width, for the clock hands. */
function line(canvas, x0, y0, x1, y1, width, color, alpha = 1) {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    disc(canvas, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, width / 2, color, alpha);
  }
}

/** A soft radial glow, for lit windows and the lamp. */
function glow(canvas, cx, cy, r, color, strength = 0.5) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y += 1) {
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x += 1) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d > r) continue;
      const falloff = 1 - d / r;
      blend(canvas, x, y, color, strength * falloff * falloff);
    }
  }
}

/* ------------------------------------------------------------------ *
 * The mark
 * ------------------------------------------------------------------ */

/**
 * The icon: a clock face reading 00:13 over a city skyline, under falling rain.
 *
 * Everything the game is about in one shape — the time, the city, the weather. Drawn in
 * normalised units so it scales to any size without a second drawing.
 *
 * `inset` leaves room for the adaptive icon's mask, which crops aggressively on some launchers.
 */
function drawMark(canvas, { background = true, inset = 0 } = {}) {
  const S = canvas.width;
  const u = (v) => v * S; // fraction of the icon's width
  const scale = 1 - inset * 2;
  const ox = u(inset);
  const oy = u(inset);
  const p = (v) => v * scale;

  if (background) gradient(canvas, NIGHT, INK);

  // Skyline across the lower third: five blocks with a couple of lit windows each.
  const horizon = oy + u(p(0.78));
  const blocks = [
    [0.02, 0.30, 0.24],
    [0.20, 0.22, 0.34],
    [0.40, 0.20, 0.44],
    [0.58, 0.26, 0.30],
    [0.78, 0.24, 0.38],
  ];

  for (const [bx, bw, bh] of blocks) {
    const x = ox + u(p(bx));
    const w = u(p(bw));
    const h = u(p(bh));
    rect(canvas, x, horizon - h, w, h, SLATE);

    // Two lit windows per block, in amber.
    const wsize = Math.max(1, u(p(0.028)));
    for (let i = 0; i < 2; i += 1) {
      const wx = x + w * (0.24 + i * 0.42);
      const wy = horizon - h + h * (0.22 + i * 0.3);
      rect(canvas, wx, wy, wsize, wsize * 1.3, AMBER, 0.9);
      glow(canvas, wx + wsize / 2, wy + wsize * 0.65, wsize * 3, AMBER, 0.22);
    }
  }

  // Ground.
  rect(canvas, 0, horizon, S, S - horizon, INK, 0.92);
  rect(canvas, 0, horizon, S, Math.max(1, u(p(0.006))), AMBER, 0.3);

  // The clock: the icon's subject, sitting above the skyline.
  const cx = ox + u(p(0.5));
  const cy = oy + u(p(0.42));
  const r = u(p(0.235));

  glow(canvas, cx, cy, r * 2.1, PLUM, 0.4);
  disc(canvas, cx, cy, r, INK, 0.96);
  ring(canvas, cx, cy, r, Math.max(1.5, u(p(0.022)), 1), PLUM_BRIGHT, 0.95);

  // Ticks at the quarters.
  const tick = Math.max(1, u(p(0.016)));
  for (const angle of [0, 90, 180, 270]) {
    const a = (angle * Math.PI) / 180;
    const inner = r * 0.78;
    const outer = r * 0.9;
    line(
      canvas,
      cx + Math.sin(a) * inner,
      cy - Math.cos(a) * inner,
      cx + Math.sin(a) * outer,
      cy - Math.cos(a) * outer,
      tick,
      PLUM_BRIGHT,
      0.75,
    );
  }

  // Hands at 00:13 — the hour barely off vertical, the minute at 78 degrees.
  const handWidth = Math.max(1.6, u(p(0.028)));
  const hourAngle = (13 / 720) * 2 * Math.PI;
  const minuteAngle = (13 / 60) * 2 * Math.PI;

  line(
    canvas,
    cx,
    cy,
    cx + Math.sin(hourAngle) * r * 0.44,
    cy - Math.cos(hourAngle) * r * 0.44,
    handWidth,
    AMBER_SOFT,
  );
  line(
    canvas,
    cx,
    cy,
    cx + Math.sin(minuteAngle) * r * 0.72,
    cy - Math.cos(minuteAngle) * r * 0.72,
    handWidth * 0.8,
    AMBER,
  );
  disc(canvas, cx, cy, handWidth * 0.9, AMBER_SOFT);

  // Rain: diagonal streaks over everything, denser on the right.
  const streaks = Math.round(26 * scale);
  for (let i = 0; i < streaks; i += 1) {
    // Deterministic scatter, so a rebuild produces identical bytes.
    const rx = ox + u(p(((i * 0.618033) % 1)));
    const ry = oy + u(p(((i * 0.381966 + 0.13) % 1) * 0.92));
    const len = u(p(0.05 + ((i * 7) % 5) * 0.012));
    line(canvas, rx, ry, rx - len * 0.28, ry + len, Math.max(1, u(p(0.006))), TEXT, 0.16);
  }
}

/* ------------------------------------------------------------------ *
 * Outputs
 * ------------------------------------------------------------------ */

function icon(size) {
  const canvas = createCanvas(size, size);
  drawMark(canvas);
  return canvas;
}

/** The adaptive icon's foreground: the same mark, inset for the launcher mask, on transparency. */
function adaptiveIcon(size) {
  const canvas = createCanvas(size, size);
  // Android masks the outer ~25%, so the mark is drawn into the safe middle.
  drawMark(canvas, { background: false, inset: 0.18 });
  return canvas;
}

/** The splash mark: transparent background, the splash screen supplies the colour. */
function splashIcon(size) {
  const canvas = createCanvas(size, size);
  drawMark(canvas, { background: false, inset: 0.06 });
  return canvas;
}

/**
 * The Play Store feature graphic, 1024x500.
 *
 * A wide version of the same scene: the clock on the right, skyline across the bottom, and space
 * on the left where the store overlays the app name.
 */
function featureGraphic() {
  const canvas = createCanvas(1024, 500);
  gradient(canvas, NIGHT, INK);

  const horizon = 400;
  let x = -20;
  for (let i = 0; i < 16; i += 1) {
    const w = 60 + ((i * 37) % 60);
    const h = 90 + ((i * 53) % 150);
    rect(canvas, x, horizon - h, w, h, SLATE, 0.9);
    for (let k = 0; k < 3; k += 1) {
      if ((i * 7 + k * 13) % 5 > 2) continue;
      const wx = x + 12 + k * 18;
      const wy = horizon - h + 20 + k * 26;
      rect(canvas, wx, wy, 6, 8, AMBER, 0.85);
      glow(canvas, wx + 3, wy + 4, 22, AMBER, 0.16);
    }
    x += w + 6;
  }

  rect(canvas, 0, horizon, 1024, 100, INK, 0.9);
  rect(canvas, 0, horizon, 1024, 2, AMBER, 0.28);

  // The clock, right of centre so the title has room on the left.
  const cx = 800;
  const cy = 210;
  const r = 118;
  glow(canvas, cx, cy, r * 2.2, PLUM, 0.42);
  disc(canvas, cx, cy, r, INK, 0.96);
  ring(canvas, cx, cy, r, 5, PLUM_BRIGHT, 0.95);
  for (const angle of [0, 90, 180, 270]) {
    const a = (angle * Math.PI) / 180;
    line(
      canvas,
      cx + Math.sin(a) * r * 0.78,
      cy - Math.cos(a) * r * 0.78,
      cx + Math.sin(a) * r * 0.9,
      cy - Math.cos(a) * r * 0.9,
      5,
      PLUM_BRIGHT,
      0.75,
    );
  }
  const hourAngle = (13 / 720) * 2 * Math.PI;
  const minuteAngle = (13 / 60) * 2 * Math.PI;
  line(canvas, cx, cy, cx + Math.sin(hourAngle) * r * 0.44, cy - Math.cos(hourAngle) * r * 0.44, 8, AMBER_SOFT);
  line(canvas, cx, cy, cx + Math.sin(minuteAngle) * r * 0.72, cy - Math.cos(minuteAngle) * r * 0.72, 6, AMBER);
  disc(canvas, cx, cy, 8, AMBER_SOFT);

  for (let i = 0; i < 90; i += 1) {
    const rx = ((i * 0.618033) % 1) * 1024;
    const ry = ((i * 0.381966 + 0.07) % 1) * 460;
    const len = 22 + ((i * 7) % 5) * 5;
    line(canvas, rx, ry, rx - len * 0.28, ry + len, 1.4, TEXT, 0.14);
  }

  return canvas;
}

const OUTPUTS = [
  [path.join(ASSETS, 'icon.png'), icon(1024)],
  [path.join(ASSETS, 'adaptive-icon.png'), adaptiveIcon(432)],
  [path.join(ASSETS, 'splash-icon.png'), splashIcon(512)],
  [path.join(ASSETS, 'favicon.png'), icon(48)],
  [path.join(STORE, 'icon-512.png'), icon(512)],
  [path.join(STORE, 'feature-graphic-1024x500.png'), featureGraphic()],
];

fs.mkdirSync(ASSETS, { recursive: true });
fs.mkdirSync(STORE, { recursive: true });

let total = 0;
for (const [file, canvas] of OUTPUTS) {
  const bytes = writePng(file, canvas);
  total += bytes;
  const name = path.relative(path.join(__dirname, '..'), file);
  console.log(`  ${name.padEnd(42)} ${canvas.width}x${canvas.height}  ${(bytes / 1024).toFixed(0)} KB`);
}
console.log(`\nassets: ${OUTPUTS.length} files, ${(total / 1024).toFixed(0)} KB total`);
console.log('The launcher icon and the store icon are the same drawing at two sizes.');
