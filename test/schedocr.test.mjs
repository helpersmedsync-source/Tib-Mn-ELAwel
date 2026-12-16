// Reading the week 1 CVS timetable photo: the words Tesseract gave for it, turned into schedule lines.
import fs from 'fs';
import { fromWords } from '../src/schedocr.js';
import * as L from '../src/logic.js';
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok  ' : '  FAIL ') + m); if (!c) fails++; };
const words = JSON.parse(fs.readFileSync(new URL('./fixtures/week1-words.json', import.meta.url)));
const { lines, unread, start } = fromWords(words, '2026-12-16');
const want = [
  '2026-12-15 08:30 10:30 ANA lec A Buss.111', '2026-12-15 08:30 10:30 Pharma lec B Eng.139', '2026-12-15 10:30 12:30 Pharma lec A Buss.111',
  '2026-12-15 12:30 14:30 BIO lec B Buss.111', '2026-12-15 14:30 16:30 BIO lec A Buss.111', '2026-12-16 08:30 10:00 Physiology lec A Buss.111',
  '2026-12-16 08:30 10:30 BIO lec C ENG.439', '2026-12-16 10:00 11:30 Physiology lec C Buss.111', '2026-12-16 12:30 14:30 Pharma lec C Buss.111',
  '2026-12-16 14:30 16:30 Physiology lec B Buss.111', '2026-12-17 08:30 10:30 ANA lec B Buss.316', '2026-12-17 10:30 12:30 ANA lec C Buss.316'];
ok(start === '2026-12-15', 'week starts on Tuesday 15 December');
ok(JSON.stringify(lines) === JSON.stringify(want), 'all 12 lectures read with day, time, group and room');
ok(!unread.length, 'nothing left unread');
ok(L.parseSchedule(lines.join('\n')).bad.length === 0, 'every line fits the schedule box');
const lab = fromWords([{ text: 'Sunday', bbox: { x0: 10, y0: 100, x1: 120, y1: 130 } }, { text: '8.30-10.30', bbox: { x0: 200, y0: 40, x1: 300, y1: 60 } },
  ...'ANA Lab 3 (Lab.2)'.split(' ').map((t, i) => ({ text: t, bbox: { x0: 200 + i * 80, y0: 100, x1: 270 + i * 80, y1: 130 } }))], '2026-12-16');
ok(lab.lines[0] === '2026-12-20 08:30 10:30 ANA lab 3 Lab.2', 'a lab for a TA group number: ' + lab.lines[0]);
console.log(fails ? 'FAILED' : 'all passed'); process.exit(fails ? 1 : 0);
