import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const RESPONSES_FILE = path.join(DATA_DIR, 'responses.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const PORT = process.env.PORT || 3001;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'mem2026';

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(RESPONSES_FILE)) {
  fs.writeFileSync(RESPONSES_FILE, JSON.stringify([], null, 2), 'utf-8');
}
if (!fs.existsSync(SETTINGS_FILE)) {
  fs.writeFileSync(
    SETTINGS_FILE,
    JSON.stringify(
      { googleSheetsWebhookUrl: process.env.GOOGLE_SHEETS_WEBHOOK_URL || '' },
      null,
      2
    ),
    'utf-8'
  );
}

const activeTokens = new Map();

function readJson(filePath, fallback) {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJson(filePath, data) {
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function generateRespondentId() {
  const random = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `MEM-${random}`;
}

function formatAnswerValue(val) {
  if (val === null || val === undefined) return '';
  if (Array.isArray(val)) return val.join(', ');
  if (typeof val === 'object') {
    const parts = [];
    if (val.choice) parts.push(val.choice);
    if (Array.isArray(val.choices) && val.choices.length > 0) {
      parts.push(val.choices.join(', '));
    }
    if (val.otherText && val.otherText.trim()) {
      parts.push(`(ระบุ: ${val.otherText.trim()})`);
    }
    if (val.detailText && val.detailText.trim()) {
      parts.push(`(เพิ่มเติม: ${val.detailText.trim()})`);
    }
    return parts.join(' ');
  }
  return String(val);
}

async function pushToGoogleSheets(webhookUrl, record) {
  if (!webhookUrl) return { ok: false, reason: 'No webhook URL' };
  const payload = {
    respondentId: record.respondentId,
    submittedAt: record.submittedAt,
    durationSeconds: record.durationSeconds ?? 0,
    screeningPassed: record.screeningPassed ? 'ผ่านเกณฑ์' : 'ไม่ผ่านเกณฑ์',
  };

  for (let i = 1; i <= 23; i++) {
    const key = `q${i}`;
    payload[key] = formatAnswerValue(record.answers?.[key]);
  }

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      return { ok: false, reason: `HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err.message };
  }
}

function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const expiry = activeTokens.get(token);
  if (!token || !expiry || Date.now() > expiry) {
    if (token) activeTokens.delete(token);
    return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบผู้ดูแล (Unauthorized)' });
  }
  next();
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Public: Submit survey response
app.post('/api/responses', async (req, res) => {
  try {
    const { respondentId, answers, durationSeconds, screeningPassed = true } = req.body || {};
    if (!answers || typeof answers !== 'object') {
      return res.status(400).json({ error: 'ข้อมูลคำตอบไม่ถูกต้อง' });
    }

    const record = {
      id: crypto.randomUUID(),
      respondentId: respondentId || generateRespondentId(),
      submittedAt: new Date().toISOString(),
      durationSeconds: Number(durationSeconds) || 0,
      screeningPassed: Boolean(screeningPassed),
      answers,
      sheetsSynced: false,
    };

    const settings = readJson(SETTINGS_FILE, { googleSheetsWebhookUrl: '' });
    const webhookUrl = settings.googleSheetsWebhookUrl || process.env.GOOGLE_SHEETS_WEBHOOK_URL || '';

    if (webhookUrl) {
      const syncResult = await pushToGoogleSheets(webhookUrl, record);
      record.sheetsSynced = syncResult.ok;
    }

    const responses = readJson(RESPONSES_FILE, []);
    responses.push(record);
    writeJson(RESPONSES_FILE, responses);

    return res.status(201).json({
      success: true,
      respondentId: record.respondentId,
      sheetsSynced: record.sheetsSynced,
    });
  } catch (err) {
    console.error('Error saving response:', err);
    return res.status(500).json({ error: 'ไม่สามารถบันทึกข้อมูลได้' });
  }
});

// Admin: Login
app.post('/api/admin/login', (req, res) => {
  const { password } = req.body || {};
  if (!password || password !== ADMIN_PASSWORD) {
    return res.status(401).json({ error: 'รหัสผ่านไม่ถูกต้อง' });
  }
  const token = crypto.randomBytes(24).toString('hex');
  activeTokens.set(token, Date.now() + 24 * 60 * 60 * 1000);
  return res.json({ token });
});

// Admin: Get all responses and settings
app.get('/api/admin/responses', requireAdmin, (req, res) => {
  const responses = readJson(RESPONSES_FILE, []);
  const settings = readJson(SETTINGS_FILE, { googleSheetsWebhookUrl: '' });
  return res.json({
    responses,
    targetSampleSize: 30,
    settings: {
      googleSheetsWebhookUrl:
        settings.googleSheetsWebhookUrl || process.env.GOOGLE_SHEETS_WEBHOOK_URL || '',
    },
  });
});

// Admin: Delete a response
app.delete('/api/admin/responses/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const responses = readJson(RESPONSES_FILE, []);
  const filtered = responses.filter((r) => r.id !== id);
  if (filtered.length === responses.length) {
    return res.status(404).json({ error: 'ไม่พบข้อมูลที่ต้องการลบ' });
  }
  writeJson(RESPONSES_FILE, filtered);
  return res.json({ success: true });
});

// Admin: Save settings (Google Sheets Webhook URL)
app.post('/api/admin/settings', requireAdmin, (req, res) => {
  const { googleSheetsWebhookUrl } = req.body || {};
  const settings = readJson(SETTINGS_FILE, {});
  settings.googleSheetsWebhookUrl = (googleSheetsWebhookUrl || '').trim();
  writeJson(SETTINGS_FILE, settings);
  return res.json({ success: true, settings });
});

// Admin: Sync unsynced responses to Google Sheets
app.post('/api/admin/sync-sheets', requireAdmin, async (req, res) => {
  const settings = readJson(SETTINGS_FILE, { googleSheetsWebhookUrl: '' });
  const webhookUrl = settings.googleSheetsWebhookUrl || process.env.GOOGLE_SHEETS_WEBHOOK_URL || '';
  if (!webhookUrl) {
    return res.status(400).json({ error: 'ยังไม่ได้ตั้งค่า Google Sheets Webhook URL' });
  }

  const responses = readJson(RESPONSES_FILE, []);
  let syncedCount = 0;
  let failedCount = 0;

  for (const record of responses) {
    if (!record.sheetsSynced) {
      const result = await pushToGoogleSheets(webhookUrl, record);
      if (result.ok) {
        record.sheetsSynced = true;
        syncedCount++;
      } else {
        failedCount++;
      }
    }
  }

  writeJson(RESPONSES_FILE, responses);
  return res.json({ success: true, syncedCount, failedCount });
});

// Serve built frontend in production
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
