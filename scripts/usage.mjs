// طب: print today's Firestore reads and writes per hour (UTC), to see what is using the free daily limit. Reads only.
import { cert } from 'firebase-admin/app';
const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}');
if (!sa.project_id) { console.log('No FIREBASE_SERVICE_ACCOUNT secret.'); process.exit(1); }
const tok = (await cert(sa).getAccessToken()).access_token;
const end = new Date(), start = new Date(end.getTime() - 30 * 3600e3);
for (const m of ['document/read_count', 'document/write_count', 'document/delete_count']) {
  const u = new URL('https://monitoring.googleapis.com/v3/projects/' + sa.project_id + '/timeSeries');
  u.searchParams.set('filter', 'metric.type="firestore.googleapis.com/' + m + '"');
  u.searchParams.set('interval.startTime', start.toISOString());
  u.searchParams.set('interval.endTime', end.toISOString());
  u.searchParams.set('aggregation.alignmentPeriod', '3600s');
  u.searchParams.set('aggregation.perSeriesAligner', 'ALIGN_SUM');
  u.searchParams.set('aggregation.crossSeriesReducer', 'REDUCE_SUM');
  const r = await fetch(u, { headers: { Authorization: 'Bearer ' + tok } });
  const j = await r.json();
  if (!r.ok) { console.log(m + ': ' + r.status + ' ' + (j.error && j.error.message)); continue; }
  const pts = ((j.timeSeries || [])[0] || {}).points || [];
  console.log('== ' + m + ' per hour (UTC), total ' + pts.reduce((a, p) => a + Number(p.value.int64Value || 0), 0));
  pts.slice().reverse().forEach(p => console.log('  ' + p.interval.endTime.slice(5, 16) + '  ' + p.value.int64Value));
}
