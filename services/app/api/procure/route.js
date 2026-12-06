import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/auth';
import { google } from 'googleapis';
import { getGoogleOAuth2Client } from '@/lib/google-auth';
import { parseMultipartFormData } from '@/lib/multipart';
import { buildOrderFolderName } from '@/lib/order-folder';
import { createAdminClient } from '@/lib/supabase';

// ID của Google Drive / Sheets chỉ gồm chữ, số, '-' và '_'.
// Chặn mọi ký tự khác (đặc biệt là dấu ') để không thể chèn thêm điều kiện vào câu truy vấn q.
const DRIVE_ID_PATTERN = /^[A-Za-z0-9_-]+$/;
const MAX_IMAGE_SIZE_BYTES = 200 * 1024;

// Ngày từ <input type="date"> luôn có dạng YYYY-MM-DD.
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// Chống chèn công thức (formula injection) vào Google Sheets.
// Với valueInputOption "USER_ENTERED", chuỗi bắt đầu bằng = + - @ sẽ bị hiểu là công thức.
// Thêm dấu ' ở đầu để Sheets coi đó là chữ thường (dấu ' không hiển thị trong ô).
function asSheetText(value) {
  const text = value == null ? '' : String(value);
  return /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
}

function normalizeOrderCode(value) {
  return String(value ?? '').trim().toLocaleUpperCase('vi-VN');
}

async function saveShopName(name) {
  const shopName = String(name ?? '').trim();
  const { error } = await createAdminClient()
    .from('shops')
    .upsert({ name: shopName }, { onConflict: 'normalized_name', ignoreDuplicates: true });
  if (error) throw new Error(`Không thể lưu tên shop vào cơ sở dữ liệu: ${error.message}`);
}

async function uploadFileToDrive(accessToken, imageFile, parentFolderId) {
  const metadata = {
    name: imageFile.name || 'chung-tu',
    parents: [parentFolderId],
  };
  const multipart = new FormData();
  multipart.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' }),
  );
  multipart.append(
    'file',
    new Blob([await imageFile.arrayBuffer()], { type: imageFile.type || 'application/octet-stream' }),
    imageFile.name || 'chung-tu',
  );

  const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    body: multipart,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.error?.message || `Google Drive upload thất bại (${response.status}).`);
  }
  return payload;
}

export async function POST(request) {
  const { errorResponse } = await requireUser();
  if (errorResponse) return errorResponse;

  const parsedBody = await parseMultipartFormData(request);
  if (parsedBody.error) {
    return NextResponse.json({ success: false, error: parsedBody.error }, { status: 400 });
  }

  try {
    const auth = await getGoogleOAuth2Client();
    const drive = google.drive({ version: 'v3', auth });
    const sheets = google.sheets({ version: 'v4', auth });
    const { formData } = parsedBody;
    
    const userSelectedFolderId = formData.get('parentFolderId');
    const rootFolderId = userSelectedFolderId;
    const monthFolderId = formData.get('monthFolderId');
    
    // Lấy đúng ID file Spreadsheet do Frontend truyền lên
    const spreadsheetId = formData.get('spreadsheetId');

    // Lấy thông tin từ form
    const ngay = formData.get('ngay');
    const kenhMua = formData.get('kenhMua');
    const maDonHang = String(formData.get('maDonHang') ?? '').replace(/\s+/gu, '');
    const tenShop = formData.get('tenShop');
    const sku = formData.get('sku');
    const tenHangHoa = formData.get('tenHangHoa');
    const soLuong = formData.get('soLuong');
    const giaGoc = formData.get('giaGoc');
    const giaThucTra = formData.get('giaThucTra');
    const phuongThucThanhToan = formData.get('phuongThucThanhToan');
    const maVanDon = formData.get('maVanDon');
    const images = formData.getAll('images');

    if (!ngay) {
      return NextResponse.json({ success: false, error: "Vui lòng chọn ngày nhập hàng!" }, { status: 400 });
    }

    if (!rootFolderId) {
      return NextResponse.json({ success: false, error: "Vui lòng chọn thư mục gốc trên Google Drive!" }, { status: 400 });
    }

    if (!monthFolderId) {
      return NextResponse.json({ success: false, error: 'Vui l\u00f2ng chu\u1ea9n b\u1ecb folder v\u00e0 s\u1ed5 nh\u1eadt k\u00fd th\u00e1ng tr\u01b0\u1edbc khi l\u01b0u \u0111\u01a1n.' }, { status: 400 });
    }

    if (!spreadsheetId) {
      return NextResponse.json({ success: false, error: "Thiếu Spreadsheet ID để ghi nhật ký!" }, { status: 400 });
    }

    const requiredTextFields = [
      ['kenhMua', kenhMua, 'kênh mua'],
      ['tenShop', tenShop, 'tên shop'],
      ['sku', sku, 'mã SKU'],
      ['soLuong', soLuong, 'số lượng'],
      ['giaGoc', giaGoc, 'giá gốc'],
      ['giaThucTra', giaThucTra, 'giá thực trả'],
      ['phuongThucThanhToan', phuongThucThanhToan, 'phương thức thanh toán'],
    ];
    const missingField = requiredTextFields.find(([, value]) => String(value ?? '').trim() === '');
    if (missingField) {
      return NextResponse.json({ success: false, error: `Vui lòng nhập ${missingField[2]}!` }, { status: 400 });
    }

    const numericFields = [
      ['soLuong', soLuong, 'số lượng'],
      ['giaGoc', giaGoc, 'giá gốc'],
      ['giaThucTra', giaThucTra, 'giá thực trả'],
    ];
    const invalidNumber = numericFields.find(([, value]) => !Number.isFinite(Number(value)) || Number(value) <= 0);
    if (invalidNumber) {
      return NextResponse.json({ success: false, error: `${invalidNumber[2]} phải lớn hơn 0!` }, { status: 400 });
    }

    const validImages = images.filter((image) => image && Number(image.size) > 0 && typeof image.arrayBuffer === 'function');
    if (validImages.length === 0) {
      return NextResponse.json({ success: false, error: "Vui lòng tải lên hoặc chụp ít nhất một ảnh chứng từ!" }, { status: 400 });
    }
    if (validImages.some((image) => Number(image.size) > MAX_IMAGE_SIZE_BYTES)) {
      return NextResponse.json({ success: false, error: 'Mỗi ảnh chứng từ không được vượt quá 200 KB.' }, { status: 413 });
    }

    if (!DATE_PATTERN.test(ngay)) {
      return NextResponse.json({ success: false, error: "Ngày nhập hàng không đúng định dạng YYYY-MM-DD!" }, { status: 400 });
    }

    if (!DRIVE_ID_PATTERN.test(spreadsheetId) || !DRIVE_ID_PATTERN.test(rootFolderId || '') || !DRIVE_ID_PATTERN.test(monthFolderId)) {
      return NextResponse.json({ success: false, error: "ID thư mục hoặc Spreadsheet không hợp lệ!" }, { status: 400 });
    }

    // Create only the order folder here; the month folder is prepared separately.
    await saveShopName(tenShop);

    const [, yearText, monthText] = ngay.match(/^(\d{4})-(\d{2})-/);
    const year = Number(yearText);
    const month = Number(monthText);
    const sheetTitle = `Th\u00e1ng ${month}/${year}`;

    if (normalizeOrderCode(maDonHang)) {
      const existingRows = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range: `'${sheetTitle.replaceAll("'", "''")}'!C2:C`,
        majorDimension: 'COLUMNS',
      });
      const duplicateRowIndex = (existingRows.data.values?.[0] ?? [])
        .findIndex((value) => normalizeOrderCode(value) === normalizeOrderCode(maDonHang));
      if (duplicateRowIndex >= 0) {
        return NextResponse.json({
          success: false,
          error: `Ma don hang "${String(maDonHang).trim()}" da ton tai trong nhat ky (hang ${duplicateRowIndex + 2}). Khong tao don moi.`,
        }, { status: 409 });
      }
    }

    const orderFolderName = buildOrderFolderName(ngay, maDonHang, maVanDon, tenShop);
    const orderFolderRes = await drive.files.create({
      resource: {
        name: orderFolderName,
        mimeType: 'application/vnd.google-apps.folder',
        parents: [monthFolderId],
      },
      fields: 'id, webViewLink',
    });

    const subFolderId = orderFolderRes.data.id;
    const subFolderLink = orderFolderRes.data.webViewLink;

    // Upload toàn bộ ảnh chứng từ vào thư mục đơn hàng
    const accessTokenResult = await auth.getAccessToken();
    const accessToken = typeof accessTokenResult === 'string' ? accessTokenResult : accessTokenResult?.token;
    if (!accessToken) throw new Error('Không lấy được access token Google để tải ảnh lên Drive.');

    for (const imageFile of validImages) {
      await uploadFileToDrive(accessToken, imageFile, subFolderId);
    }

    // Append the order to the month tab prepared before submission.
    const rowData = [
      ngay,
      asSheetText(kenhMua),
      asSheetText(maDonHang),
      asSheetText(tenShop),
      asSheetText(sku),
      asSheetText(tenHangHoa),
      Number(soLuong),
      Number(giaGoc),
      Number(giaThucTra),
      asSheetText(phuongThucThanhToan),
      asSheetText(maVanDon),
      subFolderLink, // Link chứng từ trỏ đến thư mục Google Drive của đơn hàng
    ];

    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: `${sheetTitle}!A:L`,
      valueInputOption: "USER_ENTERED",
      requestBody: { values: [rowData] },
    });

    return NextResponse.json({
      success: true,
      message: `\u0110\u00e3 l\u01b0u \u0111\u01a1n v\u00e0o tab [${sheetTitle}] v\u00e0 t\u1ea3i \u1ea3nh ch\u1ee9ng t\u1eeb th\u00e0nh c\u00f4ng!`,
      linkChungTu: subFolderLink,
    });

  } catch (error) {
    console.error("Lỗi xử lý hệ thống:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
