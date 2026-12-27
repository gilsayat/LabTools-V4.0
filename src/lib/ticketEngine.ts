import { AppConfig, CanvasHistoryRecord, FileItem, HistoryRecord } from '../types';
import { getEffectiveRule, sanitizePathToken } from './configEngine';

export function appendPrintBlocksForItem(
  lines: string[],
  config: AppConfig,
  sizeName: string,
  qty: number,
  mediaType: string,
  filePath: string,
  appendAuto4W: boolean,
  isFlattenedBorder: boolean
): void {
  if (isFlattenedBorder) {
    const cleanBorderSize = (sizeName || '').trim() || '8x10';
    const borderRule = getEffectiveRule(config, cleanBorderSize);
    lines.push(`Qty=${qty}`);
    lines.push(`Size=${borderRule.Block1Size || cleanBorderSize}`);
    lines.push(`PrintName=${borderRule.Block1PrintName || cleanBorderSize}`);
    lines.push(`Media=${mediaType}`);
    lines.push(`FilePath=${filePath}`);
    lines.push('');

    if (appendAuto4W) {
      lines.push(`Qty=${qty}`);
      lines.push('Size=4-Wallets (vert)');
      lines.push('PrintName=4-Wallets (vert)');
      lines.push('Media=Glossy');
      lines.push(`FilePath=${filePath}`);
      lines.push('');
    }
    return;
  }

  const rule = getEffectiveRule(config, sizeName);

  lines.push(`Qty=${qty}`);
  lines.push(`Size=${rule.Block1Size}`);
  lines.push(`PrintName=${rule.Block1PrintName}`);
  lines.push(`Media=${mediaType}`);
  lines.push(`FilePath=${filePath}`);
  lines.push('');

  if (rule.IsMultiBlock && rule.Block2Size.trim()) {
    lines.push(`Qty=${qty}`);
    lines.push(`Size=${rule.Block2Size}`);
    lines.push(`PrintName=${rule.Block2PrintName.trim() || rule.Block2Size}`);
    lines.push(`Media=${mediaType}`);
    lines.push(`FilePath=${filePath}`);
    lines.push('');
  } else if (appendAuto4W) {
    lines.push(`Qty=${qty}`);
    lines.push('Size=4-Wallets (vert)');
    lines.push('PrintName=4-Wallets (vert)');
    lines.push('Media=Glossy');
    lines.push(`FilePath=${filePath}`);
    lines.push('');
  }
}

export function buildPrintTicket(params: {
  config: AppConfig;
  orderFirstName: string;
  orderLastName?: string;
  cabinNum: string;
  printSize: string;
  qty: number;
  items: Pick<FileItem, 'FullPath'>[];
  appendAuto4W: boolean;
  isFlattenedBorder: boolean;
}): string {
  const {
    config,
    orderFirstName,
    orderLastName = '',
    cabinNum,
    printSize,
    qty,
    items,
    appendAuto4W,
    isFlattenedBorder,
  } = params;

  const lines: string[] = [
    'OrderReferenceID=',
    `OrderFirstName = ${orderFirstName}`,
    `OrderLastName = ${orderLastName}`,
    `ExtCabin = ${sanitizePathToken(cabinNum)}`,
    'ExtFolio = ',
    '',
  ];

  const safeQty = Math.max(1, qty);
  for (const item of items) {
    appendPrintBlocksForItem(
      lines,
      config,
      printSize,
      safeQty,
      'Glossy',
      item.FullPath,
      appendAuto4W,
      isFlattenedBorder
    );
  }

  return lines.join('\r\n');
}

function htmlEncode(value: string): string {
  return (value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates the exact bordered Excel HTML (.xls) file produced by WriteUnifiedBorderedHistoryFile in Program.cs
 */
export function buildBorderedHistoryXlsHtml(
  voyageName: string,
  records: HistoryRecord[]
): string {
  const rows = records
    .map((r, rowIndex) => {
      const bgStyle =
        rowIndex % 2 === 1
          ? ' background-color: #F2F5F8;'
          : ' background-color: #FFFFFF;';
      const formattedFiles = r.FilesRaw.split(' | ')
        .filter(Boolean)
        .map(htmlEncode)
        .join('<br>');

      return `<tr>
<td style="border: 1px solid #000000;${bgStyle}">${htmlEncode(r.Timestamp)}</td>
<td style="border: 1px solid #000000;${bgStyle}">${htmlEncode(r.OrderId)}</td>
<td style="border: 1px solid #000000;${bgStyle}">${htmlEncode(r.Cabin)}</td>
<td style="border: 1px solid #000000;${bgStyle}">${htmlEncode(r.Machine)}</td>
<td style="border: 1px solid #000000;${bgStyle}">${htmlEncode(r.PrintSize)}</td>
<td style="border: 1px solid #000000;${bgStyle}">${htmlEncode(r.Quantity)}</td>
<td style="border: 1px solid #000000;${bgStyle}">${htmlEncode(r.Category)}</td>
<td class="files" style="border: 1px solid #000000; text-align: left;${bgStyle}">${formattedFiles}</td>
</tr>`;
    })
    .join('\n');

  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset='utf-8'>
<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Print History</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
<style>
table { border-collapse: collapse; font-family: 'Segoe UI', Arial, sans-serif; font-size: 10pt; }
th { background-color: #1F4E78; color: #FFFFFF; font-weight: bold; border: 1px solid #000000; padding: 6px 12px; text-align: center; vertical-align: middle; white-space: nowrap; }
td { border: 1px solid #000000; padding: 5px 10px; vertical-align: middle; text-align: center; white-space: nowrap; mso-number-format: '\\@'; }
.files { text-align: left; vertical-align: top; white-space: nowrap; border: 1px solid #000000; }
</style></head><body>
<h2 style="font-family: 'Segoe UI', Arial, sans-serif; color: #1F4E78;">Voyage ${htmlEncode(voyageName)} - Laboratory Print History &amp; Report</h2>
<table border="1" cellpadding="5" cellspacing="0" style="border-collapse: collapse; border: 1px solid #000000;">
<tr>
<th>Date &amp; Time</th>
<th>Order ID</th>
<th>Cabin Number</th>
<th>Assigned Printer</th>
<th>Print Size</th>
<th>Quantity</th>
<th>Order Category</th>
<th>File Name(s)</th>
</tr>
${rows}
</table></body></html>`;
}

export function buildBorderedCanvasHistoryXlsHtml(
  voyageName: string,
  records: CanvasHistoryRecord[]
): string {
  const rows = records
    .map((r, rowIndex) => {
      const bgStyle =
        rowIndex % 2 === 1
          ? ' background-color: #F2F5F8;'
          : ' background-color: #FFFFFF;';
      return `<tr>
<td style="border: 1px solid #000000;${bgStyle}">${htmlEncode(r.Timestamp)}</td>
<td style="border: 1px solid #000000;${bgStyle}">${htmlEncode(r.CanvasNumber)}</td>
<td style="border: 1px solid #000000;${bgStyle}">${htmlEncode(r.Cabin)}</td>
<td style="border: 1px solid #000000;${bgStyle}">${htmlEncode(r.Size)}</td>
<td style="border: 1px solid #000000;${bgStyle}">${htmlEncode(r.PhotoName)}</td>
<td style="border: 1px solid #000000;${bgStyle}">${htmlEncode(r.Seller)}</td>
<td style="border: 1px solid #000000;${bgStyle}">${htmlEncode(r.SourceType)}</td>
<td class="files" style="border: 1px solid #000000; text-align: left;${bgStyle}">${htmlEncode(r.PostedFileName)}</td>
<td class="files" style="border: 1px solid #000000; text-align: left;${bgStyle}">${htmlEncode(r.SourcePath)}</td>
</tr>`;
    })
    .join('\n');

  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset='utf-8'>
<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Canvas History</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->
<style>
table { border-collapse: collapse; font-family: 'Segoe UI', Arial, sans-serif; font-size: 10pt; }
th { background-color: #1F4E78; color: #FFFFFF; font-weight: bold; border: 1px solid #000000; padding: 6px 12px; text-align: center; vertical-align: middle; white-space: nowrap; }
td { border: 1px solid #000000; padding: 5px 10px; vertical-align: middle; text-align: center; white-space: nowrap; mso-number-format: '\\@'; }
.files { text-align: left; vertical-align: top; white-space: nowrap; border: 1px solid #000000; }
</style></head><body>
<h2 style="font-family: 'Segoe UI', Arial, sans-serif; color: #1F4E78;">Voyage ${htmlEncode(voyageName)} - Posted Canvas History &amp; Report</h2>
<table border="1" cellpadding="5" cellspacing="0" style="border-collapse: collapse; border: 1px solid #000000;">
<tr>
<th>Date &amp; Time</th>
<th>Canvas No.</th>
<th>Cabin Number</th>
<th>Canvas Size</th>
<th>Photo File</th>
<th>Seller</th>
<th>Source</th>
<th>Posted File Name</th>
<th>Original Source Path</th>
</tr>
${rows}
</table></body></html>`;
}

export function triggerFileDownload(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function formatTimestamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
