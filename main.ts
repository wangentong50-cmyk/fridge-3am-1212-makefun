import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { deflateSync } from "node:zlib";

// "The Fridge at 3 A.M." — a hand-drawn-by-code illustration: the kitchen is
// dark, the fridge door is open, and inside the food is having its secret
// night life: a milk carton mid-dance, eggs in a conga line, a cheese wedge
// wearing sunglasses, string lights, and a wall clock stuck at 3:00.
const W = 1024;
const H = 1024;
type RGB = [number, number, number];
const px = new Uint8Array(W * H * 4);

function blend(x: number, y: number, c: RGB, a = 1): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  px[i] = Math.round(px[i] * (1 - a) + c[0] * a);
  px[i + 1] = Math.round(px[i + 1] * (1 - a) + c[1] * a);
  px[i + 2] = Math.round(px[i + 2] * (1 - a) + c[2] * a);
  px[i + 3] = 255;
}
function rect(x: number, y: number, w: number, h: number, c: RGB, a = 1): void {
  for (let j = Math.floor(y); j < y + h; j++)
    for (let i = Math.floor(x); i < x + w; i++) blend(i, j, c, a);
}
function rrect(x: number, y: number, w: number, h: number, r: number, c: RGB, a = 1): void {
  for (let j = Math.floor(y); j < y + h; j++)
    for (let i = Math.floor(x); i < x + w; i++) {
      const dx = Math.max(x + r - i, i - (x + w - r - 1), 0);
      const dy = Math.max(y + r - j, j - (y + h - r - 1), 0);
      if (dx * dx + dy * dy <= r * r) blend(i, j, c, a);
    }
}
function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1): void {
  for (let j = Math.floor(cy - ry); j <= cy + ry; j++)
    for (let i = Math.floor(cx - rx); i <= cx + rx; i++) {
      const u = (i - cx) / rx;
      const v = (j - cy) / ry;
      if (u * u + v * v <= 1) blend(i, j, c, a);
    }
}
function circle(cx: number, cy: number, r: number, c: RGB, a = 1): void {
  ellipse(cx, cy, r, r, c, a);
}
function ring(cx: number, cy: number, r: number, t: number, c: RGB, a = 1): void {
  for (let j = Math.floor(cy - r - t); j <= cy + r + t; j++)
    for (let i = Math.floor(cx - r - t); i <= cx + r + t; i++) {
      const d = Math.hypot(i - cx, j - cy);
      if (Math.abs(d - r) <= t / 2) blend(i, j, c, a);
    }
}
function tri(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, c: RGB, a = 1): void {
  const minX = Math.floor(Math.min(x1, x2, x3));
  const maxX = Math.ceil(Math.max(x1, x2, x3));
  const minY = Math.floor(Math.min(y1, y2, y3));
  const maxY = Math.ceil(Math.max(y1, y2, y3));
  const area = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3);
  for (let j = minY; j <= maxY; j++)
    for (let i = minX; i <= maxX; i++) {
      const u = ((y2 - y3) * (i - x3) + (x3 - x2) * (j - y3)) / area;
      const v = ((y3 - y1) * (i - x3) + (x1 - x3) * (j - y3)) / area;
      if (u >= 0 && v >= 0 && u + v <= 1) blend(i, j, c, a);
    }
}
function line(x1: number, y1: number, x2: number, y2: number, t: number, c: RGB, a = 1): void {
  const steps = Math.ceil(Math.hypot(x2 - x1, y2 - y1));
  for (let s = 0; s <= steps; s++)
    circle(x1 + ((x2 - x1) * s) / steps, y1 + ((y2 - y1) * s) / steps, t / 2, c, a);
}
function eyes(cx: number, cy: number, gap: number, r: number, happy = false): void {
  const ink: RGB = [38, 34, 48];
  if (happy) {
    // closed happy arcs
    for (const s of [-1, 1])
      for (let t = 0; t <= Math.PI; t += 0.08)
        circle(cx + s * gap + Math.cos(t) * r, cy - Math.sin(t) * r * 0.8, 3, ink);
  } else {
    circle(cx - gap, cy, r, ink);
    circle(cx + gap, cy, r, ink);
    circle(cx - gap + r * 0.35, cy - r * 0.35, r * 0.35, [255, 255, 255]);
    circle(cx + gap + r * 0.35, cy - r * 0.35, r * 0.35, [255, 255, 255]);
  }
}
function smile(cx: number, cy: number, r: number): void {
  for (let t = 0.15 * Math.PI; t <= 0.85 * Math.PI; t += 0.05)
    circle(cx + Math.cos(t) * r, cy + Math.sin(t) * r * 0.75, 3.5, [38, 34, 48]);
}
function blush(cx: number, cy: number, gap: number): void {
  ellipse(cx - gap, cy, 13, 8, [255, 150, 160], 0.65);
  ellipse(cx + gap, cy, 13, 8, [255, 150, 160], 0.65);
}
function note(x: number, y: number, s: number, c: RGB): void {
  ellipse(x, y, 11 * s, 8 * s, c);
  line(x + 10 * s, y, x + 10 * s, y - 44 * s, 4 * s, c);
  tri(x + 10 * s, y - 44 * s, x + 30 * s, y - 36 * s, x + 10 * s, y - 26 * s, c);
}

// ---- night kitchen backdrop: deep blue gradient, floor, moon window ----
for (let j = 0; j < H; j++) {
  const t = j / H;
  rect(0, j, W, 1, [Math.round(16 + 26 * t), Math.round(22 + 30 * t), Math.round(52 + 44 * t)]);
}
rect(0, 880, W, 144, [30, 34, 66]);
for (let i = 0; i < 9; i++) line(i * 128, 880, i * 128 - 60, 1024, 3, [22, 26, 54]);
line(0, 880, W, 880, 5, [52, 58, 102]);
// window with moon and stars, upper left
rrect(56, 64, 210, 250, 14, [24, 30, 72]);
rrect(56, 64, 210, 250, 14, [90, 100, 160], 0.25);
rect(152, 64, 8, 250, [70, 80, 140]);
rect(56, 182, 210, 8, [70, 80, 140]);
circle(205, 128, 34, [246, 238, 200]);
circle(192, 118, 30, [24, 30, 72]);
const stars: Array<[number, number]> = [[92, 104], [120, 250], [228, 262], [88, 150], [238, 96]];
for (const [sx, sy] of stars) {
  line(sx - 8, sy, sx + 8, sy, 3, [255, 246, 200]);
  line(sx, sy - 8, sx, sy + 8, 3, [255, 246, 200]);
}
// (the 3:00 wall clock is drawn later, above the open fridge door)

// ---- the fridge: glowing interior, door swung open to the right ----
ellipse(512, 520, 430, 470, [255, 214, 130], 0.16); // warm spill of light
ellipse(512, 930, 360, 60, [255, 214, 130], 0.22); // light pool on floor
rrect(272, 96, 480, 800, 26, [196, 208, 226]); // body
rrect(296, 120, 432, 752, 18, [255, 243, 214]); // interior glow
rect(296, 120, 432, 752, [255, 226, 160], 0.35);
// open door panel on the right with bottle shelves
tri(752, 120, 952, 196, 952, 820, [174, 188, 210]);
tri(752, 120, 952, 820, 752, 872, [174, 188, 210]);
tri(776, 176, 922, 238, 922, 776, [214, 226, 242]);
tri(776, 176, 922, 776, 776, 820, [214, 226, 242]);
for (const sy of [420, 600]) {
  line(786, sy, 916, sy + 44, 10, [150, 166, 196]);
}
// bottles asleep in the door
for (const [bx, by, bc] of [[824, 330, [120, 190, 120]], [872, 348, [230, 120, 90]], [830, 512, [250, 200, 90]]] as Array<[number, number, RGB]>) {
  rrect(bx, by, 34, 84, 10, bc);
  rect(bx + 10, by - 18, 14, 20, bc);
  rect(bx + 9, by - 26, 16, 10, [214, 64, 84]);
  eyes(bx + 17, by + 36, 8, 3.5, true);
}
// clock again, on the wall above the open door so 3:00 stays readable
circle(884, 112, 64, [238, 240, 248]);
ring(884, 112, 64, 9, [70, 80, 140]);
for (let k = 0; k < 12; k++) {
  const a = (k / 12) * Math.PI * 2;
  circle(884 + Math.sin(a) * 50, 112 - Math.cos(a) * 50, 3.5, [70, 80, 140]);
}
line(884, 112, 884, 66, 7, [38, 34, 48]);
line(884, 112, 922, 112, 9, [214, 64, 84]);
circle(884, 112, 7, [38, 34, 48]);
// shelves inside
for (const sy of [356, 548, 736]) {
  rect(312, sy, 400, 12, [255, 255, 255], 0.85);
  rect(312, sy + 12, 400, 5, [230, 205, 160], 0.8);
}
// string lights across the top shelf
for (let i = 0; i <= 40; i++) {
  const x = 322 + i * 9.5;
  const y = 150 + Math.sin((i / 40) * Math.PI) * 34;
  circle(x, y, 2.5, [120, 100, 80]);
}
const bulbCols: RGB[] = [[255, 120, 130], [255, 205, 90], [130, 220, 160], [120, 180, 255], [220, 150, 255]];
for (let i = 0; i < 9; i++) {
  const x = 340 + i * 43;
  const y = 158 + Math.sin(((x - 322) / 380) * Math.PI) * 34;
  circle(x, y + 14, 17, bulbCols[i % 5], 0.35);
  circle(x, y + 14, 9, bulbCols[i % 5]);
}
// disco ball hanging in the middle
line(600, 120, 600, 188, 4, [120, 100, 80]);
circle(600, 222, 36, [200, 214, 238]);
for (let r = -3; r <= 3; r++) {
  line(600 - 34, 222 + r * 11, 600 + 34, 222 + r * 11, 2, [150, 168, 204], 0.7);
  line(600 + r * 11, 188, 600 + r * 11, 256, 2, [150, 168, 204], 0.7);
}
circle(585, 205, 7, [255, 255, 255]);

// ---- top shelf: milk carton dancing, jam jar, carrot ----
const ink: RGB = [38, 34, 48];
// milk carton, arms up
tri(356, 238, 412, 238, 384, 202, [250, 250, 252]);
rrect(352, 238, 64, 112, 6, [250, 250, 252]);
rect(352, 292, 64, 58, [90, 160, 235]);
circle(384, 318, 15, [255, 255, 255]);
eyes(384, 268, 13, 5);
smile(384, 280, 11);
blush(384, 282, 24);
line(352, 262, 322, 228, 9, ink);
line(416, 262, 448, 226, 9, ink);
circle(320, 226, 8, ink);
circle(450, 224, 8, ink);
line(368, 350, 356, 366, 9, ink);
line(402, 350, 416, 364, 9, ink);
// jam jar with a spoon microphone
rrect(486, 262, 66, 88, 12, [214, 64, 96]);
rect(482, 244, 74, 22, 0, [250, 205, 90]);
rrect(482, 244, 74, 22, 8, [250, 205, 90]);
eyes(519, 300, 14, 5, true);
ellipse(519, 320, 9, 11, ink);
blush(519, 318, 26);
line(552, 306, 584, 282, 8, ink);
ellipse(592, 274, 12, 16, [190, 200, 216]);
note(612, 262, 1, [214, 64, 96]);
note(648, 300, 0.8, [90, 160, 235]);
// carrot doing the splits of joy
tri(636, 268, 682, 268, 660, 352, [245, 140, 60]);
line(648, 300, 672, 300, 5, [214, 105, 40]);
line(654, 326, 668, 326, 5, [214, 105, 40]);
for (const dx of [-14, 0, 14]) line(659, 268, 659 + dx, 232, 8, [90, 190, 110]);
eyes(659, 288, 10, 4);
smile(659, 298, 9);

// ---- middle shelf: cheese wedge in sunglasses, broccoli, cake slice ----
// cheese wedge
tri(336, 536, 486, 536, 486, 448, [250, 196, 70]);
tri(336, 536, 486, 448, 400, 448, [252, 210, 100]);
circle(446, 508, 15, [232, 168, 46]);
circle(410, 524, 10, [232, 168, 46]);
circle(468, 478, 11, [232, 168, 46]);
// sunglasses
rrect(414, 470, 34, 20, 8, ink);
rrect(456, 470, 34, 20, 8, ink);
line(448, 478, 456, 478, 5, ink);
smile(452, 502, 13);
line(486, 500, 520, 470, 9, ink);
circle(524, 466, 8, ink);
// broccoli with a bow
rect(566, 492, 26, 48, [150, 205, 130]);
for (const [bx, by, br] of [[548, 482, 26], [586, 466, 32], [612, 490, 24], [572, 444, 26]] as Array<[number, number, number]>)
  circle(bx, by, br, [74, 168, 96]);
eyes(578, 512, 11, 4.5);
smile(578, 522, 10);
blush(578, 524, 22);
tri(532, 432, 554, 420, 554, 448, [255, 120, 150]);
tri(576, 432, 554, 420, 554, 448, [255, 120, 150]);
circle(554, 434, 7, [214, 64, 96]);
// cake slice on a plate, cherry on top
ellipse(678, 540, 48, 10, [214, 226, 242]);
tri(640, 532, 716, 532, 716, 472, [240, 188, 118]);
line(640, 532, 716, 472, 9, [255, 170, 190]);
rect(640, 502, 76, 10, [255, 150, 175]);
rect(704, 472, 12, 60, [255, 170, 190]);
circle(710, 460, 13, [214, 40, 70]);
line(710, 448, 720, 434, 4, [90, 140, 80]);
eyes(678, 517, 11, 4.5, true);
smile(678, 525, 9);

// ---- bottom shelf: egg conga line, pickle jar, leftover pizza ----
// three eggs holding hands, mid-conga
for (let k = 0; k < 3; k++) {
  const ex = 372 + k * 78;
  const ey = 676 - (k % 2) * 14;
  ellipse(ex, ey, 32, 42, [252, 246, 232]);
  ellipse(ex, ey, 32, 42, [230, 214, 190], 0.35);
  eyes(ex, ey - 6, 11, 4.5, k === 1);
  smile(ex, ey + 6, 10);
  blush(ex, ey + 8, 21);
  line(ex - 30, ey + 8, ex - 46, ey - 6, 7, ink);
  line(ex + 30, ey + 8, ex + 46, ey - 6, 7, ink);
  line(ex - 12, ey + 42, ex - 18, ey + 56, 7, ink);
  line(ex + 12, ey + 42, ex + 20, ey + 54, 7, ink);
}
note(330, 620, 0.9, [255, 170, 60]);
note(576, 606, 1.1, [130, 220, 160]);
// pickle jar watching, unimpressed but tapping along
rrect(616, 618, 72, 116, 14, [196, 230, 205], 0.9);
rrect(612, 600, 80, 22, 8, [90, 160, 110]);
for (const [pxx, pyy] of [[640, 668], [664, 700], [638, 706]] as Array<[number, number]>) {
  ellipse(pxx, pyy, 13, 30, [96, 176, 104]);
  circle(pxx - 4, pyy - 12, 3, [150, 215, 155]);
  circle(pxx + 5, pyy + 8, 3, [150, 215, 155]);
}
line(630, 646, 646, 646, 5, ink);
line(658, 646, 674, 646, 5, ink);
line(642, 662, 662, 662, 5, ink);
// pizza slice, cheese pull, one pepperoni eye winking
tri(330, 848, 470, 848, 400, 756, [250, 205, 130]);
line(330, 848, 470, 848, 16, [222, 160, 90]);
circle(388, 812, 17, [200, 70, 60]);
circle(430, 838, 14, [200, 70, 60]);
circle(404, 782, 12, [200, 70, 60]);
circle(384, 808, 5, ink);
line(414, 806, 428, 806, 5, ink);
smile(404, 824, 11);
// soda can fizzing with excitement
rrect(540, 758, 58, 104, 10, [90, 190, 235]);
rect(540, 758, 58, 16, [200, 214, 230]);
circle(569, 818, 17, [255, 255, 255]);
eyes(569, 796, 12, 4.5);
ellipse(569, 814, 7, 9, ink);
for (const [fx, fy, fr] of [[548, 722, 8], [572, 706, 11], [596, 724, 7]] as Array<[number, number, number]>)
  ring(fx, fy, fr, 3, [200, 235, 255]);
// leftover takeout box, sleepy
tri(636, 862, 716, 862, 702, 790, [252, 250, 246]);
tri(636, 862, 702, 790, 650, 790, [238, 234, 226]);
line(650, 790, 702, 790, 6, [200, 196, 188]);
line(676, 790, 676, 766, 4, [160, 160, 170]);
eyes(676, 824, 12, 4.5, true);
ellipse(676, 842, 8, 6, ink);
// "Zzz" drifting from the takeout box
for (let k = 0; k < 3; k++) {
  const zx = 694 + k * 15;
  const zy = 756 - k * 24;
  const s = 9 + k * 4;
  line(zx, zy, zx + s, zy, 4, [180, 200, 255]);
  line(zx + s, zy, zx, zy + s, 4, [180, 200, 255]);
  line(zx, zy + s, zx + s, zy + s, 4, [180, 200, 255]);
}

// ---- encode PNG (RGBA, filter 0, zlib) ----
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Uint8Array): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), Buffer.from(data)]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(H * (1 + W * 4));
for (let j = 0; j < H; j++) {
  raw[j * (1 + W * 4)] = 0;
  raw.set(px.subarray(j * W * 4, (j + 1) * W * 4), j * (1 + W * 4) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", new Uint8Array(0)),
]);

// Structural check: the PNG signature and IHDR dimensions must read back
// as exactly 1024x1024 before anything is written to /output.
const signature = [137, 80, 78, 71, 13, 10, 26, 10];
if (!signature.every((b, i) => png[i] === b)) throw new Error("gate: bad PNG signature");
if (png.readUInt32BE(16) !== 1024 || png.readUInt32BE(20) !== 1024) {
  throw new Error("gate: IHDR is not 1024x1024");
}

// Gate: one PNG, 1024x1024, at most 1 MiB.
if (png.length > 1048576) throw new Error(`gate: PNG ${png.length} bytes over 1 MiB`);
const out = process.env.ENTRY_OUT ?? "/output/entry.png";
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png, { mode: 0o644 });
console.log(`wrote ${W}x${H} PNG, ${png.length} bytes to ${out}`);
