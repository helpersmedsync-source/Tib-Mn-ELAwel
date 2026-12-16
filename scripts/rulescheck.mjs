// طب: check that the Firestore rules live on Firebase match firestore.rules in this repo. Reads only.
import { initializeApp, cert } from 'firebase-admin/app';
import { getSecurityRules } from 'firebase-admin/security-rules';
import { readFileSync } from 'node:fs';

const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!sa) { console.log('No FIREBASE_SERVICE_ACCOUNT secret.'); process.exit(1); }
const app = initializeApp({ credential: cert(JSON.parse(sa)) });
const norm = s => s.replace(/\r/g, '').split('\n').map(l => l.trimEnd()).filter(l => l.trim()).join('\n');
const want = norm(readFileSync('firestore.rules', 'utf8'));
const rs = await getSecurityRules(app).getFirestoreRuleset();
const live = norm(rs.source.map(f => f.content).join('\n'));
console.log('Live rules published: ' + rs.createTime + ' (UTC)');
if (live === want) { console.log('MATCH: the live rules are the same as firestore.rules.'); process.exit(0); }
console.log('DIFFERENT: the live rules are not the same as firestore.rules.');
const a = new Set(live.split('\n').map(x => x.trim())), b = new Set(want.split('\n').map(x => x.trim()));
console.log('--- In the repo but missing live:'); want.split('\n').filter(x => !a.has(x.trim())).forEach(x => console.log('  + ' + x));
console.log('--- Live but not in the repo:'); live.split('\n').filter(x => !b.has(x.trim())).forEach(x => console.log('  - ' + x));
console.log('Live has ' + live.split('\n').length + ' lines, repo has ' + want.split('\n').length + '.');
