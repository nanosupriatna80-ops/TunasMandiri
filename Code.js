/**
 * PT TUNAS MANDIRI - Sistem Ekspedisi & Keuangan
 * Google Apps Script Server-Side Code
 */

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
      .evaluate()
      .setTitle('PT TUNAS MANDIRI - Sistem Ekspedisi & Keuangan')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// Skema nama kolom wajib menggunakan huruf kecil agar konsisten dengan frontend
const SCHEMA = {
  customers: ['id', 'nama', 'alamat', 'hp', 'status'],
  drivers: ['id', 'nama', 'hp', 'sim', 'status'],
  trucks: ['id', 'nopol', 'tipe', 'kapasitas', 'status'],
  routes: ['id', 'asal', 'tujuan', 'tarif', 'uang_jalan'],
  shipments: [
    'no_sj', 'tanggal', 'cust_id', 'route_id', 'tarif', 'uang_jalan', 
    'biaya_overnight', 'biaya_bongkar_muat', 'biaya_multitrip', 
    'dvr_id', 'trk_id', 'status', 'payment_status', 'due_date', 
    'invoice_generated', 'invoice_no', 'invoice_date', 'invoice_ppn', 
    'invoice_pph', 'invoice_overnight_opt', 'invoice_unloading_opt', 'invoice_multitrip_opt'
  ],
  operational_costs: ['id', 'tanggal', 'kategori', 'nominal', 'keterangan', 'kwitansi']
};

function initDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  Object.keys(SCHEMA).forEach(tableName => {
    let sheet = ss.getSheetByName(tableName);
    if (!sheet) {
      sheet = ss.insertSheet(tableName);
      sheet.appendRow(SCHEMA[tableName]);
    } else {
      const existingHeaders = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
      const missingHeaders = SCHEMA[tableName].filter(h => !existingHeaders.includes(h));
      
      if (missingHeaders.length > 0) {
        let lastCol = sheet.getLastColumn();
        if (lastCol === 0) {
          sheet.appendRow(SCHEMA[tableName]);
        } else {
          sheet.getRange(1, lastCol + 1, 1, missingHeaders.length).setValues([missingHeaders]);
        }
      }
    }
    
    const lastColumn = SCHEMA[tableName].length;
    sheet.getRange(1, 1, 1, lastColumn)
         .setFontWeight('bold')
         .setBackground('#e2e8f0');
         
    if (sheet.getLastRow() > 0) {
      sheet.autoResizeColumns(1, lastColumn);
    }
  });
  
  return { success: true };
}

function getAppData() {
  initDatabase();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const data = {};
  
  Object.keys(SCHEMA).forEach(tableName => {
    let sheet = ss.getSheetByName(tableName);
    const rows = sheet.getDataRange().getValues();
    const headers = rows[0];
    const tableData = [];
    
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const record = { rowIndex: i + 1 };
      headers.forEach((header, index) => {
        let val = row[index];
        if (val instanceof Date) {
          record[header] = Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd");
        } else {
          record[header] = val;
        }
      });
      tableData.push(record);
    }
    data[tableName] = tableData;
  });
  
  return data;
}

function saveRecord(tableName, record) {
  // Tambahkan LockService untuk mencegah tabrakan penulisan yang memicu timeout
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000); // Tunggu antrean maksimal 30 detik
  } catch (e) {
    throw new Error("Koneksi lembar kerja sedang padat antrean. Harap coba lagi beberapa saat.");
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sheet = ss.getSheetByName(tableName);
    if (!sheet) {
      initDatabase();
      sheet = ss.getSheetByName(tableName);
    }
    
    const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
    const rowData = [];
    
    headers.forEach(header => {
      let value = record[header];
      if (value === undefined || value === null) {
        rowData.push('');
      } else {
        rowData.push(value);
      }
    });
    
    const rowIndex = parseInt(record.rowIndex);
    if (rowIndex && rowIndex > 1 && rowIndex <= sheet.getLastRow()) {
      sheet.getRange(rowIndex, 1, 1, rowData.length).setValues([rowData]);
    } else {
      sheet.appendRow(rowData);
    }
    return { success: true };
  } finally {
    lock.releaseLock(); // Lepaskan antrean
  }
}

function deleteRecord(tableName, rowIndex) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (e) {
    throw new Error("Gagal mengantrekan penghapusan data. Coba lagi.");
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(tableName);
    if (sheet && rowIndex > 1 && rowIndex <= sheet.getLastRow()) {
      sheet.deleteRow(rowIndex);
      return { success: true };
    }
    return { success: false };
  } finally {
    lock.releaseLock();
  }
}