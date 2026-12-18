// طب: يحفظ الصوت والصور والـPDF في Google Drive. انسخ الملف ده كله في script.google.com.
const PROJECT = 'teb-mn-awl';
const MAX = 25 * 1024 * 1024;

function doPost(e) {
  try {
    const b = JSON.parse(e.postData.contents);
    const uid = member_(b.token);
    if (!uid) return out_({ ok: false, err: 'auth' });
    const bytes = Utilities.base64Decode(b.data);
    if (bytes.length > MAX) return out_({ ok: false, err: 'big' });
    const type = String(b.type || 'application/octet-stream').slice(0, 100);
    const name = String(b.name || 'file').replace(/[\\/]/g, '_').slice(0, 120);
    const f = folder_().createFile(Utilities.newBlob(bytes, type, name));
    f.setDescription('by ' + uid);
    return out_({ ok: true, id: f.getId() });
  } catch (x) {
    return out_({ ok: false, err: String(x).slice(0, 200) });
  }
}

function doGet(e) {
  const id = String((e.parameter || {}).id || '');
  if (!/^[\w-]{10,100}$/.test(id)) return out_({ ok: false, err: 'id' });
  try {
    const f = DriveApp.getFileById(id);
    if (f.isTrashed() || !inFolder_(f)) return out_({ ok: false, err: 'no' });
    const blob = f.getBlob();
    return out_({ ok: true, type: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) });
  } catch (x) {
    return out_({ ok: false, err: 'no' });
  }
}

// Only people who are members in طب can upload: Firestore itself checks the sign-in token.
function member_(token) {
  if (!token || String(token).split('.').length !== 3) return null;
  let uid;
  try {
    let p = String(token).split('.')[1];
    while (p.length % 4) p += '=';
    uid = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(p)).getDataAsString()).sub;
  } catch (x) { return null; }
  if (!/^[\w-]{6,128}$/.test(uid || '')) return null;
  const r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/members/' + uid,
    { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  return r.getResponseCode() === 200 ? uid : null;
}

function folder_() {
  const pr = PropertiesService.getScriptProperties();
  const id = pr.getProperty('folder');
  if (id) { try { return DriveApp.getFolderById(id); } catch (x) {} }
  const f = DriveApp.createFolder('طب - ملفات');
  pr.setProperty('folder', f.getId());
  return f;
}

// Only files inside the طب folder can be read, never anything else in this Drive.
function inFolder_(f) {
  const fid = folder_().getId(), p = f.getParents();
  while (p.hasNext()) if (p.next().getId() === fid) return true;
  return false;
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Run this once from the editor (Run ▶ setup) so Google asks for permission and makes the folder.
function setup() { Logger.log('Folder: ' + folder_().getUrl()); }
