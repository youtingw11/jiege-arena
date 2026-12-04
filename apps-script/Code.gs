/**
 * 百萬大歌星 雲端同步（Google Apps Script 網頁應用程式）
 * 把遊戲的資料存成雲端硬碟資料夾裡的 state.json；上一版自動備份成 state.prev.json。
 *
 * 設定：只要改下面兩行（資料夾 ID、密語），其餘不用動。
 */
const FOLDER_ID = 'PUT_YOUR_DRIVE_FOLDER_ID_HERE';  // 雲端硬碟資料夾網址最後那一串
const TOKEN = 'PUT_A_LONG_RANDOM_SECRET_HERE';                                // 密語：頁面上要填一樣的，別外流

const FILE_NAME = 'state.json';
const PREV_NAME = 'state.prev.json';

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function find_(folder, name) {
  const it = folder.getFilesByName(name);
  return it.hasNext() ? it.next() : null;
}
function write_(folder, name, body) {
  const f = find_(folder, name);
  if (f) f.setContent(body); else folder.createFile(name, body, 'application/json');
}

function doGet() {
  return out_({ ok: true, hello: '百萬大歌星 sync' });
}

function doPost(e) {
  try {
    const req = JSON.parse(e.postData.contents);
    if (!req || req.token !== TOKEN) return out_({ ok: false, error: 'token' });
    const folder = DriveApp.getFolderById(FOLDER_ID);
    const cur = find_(folder, FILE_NAME);

    if (req.action === 'get') {
      if (!cur) return out_({ ok: true, empty: true });
      const s = JSON.parse(cur.getBlob().getDataAsString());
      return out_({ ok: true, ts: s.ts || 0, state: s.state || null });
    }

    if (req.action === 'put') {
      if (!req.state || !Array.isArray(req.state.songs)) return out_({ ok: false, error: 'bad state' });
      const lock = LockService.getScriptLock();
      lock.waitLock(15000);
      try {
        if (cur) write_(folder, PREV_NAME, cur.getBlob().getDataAsString());
        const ts = Number(req.ts) || Date.now();
        write_(folder, FILE_NAME, JSON.stringify({ ts: ts, saved: new Date().toISOString(), state: req.state }));
        return out_({ ok: true, ts: ts });
      } finally {
        lock.releaseLock();
      }
    }
    return out_({ ok: false, error: 'action' });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  }
}
