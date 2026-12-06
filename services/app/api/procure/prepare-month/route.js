import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { google } from 'googleapis';
import { getGoogleOAuth2Client } from '@/lib/google-auth';

const DRIVE_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';
const HEADERS = [
  'Ngày', 'Kênh mua', 'Mã đơn hàng', 'Tên Shop',
  'SKU', 'Hàng hóa', 'Số lượng', 'Giá gốc',
  'Giá thực trả', 'Thanh toán', 'Vận đơn', 'Chứng từ',
];

export async function POST(request) {
  const { errorResponse } = await requireUser();
  if (errorResponse) return errorResponse;

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: 'Dữ liệu yêu cầu không hợp lệ.' }, { status: 400 });
  }

  const { parentFolderId, spreadsheetId, date } = body ?? {};
  if (!DRIVE_ID_PATTERN.test(String(parentFolderId ?? '')) || !DRIVE_ID_PATTERN.test(String(spreadsheetId ?? ''))) {
    return NextResponse.json({ success: false, error: 'ID thư mục hoặc Spreadsheet không hợp lệ.' }, { status: 400 });
  }
  if (typeof date !== 'string' || !DATE_PATTERN.test(date)) {
    return NextResponse.json({ success: false, error: 'Ngày nhập hàng không đúng định dạng YYYY-MM-DD.' }, { status: 400 });
  }

  try {
    const [, yearText, monthText] = date.match(/^(\d{4})-(\d{2})-/);
    const year = Number(yearText);
    const month = Number(monthText);
    if (month < 1 || month > 12) {
      return NextResponse.json({ success: false, error: 'Tháng không hợp lệ.' }, { status: 400 });
    }
    const sheetTitle = `Tháng ${month}/${year}`;
    const monthFolderName = sheetTitle;

    const auth = await getGoogleOAuth2Client();
    const drive = google.drive({ version: 'v3', auth });
    const sheets = google.sheets({ version: 'v4', auth });

    const [folderSearch, spreadsheetInfo] = await Promise.all([
      drive.files.list({
        q: `'${parentFolderId}' in parents and name = '${monthFolderName}' and mimeType = '${FOLDER_MIME_TYPE}' and trashed = false`,
        fields: 'files(id, name)',
      }),
      sheets.spreadsheets.get({ spreadsheetId, fields: 'sheets.properties(title)' }),
    ]);

    let monthFolderId = folderSearch.data.files?.[0]?.id;
    const folderCreated = !monthFolderId;
    if (!monthFolderId) {
      const created = await drive.files.create({
        requestBody: { name: monthFolderName, mimeType: FOLDER_MIME_TYPE, parents: [parentFolderId] },
        fields: 'id',
      });
      monthFolderId = created.data.id;
    }

    const sheetExists = (spreadsheetInfo.data.sheets ?? []).some(
      (sheet) => sheet.properties?.title === sheetTitle,
    );
    if (!sheetExists) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: { requests: [{ addSheet: { properties: { title: sheetTitle } } }] },
      });
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: `'${sheetTitle.replaceAll("'", "''")}'!A1:L1`,
        valueInputOption: 'RAW',
        requestBody: { values: [HEADERS] },
      });
    }

    return NextResponse.json({
      success: true,
      monthFolderId,
      sheetTitle,
      folderCreated,
      sheetCreated: !sheetExists,
    });
  } catch (error) {
    console.error('Lỗi khi chuẩn bị folder và sổ nhật ký tháng:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
