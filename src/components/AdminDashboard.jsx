import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Lock,
  LogOut,
  RefreshCw,
  Search,
  Settings,
  Table,
  Trash2,
  Users,
  Clock,
  X,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import * as XLSX from 'xlsx';
import { QUESTIONS, RESEARCH_META } from '../data/questionnaire';
import {
  adminDeleteEntry,
  adminLoginAndFetch,
  formatAnswerValue,
  getConfiguredWebhookUrl,
  isEnvWebhookConfigured,
  saveLocalWebhookUrl,
} from '../utils/sheetsClient';

const SESSION_AUTH_KEY = 'between_us_admin_session';

function buildExportRows(responses) {
  return responses.map((r) => {
    const row = {
      รหัสผู้ตอบ: r.respondentId,
      วันเวลาที่ส่ง: new Date(r.submittedAt).toLocaleString('th-TH'),
      'เวลาที่ใช้ (วินาที)': r.durationSeconds ?? 0,
      สถานะคัดกรอง: r.screeningPassed ? 'ผ่านเกณฑ์' : 'ไม่ผ่านเกณฑ์',
    };
    for (const q of QUESTIONS) {
      row[`ข้อ ${q.number}. ${q.text}`] = formatAnswerValue(r.answers?.[q.id]);
    }
    return row;
  });
}

export function AdminDashboard({ onBackToSurvey }) {
  const envConfigured = isEnvWebhookConfigured();
  const [session, setSession] = useState(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_AUTH_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [password, setPassword] = useState('');
  const [customUrlInput, setCustomUrlInput] = useState(() => getConfiguredWebhookUrl());
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [responses, setResponses] = useState([]);
  const [targetSampleSize, setTargetSampleSize] = useState(30);
  const [webhookUrl, setWebhookUrl] = useState(() => getConfiguredWebhookUrl());
  const [loadingData, setLoadingData] = useState(false);
  const [activeTab, setActiveTab] = useState('overview'); // overview | responses | settings
  const [selectedChartQ, setSelectedChartQ] = useState('q4');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewingRecord, setViewingRecord] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  const refreshData = useCallback(async (activeSession) => {
    if (!activeSession) return;
    setLoadingData(true);
    try {
      const result = await adminLoginAndFetch(activeSession.password);
      setResponses(result.responses || []);
      setTargetSampleSize(result.targetSampleSize || 30);
      setWebhookUrl(result.webhookUrl || getConfiguredWebhookUrl());
    } catch (err) {
      setStatusMessage(err.message || 'ไม่สามารถโหลดข้อมูลได้');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (session?.password) {
      refreshData(session);
    }
  }, [session, refreshData]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError('');
    try {
      const result = await adminLoginAndFetch(password, customUrlInput);
      const nextSession = {
        mode: result.mode,
        password,
        token: result.token || '',
      };
      sessionStorage.setItem(SESSION_AUTH_KEY, JSON.stringify(nextSession));
      setResponses(result.responses || []);
      setTargetSampleSize(result.targetSampleSize || 30);
      setWebhookUrl(result.webhookUrl || getConfiguredWebhookUrl());
      setSession(nextSession);
      setPassword('');
    } catch (err) {
      setLoginError(err.message || 'เข้าสู่ระบบไม่สำเร็จ');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem(SESSION_AUTH_KEY);
    setSession(null);
    setResponses([]);
  };

  const handleDelete = async (record) => {
    if (!window.confirm(`ต้องการลบข้อมูลผู้ตอบ ${record.respondentId} ใช่หรือไม่?`)) return;
    try {
      await adminDeleteEntry({
        mode: session.mode,
        password: session.password,
        token: session.token,
        record,
      });
      setResponses((prev) => prev.filter((r) => r.id !== record.id));
      if (viewingRecord?.id === record.id) setViewingRecord(null);
    } catch (err) {
      alert(err.message || 'ลบข้อมูลไม่สำเร็จ');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    const trimmed = (webhookUrl || '').trim();
    saveLocalWebhookUrl(trimmed);

    if (session?.mode === 'local' && session?.token) {
      try {
        await fetch('/api/admin/settings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.token}`,
          },
          body: JSON.stringify({ googleSheetsWebhookUrl: trimmed }),
        });
      } catch {
        // Ignore if running static on Netlify
      }
    }

    setStatusMessage(
      envConfigured
        ? 'อัปเดต URL และเชื่อมต่อ Google Sheets เรียบร้อยแล้ว'
        : 'บันทึก URL สำหรับเครื่องนี้แล้ว (สำหรับการขึ้น Netlify ให้ใส่ค่านี้ใน VITE_GOOGLE_SHEETS_WEBHOOK_URL ด้วยเพื่อให้เครื่องผู้ตอบทุกคนส่งเข้าชีตนี้)'
    );
    if (trimmed && session?.password) {
      refreshData(session);
    }
  };

  const handleExportCSV = () => {
    const rows = buildExportRows(responses);
    if (rows.length === 0) return;
    const headers = Object.keys(rows[0]);
    const escapeCell = (val) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };
    const csvContent =
      '\uFEFF' +
      [
        headers.map(escapeCell).join(','),
        ...rows.map((r) => headers.map((h) => escapeCell(r[h])).join(',')),
      ].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `memories-between-us-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    const rows = buildExportRows(responses);
    if (rows.length === 0) return;
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Responses');
    XLSX.writeFile(
      workbook,
      `memories-between-us-${new Date().toISOString().slice(0, 10)}.xlsx`
    );
  };

  const avgDuration = useMemo(() => {
    if (responses.length === 0) return 0;
    const total = responses.reduce((sum, r) => sum + (Number(r.durationSeconds) || 0), 0);
    return Math.round(total / responses.length);
  }, [responses]);

  const chartQuestions = useMemo(
    () => QUESTIONS.filter((q) => q.type !== 'text'),
    []
  );

  const chartData = useMemo(() => {
    const q = QUESTIONS.find((item) => item.id === selectedChartQ);
    if (!q) return [];
    const counts = new Map();
    for (const opt of q.options || []) {
      counts.set(opt, 0);
    }
    if (q.hasOther) counts.set(q.otherLabel, 0);

    for (const r of responses) {
      const ans = r.answers?.[q.id];
      if (!ans) continue;
      if (q.type === 'multiple' && Array.isArray(ans.choices)) {
        for (const c of ans.choices) {
          counts.set(c, (counts.get(c) || 0) + 1);
        }
      } else if (ans.choice) {
        counts.set(ans.choice, (counts.get(ans.choice) || 0) + 1);
      }
    }

    return Array.from(counts.entries()).map(([name, count]) => ({
      name: name.length > 26 ? `${name.slice(0, 26)}…` : name,
      fullName: name,
      count,
    }));
  }, [responses, selectedChartQ]);

  const filteredResponses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...responses].sort(
      (a, b) => new Date(b.submittedAt) - new Date(a.submittedAt)
    );
    if (!q) return sorted;
    return sorted.filter((r) =>
      r.respondentId?.toLowerCase().includes(q)
    );
  }, [responses, searchQuery]);

  // Login Screen
  if (!session) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center p-4 bg-[#EDE4D3]">
        <div className="w-full max-w-sm paper-surface rounded-3xl border border-[#DFD3C3] shadow-lg p-7 space-y-5 relative">
          <div className="text-center space-y-2 relative z-10">
            <div className="w-12 h-12 rounded-2xl bg-[#E6EDF2] text-[#6E8A9E] flex items-center justify-center mx-auto">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="font-serif-thai text-xl font-semibold text-[#4A3B32]">
              ผู้ดูแลระบบวิจัย
            </h1>
            <p className="text-xs text-[#7C6556]">
              {RESEARCH_META.projectTitle} ({RESEARCH_META.projectSubtitle})
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4 relative z-10">
            <div>
              <label className="block text-xs font-medium text-[#6E5849] mb-1.5">
                รหัสผ่านผู้ดูแล (Admin Password)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="กรอกรหัสผ่าน..."
                required
                className="w-full px-4 py-2.5 rounded-xl border border-[#DFD3C3] bg-white text-sm focus:outline-none focus:border-[#6E8A9E]"
              />
            </div>

            {!envConfigured && (
              <div>
                <label className="block text-xs font-medium text-[#6E5849] mb-1.5">
                  Google Apps Script Web App URL (กรณีรันบน Netlify)
                </label>
                <input
                  type="url"
                  value={customUrlInput}
                  onChange={(e) => setCustomUrlInput(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#DFD3C3] bg-white text-xs focus:outline-none focus:border-[#6E8A9E]"
                />
              </div>
            )}

            {loginError && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-3 rounded-xl bg-[#6E5849] hover:bg-[#5A473A] text-[#FAF6F0] text-sm font-medium transition-colors cursor-pointer"
            >
              {loggingIn ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ Admin'}
            </button>
          </form>

          <button
            type="button"
            onClick={onBackToSurvey}
            className="relative z-10 w-full py-2 text-xs text-[#7C6556] hover:text-[#4A3B32] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>กลับไปหน้าแบบสอบถาม</span>
          </button>
        </div>
      </div>
    );
  }

  const targetProgress = Math.min(
    Math.round((responses.length / targetSampleSize) * 100),
    100
  );

  return (
    <div className="min-h-screen bg-[#F3ECE1] text-[#3F3229]">
      {/* Top Navbar */}
      <header className="bg-[#FAF6F0] border-b border-[#DFD3C3] sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToSurvey}
              className="p-2 rounded-xl border border-[#DFD3C3] text-[#6E5849] hover:bg-[#EDE4D3]/60 transition-colors cursor-pointer"
              title="กลับหน้าแบบสอบถาม"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="font-serif-thai font-semibold text-base sm:text-lg text-[#4A3B32]">
                Admin Dashboard — ระหว่างเรา
              </h1>
              <p className="text-[11px] text-[#7C6556] hidden sm:block">
                {session.mode === 'sheets'
                  ? 'โหมด Serverless (อ่านและจัดการข้อมูลตรงจาก Google Sheets)'
                  : 'โหมด Local Dev'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => refreshData(session)}
              className="p-2 rounded-xl border border-[#DFD3C3] text-[#6E5849] hover:bg-[#EDE4D3]/60 transition-colors cursor-pointer"
              title="รีเฟรชข้อมูล"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DFD3C3] text-xs font-medium text-[#6E5849] hover:bg-[#EDE4D3]/60 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">ออกจากระบบ</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Tabs + Export Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-2xl bg-[#EDE4D3] border border-[#DFD3C3] self-start">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-[#FAF6F0] text-[#4A3B32] shadow-xs'
                  : 'text-[#7C6556] hover:text-[#4A3B32]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>ภาพรวม &amp; กราฟ</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('responses')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'responses'
                  ? 'bg-[#FAF6F0] text-[#4A3B32] shadow-xs'
                  : 'text-[#7C6556] hover:text-[#4A3B32]'
              }`}
            >
              <Table className="w-3.5 h-3.5" />
              <span>รายละเอียดคำตอบ ({responses.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-[#FAF6F0] text-[#4A3B32] shadow-xs'
                  : 'text-[#7C6556] hover:text-[#4A3B32]'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>ตั้งค่า Google Sheets</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={responses.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#DFD3C3] text-xs font-medium text-[#4A3B32] hover:bg-[#EDE4D3]/50 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#6E8A9E]" />
              <span>ดาวน์โหลด CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={responses.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#6E5849] text-[#FAF6F0] text-xs font-medium hover:bg-[#5A473A] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>ดาวน์โหลด Excel (.xlsx)</span>
            </button>
          </div>
        </div>

        {statusMessage && (
          <div className="px-4 py-3 rounded-2xl bg-[#E6EDF2] border border-[#6E8A9E]/30 text-xs text-[#3F586A] flex items-center justify-between">
            <span>{statusMessage}</span>
            <button
              type="button"
              onClick={() => setStatusMessage('')}
              className="p-1 hover:bg-white/50 rounded-lg cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-[#FAF6F0] rounded-2xl border border-[#DFD3C3] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#7C6556]">
                จำนวนผู้ตอบแบบสอบถาม
              </span>
              <Users className="w-4 h-4 text-[#6E8A9E]" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-semibold text-[#4A3B32]">
                {responses.length}
              </span>
              <span className="text-xs text-[#7C6556]">
                / เป้าหมาย {targetSampleSize} คน ({targetProgress}%)
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#EDE4D3] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#6E8A9E] rounded-full transition-all"
                style={{ width: `${targetProgress}%` }}
              />
            </div>
          </div>

          <div className="bg-[#FAF6F0] rounded-2xl border border-[#DFD3C3] p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#7C6556]">
                เวลาเฉลี่ยในการตอบ
              </span>
              <Clock className="w-4 h-4 text-[#6E8A9E]" />
            </div>
            <div className="text-2xl font-semibold text-[#4A3B32]">
              {Math.floor(avgDuration / 60)} นาที {avgDuration % 60} วินาที
            </div>
            <p className="text-[11px] text-[#8C7768]">
              คำนวณจากผู้ตอบทั้งหมด {responses.length} คน
            </p>
          </div>

          <div className="bg-[#FAF6F0] rounded-2xl border border-[#DFD3C3] p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#7C6556]">
                การเชื่อมต่อ Google Sheets
              </span>
              <CheckCircle2
                className={`w-4 h-4 ${
                  webhookUrl ? 'text-emerald-600' : 'text-[#B8A392]'
                }`}
              />
            </div>
            <div className="text-sm font-medium text-[#4A3B32]">
              {envConfigured
                ? 'เชื่อมต่อผ่าน Environment Variable แล้ว (พร้อมขึ้น Netlify)'
                : webhookUrl
                  ? 'เชื่อมต่อ Webhook แล้ว (เฉพาะเครื่องนี้)'
                  : 'ยังไม่ได้ตั้งค่า Webhook'}
            </div>
            <p className="text-[11px] text-[#8C7768]">
              ส่งข้อมูลตรงจากเบราว์เซอร์เข้า Google Sheets ทันที
            </p>
          </div>
        </div>

        {/* Overview & Charts */}
        {activeTab === 'overview' && (
          <div className="bg-[#FAF6F0] rounded-2xl border border-[#DFD3C3] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-serif-thai text-base font-semibold text-[#4A3B32]">
                  สถิติคำตอบรายข้อ
                </h2>
                <p className="text-xs text-[#7C6556]">
                  เลือกข้อคำถามเพื่อดูการกระจายตัวของคำตอบ
                </p>
              </div>
              <select
                value={selectedChartQ}
                onChange={(e) => setSelectedChartQ(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-[#DFD3C3] bg-white text-xs text-[#4A3B32] max-w-md focus:outline-none focus:border-[#6E8A9E]"
              >
                {chartQuestions.map((q) => (
                  <option key={q.id} value={q.id}>
                    ข้อ {q.number}. {q.text}
                  </option>
                ))}
              </select>
            </div>

            {responses.length === 0 ? (
              <div className="py-16 text-center text-sm text-[#8C7768]">
                ยังไม่มีข้อมูลคำตอบในระบบ
              </div>
            ) : (
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    layout="vertical"
                    margin={{ top: 8, right: 24, left: 16, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#EDE4D3" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#7C6556' }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={180}
                      tick={{ fontSize: 11, fill: '#4A3B32' }}
                    />
                    <Tooltip
                      formatter={(value) => [`${value} คน`, 'จำนวน']}
                      labelFormatter={(_, payload) =>
                        payload?.[0]?.payload?.fullName || ''
                      }
                      contentStyle={{
                        backgroundColor: '#FAF6F0',
                        borderColor: '#DFD3C3',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" fill="#6E8A9E" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}

        {/* Responses Table */}
        {activeTab === 'responses' && (
          <div className="bg-[#FAF6F0] rounded-2xl border border-[#DFD3C3] overflow-hidden">
            <div className="p-4 border-b border-[#DFD3C3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-serif-thai text-base font-semibold text-[#4A3B32]">
                รายการคำตอบทั้งหมด
              </h2>
              <div className="relative">
                <Search className="w-4 h-4 text-[#8C7768] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ค้นหารหัสผู้ตอบ (เช่น MEM-...)"
                  className="pl-9 pr-3.5 py-2 rounded-xl border border-[#DFD3C3] bg-white text-xs focus:outline-none focus:border-[#6E8A9E] w-full sm:w-64"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#EDE4D3]/60 text-[#6E5849]">
                  <tr>
                    <th className="px-4 py-3 font-medium">รหัสผู้ตอบ</th>
                    <th className="px-4 py-3 font-medium">วันเวลาที่ส่ง</th>
                    <th className="px-4 py-3 font-medium">เพศ / ช่วงอายุ</th>
                    <th className="px-4 py-3 font-medium">ระยะเวลาเลิกกัน</th>
                    <th className="px-4 py-3 font-medium">อ่านแชทเก่า</th>
                    <th className="px-4 py-3 font-medium">สถานะ</th>
                    <th className="px-4 py-3 font-medium text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFD3C3]/70">
                  {filteredResponses.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-[#8C7768]">
                        ไม่พบข้อมูลคำตอบ
                      </td>
                    </tr>
                  ) : (
                    filteredResponses.map((r) => (
                      <tr key={r.id} className="hover:bg-[#EDE4D3]/30">
                        <td className="px-4 py-3 font-mono font-medium text-[#4A3B32]">
                          {r.respondentId}
                        </td>
                        <td className="px-4 py-3 text-[#6E5849]">
                          {new Date(r.submittedAt).toLocaleString('th-TH')}
                        </td>
                        <td className="px-4 py-3 text-[#6E5849]">
                          {[formatAnswerValue(r.answers?.q2), formatAnswerValue(r.answers?.q2_age)]
                            .filter(Boolean)
                            .join(' • ') || '-'}
                        </td>
                        <td className="px-4 py-3 text-[#6E5849]">
                          {formatAnswerValue(r.answers?.q4) || '-'}
                        </td>
                        <td className="px-4 py-3 text-[#6E5849]">
                          {formatAnswerValue(r.answers?.q10) || '-'}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px]">
                            บันทึกแล้ว
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right space-x-1">
                          <button
                            type="button"
                            onClick={() => setViewingRecord(r)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#E6EDF2] text-[#4E6B80] hover:bg-[#d7e3eb] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>ดูรายละเอียด</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(r)}
                            className="inline-flex items-center p-1.5 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                            title="ลบรายการ"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Google Sheets Settings */}
        {activeTab === 'settings' && (
          <div className="bg-[#FAF6F0] rounded-2xl border border-[#DFD3C3] p-6 space-y-6">
            <div>
              <h2 className="font-serif-thai text-base font-semibold text-[#4A3B32]">
                เชื่อมต่อ Google Sheets (โหมด Netlify Serverless 100%)
              </h2>
              <p className="text-xs text-[#7C6556] mt-1">
                ผู้ตอบทุกคนจะส่งคำตอบเข้า Google Sheets โดยตรง และหน้า Admin นี้จะดึงข้อมูลจากชีตเดียวกันมาแสดงกราฟอัตโนมัติ
              </p>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-3 max-w-2xl">
              <label className="block text-xs font-medium text-[#4A3B32]">
                Google Apps Script Web App URL
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DFD3C3] bg-white text-xs focus:outline-none focus:border-[#6E8A9E]"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#6E5849] hover:bg-[#5A473A] text-[#FAF6F0] text-xs font-medium cursor-pointer"
                >
                  บันทึก URL ทดสอบ
                </button>
              </div>
            </form>

            <div className="bg-[#EDE4D3]/50 border border-[#DFD3C3] rounded-2xl p-4 space-y-2 text-xs text-[#5B493E]">
              <p className="font-semibold text-[#4A3B32]">ขั้นตอนนำขึ้น Netlify แบบ 100%:</p>
              <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                <li>สร้างไฟล์ Google Sheets ใหม่ ไปที่ <strong>ส่วนขยาย (Extensions) &gt; Apps Script</strong></li>
                <li>วางโค้ดจากไฟล์ <code className="px-1.5 py-0.5 bg-white rounded">google-apps-script/Code.gs</code> ทับทั้งหมดแล้วกดบันทึก</li>
                <li>กด <strong>Deploy &gt; New deployment &gt; Web app</strong> ตั้งสิทธิ์ Who has access เป็น <strong>ทุกคน (Anyone)</strong></li>
                <li>คัดลอก URL (ลงท้ายด้วย <code className="px-1 py-0.5 bg-white rounded">/exec</code>) ไปใส่ในไฟล์ <code className="px-1 py-0.5 bg-white rounded">.env</code> ที่บรรทัด <code className="px-1 py-0.5 bg-white rounded">VITE_GOOGLE_SHEETS_WEBHOOK_URL=...</code></li>
                <li>รัน <code className="px-1.5 py-0.5 bg-white rounded">npm run build</code> แล้วลากโฟลเดอร์ <code className="px-1.5 py-0.5 bg-white rounded">dist</code> ไปวางบน Netlify Drop (หรือเชื่อม GitHub แล้วตั้ง Environment Variable ชื่อเดียวกันบน Netlify)</li>
              </ol>
            </div>
          </div>
        )}
      </main>

      {/* Detail Modal */}
      {viewingRecord && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FAF6F0] rounded-3xl border border-[#DFD3C3] max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#DFD3C3] flex items-center justify-between">
              <div>
                <h3 className="font-serif-thai font-semibold text-[#4A3B32]">
                  รายละเอียดคำตอบ: {viewingRecord.respondentId}
                </h3>
                <p className="text-[11px] text-[#7C6556]">
                  ส่งเมื่อ {new Date(viewingRecord.submittedAt).toLocaleString('th-TH')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingRecord(null)}
                className="p-2 rounded-xl hover:bg-[#EDE4D3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              {QUESTIONS.map((q) => {
                const ans = formatAnswerValue(viewingRecord.answers?.[q.id]);
                return (
                  <div
                    key={q.id}
                    className="p-3.5 rounded-2xl bg-white/80 border border-[#DFD3C3]/80 space-y-1"
                  >
                    <p className="text-xs font-medium text-[#7C6556]">
                      ข้อ {q.number}. {q.text}
                    </p>
                    <p className="text-sm text-[#3F3229]">
                      {ans || <span className="text-[#B8A392] italic">ไม่ได้ระบุ / ข้าม</span>}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
