import React, { useState } from 'react';
import {
  Download,
  Copy,
  Check,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { ENDING_MESSAGE } from '../data/questionnaire';

/**
 * Thai-friendly line wrapping for HTML5 Canvas using Intl.Segmenter('th')
 * with graceful fallback so Thai paragraphs never overflow or break awkwardly.
 */
function wrapThaiText(ctx, text, maxWidth) {
  if (!text) return [];
  const paragraphs = String(text).split('\n');
  const lines = [];

  let segmenter = null;
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    segmenter = new Intl.Segmenter('th', { granularity: 'word' });
  }

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }

    const tokens = segmenter
      ? Array.from(segmenter.segment(trimmed), (s) => s.segment)
      : trimmed.split(/(\s+)/);

    let currentLine = '';
    for (const token of tokens) {
      const candidate = currentLine + token;
      if (ctx.measureText(candidate).width <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine.trim()) {
          lines.push(currentLine.trim());
        }
        // Handle single very long token cleanly
        if (ctx.measureText(token).width > maxWidth) {
          let chunk = '';
          for (const ch of token) {
            if (ctx.measureText(chunk + ch).width <= maxWidth) {
              chunk += ch;
            } else {
              if (chunk) lines.push(chunk);
              chunk = ch;
            }
          }
          currentLine = chunk;
        } else {
          currentLine = token.trimStart();
        }
      }
    }
    if (currentLine.trim()) {
      lines.push(currentLine.trim());
    }
  }
  return lines;
}

/**
 * Hand-drawn emblem SVG preview for the interactive souvenir card
 */
function ArchetypeEmblem({ emblem, accent = '#6E8A9E', className = 'w-16 h-16' }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="40" r="34" fill={accent} fillOpacity="0.11" />
      <circle
        cx="40"
        cy="40"
        r="29"
        stroke={accent}
        strokeOpacity="0.35"
        strokeWidth="1.2"
        strokeDasharray="3 4"
      />
      {emblem === 'rain_umbrella' && (
        <>
          <path
            d="M22 42 C24 27 56 27 58 42 Z"
            fill="#FAF6F0"
            stroke="#5A473B"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M40 42 V56 C40 60 34 60 34 56" stroke="#5A473B" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="27" y1="21" x2="24" y2="27" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
          <line x1="53" y1="20" x2="50" y2="26" stroke={accent} strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
      {emblem === 'sunrise_window' && (
        <>
          <path
            d="M24 54 V38 A16 16 0 0 1 56 38 V54 Z"
            fill="#FAF6F0"
            stroke="#5A473B"
            strokeWidth="1.8"
          />
          <circle cx="40" cy="40" r="7" fill={accent} fillOpacity="0.35" />
          <line x1="40" y1="22" x2="40" y2="54" stroke="#5A473B" strokeWidth="1.3" />
          <line x1="24" y1="40" x2="56" y2="40" stroke="#5A473B" strokeWidth="1.3" />
        </>
      )}
      {emblem === 'sealed_letter' && (
        <>
          <rect x="20" y="27" width="40" height="26" rx="4" fill="#FAF6F0" stroke="#5A473B" strokeWidth="1.8" />
          <path d="M21 29 L40 43 L59 29" stroke="#5A473B" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="40" cy="43" r="5.5" fill={accent} />
        </>
      )}
      {emblem === 'paper_plane' && (
        <>
          <path
            d="M58 24 L22 39 L36 44 L42 56 L47 46 L58 24 Z"
            fill="#FAF6F0"
            stroke="#5A473B"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M58 24 L36 44" stroke={accent} strokeWidth="1.4" />
        </>
      )}
      {(emblem === 'pressed_flower' || !emblem) && (
        <>
          <path d="M40 58 Q38 42 42 26" stroke="#5A473B" strokeWidth="1.7" strokeLinecap="round" />
          <ellipse cx="33" cy="43" rx="6" ry="3" transform="rotate(-28 33 43)" fill={accent} fillOpacity="0.55" />
          <ellipse cx="47" cy="36" rx="6" ry="3" transform="rotate(24 47 36)" fill={accent} fillOpacity="0.55" />
          <circle cx="42" cy="24" r="5" fill="#FAF6F0" stroke={accent} strokeWidth="1.7" />
        </>
      )}
    </svg>
  );
}

/**
 * Draw bespoke emblem onto the 1080x1920 SaveCard canvas
 */
function drawCanvasEmblem(ctx, cx, cy, emblem, accent) {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = `${accent}1E`;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `${accent}66`;
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, 100, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = '#5A473B';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (emblem === 'rain_umbrella') {
    ctx.fillStyle = '#FAF6F0';
    ctx.beginPath();
    ctx.moveTo(-64, 8);
    ctx.bezierCurveTo(-56, -54, 56, -54, 64, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, 56);
    ctx.arc(-11, 56, 11, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = accent;
    [
      [-48, -62],
      [44, -64],
      [-10, -72],
    ].forEach(([rx, ry]) => {
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 8, ry + 20);
      ctx.stroke();
    });
  } else if (emblem === 'sunrise_window') {
    ctx.fillStyle = '#FAF6F0';
    ctx.beginPath();
    ctx.arc(0, -4, 54, Math.PI, 0);
    ctx.lineTo(54, 54);
    ctx.lineTo(-54, 54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = `${accent}55`;
    ctx.beginPath();
    ctx.arc(0, 4, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(0, 54);
    ctx.moveTo(-54, 4);
    ctx.lineTo(54, 4);
    ctx.stroke();
  } else if (emblem === 'sealed_letter') {
    ctx.fillStyle = '#FAF6F0';
    ctx.beginPath();
    ctx.roundRect(-68, -42, 136, 86, 12);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-64, -36);
    ctx.lineTo(0, 12);
    ctx.lineTo(64, -36);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 12, 18, 0, Math.PI * 2);
    ctx.fill();
  } else if (emblem === 'paper_plane') {
    ctx.fillStyle = '#FAF6F0';
    ctx.beginPath();
    ctx.moveTo(64, -52);
    ctx.lineTo(-64, 0);
    ctx.lineTo(-14, 18);
    ctx.lineTo(6, 56);
    ctx.lineTo(24, 24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.beginPath();
    ctx.moveTo(64, -52);
    ctx.lineTo(-14, 18);
    ctx.stroke();
  } else {
    // pressed_flower
    ctx.beginPath();
    ctx.moveTo(0, 62);
    ctx.quadraticCurveTo(-8, 6, 8, -48);
    ctx.stroke();
    ctx.fillStyle = `${accent}88`;
    ctx.beginPath();
    ctx.ellipse(-24, 12, 22, 10, -0.5, 0, Math.PI * 2);
    ctx.ellipse(24, -12, 22, 10, 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FAF6F0';
    ctx.strokeStyle = accent;
    ctx.beginPath();
    ctx.arc(8, -54, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Render and download a crisp 1080x1920 IG-Story Souvenir PNG Card (like VichaCheewit's /poster SaveCard!)
 */
async function exportSouvenirPng({ cardType, archetype, personalQuote, usePersonalQuote, respondentId }) {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const W = 1080;
  const H = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. Warm editorial paper backdrop
  ctx.fillStyle = archetype.softBgHex || '#FAF6F0';
  ctx.fillRect(0, 0, W, H);

  // Soft top & bottom watercolor edge washes
  const topG = ctx.createLinearGradient(0, 0, 0, 540);
  topG.addColorStop(0, `${archetype.accentHex}29`);
  topG.addColorStop(1, `${archetype.accentHex}00`);
  ctx.fillStyle = topG;
  ctx.fillRect(0, 0, W, 540);

  const botG = ctx.createLinearGradient(0, H - 560, 0, H);
  botG.addColorStop(0, `${archetype.accentHex}00`);
  botG.addColorStop(1, `${archetype.accentHex}30`);
  ctx.fillStyle = botG;
  ctx.fillRect(0, H - 560, W, 560);

  // Subtle paper fiber speckles
  ctx.fillStyle = 'rgba(110, 88, 73, 0.04)';
  for (let i = 0; i < 480; i++) {
    const px = ((i * 197) % W);
    const py = ((i * 313) % H);
    ctx.fillRect(px, py, 3, 3);
  }

  // Hand-drawn double editorial frame
  ctx.strokeStyle = `${archetype.accentHex}66`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(56, 56, W - 112, H - 112, 36);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(110, 88, 73, 0.2)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(74, 74, W - 148, H - 148, 26);
  ctx.stroke();

  // Header brand stamp
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7C6556';
  ctx.font = '500 28px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText('ของที่ระลึกจากความทรงจำ', W / 2, 168);

  ctx.fillStyle = '#3F3229';
  ctx.font = '600 54px "Noto Serif Thai", serif';
  ctx.fillText('ระหว่างเรา', W / 2, 240);

  ctx.fillStyle = archetype.accentHex;
  ctx.font = '500 22px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText('THE MEMORIES BETWEEN US', W / 2, 286);

  if (cardType === 'archetype') {
    // Card 1: Archetype Souvenir Poster
    drawCanvasEmblem(ctx, W / 2, 480, archetype.emblem, archetype.accentHex);

    // Hashtag pill
    ctx.font = '500 28px "IBM Plex Sans Thai", sans-serif';
    const pillW = Math.min(ctx.measureText(archetype.hashtag).width + 80, W - 200);
    ctx.fillStyle = `${archetype.accentHex}22`;
    ctx.beginPath();
    ctx.roundRect(W / 2 - pillW / 2, 650, pillW, 64, 32);
    ctx.fill();
    ctx.fillStyle = archetype.badgeText || '#4A3B32';
    ctx.fillText(archetype.hashtag, W / 2, 692);

    // Archetype Thai Title
    ctx.fillStyle = '#3F3229';
    ctx.font = '600 52px "Noto Serif Thai", serif';
    const titleLines = wrapThaiText(ctx, archetype.title, W - 220);
    let y = 805;
    titleLines.forEach((line) => {
      ctx.fillText(line, W / 2, y);
      y += 74;
    });

    // English subtitle
    ctx.fillStyle = archetype.accentHex;
    ctx.font = '500 28px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(`— ${archetype.englishTitle} —`, W / 2, y + 10);

    // Summary paragraph
    y += 96;
    ctx.fillStyle = '#5B493E';
    ctx.font = '400 34px "IBM Plex Sans Thai", sans-serif';
    const sumLines = wrapThaiText(ctx, archetype.summary, W - 230);
    sumLines.forEach((line) => {
      ctx.fillText(line, W / 2, y);
      y += 58;
    });

    // Blessing box
    const boxY = Math.max(y + 56, 1340);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.strokeStyle = `${archetype.accentHex}55`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(128, boxY, W - 256, 220, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#4A3B32';
    ctx.font = '500 34px "Noto Serif Thai", serif';
    const blessLines = wrapThaiText(ctx, `“${archetype.blessing}”`, W - 340);
    let by = boxY + 94;
    blessLines.forEach((line) => {
      ctx.fillText(line, W / 2, by);
      by += 54;
    });
  } else {
    // Card 2: Postcard Quote Souvenir
    const quoteText =
      usePersonalQuote && personalQuote
        ? `“${personalQuote.text}”`
        : ENDING_MESSAGE.quote;
    const quoteSub =
      usePersonalQuote && personalQuote
        ? personalQuote.label
        : 'บทส่งท้ายจากเรื่องราวระหว่างเรา';

    // Decorative envelope/postcard frame
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.strokeStyle = `${archetype.accentHex}70`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(110, 420, W - 220, 980, 32);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = archetype.accentHex;
    ctx.font = '500 28px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(quoteSub, W / 2, 520);

    // Big opening quote mark
    ctx.fillStyle = `${archetype.accentHex}38`;
    ctx.font = '600 130px "Noto Serif Thai", serif';
    ctx.fillText('“', W / 2, 665);

    // Main quote text
    ctx.fillStyle = '#3F3229';
    ctx.font = '500 44px "Noto Serif Thai", serif';
    const qLines = wrapThaiText(ctx, quoteText, W - 310);
    let qy = 755;
    qLines.forEach((line) => {
      ctx.fillText(line, W / 2, qy);
      qy += 74;
    });

    // Wax seal at bottom of postcard
    ctx.fillStyle = archetype.accentHex;
    ctx.beginPath();
    ctx.arc(W / 2, 1398, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FAF6F0';
    ctx.font = '600 34px "Noto Serif Thai", serif';
    ctx.fillText('♥', W / 2, 1411);

    // Archetype credit below postcard
    ctx.fillStyle = '#6E5849';
    ctx.font = '500 32px "Noto Serif Thai", serif';
    ctx.fillText(archetype.title, W / 2, 1545);
    ctx.fillStyle = archetype.accentHex;
    ctx.font = '400 28px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(archetype.hashtag, W / 2, 1600);
  }

  // Footer
  ctx.fillStyle = '#8C7768';
  ctx.font = '400 24px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(`รหัสความทรงจำ ${respondentId} • บันทึกอย่างไม่ระบุตัวตน`, W / 2, H - 132);

  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `between-us-${cardType}-${respondentId.toLowerCase()}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function MemoryCardModal({
  open,
  onClose,
  archetype,
  personalQuote,
  respondentId,
}) {
  const [activeCard, setActiveCard] = useState(0); // 0 = Archetype Card, 1 = Quote Postcard
  const [usePersonalQuote, setUsePersonalQuote] = useState(Boolean(personalQuote));
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!open || !archetype) return null;

  const handleDownload = async () => {
    setSaving(true);
    try {
      await exportSouvenirPng({
        cardType: activeCard === 0 ? 'archetype' : 'postcard',
        archetype,
        personalQuote,
        usePersonalQuote,
        respondentId,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCopySummary = async () => {
    const shareText = `ระหว่างเรา (The Memories Between Us)\nฉันคือ “${archetype.title}”\n${archetype.blessing}\n${archetype.hashtag}`;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1E1916]/75 backdrop-blur-xs animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="การ์ดของที่ระลึกจากความทรงจำ"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[390px] rounded-[24px] bg-[#FAF6F0] border border-[#DFD3C3] shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="px-5 py-3.5 flex items-center justify-between border-b border-[#EDE4D3]">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#5A473B]">
            <Sparkles className="w-3.5 h-3.5 text-[#6E8A9E]" />
            <span>ของที่ระลึกจากการเดินทาง ({activeCard + 1}/2)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full text-[#7C6556] hover:bg-[#EDE4D3] hover:text-[#3F3229] transition-colors cursor-pointer"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive 2-card preview */}
        <div className="p-4 overflow-y-auto space-y-3">
          <div
            className="relative rounded-2xl p-4 border text-center space-y-2.5 shadow-xs transition-colors duration-500"
            style={{
              backgroundColor: archetype.softBgHex,
              borderColor: `${archetype.accentHex}45`,
            }}
          >
            {activeCard === 0 ? (
              <>
                <div className="flex justify-center">
                  <ArchetypeEmblem
                    emblem={archetype.emblem}
                    accent={archetype.accentHex}
                    className="w-12 h-12"
                  />
                </div>
                <span
                  className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-medium"
                  style={{
                    backgroundColor: archetype.badgeBg,
                    color: archetype.badgeText,
                  }}
                >
                  {archetype.hashtag}
                </span>
                <div className="space-y-0.5">
                  <h3 className="font-serif-thai text-base font-semibold text-[#3F3229] leading-snug">
                    {archetype.title}
                  </h3>
                  <p className="text-[10.5px] tracking-widest uppercase" style={{ color: archetype.accentHex }}>
                    {archetype.englishTitle}
                  </p>
                </div>
                <p className="text-[11.5px] text-[#5B493E] leading-relaxed">
                  {archetype.summary}
                </p>
                <div className="bg-white/75 rounded-xl p-2.5 border border-[#DFD3C3]/80">
                  <p className="font-serif-thai text-[11.5px] text-[#4A3B32] leading-relaxed">
                    “{archetype.blessing}”
                  </p>
                </div>
              </>
            ) : (
              <>
                <span className="text-[11px] font-medium" style={{ color: archetype.accentHex }}>
                  {usePersonalQuote && personalQuote
                    ? personalQuote.label
                    : 'โปสการ์ดบทส่งท้าย — ระหว่างเรา'}
                </span>
                <div className="bg-white/80 rounded-xl p-5 border border-[#DFD3C3] space-y-3">
                  <p className="font-serif-thai text-sm text-[#3F3229] leading-[1.85] italic">
                    {usePersonalQuote && personalQuote
                      ? `“${personalQuote.text}”`
                      : ENDING_MESSAGE.quote}
                  </p>
                  <div className="flex justify-center">
                    <span
                      className="w-7 h-7 rounded-full inline-flex items-center justify-center text-xs text-[#FAF6F0]"
                      style={{ backgroundColor: archetype.accentHex }}
                    >
                      ♥
                    </span>
                  </div>
                </div>
                {personalQuote && (
                  <button
                    type="button"
                    onClick={() => setUsePersonalQuote((v) => !v)}
                    className="text-[11px] underline text-[#6E5849] hover:text-[#3F3229] cursor-pointer"
                  >
                    {usePersonalQuote
                      ? 'สลับเป็นข้อความบทส่งท้ายของโครงการ'
                      : 'สลับเป็นประโยคที่คุณเขียนไว้เอง'}
                  </button>
                )}
                <p className="text-[11px] text-[#7C6556]">
                  {archetype.title} • {archetype.hashtag}
                </p>
              </>
            )}

            <p className="text-[10px] text-[#8C7768] pt-1">
              ระหว่างเรา (The Memories Between Us) • {respondentId}
            </p>
          </div>

          {/* Card Switcher Controls */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveCard((c) => (c === 0 ? 1 : 0))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#DFD3C3] text-xs text-[#6E5849] hover:bg-[#EDE4D3]/60 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>การ์ดก่อนหน้า</span>
            </button>
            <div className="flex items-center gap-1.5">
              {[0, 1].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveCard(idx)}
                  aria-label={`ดูการ์ดใบที่ ${idx + 1}`}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    activeCard === idx ? 'w-6 bg-[#6E8A9E]' : 'w-2 bg-[#DFD3C3]'
                  }`}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setActiveCard((c) => (c === 0 ? 1 : 0))}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#DFD3C3] text-xs text-[#6E5849] hover:bg-[#EDE4D3]/60 transition-colors cursor-pointer"
            >
              <span>การ์ดถัดไป</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={handleDownload}
              disabled={saving}
              className="w-full py-3 px-4 rounded-xl bg-[#6E5849] hover:bg-[#5A473A] text-[#FAF6F0] text-sm font-medium transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              <span>
                {saving
                  ? 'กำลังสร้างรูปภาพความละเอียดสูง...'
                  : `บันทึกการ์ดใบนี้ (.PNG 1080×1920)`}
              </span>
            </button>
            <button
              type="button"
              onClick={handleCopySummary}
              className="w-full py-2.5 px-4 rounded-xl border border-[#DFD3C3] bg-white/80 hover:bg-[#EDE4D3]/60 text-xs font-medium text-[#5B493E] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#5B8276]" />
                  <span>คัดลอกข้อความเรียบร้อยแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>คัดลอกข้อความสรุปความทรงจำ</span>
                </>
              )}
            </button>
          </div>
          <p className="text-[10px] text-center text-[#8C7768]">
            รูปภาพถูกสร้างขึ้นบนเครื่องของคุณโดยตรง ไม่มีการอัปโหลดคำตอบส่วนตัวสู่สาธารณะ
          </p>
        </div>
      </div>
    </div>
  );
}
