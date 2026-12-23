/**
 * Google Apps Script สำหรับโปรเจค "ระหว่างเรา (The Memories Between Us)" — โหมด Netlify Serverless 100%
 * รองรับทั้งการบันทึกคำตอบตรงจากหน้าเว็บ และการดึงข้อมูล/ลบรายการสำหรับหน้า Admin Dashboard
 *
 * วิธีติดตั้ง (ทำครั้งเดียว):
 * 1. สร้างไฟล์ Google Sheets ใหม่ที่ต้องการใช้เก็บข้อมูลวิจัย
 * 2. ไปที่เมนู ส่วนขยาย (Extensions) > Apps Script
 * 3. ลบโค้ดเดิมทั้งหมด แล้ววางโค้ดไฟล์นี้ลงไปแทน กดบันทึก (Ctrl+S)
 * 4. กดปุ่ม "ทำให้ใช้งานได้" (Deploy) > "การทำให้ใช้งานได้รายการใหม่" (New deployment)
 * 5. คลิกรูปเฟือง เลือกประเภทเป็น "เว็บแอป" (Web app)
 *    - ดำเนินการในฐานะ (Execute as): ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง (Who has access): ทุกคน (Anyone)   <-- สำคัญมาก เพื่อให้เว็บส่งข้อมูลเข้าได้โดยไม่ติด CORS
 * 6. กด Deploy > อนุญาตสิทธิ์ (Authorize access) > คัดลอก Web app URL (ลงท้ายด้วย /exec)
 * 7. นำ URL ไปใส่ในไฟล์ .env ที่ตัวแปร VITE_GOOGLE_SHEETS_WEBHOOK_URL=... (หรือตั้งใน Netlify Environment Variables)
 */

const SHEET_NAME = 'Responses';
const ADMIN_PASSWORD = 'mem2026'; // เปลี่ยนรหัสผ่านผู้ดูแลได้ที่นี่

const HEADERS = [
  'รหัสผู้ตอบ (Respondent ID)',
  'วันเวลาที่ส่ง (Submitted At)',
  'เวลาที่ใช้ (วินาที)',
  'สถานะคัดกรอง',
  '1. ยินยอมเข้าร่วม',
  '2. นักศึกษา วท.พระมหาไถ่ พัทยา',
  '3. เคยมีความสัมพันธ์ที่สิ้นสุดลง',
  '4. ระยะเวลาที่สิ้นสุดลง',
  '5. ความถี่ที่นึกถึงคนรักเก่า',
  '6. ช่วงเวลาที่มักนึกถึง',
  '7. สิ่งที่ทำให้นึกถึง',
  '8. สิ่งแรกที่มักนึกถึง',
  '9. สิ่งของ/เพลง/สถานที่พิเศษ',
  '10. เคยกลับไปอ่านข้อความเก่า',
  '11. ความถี่ในการอ่านข้อความเก่า',
  '12. สาเหตุที่กลับไปอ่านข้อความ',
  '13. ความรู้สึกหลังอ่านข้อความเก่า',
  '14. การอ่านข้อความเก่ากับการคิดถึง',
  '15. อยากเล่าเรื่องดี ๆ ให้ฟัง',
  '16. เมื่อบังเอิญเห็นรูปหรือโพสต์',
  '17. ความรู้สึกในตอนนี้',
  '18. หากมีโอกาสพูดคุยอีกครั้ง',
  '19. เหตุผลสำคัญที่คนเรายังคิดถึง',
  '20. สิ่งที่อยากแก้ไขหากย้อนเวลาได้',
  '21. หนึ่งประโยคที่อยากบอกคนรักเก่า',
  '22. สิ่งที่อยากบอกตัวเองในวันนั้น',
  '23. ความรู้สึกที่อยากบันทึกไว้',
  'ข้อมูลดิบ (JSON สำหรับ Dashboard)'
];

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const data = JSON.parse(raw);
    const action = data.action || 'submit';

    // 1. Admin: ดึงรายการคำตอบทั้งหมดไปแสดงกราฟและตารางบน Netlify
    if (action === 'admin_list') {
      if (!data.password || data.password !== ADMIN_PASSWORD) {
        return jsonResponse({ status: 'unauthorized', error: 'รหัสผ่านไม่ถูกต้อง' });
      }
      const sheet = getOrCreateSheet();
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) {
        return jsonResponse({ status: 'success', responses: [], targetSampleSize: 30 });
      }
      const values = sheet.getRange(2, 1, lastRow - 1, Math.max(sheet.getLastColumn(), 28)).getValues();
      const responses = values
        .map(function (row, idx) {
          const respondentId = String(row[0] || '').trim();
          if (!respondentId) return null;
          const cells = {};
          for (var i = 1; i <= 23; i++) {
            cells['q' + i] = row[3 + i] !== undefined && row[3 + i] !== null ? String(row[3 + i]) : '';
          }
          return {
            id: respondentId + '-' + (idx + 2),
            rowNumber: idx + 2,
            respondentId: respondentId,
            submittedAt: row[1] ? new Date(row[1]).toISOString() : new Date().toISOString(),
            durationSeconds: Number(row[2]) || 0,
            screeningPassed: String(row[3] || '').indexOf('ไม่ผ่าน') === -1,
            cells: cells,
            answersJson: row[27] ? String(row[27]) : '',
            sheetsSynced: true
          };
        })
        .filter(Boolean);

      return jsonResponse({
        status: 'success',
        responses: responses,
        targetSampleSize: 30
      });
    }

    // 2. Admin: ลบแถวข้อมูลใน Google Sheets
    if (action === 'admin_delete') {
      if (!data.password || data.password !== ADMIN_PASSWORD) {
        return jsonResponse({ status: 'unauthorized', error: 'รหัสผ่านไม่ถูกต้อง' });
      }
      const sheet = getOrCreateSheet();
      const lastRow = sheet.getLastRow();
      if (lastRow <= 1) {
        return jsonResponse({ status: 'error', error: 'ไม่พบข้อมูลที่ต้องการลบ' });
      }
      const targetId = String(data.respondentId || '').trim();
      const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
      for (var r = ids.length - 1; r >= 0; r--) {
        if (String(ids[r][0] || '').trim() === targetId) {
          sheet.deleteRow(r + 2);
          return jsonResponse({ status: 'success' });
        }
      }
      return jsonResponse({ status: 'error', error: 'ไม่พบรหัสผู้ตอบนี้ใน Google Sheets' });
    }

    // 3. Public: บันทึกคำตอบแบบสอบถาม (ใช้ LockService ป้องกันการส่งพร้อมกันทับแถวกัน)
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sheet = getOrCreateSheet();
      const row = [
        data.respondentId || '',
        data.submittedAt || new Date().toISOString(),
        Number(data.durationSeconds) || 0,
        data.screeningPassed || 'ผ่านเกณฑ์'
      ];

      for (var q = 1; q <= 23; q++) {
        row.push(data['q' + q] || '');
      }
      row.push(data.answersJson || '');

      sheet.appendRow(row);
    } finally {
      lock.releaseLock();
    }

    return jsonResponse({
      status: 'success',
      success: true,
      respondentId: data.respondentId,
      sheetsSynced: true
    });
  } catch (err) {
    return jsonResponse({
      status: 'error',
      error: err.toString()
    });
  }
}

function doGet() {
  return jsonResponse({
    status: 'ok',
    message: 'The Memories Between Us — Google Sheets Serverless Webhook is active.'
  });
}
