const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const defaults = require('./defaults');

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const CONTENT_FILE = path.join(DATA_DIR, 'content.json');
const LEADS_FILE = path.join(DATA_DIR, 'leads.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');

for (const d of [DATA_DIR, UPLOAD_DIR, BACKUP_DIR]) fs.mkdirSync(d, { recursive: true });

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Fill fields that exist in defaults but are missing in saved content (after updates of the code).
function merge(def, saved) {
  if (Array.isArray(def)) return Array.isArray(saved) ? saved : def;
  if (isObj(def)) {
    const out = {};
    const src = isObj(saved) ? saved : {};
    for (const k of Object.keys(def)) out[k] = merge(def[k], src[k]);
    for (const k of Object.keys(src)) if (!(k in out)) out[k] = src[k];
    return out;
  }
  return saved === undefined || saved === null ? def : saved;
}

function readJSON(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeJSON(file, data) {
  const tmp = file + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

// Every save from /admin leaves a backup. With no backup the stored file is just a copy of
// older defaults, so let the current defaults replace it (code updates then show up).
const untouched = !fs.readdirSync(BACKUP_DIR).some((f) => f.startsWith('content-'));
const stored = readJSON(CONTENT_FILE, {});
const key = stored.integrations?.indexNowKey;
let content = merge(JSON.parse(JSON.stringify(defaults)), untouched ? {} : stored);
if (untouched && key) content.integrations.indexNowKey = key;
if (!content.meta) content.meta = { updatedAt: new Date().toISOString() };
if (!content.integrations.indexNowKey) content.integrations.indexNowKey = crypto.randomBytes(16).toString('hex');
if (untouched || !fs.existsSync(CONTENT_FILE)) writeJSON(CONTENT_FILE, content);

function getContent() { return content; }

function saveContent(next) {
  // keep a rolling backup of the previous version (last 20)
  try {
    if (fs.existsSync(CONTENT_FILE)) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      fs.copyFileSync(CONTENT_FILE, path.join(BACKUP_DIR, `content-${stamp}.json`));
      const files = fs.readdirSync(BACKUP_DIR).filter((f) => f.startsWith('content-')).sort();
      while (files.length > 20) fs.unlinkSync(path.join(BACKUP_DIR, files.shift()));
    }
  } catch (e) { console.error('backup failed', e.message); }
  content = merge(defaults, next);
  content.meta = { ...(content.meta || {}), updatedAt: new Date().toISOString() };
  writeJSON(CONTENT_FILE, content);
  return content;
}

function resetContent() { return saveContent(JSON.parse(JSON.stringify(defaults))); }

// One-time swap of the example illustrations for the first real job photos (uploaded in /admin).
// Only example items are replaced; anything the owner added or changed stays. saveContent keeps a backup.
function useRealBathPhotos() {
  const after = 'mx24tb93-f29694.webp', before = 'mx24tclk-65dd1a.webp';
  if (content.meta.realBathPhotos || ![after, before].every((f) => fs.existsSync(path.join(UPLOAD_DIR, f)))) return;
  const next = JSON.parse(JSON.stringify(content));
  const bath = { es: 'Baño bajo escalera', en: 'Under-stairs bathroom', ru: 'Ванная под лестницей' };
  next.gallery.items = [
    { imageBefore: '/uploads/' + before, image: '/uploads/' + after, pair: true, tall: true, caption: bath, alt: bath },
    ...next.gallery.items.filter((g) => !/^\/img\//.test(g.image || ''))
  ];
  if (next.gallery.text.es === defaults.gallery.text.es) {
    next.gallery.text = {
      es: 'Fotos reales de obra. Deslice para comparar el antes y el después.',
      en: 'Real job photos. Slide to compare before and after.',
      ru: 'Реальные фото с объекта. Двигайте ползунок, чтобы сравнить до и после.'
    };
  }
  if (next.hero.image === '/img/hero.svg') {
    next.hero.image = '/uploads/' + after;
    next.hero.alt = { es: 'Baño reformado', en: 'Renovated bathroom', ru: 'Ванная после ремонта' };
  }
  next.meta.realBathPhotos = true;
  saveContent(next);
}
useRealBathPhotos();

function listBackups() {
  return fs.readdirSync(BACKUP_DIR).filter((f) => f.startsWith('content-')).sort().reverse();
}
function restoreBackup(name) {
  if (!/^content-[\w-]+\.json$/.test(name)) throw new Error('bad name');
  return saveContent(readJSON(path.join(BACKUP_DIR, name), {}));
}

// ---- leads ----
function getLeads() { return readJSON(LEADS_FILE, []); }
function addLead(lead) {
  const leads = getLeads();
  const item = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), status: 'new', ...lead };
  leads.unshift(item);
  writeJSON(LEADS_FILE, leads.slice(0, 5000));
  return item;
}
function updateLead(id, patch) {
  const leads = getLeads();
  const l = leads.find((x) => x.id === id);
  if (l) Object.assign(l, patch);
  writeJSON(LEADS_FILE, leads);
  return l;
}
function deleteLead(id) { writeJSON(LEADS_FILE, getLeads().filter((x) => x.id !== id)); }

module.exports = {
  DATA_DIR, UPLOAD_DIR, getContent, saveContent, resetContent, listBackups, restoreBackup,
  getLeads, addLead, updateLead, deleteLead, defaults
};
