// The batch tree: the trunk, one branch per teaching group, one leaf per leader, thank-you flowers, and the pets in their own spots around it.
import { PETS } from './logic.js';

const f1 = n => n.toFixed(1);
export const LEAF = 'M0 0C-2-3-11-9-11-19C-11-28-5-33 0-38C5-33 11-28 11-19C11-9 2-3 0 0Z';
const LEAF_LIGHT = 'M0 0C2-3 11-9 11-19C11-28 5-33 0-38Z';
const VEINS = 'M0-2V-35M0-10L6-15M0-10L-6-15M0-18L8-24M0-18L-8-24M0-26L5-30M0-26L-5-30';
const GREENS = ['#cfe3a0', '#a9d16f', '#84bf4f', '#5ea63b', '#3f8c2f', '#2b7024'];
export const leafMini = (fill, stroke) => '<path d="' + LEAF + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2"/><path d="' + LEAF_LIGHT + '" fill="#fff" opacity=".22"/><path d="' + VEINS + '" fill="none" stroke="#0004" stroke-width="1"/>';

// Five kinds of thank-you flowers, so many flowers on one leaf don't all look the same.
function flower(k, x, y) {
  const g = b => '<g transform="translate(' + f1(x) + ' ' + f1(y) + ')">' + b + '</g>';
  const ring = (n, r, d, fill) => Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / n; return '<circle r="' + r + '" cx="' + f1(d * Math.cos(a)) + '" cy="' + f1(d * Math.sin(a)) + '" fill="' + fill + '"/>'; }).join('');
  switch (k % 5) {
    case 0: return g(ring(5, 3.2, 3.8, '#ff8fb1') + '<circle r="2.2" fill="#ffd23f"/>');
    case 1: return g(ring(8, 2, 4.2, '#ffd23f') + '<circle r="2.4" fill="#8a5a1c"/>');
    case 2: return g('<path d="M-4 -1C-4 4 4 4 4 -1L2.6 -5L1.3 -2L0 -6L-1.3 -2L-2.6 -5Z" fill="#b57bff"/>');
    case 3: return g('<circle r="4.6" fill="#e8455f"/><path d="M-2.4 0A2.4 2.4 0 1 1 1 2" fill="none" stroke="#a8183a" stroke-width="1.2"/>');
    default: return g(ring(8, 2.1, 4, '#ffffff') + '<circle r="2.2" fill="#ffb02e"/>');
  }
}

// Each pet stands with its feet at 0,0 and fits about 24 wide and 26 tall.
const eye = (x, y, r = 1) => '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#1d1d24"/><circle cx="' + (x + r * .35).toFixed(2) + '" cy="' + (y - r * .35).toFixed(2) + '" r="' + (r * .35).toFixed(2) + '" fill="#fff"/>';
const P_ART = {
  cat: '<path d="M7-4C14-5 15-12 11-15" fill="none" stroke="#c9761e" stroke-width="2.4" stroke-linecap="round"/><ellipse cy="-6" rx="7.5" ry="6" fill="#f2a03d"/><ellipse cy="-4.5" rx="4" ry="3.5" fill="#ffd9a8"/><path d="M-5.6-17.5L-5-24L-1-19.6ZM5.6-17.5L5-24L1-19.6Z" fill="#f2a03d"/><circle cy="-15" r="6" fill="#f2a03d"/><path d="M-4.2-18.5L-4-21.6L-2.4-19.6ZM4.2-18.5L4-21.6L2.4-19.6Z" fill="#ffb3a7"/>' + eye(-2.3, -15.5) + eye(2.3, -15.5) + '<path d="M-.9-13.3H.9L0-12.4Z" fill="#e86a6a"/>',
  dog: '<path d="M7-6C11-8 12-11 11-14" fill="none" stroke="#c98b55" stroke-width="2.4" stroke-linecap="round"/><ellipse cy="-6" rx="7.5" ry="6" fill="#c98b55"/><circle cy="-15" r="6.2" fill="#c98b55"/><ellipse cx="-6" cy="-14.5" rx="2.4" ry="4.6" transform="rotate(18 -6 -14.5)" fill="#8a5a33"/><ellipse cx="6" cy="-14.5" rx="2.4" ry="4.6" transform="rotate(-18 6 -14.5)" fill="#8a5a33"/><ellipse cy="-12.6" rx="3.2" ry="2.3" fill="#f1d3b3"/><circle cy="-13.5" r="1.2" fill="#2a1a10"/>' + eye(-2.4, -16.4) + eye(2.4, -16.4),
  hamster: '<circle cx="-5" cy="-14.5" r="2.6" fill="#e8b071"/><circle cx="5" cy="-14.5" r="2.6" fill="#e8b071"/><circle cx="-5" cy="-14.5" r="1.3" fill="#ffb3b3"/><circle cx="5" cy="-14.5" r="1.3" fill="#ffb3b3"/><ellipse cy="-8" rx="9.5" ry="8" fill="#e8b071"/><ellipse cy="-5.5" rx="5.5" ry="4.8" fill="#fff3e0"/><circle cx="-5.8" cy="-7.4" r="1.6" fill="#ff9e9e" opacity=".7"/><circle cx="5.8" cy="-7.4" r="1.6" fill="#ff9e9e" opacity=".7"/>' + eye(-3, -10, 1.1) + eye(3, -10, 1.1) + '<circle cy="-8.2" r=".8" fill="#e86a6a"/>',
  rabbit: '<ellipse cx="-2.6" cy="-22" rx="2" ry="5.6" fill="#ece6df"/><ellipse cx="2.6" cy="-22" rx="2" ry="5.6" fill="#ece6df"/><ellipse cx="-2.6" cy="-22" rx=".9" ry="3.8" fill="#f7b6c6"/><ellipse cx="2.6" cy="-22" rx=".9" ry="3.8" fill="#f7b6c6"/><circle cx="7.4" cy="-5" r="2.4" fill="#fff"/><ellipse cy="-6" rx="7.5" ry="6" fill="#ece6df"/><circle cy="-14" r="5.6" fill="#ece6df"/>' + eye(-2.1, -14.6, .9) + eye(2.1, -14.6, .9) + '<circle cy="-12.4" r=".8" fill="#f08aa4"/>',
  bird: '<path d="M7-6L12.5-9.5L11.5-4Z" fill="#2f7fc0"/><path d="M-2 0V-2M2 0V-2" stroke="#ff9f1c" stroke-width="1.2" stroke-linecap="round"/><ellipse cy="-8" rx="8" ry="7.5" fill="#4aa8e8"/><ellipse cx="-1" cy="-5.5" rx="4.6" ry="4.2" fill="#bfe3fb"/><path d="M1-9C6-11 9-8 8-4C5-5 2-6 1-9Z" fill="#2f7fc0"/><path d="M-7.6-9.4L-11.4-8L-7.6-6.6Z" fill="#ff9f1c"/>' + eye(-3.2, -10.4, 1.2),
  owl: '<path d="M-7-14.5L-6.2-21L-2.6-16.6ZM7-14.5L6.2-21L2.6-16.6Z" fill="#9a6a3c"/><ellipse cy="-9" rx="8.2" ry="9" fill="#9a6a3c"/><ellipse cy="-5" rx="5" ry="4.6" fill="#c89a68"/><path d="M-3-6.2l1 1 1-1M1-4.6l1 1 1-1M-1-3l1 1 1-1" fill="none" stroke="#6b4425" stroke-width=".8"/><circle cx="-3.3" cy="-12" r="3.6" fill="#f3e2c6"/><circle cx="3.3" cy="-12" r="3.6" fill="#f3e2c6"/><circle cx="-3.3" cy="-12" r="1.9" fill="#ffc83d"/><circle cx="3.3" cy="-12" r="1.9" fill="#ffc83d"/>' + eye(-3.3, -12, 1) + eye(3.3, -12, 1) + '<path d="M-1.1-10H1.1L0-7.6Z" fill="#e0902a"/><path d="M-3 0V-1M3 0V-1" stroke="#e0902a" stroke-width="1.4" stroke-linecap="round"/>',
  crow: '<path d="M-2 0V-2.5M2.4 0V-2.5" stroke="#8b8f9c" stroke-width="1.2" stroke-linecap="round"/><path d="M7-6.5L13.5-3.5L12.5-8Z" class="dk" fill="#23263a"/><ellipse cx="1" cy="-8" rx="8" ry="6.4" transform="rotate(-10 1 -8)" class="dk" fill="#30344a"/><circle cx="-5" cy="-13" r="4.6" class="dk" fill="#30344a"/><path d="M-1-10C4-11 8-9 8-5C4-5 1-6-1-10Z" fill="#23263a"/><path d="M-9.2-14.4L-14-12.6L-9.2-11.4Z" fill="#8b8f9c"/><circle cx="-6" cy="-14" r="1.2" fill="#fff"/><circle cx="-6.3" cy="-14" r=".6" fill="#111"/>',
  eagle: '<path d="M-3 0V-2M3 0V-2" stroke="#ffc23d" stroke-width="1.6" stroke-linecap="round"/><path d="M-7.5-11C-11.5-7-10.5-2-6.5 0L-4.5-8ZM7.5-11C11.5-7 10.5-2 6.5 0L4.5-8Z" fill="#4e2d17"/><ellipse cy="-8" rx="7.5" ry="8" fill="#6b4024"/><ellipse cy="-16" rx="5.6" ry="5" fill="#f6f2ea"/><path d="M-2-14.6H2C2-12.6 1-11.4 0-11L-2-13Z" fill="#ffc23d"/><path d="M-4-18.6L-1-17.6M4-18.6L1-17.6" stroke="#3a2412" stroke-width=".8"/>' + eye(-2.3, -16.8, .9) + eye(2.3, -16.8, .9),
  turtle: '<ellipse cx="-6" cy="-1" rx="2.2" ry="1.7" fill="#9bcf6d"/><ellipse cx="6" cy="-1" rx="2.2" ry="1.7" fill="#9bcf6d"/><path d="M10-3L12.8-2L10-1.4Z" fill="#9bcf6d"/><circle cx="-10.2" cy="-5" r="3.1" fill="#9bcf6d"/>' + eye(-11, -5.7, .75) + '<path d="M-9-3C-9-12.5 9-12.5 9-3Z" fill="#4f9a52"/><path d="M-5-3L-3-7.8H3L5-3M-3-7.8L0-10.4L3-7.8" fill="none" stroke="#2f6e36" stroke-width=".9"/><path d="M-10-3H10" stroke="#2f6e36" stroke-width="1.5" stroke-linecap="round"/>',
  duck: '<path d="M-2.5 0H.5M2 0H5" stroke="#ff8c1a" stroke-width="1.4" stroke-linecap="round"/><path d="M8-7L11.5-9.4L10.4-5Z" fill="#f0b800"/><ellipse cx="1" cy="-6" rx="8" ry="5.6" fill="#ffd23f"/><circle cx="-4" cy="-13" r="4.6" fill="#ffd23f"/><ellipse cx="-9.4" cy="-12.3" rx="2.8" ry="1.4" fill="#ff8c1a"/><path d="M0-8C4-9 7-7 7-4C4-4 1-5 0-8Z" fill="#f0b800"/>' + eye(-4.6, -14, .9),
};
export const petSvg = k => P_ART[k] || '';
// Poses for the pets' own spots in the scene.
const CAT_SCRATCH = '<path d="M-3-3C-9-4-11-10-8-14" fill="none" stroke="#c9761e" stroke-width="2.4" stroke-linecap="round"/><ellipse cy="-8" rx="4.8" ry="8.4" transform="rotate(24 0 -8)" fill="#f2a03d"/><ellipse cx="1" cy="-8" rx="2.4" ry="5" transform="rotate(24 1 -8)" fill="#ffd9a8"/><path d="M3-13L9.4-15.6M3.4-9.6L9.8-11.2" stroke="#f2a03d" stroke-width="2.4" stroke-linecap="round"/><circle cx="9.8" cy="-15.8" r="1.4" fill="#ffd9a8"/><circle cx="10.2" cy="-11.3" r="1.4" fill="#ffd9a8"/><path d="M2.4-21.2L2.6-26.4L5.6-22.6ZM6.2-22.4L9-26L9.4-20.8Z" fill="#f2a03d"/><circle cx="5.4" cy="-18.4" r="4.9" fill="#f2a03d"/>' + eye(7.4, -19, .95) + '<path d="M9.8-17.4L10.6-16.8L9.8-16.4Z" fill="#e86a6a"/><path d="M11.4-19l2.6 3.6M12.6-20.4l2.6 3.6M13.8-21.8l2.6 3.6" class="scr"/>';
const BALL = '<circle cx="13" cy="-3.2" r="3.2" fill="#e8455f"/><path d="M10.4-4.6C12-3 14-3 15.6-4.6" fill="none" stroke="#fff" stroke-width=".9"/>';
const TALLGRASS = '<path d="M-10 0l1-8 1.2 8M8 0l1.2-9.5 1.2 9.5M-5 0l.8-6 .9 6M3 0l.6-5 .8 5" class="gt"/>';
const SEED = '<ellipse cx="11" cy="-1.6" rx="2.4" ry="1.4" fill="#4a4038"/><path d="M9.4-1.6H12.6" stroke="#e9e2d4" stroke-width=".5"/>';
const ROCK = '<ellipse cy="2" rx="14" ry="4.6" fill="#8c909c"/><ellipse cx="-3" cy=".6" rx="6" ry="1.6" fill="#b4b8c2"/>';
const SWIM = '<ellipse cy="-2.6" rx="12" ry="2.4" class="rip"/>';
const BIRDS = new Set(['bird', 'owl', 'crow', 'eagle']);
// A soft cloud of leaves behind a branch: overlapping circles drawn as one shape, with a lighter top.
function cloud(cx, cy, rx, ry) {
  const pts = [[0, 0, 1], [-.55, .1, .72], [.55, .1, .72], [-.3, -.42, .66], [.3, -.42, .66], [-.78, -.12, .5], [.78, -.12, .5], [0, .38, .6]];
  const r0 = Math.min(rx, ry) * .78;
  const c = (a, b, k) => '<circle cx="' + f1(cx + a * rx) + '" cy="' + f1(cy + b * ry) + '" r="' + f1(r0 * k) + '"/>';
  return '<g class="cn">' + pts.map(([a, b, k]) => c(a, b, k)).join('') + '</g><g class="cl">' + c(-.22, -.38, .5) + c(.28, -.3, .38) + '</g>';
}

// The batch's thank-you vase: a glazed vase on a little wooden stand on the grass, with one flower for every thanks
// someone gave on the open batch page (up to 28 drawn). Its feet are at 0,0.
function vase(n) {
  const k = Math.min(28, n);
  let stems = '', heads = '', leaves = '';
  for (let i = 0; i < k; i++) {
    const a = (((i * .618034) % 1) * 2 - 1) * 1.15, R = 16 + ((i * .37) % 1) * 20 + (i < 3 ? 4 : 0);
    const tx = Math.sin(a) * R, ty = -52 - Math.cos(a) * R * .95;
    stems += 'M0 -50Q' + f1(tx * .35) + ' ' + f1(-56 - R * .3) + ' ' + f1(tx) + ' ' + f1(ty);
    if (i % 4 === 1) leaves += '<path d="M' + f1(tx * .5) + ' ' + f1((ty - 52) / 2) + 'q' + (tx > 0 ? '6' : '-6') + '-5 ' + (tx > 0 ? '9' : '-9') + '-1q' + (tx > 0 ? '-4' : '4') + ' 4 ' + (tx > 0 ? '-9' : '9') + ' 1Z" fill="#5ea63b"/>';
    heads += flower(i, tx, ty);
  }
  return '<g class="vase">' +
    '<ellipse cy="1" rx="30" ry="4" class="sh"/>' +
    '<rect x="-23" y="-15" width="4.5" height="15" rx="1.5" class="vl"/><rect x="18.5" y="-15" width="4.5" height="15" rx="1.5" class="vl"/>' +
    '<rect x="-28" y="-20" width="56" height="6" rx="2.5" class="vp"/><path d="M-26 -18.5H26" class="vg"/>' +
    (k ? '<path d="' + stems + '" fill="none" stroke="#4f8a3a" stroke-width="1.3" stroke-linecap="round"/>' + leaves : '') +
    '<path d="M-8 -20C-17 -26 -17 -40 -7 -45L-5 -50H5L7 -45C17 -40 17 -26 8 -20Z" class="vb"/>' +
    '<path d="M-10 -38C-11 -32 -9 -26 -6 -23" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".45"/>' +
    '<path d="M-12.6 -33Q0 -29 12.6 -33" fill="none" class="vband"/>' +
    '<ellipse cy="-50" rx="6" ry="1.8" class="vr"/>' + heads + '</g>';
}
// A small flower on a stem by the lake.
function shoreFlower(k, x, y) {
  return '<g transform="translate(' + f1(x) + ' ' + f1(y) + ') scale(.62)"><path d="M0 0Q-1-7 0-12M0-4q-6-2-8-7q6 0 8 5" fill="none" stroke="#4f8a3a" stroke-width="1.8" stroke-linecap="round"/><path d="M0-6q5-3 9-1q-4 3-9 3" fill="#5ea63b"/>' + flower(k, 0, -15) + '</g>';
}
const LOTUS = '<path d="M0 0C-7 0-9-3-8-5C-5-4-3-3 0-1C3-3 5-4 8-5C9-3 7 0 0 0Z" fill="#f48fb1"/><path d="M0-1C-4-3-4-8 0-11C4-8 4-3 0-1Z" fill="#ffc1d6"/><path d="M-1-2C-6-4-6-8-4-9C-2-7-1-5-1-2ZM1-2C6-4 6-8 4-9C2-7 1-5 1-2Z" fill="#fbb0c9"/><circle cy="-4" r="1.2" fill="#ffd23f"/>';

export function makeTree({ esc, wA, C }) {
  const EMPTY_TREE = () => '<div class="empty"><svg viewBox="0 0 120 90" aria-hidden="true"><ellipse cx="60" cy="82" rx="46" ry="5" fill="var(--line)"/><path d="M60 82V48" stroke="#7a5232" stroke-width="5" stroke-linecap="round"/><path d="M60 52C46 50 36 40 36 26C50 26 60 36 60 52Z" fill="#84bf4f"/><path d="M60 46C72 44 84 34 84 18C70 18 60 30 60 46Z" fill="#5ea63b"/></svg><b>الشجرة لسه بتبدأ</b><p class="sm mute">أول ما ' + C().reps + ' يسجلوا، هيطلع ورقهم هنا.</p></div>';
  return function treeSvg(leaves, mode, me, thanks) {
    if (!leaves.length) return EMPTY_TREE();
    const H = 520, X = 200, names = true;
    // Branch k for helpers' group k: alternate right and left up the trunk.
    const BR = [[1, 430], [-1, 350], [1, 270], [-1, 190], [1, 120]];
    const q = (p0, c, p1, t) => [(1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0], (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]];
    const qd = (p0, c, p1, t) => { const dx = 2 * (1 - t) * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0]), dy = 2 * (1 - t) * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1]), m = Math.hypot(dx, dy); return [dx / m, dy / m]; };
    const rot = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    // A branch as a filled shape that is thick where it leaves the trunk and thin at the tip.
    const limb = (p0, c, p1, w0, w1) => {
      const L = [], R = [], hi = [];
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, P = q(p0, c, p1, t), T = qd(p0, c, p1, t), N = [-T[1], T[0]], w = (w0 + (w1 - w0) * Math.pow(t, .8)) / 2;
        L.push(f1(P[0] + N[0] * w) + ' ' + f1(P[1] + N[1] * w)); R.unshift(f1(P[0] - N[0] * w) + ' ' + f1(P[1] - N[1] * w));
        const up = N[1] < 0 ? 1 : -1; if (t > .05 && t < .9) hi.push(f1(P[0] + N[0] * w * .45 * up) + ' ' + f1(P[1] + N[1] * w * .45 * up));
      }
      const e = q(p0, c, p1, 1);
      return '<path d="M' + L.join('L') + 'Q' + f1(e[0] + qd(p0, c, p1, 1)[0] * w1) + ' ' + f1(e[1] + qd(p0, c, p1, 1)[1] * w1) + ' ' + R[0] + 'L' + R.slice(1).join('L') + 'Z" class="br"/>' +
        '<path d="M' + hi.join('L') + '" class="bh"/>';
    };
    const SL = [[1, 0], [.62, -1], [.8, 1], [.3, -1], [.48, 1], [.14, 1]];
    let canopy = '', br = '', tw = '', lv = '', lab = '', perch = '';
    const boxes = [];
    // Where each pet lives: birds on branches, the first owl in a hollow of the trunk, the first eagle on the treetop,
    // cats scratching the trunk, ducks swimming and turtles at the lake, and the rest on the grass.
    const spot = {}, cnt = {};
    leaves.forEach(r => {
      if (!P_ART[r.p]) return;
      const k = r.p, n = cnt[k] = (cnt[k] || 0) + 1;
      spot[r.id] = k === 'owl' && n === 1 ? 'hollow' : k === 'eagle' && n === 1 ? 'top' : BIRDS.has(k) ? 'perch' : 'ground';
    });
    BR.forEach(([sd, y], i) => {
      const t = i + 1, mine = leaves.filter(x => x.t === t), len = 92 + Math.min(6, mine.length) * 5;
      const p0 = [X - sd * 2, y + 4], p1 = [X + sd * len, y - 48], c = [X + sd * len * .55, y + 6];
      if (mine.length) { const m = q(p0, c, p1, .66); canopy += cloud(m[0], m[1] - 12, 58 + mine.length * 6, 36 + mine.length * 5); }
      const w0 = 13 + Math.min(5, mine.length), used = [];
      br += limb(p0, c, p1, w0, 2.6);
      if (mode === 'admin') { const a = q(p0, c, p1, .2); br += '<text x="' + f1(a[0]) + '" y="' + f1(a[1] - 13) + '" class="tl">' + t + ' و' + (t + 5) + '</text>'; }
      mine.forEach((r, j) => {
        const [st, side] = j < 6 ? SL[j] : [.2 + ((j * .37) % .7), j % 2 ? -1 : 1];
        const P = q(p0, c, p1, st), T = qd(p0, c, p1, st);
        let d = T;
        { const w = side ? .9 : .3, a = rot(T, w), b = rot(T, -w); d = (side <= 0) === (a[1] < b[1]) ? a : b; }
        const lev = r.l || 0, sc = .5 + .1 * lev, tl = 14 + 3 * lev, isMe = !!me && r.id === me;
        const B = [P[0] + d[0] * tl, P[1] + d[1] * tl], M = [P[0] + d[0] * tl * .5 + T[0] * 2, P[1] + d[1] * tl * .5 + T[1] * 2];
        // A bird the leader picked perches on the top of their branch, just past their own twig.
        if (spot[r.id] === 'perch') {
          let sb = Math.min(.95, st + .13);
          for (let k = 0; k < 6 && used.some(u => Math.abs(u - sb) < .15); k++) sb = sb + .15 > .97 ? Math.max(.1, sb - .45) : sb + .15;
          used.push(sb);
          const Q = q(p0, c, p1, sb), Tq = qd(p0, c, p1, sb), wq = (w0 + (2.6 - w0) * Math.pow(sb, .8)) / 2;
          let N = [-Tq[1], Tq[0]]; if (N[1] > 0) N = [-N[0], -N[1]];
          const F = [Q[0] + N[0] * (wq - 1), Q[1] + N[1] * (wq - 1)];
          perch += '<g class="pet perch' + (isMe ? ' me' : '') + '" transform="translate(' + f1(F[0]) + ' ' + f1(F[1]) + ') scale(' + (sd > 0 ? '-.85 .85' : '.85 .85') + ')" role="img" aria-label="' + esc(PETS[r.p] + (names && r.name ? ' ' + r.name : '')) + '">' + P_ART[r.p] + '</g>';
        }
        tw += '<path d="M' + f1(P[0]) + ' ' + f1(P[1]) + 'Q' + f1(M[0]) + ' ' + f1(M[1]) + ' ' + f1(B[0]) + ' ' + f1(B[1]) + '" class="tw"/>';
        const deg = Math.atan2(d[0], -d[1]) * 180 / Math.PI, L = 38 * sc, tip = [B[0] + d[0] * L, B[1] + d[1] * L];
        const n = Math.min(6, r.f || 0), pp = [-d[1], d[0]];
        let fl = '';
        for (let k = 0; k < n; k++) { const o = (k - (n - 1) / 2) * 8.5, back = Math.abs(o) * .35; fl += flower(k, tip[0] + pp[0] * o - d[0] * back, tip[1] + pp[1] * o - d[1] * back); }
        if ((r.f || 0) > 6) fl += '<text x="' + f1(tip[0] + d[0] * 9) + '" y="' + f1(tip[1] + d[1] * 9 + 4) + '" class="fn">+' + (r.f - 6) + '</text>';
        const act = mode === 'admin' || isMe;
        lv += '<g class="leaf' + (isMe ? ' me' : '') + '"' + (act ? ' data-act="leaf" data-r="' + r.id + '" role="button" tabindex="0" aria-label="ورقة ' + esc(r.name || '') + '"' : '') + '>' +
          '<g transform="translate(' + f1(B[0]) + ' ' + f1(B[1]) + ') rotate(' + f1(deg) + ') scale(' + sc.toFixed(2) + ')">' +
          '<path class="lo" d="' + LEAF + '" fill="' + GREENS[lev] + '" stroke="' + (isMe ? '#ff6a3d' : '#2b7024') + '" stroke-width="' + (isMe ? 3 : 1) + '" vector-effect="non-scaling-stroke"/>' +
          '<path d="' + LEAF_LIGHT + '" fill="#fff" opacity="' + (lev > 3 ? .16 : .26) + '"/><path d="' + VEINS + '" class="vn" vector-effect="non-scaling-stroke"/></g>' + fl + '</g>';
        if (names || isMe) {
          const txt = isMe && mode === 'rep' ? 'إنت' : (r.name || ''), w = txt.length * 7.4 + 6;
          let gap = L + (n ? 13 : 9) + ((r.f || 0) > 6 ? 10 : 0), x, yy;
          // Push a name a little further out while it would sit on another name.
          for (let k = 0; k < 5; k++) { x = B[0] + d[0] * gap; yy = B[1] + d[1] * gap; if (!boxes.some(b => Math.abs(b[0] - x) < (b[2] + w) / 2 && Math.abs(b[1] - yy) < 15)) break; gap += 11; }
          boxes.push([x, yy, w]);
          lab += '<text x="' + f1(x) + '" y="' + f1(yy + 4) + '" class="nm' + (isMe ? ' me' : '') + '">' + esc(txt) + '</text>';
        }
      });
    });
    // The ground under the tree: a grassy hill, a small lake with reeds and a lily pad, and the pets in their places.
    const G = H, SH = 158;
    let rnd = 7; const rr = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
    let blades = '', blades2 = '', dots = '';
    for (let x = 4; x < 398; x += 5 + rr() * 5) { const y = G - 6 + 10 * Math.pow((x - 200) / 200, 2), h = 5 + rr() * 7; (rr() < .5 ? (blades += 'M' + f1(x) + ' ' + f1(y + 3) + 'q' + f1(1 + rr() * 2) + ' -' + f1(h * .6) + ' ' + f1(rr() * 3 - .5) + ' -' + f1(h)) : (blades2 += 'M' + f1(x) + ' ' + f1(y + 3) + 'q' + f1(-1 - rr() * 2) + ' -' + f1(h * .6) + ' ' + f1(-rr() * 3 + .5) + ' -' + f1(h))); }
    for (let i = 0; i < 26; i++) { const x = 8 + rr() * 384, y = G + 14 + rr() * (SH - 20); if (Math.pow((x - 296) / 92, 2) + Math.pow((y - G - 66) / 34, 2) < 1) continue; const h = 4 + rr() * 4; blades2 += 'M' + f1(x) + ' ' + f1(y) + 'l1.2-' + f1(h) + ' 1 ' + f1(h) + 'M' + f1(x + 3) + ' ' + f1(y) + 'l.8-' + f1(h * .7) + ' .9 ' + f1(h * .7); }
    for (let i = 0; i < 14; i++) { const x = 10 + rr() * 380, y = G + 16 + rr() * (SH - 26); if (Math.pow((x - 296) / 96, 2) + Math.pow((y - G - 66) / 38, 2) < 1) continue; dots += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="1.6" fill="' + ['#fff', '#ffd23f', '#ff9ec0', '#c9a4ff'][i % 4] + '"/>'; }
    const LX = 296, LY = G + 66;
    let ground = '<path d="M0 ' + (G + 6) + 'C80 ' + (G - 12) + ' 150 ' + (G - 10) + ' 200 ' + (G - 10) + 'C270 ' + (G - 10) + ' 330 ' + (G - 12) + ' 400 ' + (G + 4) + 'V' + (G + SH) + 'H0Z" fill="url(#lwn)"/>' +
      '<path d="' + blades + '" class="gt"/><path d="' + blades2 + '" class="gt2"/>' + dots +
      '<ellipse cx="' + LX + '" cy="' + LY + '" rx="90" ry="32" class="shore"/><ellipse cx="' + LX + '" cy="' + LY + '" rx="84" ry="28" fill="url(#wtr)"/>' +
      '<ellipse cx="' + (LX - 30) + '" cy="' + (LY - 12) + '" rx="26" ry="4" class="wh"/><path d="M' + (LX + 20) + ' ' + (LY + 14) + 'q8-3 16 0M' + (LX - 50) + ' ' + (LY + 8) + 'q7-3 14 0M' + (LX + 40) + ' ' + (LY - 6) + 'q6-2.4 12 0" class="rip"/>' +
      [[LX + 42, LY + 16, 1], [LX - 18, LY + 18, 0], [LX + 64, LY - 10, 1]].map(([x, y, fl], i) => '<g transform="translate(' + x + ' ' + y + ')' + (i === 1 ? ' scale(-.8 .8)' : '') + '"><path d="M0 0L9-3A9.5 4.2 0 1 1 9 2Z" fill="#4f9a3a"/><path d="M-6 0A9.5 4.2 0 0 1 4-3" fill="none" stroke="#7cc35a" stroke-width=".8"/>' + (fl ? '<g transform="translate(-1 -1)">' + LOTUS + '</g>' : '') + '</g>').join('') +
      // Little flowers all round the shore, in the gaps between the reeds.
      [222, 290, 320, 20, 40, 62, 118, 140, 162].map((deg, i) => { const a = deg * Math.PI / 180, x = Math.min(392, LX + 99 * Math.cos(a)), y = LY + 37 * Math.sin(a) + 3; return shoreFlower(i * 3 + 1, x, y); }).join('') +
      ['M' + (LX - 86) + ' ' + (LY + 6), 'M' + (LX + 82) + ' ' + (LY - 4)].map((m, i) => '<path d="' + m + 'q-1-14 1-24m4 24q1-11-1-19m-8 19q-2-9 0-15" class="reed"/>' + '<rect x="' + ((i ? LX + 82 : LX - 86) - .8) + '" y="' + ((i ? LY - 4 : LY + 6) - 26) + '" width="3.4" height="8" rx="1.7" fill="#7a5232"/>').join('');
    const slots = {
      duck: [[LX - 44, LY - 4], [LX + 48, LY - 6], [LX + 2, LY + 14]],
      turtle: [[LX + 2, LY - 12, 'rock'], [LX - 70, LY + 46], [LX + 80, LY + 46]],
      cat: [[166, G + 2, 'scratch'], [234, G + 2, 'scratchR']],
      dog: [[64, G + 62], [20, G + 100]],
      rabbit: [[108, G + 100], [64, G + 138]],
      hamster: [[124, G + 24], [268, G + 22]],
      any: [[20, G + 24], [316, G + 22], [64, G + 24], [360, G + 24], [108, G + 62], [152, G + 62], [20, G + 62], [300, G + 138], [64, G + 100], [152, G + 100], [256, G + 138], [20, G + 138], [344, G + 138], [108, G + 138], [152, G + 138], [196, G + 138]],
    };
    const VX = 108, VY = G + 112;
    const placed = [[VX, VY], [VX, VY - 34], [VX, VY - 64], [VX - 30, VY], [VX + 30, VY], [VX - 30, VY - 50], [VX + 30, VY - 50]], free = ([x, y]) => !placed.some(([a, b]) => Math.abs(a - x) < 40 && Math.abs(b - y) < 30);
    let pets = '';
    const label = (x, y, r, isMe) => { const who = isMe && mode === 'rep' ? 'إنت' : names ? (r.name || '') : ''; return who ? '<text x="' + f1(x) + '" y="' + f1(y) + '" class="pn' + (isMe ? ' me' : '') + '">' + esc(who) + '</text>' : ''; };
    const aria = r => ' role="img" aria-label="' + esc(PETS[r.p] + (names && r.name ? ' ' + r.name : '')) + '"';
    let hollow = '', top = '';
    leaves.forEach((r, i) => {
      const isMe = !!me && r.id === me, k = r.p, cls = 'pet' + (isMe ? ' me' : '');
      if (spot[r.id] === 'hollow') {
        hollow = '<ellipse cx="200" cy="300" rx="8" ry="10" class="hol"/><g class="' + cls + '" transform="translate(200 307) scale(.72)"' + aria(r) + '>' + P_ART.owl + '</g><path d="M191.6 304Q200 311 208.4 304" class="lip"/>' + label(200, 322, r, isMe);
        return;
      }
      if (spot[r.id] === 'top') { top = '<g class="' + cls + '" transform="translate(200 90)"' + aria(r) + '>' + P_ART.eagle + '</g>' + label(200, 62, r, isMe); return; }
      if (spot[r.id] !== 'ground') return;
      const sl = (slots[k] || []).find(free) || slots.any.find(free) || [20 + (i * 37) % 360, G + 26 + (i * 31) % 98];
      placed.push(sl);
      const [x, y, how] = sl, flip = how === 'scratchR' || (!how && i % 2);
      let art = P_ART[k], under = '<ellipse cy="1" rx="9" ry="2" class="sh"/>';
      if (how === 'scratch' || how === 'scratchR') art = CAT_SCRATCH;
      else if (k === 'duck' && slots.duck.includes(sl)) { art = '<g clip-path="url(#wl)">' + art + '</g>' + SWIM; under = ''; }
      else if (how === 'rock') under = ROCK;
      else if (k === 'dog') art += BALL;
      else if (k === 'rabbit') art += TALLGRASS;
      else if (k === 'hamster') art += SEED;
      pets += '<g class="' + cls + '" transform="translate(' + f1(x) + ' ' + f1(y) + ')' + (flip ? ' scale(-1 1)' : '') + '"' + aria(r) + '>' + under + art + '</g>' + label(x, y + 13, r, isMe);
    });
    const cr = 30 + Math.min(30, leaves.length * 2), crown = cloud(X, 96, cr * 1.1, cr);
    const trunk = '<path d="M164 ' + (H - 8) + 'C180 ' + (H - 22) + ' 186 450 188 380C190 300 193 200 196 98Q200 82 204 98C207 200 210 300 212 380C214 450 220 ' + (H - 22) + ' 236 ' + (H - 8) + 'Z" class="tr"/>' +
      '<path d="M172 ' + (H - 9) + 'C164 ' + (H - 9) + ' 154 ' + (H - 5) + ' 146 ' + (H - 1) + 'C158 ' + (H - 2) + ' 170 ' + (H - 3) + ' 180 ' + (H - 12) + 'ZM228 ' + (H - 9) + 'C236 ' + (H - 9) + ' 246 ' + (H - 5) + ' 256 ' + (H - 1) + 'C243 ' + (H - 2) + ' 230 ' + (H - 3) + ' 220 ' + (H - 12) + 'Z" class="rt"/>' +
      '<path d="M196 ' + (H - 30) + 'C194 440 197 400 196 350M204 450C206 410 203 370 205 320M197 300C199 260 197 220 198 170M203 240C204 200 202 160 202 120M192 ' + (H - 20) + 'C189 470 191 450 190 420" class="bk"/>' +
      '<ellipse cx="203" cy="340" rx="2.6" ry="4.6" class="kn"/>';
    const tn = Math.max(0, +thanks || 0);
    const vaseSvg = '<g transform="translate(' + VX + ' ' + VY + ')" role="img" aria-label="مزهرية شكر الدفعة: ' + tn + ' وردة">' + vase(tn) +
      '<text y="15" class="vt">' + (tn === 1 ? 'وردة شكر من الدفعة' : tn === 2 ? 'وردتين شكر من الدفعة' : tn ? tn + ' ' + (tn <= 10 ? 'ورود' : 'وردة') + ' شكر من الدفعة' : 'مزهرية شكر الدفعة') + '</text></g>';
    return '<svg class="tree" viewBox="0 -40 400 ' + (H + 40 + SH) + '" role="img" aria-label="شجرة الدفعة: كل ' + C().ta + ' فرع، وكل ' + C().rep + ' ورقة">' +
      '<defs><clipPath id="wl"><rect x="-20" y="-40" width="40" height="37.4"/></clipPath><radialGradient id="wtr" cx=".45" cy=".4" r=".7"><stop offset="0" class="w1"/><stop offset="1" class="w2"/></radialGradient><linearGradient id="lwn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="l1"/><stop offset="1" class="l2"/></linearGradient><linearGradient id="tbk" x1="0" x2="1"><stop offset="0" stop-color="#5a3820"/><stop offset=".45" stop-color="#8f6240"/><stop offset=".6" stop-color="#9c6d47"/><stop offset="1" stop-color="#61401f"/></linearGradient></defs>' +
      ground + vaseSvg + crown + canopy + br + trunk + hollow + pets + tw + perch + top + lv + lab + '</svg>';
  };
}
