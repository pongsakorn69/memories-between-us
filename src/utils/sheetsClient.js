import { QUESTIONS } from '../data/questionnaire';

const LOCAL_WEBHOOK_STORAGE_KEY = 'between_us_webhook_url';
const DEFAULT_WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbxNKpwXHp11F8nokZVc4373xIxJlH3OcpFwnK22xmSnzzeP8l0NUUAgUQn_P97CDJrJ/exec';

/**
 * Resolve Google Apps Script Web App URL from environment variables, local Admin override, or default deployment URL.
 * Supports both VITE_GOOGLE_SHEETS_WEBHOOK_URL and GOOGLE_SHEETS_WEBHOOK_URL.
 */
export function getConfiguredWebhookUrl() {
  const envUrl =
    (import.meta.env.VITE_GOOGLE_SHEETS_WEBHOOK_URL ||
      import.meta.env.GOOGLE_SHEETS_WEBHOOK_URL ||
      '').trim();
  if (envUrl) return envUrl;
  try {
    const localUrl = (localStorage.getItem(LOCAL_WEBHOOK_STORAGE_KEY) || '').trim();
    if (localUrl) return localUrl;
  } catch {
    // Ignore storage error
  }
  return DEFAULT_WEBHOOK_URL;
}

export function isEnvWebhookConfigured() {
  return Boolean(
    (
      import.meta.env.VITE_GOOGLE_SHEETS_WEBHOOK_URL ||
      import.meta.env.GOOGLE_SHEETS_WEBHOOK_URL ||
      DEFAULT_WEBHOOK_URL ||
      ''
    ).trim()
  );
}

export function saveLocalWebhookUrl(url) {
  try {
    const trimmed = (url || '').trim();
    if (trimmed) {
      localStorage.setItem(LOCAL_WEBHOOK_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(LOCAL_WEBHOOK_STORAGE_KEY);
    }
  } catch {
    // Ignore storage error
  }
}

export function formatAnswerValue(val) {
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

/**
 * Reconstruct structured answers object from spreadsheet cell strings
 * when loading rows that do not have column 28 (answersJson).
 */
function reconstructAnswersFromCells(cells = {}) {
  const answers = {};
  const rawQ2 = (cells.q2 || '').trim();
  if (rawQ2.includes(' / ')) {
    const [genderPart, agePart] = rawQ2.split(' / ').map((s) => s.trim());
    if (genderPart) answers.q2 = { choice: genderPart };
    if (agePart) answers.q2_age = { choice: agePart };
  }

  for (const q of QUESTIONS) {
    if ((q.id === 'q2' || q.id === 'q2_age') && answers[q.id]) continue;
    const raw = (cells[q.id] || '').trim();
    if (!raw) continue;
    if (q.type === 'text') {
      answers[q.id] = raw;
    } else if (q.type === 'multiple') {
      const cleaned = raw.replace(/\s*\(ระบุ:.*\)\s*$/, '').trim();
      const otherMatch = raw.match(/\(ระบุ:\s*(.+)\)\s*$/);
      const choices = cleaned
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      answers[q.id] = {
        choices,
        otherText: otherMatch ? otherMatch[1] : '',
      };
    } else {
      const detailMatch = raw.match(/\(เพิ่มเติม:\s*(.+)\)\s*$/);
      const otherMatch = raw.match(/\(ระบุ:\s*(.+)\)\s*$/);
      const cleanedChoice = raw
        .replace(/\s*\((เพิ่มเติม|ระบุ):.*\)\s*$/, '')
        .trim();
      answers[q.id] = {
        choice: cleanedChoice,
        ...(otherMatch ? { otherText: otherMatch[1] } : {}),
        ...(detailMatch ? { detailText: detailMatch[1] } : {}),
      };
    }
  }
  return answers;
}

/**
 * Send CORS-safe POST request to Google Apps Script Web App.
 * Uses Content-Type: text/plain;charset=utf-8 so browsers skip OPTIONS preflight
 * (which Google Apps Script does not support) while still sending full UTF-8 JSON.
 */
async function postToAppsScript(webhookUrl, payload) {
  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
    redirect: 'follow',
  });

  if (!res.ok) {
    throw new Error(`เชื่อมต่อ Google Sheets ไม่สำเร็จ (HTTP ${res.status})`);
  }

  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Google Apps Script ไม่ได้ตอบกลับเป็น JSON (ตรวจสอบว่าตั้งสิทธิ์เป็น "ทุกคน / Anyone" แล้ว)');
  }
}

/**
 * Check if local Express /api server is reachable (dev mode fallback)
 */
async function tryLocalApi(path, options = {}) {
  try {
    const res = await fetch(path, options);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return null; // Static host (Netlify) returned HTML 404/SPA index
    }
    const data = await res.json();
    return { ok: res.ok, status: res.status, data };
  } catch {
    return null;
  }
}

/**
 * Submit survey response:
 * 1. Directly to Google Sheets Webhook if configured (100% Serverless / Netlify ready!)
 * 2. Falls back to local /api/responses during local dev if Webhook is not yet set.
 */
export async function submitSurveyResponse({
  respondentId,
  answers,
  durationSeconds,
  screeningPassed = true,
}) {
  const webhookUrl = getConfiguredWebhookUrl();

  if (webhookUrl) {
    const payload = {
      action: 'submit',
      respondentId,
      submittedAt: new Date().toISOString(),
      durationSeconds: Number(durationSeconds) || 0,
      screeningPassed: screeningPassed ? 'ผ่านเกณฑ์' : 'ไม่ผ่านเกณฑ์',
      answersJson: JSON.stringify(answers || {}),
    };
    for (let i = 1; i <= 23; i++) {
      const key = `q${i}`;
      payload[key] = formatAnswerValue(answers?.[key]);
    }
    const genderVal = formatAnswerValue(answers?.q2);
    const ageVal = formatAnswerValue(answers?.q2_age);
    payload.q2_gender = genderVal;
    payload.q2_age = ageVal;
    payload.q2 = [genderVal, ageVal].filter(Boolean).join(' / ');

    const data = await postToAppsScript(webhookUrl, payload);
    if (data.status === 'error') {
      throw new Error(data.error || 'บันทึกข้อมูลลง Google Sheets ไม่สำเร็จ');
    }
    return {
      success: true,
      respondentId: data.respondentId || respondentId,
      sheetsSynced: true,
    };
  }

  // Fallback to local Express API during local development before webhook is configured
  const local = await tryLocalApi('/api/responses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      respondentId,
      answers,
      durationSeconds,
      screeningPassed,
    }),
  });

  if (local) {
    if (!local.ok) {
      throw new Error(local.data?.error || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล');
    }
    return local.data;
  }

  throw new Error(
    'ยังไม่ได้ตั้งค่า VITE_GOOGLE_SHEETS_WEBHOOK_URL สำหรับส่งคำตอบเข้า Google Sheets'
  );
}

/**
 * Admin Login & Data Fetching (works on pure Netlify via Google Apps Script OR local Express)
 */
export async function adminLoginAndFetch(password, customWebhookUrl = '') {
  const webhookUrl = (customWebhookUrl || '').trim() || getConfiguredWebhookUrl();

  if (webhookUrl) {
    const data = await postToAppsScript(webhookUrl, {
      action: 'admin_list',
      password,
    });
    if (data.status === 'unauthorized') {
      throw new Error(data.error || 'รหัสผ่านไม่ถูกต้อง');
    }
    if (data.status === 'error') {
      throw new Error(data.error || 'ไม่สามารถดึงข้อมูลจาก Google Sheets ได้');
    }
    if (customWebhookUrl) {
      saveLocalWebhookUrl(customWebhookUrl);
    }
    const normalized = (data.responses || []).map((item) => {
      let parsedAnswers = null;
      if (item.answersJson) {
        try {
          parsedAnswers = JSON.parse(item.answersJson);
        } catch {
          parsedAnswers = null;
        }
      }
      return {
        ...item,
        answers: parsedAnswers || reconstructAnswersFromCells(item.cells),
        sheetsSynced: true,
      };
    });

    return {
      mode: 'sheets',
      webhookUrl,
      responses: normalized,
      targetSampleSize: data.targetSampleSize || 30,
    };
  }

  // Local Express fallback
  const loginRes = await tryLocalApi('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password }),
  });

  if (!loginRes) {
    throw new Error(
      'กรุณาวาง Google Apps Script Web App URL เพื่อเชื่อมต่อข้อมูลจาก Google Sheets บน Netlify'
    );
  }
  if (!loginRes.ok) {
    throw new Error(loginRes.data?.error || 'รหัสผ่านไม่ถูกต้อง');
  }

  const listRes = await tryLocalApi('/api/admin/responses', {
    headers: { Authorization: `Bearer ${loginRes.data.token}` },
  });

  return {
    mode: 'local',
    token: loginRes.data.token,
    webhookUrl: listRes?.data?.settings?.googleSheetsWebhookUrl || '',
    responses: listRes?.data?.responses || [],
    targetSampleSize: listRes?.data?.targetSampleSize || 30,
  };
}

export async function adminDeleteEntry({ mode, password, token, record }) {
  const webhookUrl = getConfiguredWebhookUrl();
  if (mode === 'sheets' && webhookUrl) {
    const data = await postToAppsScript(webhookUrl, {
      action: 'admin_delete',
      password,
      respondentId: record.respondentId,
    });
    if (data.status !== 'success') {
      throw new Error(data.error || 'ลบรายการใน Google Sheets ไม่สำเร็จ');
    }
    return true;
  }

  const res = await tryLocalApi(`/api/admin/responses/${record.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res || !res.ok) {
    throw new Error('ลบข้อมูลไม่สำเร็จ');
  }
  return true;
}
