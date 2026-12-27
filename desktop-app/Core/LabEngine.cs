using System;
using System.Buffers;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.ComponentModel;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Reflection;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Xml.Linq;

namespace LabTools
{
    // Preserved static Program & MainForm helper classes so user's original AppConfig.cs compiles verbatim unchanged
    public static partial class Program
    {
        public static void SafeAppendAllText(string path, string content)
        {
            const int maxAttempts = 15;
            for (int attempt = 1; ; attempt++)
            {
                try { File.AppendAllText(path, content, Encoding.UTF8); return; }
                catch (IOException) when (attempt < maxAttempts) { Thread.Sleep(200); }
            }
        }

        private static readonly Encoding Utf8NoBom = new UTF8Encoding(encoderShouldEmitUTF8Identifier: false);

        public static void SafeWriteAllText(string path, string content)
        {
            const int maxAttempts = 15;
            for (int attempt = 1; ; attempt++)
            {
                try { File.WriteAllText(path, content, Encoding.UTF8); return; }
                catch (IOException) when (attempt < maxAttempts) { Thread.Sleep(200); }
            }
        }

        /// <summary>
        /// Writes a printer hotfolder ticket atomically as UTF-8 without BOM:
        /// writes & flushes to a temporary sibling file first, closes the handle completely,
        /// then atomically renames to the final .txt path so the printer watcher never reads a
        /// half-written file or trips over a UTF-8 BOM before [ORDER].
        /// </summary>
        public static void WritePrinterTicketAtomic(string ticketFilePath, string content)
        {
            string tempPath = ticketFilePath + "." + Environment.MachineName + "." + Guid.NewGuid().ToString("N").Substring(0, 6) + ".tmp";
            bool moved = false;
            try
            {
                const int writeAttempts = 10;
                for (int attempt = 1; ; attempt++)
                {
                    try
                    {
                        using (var fs = new FileStream(tempPath, FileMode.Create, FileAccess.Write, FileShare.None, 8192, FileOptions.WriteThrough))
                        using (var sw = new StreamWriter(fs, Utf8NoBom))
                        {
                            sw.Write(content);
                            sw.Flush();
                            fs.Flush(true);
                        }
                        break;
                    }
                    catch (IOException) when (attempt < writeAttempts)
                    {
                        Thread.Sleep(150);
                    }
                }

                const int moveAttempts = 10;
                for (int attempt = 1; ; attempt++)
                {
                    try
                    {
                        if (File.Exists(ticketFilePath)) File.Delete(ticketFilePath);
                        File.Move(tempPath, ticketFilePath);
                        moved = true;
                        break;
                    }
                    catch (IOException) when (attempt < moveAttempts)
                    {
                        Thread.Sleep(150);
                    }
                }
            }
            finally
            {
                if (!moved)
                {
                    try { if (File.Exists(tempPath)) File.Delete(tempPath); } catch { }
                }
            }
        }

        public static string[] SafeReadAllLines(string path)
        {
            int retries = 15;
            while (retries > 0)
            {
                try
                {
                    using var fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
                    using var sr = new StreamReader(fs);
                    var lines = new List<string>();
                    while (!sr.EndOfStream)
                    {
                        string? ln = sr.ReadLine();
                        if (ln != null) lines.Add(ln);
                    }
                    return lines.ToArray();
                }
                catch (IOException) { Thread.Sleep(200); retries--; }
            }
            return Array.Empty<string>();
        }

        public static string SafeReadAllText(string path)
        {
            int retries = 15;
            while (retries > 0)
            {
                try
                {
                    using var fs = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
                    using var sr = new StreamReader(fs, Encoding.UTF8);
                    return sr.ReadToEnd();
                }
                catch (IOException) { Thread.Sleep(200); retries--; }
            }
            return string.Empty;
        }
    }

    public static class MainForm
    {
        public const string Publisher = "Gil Sayat";
        public const string AppTitle = "LabTools v4.4";

        public static readonly string[] DefaultMediaSizes = new string[]
        {
            "8x10", "4x6", "5x7", "2-5x7", "4x8", "4-Wallets (vert)",
            "Wallet Combo (4W)", "8x10 and 4W on (10in)",
            "5x7 and 4-Wallet Combo (8x10)", "8x10 PORTHOLE 8in",
            "8x10 Port Hole", "8X10 Mini PORTHOLE"
        };
    }

    public class FileItem : INotifyPropertyChanged
    {
        private bool _isChecked = true;
        public string FileName { get; set; } = "";
        public string FullPath { get; set; } = "";

        public bool IsChecked
        {
            get => _isChecked;
            set
            {
                if (_isChecked != value)
                {
                    _isChecked = value;
                    PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(nameof(IsChecked)));
                }
            }
        }

        public event PropertyChangedEventHandler? PropertyChanged;
        public override string ToString() => FileName;
    }

    public class OrderSearchResult
    {
        public bool IsOrder { get; set; }
        public string OrderId { get; set; } = "";
        public string? Cabin { get; set; }
        public string? Size { get; set; }
        public List<string> Files { get; set; } = new List<string>();
    }

    public class CabinOrderInfo
    {
        public string OrderId { get; set; } = "";
        public string Cabin { get; set; } = "";
        public string PrintSize { get; set; } = "";
        public string PrintName { get; set; } = "";
        public string OrderType { get; set; } = "";
        public int Qty { get; set; } = 1;
        public string SourcePath { get; set; } = "";
        public bool IsFromHistory { get; set; } = false;
        public List<string> FilePaths { get; set; } = new List<string>();

        public string DisplayOrderId => "#" + OrderId;
        public string DisplayRightBadge
        {
            get
            {
                string displaySize = !string.IsNullOrEmpty(PrintName) &&
                    PrintName.IndexOf("Digital", StringComparison.OrdinalIgnoreCase) >= 0
                    ? "Digital"
                    : PrintSize;
                string sizePart = string.IsNullOrEmpty(displaySize) ? "" : " • " + displaySize;
                return $"{FilePaths.Count} photo{(FilePaths.Count == 1 ? "" : "s")}{sizePart}";
            }
        }
    }

    public class HubCanvasItem
    {
        public string FileName { get; set; } = "";
        public string FullPath { get; set; } = "";
        public string Cabin { get; set; } = "";
        public string CanvasSize { get; set; } = "16x20";
        public string PhotoName { get; set; } = "";
        public string Seller { get; set; } = "APP";

        public string DisplayTitle => $"{(string.IsNullOrWhiteSpace(Cabin) ? "Cabin ?" : "Cabin " + Cabin)} • {CanvasSize}";
        public string SellerBadge => $"[{Seller}]";
    }

    public class HistoryRecord
    {
        public string Timestamp { get; set; } = "";
        public string OrderId { get; set; } = "";
        public string Cabin { get; set; } = "";
        public string Machine { get; set; } = "";
        public string PrintSize { get; set; } = "";
        public string Quantity { get; set; } = "1";
        public string Category { get; set; } = "Manual Order";
        public string FilesRaw { get; set; } = "";
    }

    public class CanvasHistoryRecord
    {
        public string Timestamp { get; set; } = "";
        public string CanvasNumber { get; set; } = "";
        public string Cabin { get; set; } = "";
        public string Size { get; set; } = "16x20";
        public string Seller { get; set; } = "FREE";
        public string PhotoName { get; set; } = "";
        public string PostedFileName { get; set; } = "";
        public string SourceType { get; set; } = "Manual";
        public string SourcePath { get; set; } = "";
        public bool ExistsInPrintshop { get; set; } = true;
    }

    public static class LabEngine
    {
        public static readonly HashSet<string> ImageExtensions = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        { ".jpg", ".jpeg", ".png", ".bmp", ".gif", ".tif", ".tiff", ".webp" };

        public static readonly Regex OrderSearchRegex = new Regex(@"^\d{7,8}$", RegexOptions.Compiled);
        public static readonly Regex CabinSearchRegex = new Regex(@"^\d{4,5}$", RegexOptions.Compiled);
        public static readonly Regex PhotoRegex = new Regex(@"\b([pP]\d{6,12}(?:\.[jJ][pP][eE]?[gG])?|[A-Za-z0-9_\-\.]+\.(?:jpe?g|png|tif|bmp))\b", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        public static readonly Regex CabinMatchRegex = new Regex(@"(?:ExtCabin|Cabin)\s*=\s*([0-9A-Za-z]+)", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        public static readonly Regex SizeMatchRegex = new Regex(@"(?:Size|PrintName)\s*=\s*([^\r\n]+)", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        public static readonly Regex PrintNameMatchRegex = new Regex(@"PrintName\s*=\s*([^\r\n]+)", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        public static readonly Regex ExactPhotoRegex = new Regex(@"^[pP]\d{9}$", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        public static readonly Regex HtmlRowRegex = new Regex(@"<tr\b[^>]*>(.*?)</tr>", RegexOptions.IgnoreCase | RegexOptions.Singleline | RegexOptions.Compiled);
        public static readonly Regex HtmlCellRegex = new Regex(@"<td\b[^>]*>(.*?)</td>", RegexOptions.IgnoreCase | RegexOptions.Singleline | RegexOptions.Compiled);
        public static readonly Regex HtmlBrRegex = new Regex(@"<br\s*/?>", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        public static readonly Regex HtmlTagRegex = new Regex(@"<[^>]+>", RegexOptions.Compiled);
        public static readonly Regex OrderFirstNameRegex = new Regex(@"OrderFirstName\s*=\s*([^\r\n]+)", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        public static readonly Regex OrderQtyRegex = new Regex(@"Qty\s*=\s*(\d+)", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        public static readonly Regex CanvasPrefixRegex = new Regex(@"^(\d{1,4})[_\-\s]", RegexOptions.Compiled);
        public static readonly Regex QueryExtRegex = new Regex(@"\.(txt|jpe?g)$", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        public static readonly Regex ImageExtStripRegex = new Regex(@"\.(jpe?g|png|bmp|gif|tiff?|webp)$", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        public static readonly Regex TokenSplitRegex = new Regex(@"[,\s\t\r\n]+", RegexOptions.Compiled);

        public static string SafeGetFileName(string? path)
        {
            if (string.IsNullOrWhiteSpace(path)) return string.Empty;
            try
            {
                return Path.GetFileName(path.Trim());
            }
            catch
            {
                string trimmed = path.Trim();
                int idx = trimmed.LastIndexOfAny(new[] { '\\', '/' });
                return idx >= 0 && idx < trimmed.Length - 1 ? trimmed.Substring(idx + 1) : trimmed;
            }
        }

        public static string SafeGetFileNameWithoutExtension(string? path)
        {
            string fileName = SafeGetFileName(path);
            if (string.IsNullOrEmpty(fileName)) return string.Empty;
            int dot = fileName.LastIndexOf('.');
            return dot > 0 ? fileName.Substring(0, dot) : fileName;
        }

        public static bool SafeIsPathRooted(string? path)
        {
            if (string.IsNullOrWhiteSpace(path)) return false;
            try
            {
                return Path.IsPathRooted(path.Trim());
            }
            catch
            {
                return false;
            }
        }

        public static string SanitizePathToken(string? input, string fallback = "")
        {
            if (string.IsNullOrWhiteSpace(input)) return fallback;
            char[] invalid = Path.GetInvalidFileNameChars();
            var sb = new StringBuilder(input.Length);
            foreach (char c in input.Trim())
            {
                if (Array.IndexOf(invalid, c) < 0 && c != '/' && c != '\\')
                    sb.Append(c);
            }
            string cleaned = sb.ToString().Trim('.');
            return string.IsNullOrEmpty(cleaned) ? fallback : cleaned;
        }

        public static string GetMachineFolder(AppConfig config, string machineName)
        {
            return machineName switch
            {
                "Machine A" => config.MachineA,
                "Machine B" => config.MachineB,
                "Machine D" => config.MachineD,
                _ => config.MachineC
            };
        }

        public static string GetNetworkVoyage(AppConfig? config)
        {
            string networkFile = AppConfig.ResolveMasterFilePath(config?.MasterSyncFolder);
            try
            {
                if (File.Exists(networkFile))
                {
                    string v = Program.SafeReadAllLines(networkFile).FirstOrDefault()?.Trim() ?? "";
                    if (!string.IsNullOrEmpty(v) && !v.StartsWith("{")) return v.ToUpperInvariant();
                }
            }
            catch { }
            return (config != null && !string.IsNullOrWhiteSpace(config.CurrentVoyage))
                ? config.CurrentVoyage.Trim().ToUpperInvariant()
                : "PO101126";
        }

        public static DateTime? GetCruiseCutoffDateTime(string voyage)
        {
            string clean = (voyage ?? "").Trim();
            if (clean.Length < 6) return null;
            string datePart = clean.Substring(clean.Length - 6);
            if (DateTime.TryParseExact(datePart, "MMddyy", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateTime parsedDate))
            {
                return parsedDate.Date.AddHours(12);
            }
            return null;
        }

        public static bool IsOrderFileWithinCruiseWindow(string filePath, DateTime? cutoffDateTime)
        {
            if (!cutoffDateTime.HasValue) return true;
            try
            {
                var fi = new FileInfo(filePath);
                if (!fi.Exists) return false;
                DateTime fileTime = fi.CreationTime > fi.LastWriteTime ? fi.CreationTime : fi.LastWriteTime;
                return fileTime >= cutoffDateTime.Value;
            }
            catch { return false; }
        }

        public static string HtmlEncode(string? value) => WebUtility.HtmlEncode(value ?? string.Empty);

        public static string StripHtmlTags(string input)
        {
            if (string.IsNullOrEmpty(input)) return string.Empty;
            string withPipes = HtmlBrRegex.Replace(input, " | ");
            string stripped = HtmlTagRegex.Replace(withPipes, string.Empty);
            return WebUtility.HtmlDecode(stripped).Trim();
        }

        public static string[] ParseCsvLine(string line)
        {
            var result = new List<string>();
            bool inQuotes = false;
            var currentField = new StringBuilder();
            for (int i = 0; i < line.Length; i++)
            {
                char c = line[i];
                if (c == '\"')
                {
                    if (inQuotes && i + 1 < line.Length && line[i + 1] == '\"')
                    {
                        currentField.Append('\"');
                        i++;
                    }
                    else
                    {
                        inQuotes = !inQuotes;
                    }
                }
                else if (c == ',' && !inQuotes)
                {
                    result.Add(currentField.ToString());
                    currentField.Clear();
                }
                else
                {
                    currentField.Append(c);
                }
            }
            result.Add(currentField.ToString());
            return result.ToArray();
        }

        public static string GetUnifiedHistoryFilePath(AppConfig config, string? voyageOverride = null)
        {
            string ordersDir = !string.IsNullOrWhiteSpace(config.OrdersFolder) ? config.OrdersFolder : @"Z:\PixelsOrder\Processed";
            string voyageName = string.IsNullOrWhiteSpace(voyageOverride) ? GetNetworkVoyage(config) : voyageOverride;
            return Path.Combine(ordersDir, voyageName + " Print History.xls");
        }

        public static List<HistoryRecord> ReadHistoryRecordsFromFile(string filePath)
        {
            var records = new List<HistoryRecord>();
            if (!File.Exists(filePath)) return records;

            try
            {
                string content = Program.SafeReadAllText(filePath);
                if (string.IsNullOrWhiteSpace(content)) return records;

                if (content.IndexOf("<table", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    foreach (Match rowMatch in HtmlRowRegex.Matches(content))
                    {
                        string rowHtml = rowMatch.Groups[1].Value;
                        if (rowHtml.IndexOf("<th", StringComparison.OrdinalIgnoreCase) >= 0) continue;

                        var cells = HtmlCellRegex.Matches(rowHtml)
                            .Cast<Match>()
                            .Select(m => StripHtmlTags(m.Groups[1].Value))
                            .ToList();

                        if (cells.Count >= 6)
                        {
                            records.Add(new HistoryRecord
                            {
                                Timestamp = cells[0],
                                OrderId = cells[1],
                                Cabin = cells[2],
                                Machine = cells[3],
                                PrintSize = cells[4],
                                Quantity = cells[5],
                                Category = cells.Count >= 8 ? cells[6] : "Manual Order",
                                FilesRaw = cells.Count >= 8 ? cells[7] : (cells.Count == 7 ? cells[6] : "")
                            });
                        }
                    }
                }
                else
                {
                    var lines = content.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries).Skip(1);
                    foreach (var line in lines)
                    {
                        var parts = ParseCsvLine(line);
                        if (parts.Length >= 6)
                        {
                            records.Add(new HistoryRecord
                            {
                                Timestamp = parts[0].Trim('"'),
                                OrderId = parts[1].Trim('"'),
                                Cabin = parts[2].Trim('"'),
                                Machine = parts[3].Trim('"'),
                                PrintSize = parts[4].Trim('"'),
                                Quantity = parts[5].Trim('"'),
                                Category = parts.Length >= 8 ? parts[6].Trim('"') : "Manual Order",
                                FilesRaw = parts.Length >= 8 ? parts[7].Trim('"') : (parts.Length == 7 ? parts[6].Trim('"') : "")
                            });
                        }
                    }
                }
            }
            catch { }

            return records;
        }

        public static void WriteUnifiedBorderedHistoryFile(AppConfig config, string voyageName, List<HistoryRecord> records)
        {
            string ordersDir = !string.IsNullOrWhiteSpace(config.OrdersFolder) ? config.OrdersFolder : @"Z:\PixelsOrder\Processed";
            Directory.CreateDirectory(ordersDir);

            string xlsPath = Path.Combine(ordersDir, voyageName + " Print History.xls");
            if (File.Exists(xlsPath))
            {
                try { File.SetAttributes(xlsPath, File.GetAttributes(xlsPath) & ~FileAttributes.ReadOnly); } catch { }
            }

            var html = new StringBuilder();
            html.AppendLine("<html xmlns:o=\"urn:schemas-microsoft-com:office:office\" xmlns:x=\"urn:schemas-microsoft-com:office:excel\" xmlns=\"http://www.w3.org/TR/REC-html40\">");
            html.AppendLine("<head><meta charset='utf-8'>");
            html.AppendLine("<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Print History</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->");
            html.AppendLine("<style>");
            html.AppendLine("table { border-collapse: collapse; font-family: 'Segoe UI', Arial, sans-serif; font-size: 10pt; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }");
            html.AppendLine("th { background-color: #1F4E78; color: #FFFFFF; font-weight: bold; border: 1px solid #000000; padding: 6px 12px; text-align: center; vertical-align: middle; white-space: nowrap; }");
            html.AppendLine("td { border: 1px solid #000000; padding: 5px 10px; vertical-align: middle; text-align: center; white-space: nowrap; mso-number-format: '\\@'; }");
            html.AppendLine(".files { text-align: left; vertical-align: top; white-space: nowrap; border: 1px solid #000000; }");
            html.AppendLine("</style></head><body>");
            html.AppendLine("<h2 style=\"font-family: 'Segoe UI', Arial, sans-serif; color: #1F4E78;\">Voyage " + HtmlEncode(voyageName) + " - Laboratory Print History &amp; Report</h2>");
            html.AppendLine("<table border=\"1\" cellpadding=\"5\" cellspacing=\"0\" style=\"border-collapse: collapse; border: 1px solid #000000;\">");
            html.AppendLine("<tr>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Date &amp; Time</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Order ID</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Cabin Number</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Assigned Printer</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Print Size</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Quantity</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Order Category</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">File Name(s)</th>");
            html.AppendLine("</tr>");

            int rowIndex = 0;
            foreach (var r in records)
            {
                string bgStyle = (rowIndex % 2 == 1) ? " background-color: #F2F5F8;" : " background-color: #FFFFFF;";
                string formattedFiles = string.Join("<br>", r.FilesRaw.Split(new[] { " | " }, StringSplitOptions.RemoveEmptyEntries).Select(HtmlEncode));
                html.AppendLine("<tr>");
                html.AppendLine("<td style=\"border: 1px solid #000000;" + bgStyle + "\">" + HtmlEncode(r.Timestamp) + "</td>");
                html.AppendLine("<td style=\"border: 1px solid #000000;" + bgStyle + "\">" + HtmlEncode(r.OrderId) + "</td>");
                html.AppendLine("<td style=\"border: 1px solid #000000;" + bgStyle + "\">" + HtmlEncode(r.Cabin) + "</td>");
                html.AppendLine("<td style=\"border: 1px solid #000000;" + bgStyle + "\">" + HtmlEncode(r.Machine) + "</td>");
                html.AppendLine("<td style=\"border: 1px solid #000000;" + bgStyle + "\">" + HtmlEncode(r.PrintSize) + "</td>");
                html.AppendLine("<td style=\"border: 1px solid #000000;" + bgStyle + "\">" + HtmlEncode(r.Quantity) + "</td>");
                html.AppendLine("<td style=\"border: 1px solid #000000;" + bgStyle + "\">" + HtmlEncode(r.Category) + "</td>");
                html.AppendLine("<td class=\"files\" style=\"border: 1px solid #000000; text-align: left;" + bgStyle + "\">" + formattedFiles + "</td>");
                html.AppendLine("</tr>");
                rowIndex++;
            }

            html.AppendLine("</table></body></html>");
            string finalHtml = html.ToString();
            string tempXlsPath = xlsPath + "." + Environment.MachineName + ".tmp";
            bool atomicReplaced = false;
            try
            {
                Program.SafeWriteAllText(tempXlsPath, finalHtml);
                for (int attempt = 1; attempt <= 5; attempt++)
                {
                    try
                    {
                        if (File.Exists(xlsPath)) File.Delete(xlsPath);
                        File.Move(tempXlsPath, xlsPath);
                        atomicReplaced = true;
                        break;
                    }
                    catch (IOException) when (attempt < 5)
                    {
                        Thread.Sleep(120 * attempt);
                    }
                }
            }
            catch
            {
                atomicReplaced = false;
            }
            finally
            {
                if (!atomicReplaced)
                {
                    try { if (File.Exists(tempXlsPath)) File.Delete(tempXlsPath); } catch { }
                    Program.SafeWriteAllText(xlsPath, finalHtml);
                }
            }

            try
            {
                string oldCsv = Path.Combine(ordersDir, voyageName + " Print History.csv");
                string oldReport = Path.Combine(ordersDir, voyageName + " Print Report.xls");
                if (File.Exists(oldCsv)) File.Delete(oldCsv);
                if (File.Exists(oldReport))
                {
                    File.SetAttributes(oldReport, File.GetAttributes(oldReport) & ~FileAttributes.ReadOnly);
                    File.Delete(oldReport);
                }
            }
            catch { }
        }

        public static string GetUnifiedCanvasHistoryFilePath(AppConfig config, string? voyageOverride = null)
        {
            string ordersDir = !string.IsNullOrWhiteSpace(config.OrdersFolder) ? config.OrdersFolder : @"Z:\PixelsOrder\Processed";
            string voyageName = string.IsNullOrWhiteSpace(voyageOverride) ? GetNetworkVoyage(config) : voyageOverride;
            return Path.Combine(ordersDir, voyageName + " Canvas History.xls");
        }

        public static List<CanvasHistoryRecord> ReadCanvasHistoryRecordsFromFile(string filePath, string? printshopFolder = null)
        {
            var records = new List<CanvasHistoryRecord>();
            if (!File.Exists(filePath)) return records;

            HashSet<string>? existingPrintshopFiles = null;
            bool printshopChecked = false;
            try
            {
                if (!string.IsNullOrWhiteSpace(printshopFolder) && Directory.Exists(printshopFolder))
                {
                    existingPrintshopFiles = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                    foreach (string f in Directory.EnumerateFiles(printshopFolder))
                    {
                        string fn = SafeGetFileName(f);
                        if (!string.IsNullOrEmpty(fn)) existingPrintshopFiles.Add(fn);
                    }
                    printshopChecked = true;
                }
            }
            catch { }

            try
            {
                string content = Program.SafeReadAllText(filePath);
                if (string.IsNullOrWhiteSpace(content)) return records;

                if (content.IndexOf("<table", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    foreach (Match rowMatch in HtmlRowRegex.Matches(content))
                    {
                        string rowHtml = rowMatch.Groups[1].Value;
                        if (rowHtml.IndexOf("<th", StringComparison.OrdinalIgnoreCase) >= 0) continue;

                        var cells = HtmlCellRegex.Matches(rowHtml)
                            .Cast<Match>()
                            .Select(m => StripHtmlTags(m.Groups[1].Value))
                            .ToList();

                        if (cells.Count >= 7)
                        {
                            string postedFile = cells.Count >= 8 ? cells[7] : "";
                            string srcPath = cells.Count >= 9 ? cells[8] : "";
                            bool existsInPrintshop = !printshopChecked ||
                                (!string.IsNullOrWhiteSpace(postedFile) && existingPrintshopFiles!.Contains(postedFile));

                            records.Add(new CanvasHistoryRecord
                            {
                                Timestamp = cells[0],
                                CanvasNumber = cells[1],
                                Cabin = cells[2],
                                Size = cells[3],
                                PhotoName = cells[4],
                                Seller = cells[5],
                                SourceType = string.IsNullOrWhiteSpace(cells[6]) ? "Manual" : cells[6],
                                PostedFileName = postedFile,
                                SourcePath = srcPath,
                                ExistsInPrintshop = existsInPrintshop
                            });
                        }
                    }
                }
            }
            catch { }

            return records;
        }

        public static void WriteUnifiedCanvasHistoryFile(AppConfig config, string voyageName, List<CanvasHistoryRecord> records)
        {
            string ordersDir = !string.IsNullOrWhiteSpace(config.OrdersFolder) ? config.OrdersFolder : @"Z:\PixelsOrder\Processed";
            Directory.CreateDirectory(ordersDir);

            string xlsPath = Path.Combine(ordersDir, voyageName + " Canvas History.xls");
            if (File.Exists(xlsPath))
            {
                try { File.SetAttributes(xlsPath, File.GetAttributes(xlsPath) & ~FileAttributes.ReadOnly); } catch { }
            }

            var html = new StringBuilder();
            html.AppendLine("<html xmlns:o=\"urn:schemas-microsoft-com:office:office\" xmlns:x=\"urn:schemas-microsoft-com:office:excel\" xmlns=\"http://www.w3.org/TR/REC-html40\">");
            html.AppendLine("<head><meta charset='utf-8'>");
            html.AppendLine("<!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>Canvas History</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]-->");
            html.AppendLine("<style>");
            html.AppendLine("table { border-collapse: collapse; font-family: 'Segoe UI', Arial, sans-serif; font-size: 10pt; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }");
            html.AppendLine("th { background-color: #1F4E78; color: #FFFFFF; font-weight: bold; border: 1px solid #000000; padding: 6px 12px; text-align: center; vertical-align: middle; white-space: nowrap; }");
            html.AppendLine("td { border: 1px solid #000000; padding: 5px 10px; vertical-align: middle; text-align: center; white-space: nowrap; mso-number-format: '\\@'; }");
            html.AppendLine(".path { text-align: left; white-space: nowrap; border: 1px solid #000000; }");
            html.AppendLine("</style></head><body>");
            html.AppendLine("<h2 style=\"font-family: 'Segoe UI', Arial, sans-serif; color: #1F4E78;\">Voyage " + HtmlEncode(voyageName) + " - Posted Canvas History &amp; Report</h2>");
            html.AppendLine("<table border=\"1\" cellpadding=\"5\" cellspacing=\"0\" style=\"border-collapse: collapse; border: 1px solid #000000;\">");
            html.AppendLine("<tr>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Date &amp; Time</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Canvas No.</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Cabin Number</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Canvas Size</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Photo File</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Seller</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Source</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Posted File Name</th>");
            html.AppendLine("<th style=\"background-color: #1F4E78; color: #ffffff; border: 1px solid #000000;\">Original Source Path</th>");
            html.AppendLine("</tr>");

            int rowIndex = 0;
            foreach (var r in records)
            {
                string bgStyle = (rowIndex % 2 == 1) ? " background-color: #F2F5F8;" : " background-color: #FFFFFF;";
                html.AppendLine("<tr>");
                html.AppendLine("<td style=\"border: 1px solid #000000;" + bgStyle + "\">" + HtmlEncode(r.Timestamp) + "</td>");
                html.AppendLine("<td style=\"border: 1px solid #000000;" + bgStyle + "\">" + HtmlEncode(r.CanvasNumber) + "</td>");
                html.AppendLine("<td style=\"border: 1px solid #000000;" + bgStyle + "\">" + HtmlEncode(r.Cabin) + "</td>");
                html.AppendLine("<td style=\"border: 1px solid #000000;" + bgStyle + "\">" + HtmlEncode(r.Size) + "</td>");
                html.AppendLine("<td style=\"border: 1px solid #000000;" + bgStyle + "\">" + HtmlEncode(r.PhotoName) + "</td>");
                html.AppendLine("<td style=\"border: 1px solid #000000;" + bgStyle + "\">" + HtmlEncode(r.Seller) + "</td>");
                html.AppendLine("<td style=\"border: 1px solid #000000;" + bgStyle + "\">" + HtmlEncode(r.SourceType) + "</td>");
                html.AppendLine("<td class=\"path\" style=\"border: 1px solid #000000; text-align: left;" + bgStyle + "\">" + HtmlEncode(r.PostedFileName) + "</td>");
                html.AppendLine("<td class=\"path\" style=\"border: 1px solid #000000; text-align: left;" + bgStyle + "\">" + HtmlEncode(r.SourcePath) + "</td>");
                html.AppendLine("</tr>");
                rowIndex++;
            }

            html.AppendLine("</table></body></html>");
            string finalHtml = html.ToString();
            string tempXlsPath = xlsPath + "." + Environment.MachineName + ".tmp";
            bool atomicReplaced = false;
            try
            {
                Program.SafeWriteAllText(tempXlsPath, finalHtml);
                for (int attempt = 1; attempt <= 5; attempt++)
                {
                    try
                    {
                        if (File.Exists(xlsPath)) File.Delete(xlsPath);
                        File.Move(tempXlsPath, xlsPath);
                        atomicReplaced = true;
                        break;
                    }
                    catch (IOException) when (attempt < 5)
                    {
                        Thread.Sleep(120 * attempt);
                    }
                }
            }
            catch
            {
                atomicReplaced = false;
            }
            finally
            {
                if (!atomicReplaced)
                {
                    try { if (File.Exists(tempXlsPath)) File.Delete(tempXlsPath); } catch { }
                    Program.SafeWriteAllText(xlsPath, finalHtml);
                }
            }
        }

        public static bool IsPathUnderFolder(string? fullPath, string? folderRoot)
        {
            if (string.IsNullOrWhiteSpace(fullPath) || string.IsNullOrWhiteSpace(folderRoot)) return false;
            string cleanPath = fullPath.Trim().Replace('/', '\\');
            string cleanRoot = folderRoot.Trim().Replace('/', '\\').TrimEnd('\\');
            if (cleanRoot.Length == 0) return false;
            if (cleanPath.Equals(cleanRoot, StringComparison.OrdinalIgnoreCase)) return true;
            return cleanPath.StartsWith(cleanRoot + "\\", StringComparison.OrdinalIgnoreCase);
        }

        public static int GetPhotoSourcePriority(string? fullPath, string? printedFolder, string? downloadsFolder)
        {
            if (IsPathUnderFolder(fullPath, printedFolder)) return 0;
            if (IsPathUnderFolder(fullPath, downloadsFolder)) return 1;
            return 2;
        }

        public static List<string> DeduplicatePathsByFileName(
            IEnumerable<string> paths,
            string? printedFolder,
            string? downloadsFolder,
            bool sortByFileName = true)
        {
            var winners = new Dictionary<string, (string Path, int Priority, int Order)>(StringComparer.OrdinalIgnoreCase);
            int seq = 0;

            foreach (string raw in paths)
            {
                if (string.IsNullOrWhiteSpace(raw)) continue;
                string fn = SafeGetFileName(raw).Trim();
                if (string.IsNullOrEmpty(fn)) continue;

                int prio = GetPhotoSourcePriority(raw, printedFolder, downloadsFolder);
                if (winners.TryGetValue(fn, out var existing))
                {
                    if (prio < existing.Priority)
                    {
                        winners[fn] = (raw, prio, existing.Order);
                    }
                }
                else
                {
                    winners[fn] = (raw, prio, seq++);
                }
            }

            return sortByFileName
                ? winners.Values
                    .OrderBy(v => Path.GetFileName(v.Path), StringComparer.OrdinalIgnoreCase)
                    .Select(v => v.Path)
                    .ToList()
                : winners.Values
                    .OrderBy(v => v.Order)
                    .Select(v => v.Path)
                    .ToList();
        }

        public static void CopyFileSharedBuffered(string sourcePath, string destPath, int bufferSize = 65536)
        {
            string? destDir = Path.GetDirectoryName(destPath);
            if (!string.IsNullOrWhiteSpace(destDir)) Directory.CreateDirectory(destDir);

            const int maxAttempts = 4;
            for (int attempt = 1; ; attempt++)
            {
                byte[] buffer = ArrayPool<byte>.Shared.Rent(bufferSize);
                try
                {
                    using var src = new FileStream(
                        sourcePath,
                        FileMode.Open,
                        FileAccess.Read,
                        FileShare.ReadWrite | FileShare.Delete,
                        bufferSize,
                        FileOptions.SequentialScan);
                    using var dst = new FileStream(
                        destPath,
                        FileMode.Create,
                        FileAccess.Write,
                        FileShare.None,
                        bufferSize,
                        FileOptions.SequentialScan);

                    int read;
                    while ((read = src.Read(buffer, 0, bufferSize)) > 0)
                    {
                        dst.Write(buffer, 0, read);
                    }
                    return;
                }
                catch (IOException) when (attempt < maxAttempts)
                {
                    Thread.Sleep(120 * attempt);
                }
                finally
                {
                    ArrayPool<byte>.Shared.Return(buffer);
                }
            }
        }

        private static bool ShouldSkipEnumeratedDirectory(string dirPath)
        {
            try
            {
                string name = Path.GetFileName(dirPath);
                if (string.IsNullOrEmpty(name)) return false;
                if (name.StartsWith("$", StringComparison.OrdinalIgnoreCase) ||
                    name.Equals("System Volume Information", StringComparison.OrdinalIgnoreCase))
                {
                    return true;
                }
                FileAttributes attrs = File.GetAttributes(dirPath);
                if ((attrs & FileAttributes.ReparsePoint) != 0) return true;
            }
            catch { }
            return false;
        }

        public static IEnumerable<string> FastEnumerateImageFiles(string root, CancellationToken token)
        {
            if (string.IsNullOrWhiteSpace(root)) yield break;
            var pending = new Stack<string>();
            var visited = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            pending.Push(root);
            visited.Add(root);

            while (pending.Count > 0)
            {
                if (token.IsCancellationRequested) yield break;
                string current = pending.Pop();

                IEnumerator<string>? fileEnum = null;
                try { fileEnum = Directory.EnumerateFiles(current).GetEnumerator(); } catch { }

                if (fileEnum != null)
                {
                    try
                    {
                        while (true)
                        {
                            if (token.IsCancellationRequested) yield break;
                            string file;
                            try
                            {
                                if (!fileEnum.MoveNext()) break;
                                file = fileEnum.Current;
                            }
                            catch
                            {
                                break;
                            }

                            string fileName = Path.GetFileName(file);
                            if (fileName.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) >= 0) continue;
                            string ext = Path.GetExtension(file);
                            if (ImageExtensions.Contains(ext) || ExactPhotoRegex.IsMatch(fileName))
                                yield return file;
                        }
                    }
                    finally
                    {
                        try { fileEnum.Dispose(); } catch { }
                    }
                }

                IEnumerator<string>? dirEnum = null;
                try { dirEnum = Directory.EnumerateDirectories(current).GetEnumerator(); } catch { }

                if (dirEnum != null)
                {
                    try
                    {
                        while (true)
                        {
                            if (token.IsCancellationRequested) yield break;
                            string dir;
                            try
                            {
                                if (!dirEnum.MoveNext()) break;
                                dir = dirEnum.Current;
                            }
                            catch
                            {
                                break;
                            }

                            if (ShouldSkipEnumeratedDirectory(dir)) continue;
                            if (visited.Add(dir)) pending.Push(dir);
                        }
                    }
                    finally
                    {
                        try { dirEnum.Dispose(); } catch { }
                    }
                }
            }
        }

        /// <summary>
        /// Multi-core parallel recursive image enumerator: scans root files directly, then fans out
        /// top-level subdirectories across bounded CPU worker threads so large SMB/local trees scan
        /// several times faster with identical file filtering and cancellation semantics.
        /// </summary>
        public static void FastEnumerateImageFilesParallel(string root, Action<string> onFile, CancellationToken token)
        {
            if (string.IsNullOrWhiteSpace(root) || token.IsCancellationRequested || !Directory.Exists(root))
                return;

            // 1. Scan files directly in root
            try
            {
                foreach (string file in Directory.EnumerateFiles(root))
                {
                    if (token.IsCancellationRequested) return;
                    string fileName = SafeGetFileName(file);
                    if (fileName.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) >= 0) continue;
                    string ext = Path.GetExtension(fileName);
                    if (ImageExtensions.Contains(ext) || ExactPhotoRegex.IsMatch(fileName))
                    {
                        onFile(file);
                    }
                }
            }
            catch { }

            if (token.IsCancellationRequested) return;

            // 2. Collect top-level subdirectories and fan out across CPU cores (bounded to stay polite to SMB shares)
            var topDirs = new List<string>();
            try
            {
                foreach (string dir in Directory.EnumerateDirectories(root))
                {
                    if (token.IsCancellationRequested) return;
                    if (!ShouldSkipEnumeratedDirectory(dir))
                    {
                        topDirs.Add(dir);
                    }
                }
            }
            catch { }

            if (topDirs.Count == 0 || token.IsCancellationRequested) return;

            if (topDirs.Count == 1)
            {
                foreach (string file in FastEnumerateImageFiles(topDirs[0], token))
                {
                    if (token.IsCancellationRequested) break;
                    onFile(file);
                }
                return;
            }

            int maxWorkers = Math.Max(2, Math.Min(Environment.ProcessorCount, 6));
            try
            {
                Parallel.ForEach(
                    topDirs,
                    new ParallelOptions
                    {
                        MaxDegreeOfParallelism = maxWorkers,
                        CancellationToken = token
                    },
                    subDir =>
                    {
                        foreach (string file in FastEnumerateImageFiles(subDir, token))
                        {
                            if (token.IsCancellationRequested) break;
                            onFile(file);
                        }
                    }
                );
            }
            catch (OperationCanceledException) { }
        }

        public static HubCanvasItem ParseHubCanvasFile(string fullPath)
        {
            string fileName = Path.GetFileName(fullPath);
            string baseName = Path.GetFileNameWithoutExtension(fullPath);
            string[] parts = baseName.Split(new[] { '_' }, StringSplitOptions.RemoveEmptyEntries);

            string cabin = "";
            string size = "16x20";
            string photoName = baseName;
            string seller = "APP";

            if (parts.Length >= 4)
            {
                cabin = parts[0].Trim();
                size = parts[1].Trim();
                seller = parts[parts.Length - 1].Trim();
                photoName = string.Join("_", parts.Skip(2).Take(parts.Length - 3)).Trim();
            }
            else if (parts.Length == 3)
            {
                cabin = parts[0].Trim();
                size = parts[1].Trim();
                photoName = parts[2].Trim();
            }
            else if (parts.Length == 2)
            {
                cabin = parts[0].Trim();
                photoName = parts[1].Trim();
            }

            return new HubCanvasItem
            {
                FileName = fileName,
                FullPath = fullPath,
                Cabin = cabin,
                CanvasSize = size,
                PhotoName = photoName,
                Seller = string.IsNullOrWhiteSpace(seller) ? "APP" : seller
            };
        }

        public static string ExtractCabinFastFromHeader(string txtFile)
        {
            for (int attempt = 1; attempt <= 3; attempt++)
            {
                try
                {
                    using var fs = new FileStream(txtFile, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete, 4096);
                    using var reader = new StreamReader(fs, Encoding.UTF8);
                    for (int i = 0; i < 25; i++)
                    {
                        string? line = reader.ReadLine();
                        if (line == null) break;
                        var cm = CabinMatchRegex.Match(line);
                        if (cm.Success) return cm.Groups[1].Value.Trim();
                    }
                    return string.Empty;
                }
                catch (IOException) when (attempt < 3) { Thread.Sleep(50); }
                catch { return string.Empty; }
            }
            return string.Empty;
        }

        public static string ExtractCabinFromText(string fullText)
        {
            if (string.IsNullOrWhiteSpace(fullText)) return string.Empty;
            using var reader = new StringReader(fullText);
            for (int i = 0; i < 40; i++)
            {
                string? line = reader.ReadLine();
                if (line == null) break;
                var cm = CabinMatchRegex.Match(line);
                if (cm.Success) return cm.Groups[1].Value.Trim();
            }
            var fallback = CabinMatchRegex.Match(fullText);
            return fallback.Success ? fallback.Groups[1].Value.Trim() : string.Empty;
        }

        public static bool ShouldSkipSubfolderDuringOrderScan(DirectoryInfo sd, DateTime? cruiseCutoff)
        {
            string name = sd.Name;
            if (name.Equals("Downloads", StringComparison.OrdinalIgnoreCase) ||
                name.Equals("Printed", StringComparison.OrdinalIgnoreCase) ||
                name.Equals("Prints", StringComparison.OrdinalIgnoreCase) ||
                name.Equals("Printshop", StringComparison.OrdinalIgnoreCase) ||
                name.Equals("Done", StringComparison.OrdinalIgnoreCase) ||
                name.StartsWith("$", StringComparison.OrdinalIgnoreCase))
            {
                return true;
            }

            if (cruiseCutoff.HasValue && name.Length == 8 && name.StartsWith("20", StringComparison.Ordinal))
            {
                if (DateTime.TryParseExact(name, "yyyyMMdd", CultureInfo.InvariantCulture, DateTimeStyles.None, out DateTime folderDate))
                {
                    if (folderDate.Date < cruiseCutoff.Value.Date)
                        return true;
                }
            }
            return false;
        }

        public static HashSet<string> ExtractOrderPhotoFileNames(string fullText)
        {
            var photoNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            if (string.IsNullOrWhiteSpace(fullText)) return photoNames;

            string[] lines = fullText.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
            foreach (var line in lines)
            {
                int fpIdx = line.IndexOf("FilePath", StringComparison.OrdinalIgnoreCase);
                if (fpIdx >= 0)
                {
                    int eqIdx = line.IndexOf('=', fpIdx);
                    if (eqIdx >= 0)
                    {
                        string rawPath = line.Substring(eqIdx + 1).Trim().Trim('"', '\'');
                        string fName = SafeGetFileName(rawPath);
                        if (!string.IsNullOrEmpty(fName) && fName.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) < 0)
                            photoNames.Add(fName);
                    }
                }
            }

            if (photoNames.Count == 0)
            {
                foreach (Match m in PhotoRegex.Matches(fullText))
                {
                    string fName = SafeGetFileName(m.Groups[1].Value.Trim());
                    if (!string.IsNullOrEmpty(fName) && fName.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) < 0)
                        photoNames.Add(fName);
                }
            }

            return photoNames;
        }

        public static int CompareOrderIdsAscending(string? a, string? b)
        {
            string left = (a ?? string.Empty).Trim();
            string right = (b ?? string.Empty).Trim();
            if (long.TryParse(left, NumberStyles.Integer, CultureInfo.InvariantCulture, out long leftNum) &&
                long.TryParse(right, NumberStyles.Integer, CultureInfo.InvariantCulture, out long rightNum))
            {
                int cmp = leftNum.CompareTo(rightNum);
                if (cmp != 0) return cmp;
            }
            return StringComparer.OrdinalIgnoreCase.Compare(left, right);
        }

        public static string BuildOrderPhotoSetSignature(IEnumerable<string>? filePaths)
        {
            if (filePaths == null) return string.Empty;
            var uniqueNames = new HashSet<string>(StringComparer.Ordinal);
            foreach (string fp in filePaths)
            {
                if (string.IsNullOrWhiteSpace(fp)) continue;
                string fName = SafeGetFileName(fp.Trim());
                if (!string.IsNullOrEmpty(fName) && fName.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) < 0)
                {
                    uniqueNames.Add(fName.ToLowerInvariant());
                }
            }
            if (uniqueNames.Count == 0) return string.Empty;
            var sorted = uniqueNames.OrderBy(n => n, StringComparer.Ordinal);
            return string.Join("|", sorted);
        }

        /// <summary>
        /// Collapses duplicate non-history Pixels orders that share the exact same non-empty photo set
        /// in memory, keeping the lowest Order ID number (e.g. 1111113 over 1111114), while preserving
        /// all orders printed through LabTools or recorded in Unified Print History (IsFromHistory == true).
        /// Never modifies or moves any .txt files on disk.
        /// </summary>
        public static List<CabinOrderInfo> DeduplicateOrdersByPhotoSetKeepLowestId(IEnumerable<CabinOrderInfo> orders)
        {
            var winnersBySignature = new Dictionary<string, CabinOrderInfo>(StringComparer.Ordinal);
            var preservedHistory = new List<CabinOrderInfo>();
            var seenHistoryIds = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var unkeyed = new List<CabinOrderInfo>();

            foreach (var order in orders)
            {
                if (order == null) continue;
                if (order.IsFromHistory)
                {
                    string idKey = (order.OrderId ?? string.Empty).Trim();
                    if (string.IsNullOrEmpty(idKey) || seenHistoryIds.Add(idKey))
                    {
                        preservedHistory.Add(order);
                    }
                    continue;
                }

                string signature = BuildOrderPhotoSetSignature(order.FilePaths);
                if (string.IsNullOrEmpty(signature))
                {
                    unkeyed.Add(order);
                    continue;
                }

                if (!winnersBySignature.TryGetValue(signature, out CabinOrderInfo? existing) ||
                    CompareOrderIdsAscending(order.OrderId, existing.OrderId) < 0)
                {
                    winnersBySignature[signature] = order;
                }
            }

            var result = new List<CabinOrderInfo>(preservedHistory.Count + winnersBySignature.Count + unkeyed.Count);
            result.AddRange(preservedHistory);
            result.AddRange(winnersBySignature.Values);
            result.AddRange(unkeyed);
            result.Sort((a, b) => CompareOrderIdsAscending(b.OrderId, a.OrderId));
            return result;
        }

        /// <summary>
        /// Strictly read-only scan of ordersDir to check if an order with a lower Order ID number
        /// contains the exact same photo filename set. Never creates folders or modifies/moves .txt files.
        /// </summary>
        public static string FindLowestMatchingOrderIdReadOnly(
            string ordersDir,
            string currentBestOrderId,
            string? currentOrderSourcePath,
            HashSet<string> targetPhotos,
            DateTime? cruiseCutoff,
            CancellationToken token)
        {
            string bestOrderId = currentBestOrderId;
            if (targetPhotos.Count == 0 || string.IsNullOrWhiteSpace(ordersDir) || !Directory.Exists(ordersDir))
                return bestOrderId;

            var candidates = new List<(string TxtPath, string OrderId)>();
            var pendingDirs = new Stack<DirectoryInfo>();
            var visitedDirs = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            pendingDirs.Push(new DirectoryInfo(ordersDir));
            visitedDirs.Add(ordersDir);

            while (pendingDirs.Count > 0)
            {
                if (token.IsCancellationRequested) break;
                DirectoryInfo currDir = pendingDirs.Pop();

                IEnumerator<string>? txtEnum = null;
                try { txtEnum = Directory.EnumerateFiles(currDir.FullName, "*.txt", SearchOption.TopDirectoryOnly).GetEnumerator(); } catch { }

                if (txtEnum != null)
                {
                    try
                    {
                        while (true)
                        {
                            if (token.IsCancellationRequested) break;
                            string txtPath;
                            try
                            {
                                if (!txtEnum.MoveNext()) break;
                                txtPath = txtEnum.Current;
                            }
                            catch { break; }

                            if (!string.IsNullOrWhiteSpace(currentOrderSourcePath) &&
                                txtPath.Equals(currentOrderSourcePath, StringComparison.OrdinalIgnoreCase))
                            {
                                continue;
                            }

                            string candidateOrderId = SafeGetFileNameWithoutExtension(txtPath).Trim();
                            if (string.IsNullOrEmpty(candidateOrderId) ||
                                !OrderSearchRegex.IsMatch(candidateOrderId))
                            {
                                continue;
                            }

                            // Only inspect candidates with a strictly lower Order ID number
                            if (CompareOrderIdsAscending(candidateOrderId, bestOrderId) >= 0)
                            {
                                continue;
                            }

                            if (!IsOrderFileWithinCruiseWindow(txtPath, cruiseCutoff)) continue;
                            candidates.Add((txtPath, candidateOrderId));
                        }
                    }
                    finally
                    {
                        try { txtEnum.Dispose(); } catch { }
                    }
                }

                IEnumerator<DirectoryInfo>? subEnum = null;
                try { subEnum = currDir.EnumerateDirectories().GetEnumerator(); } catch { }

                if (subEnum != null)
                {
                    try
                    {
                        while (true)
                        {
                            if (token.IsCancellationRequested) break;
                            DirectoryInfo sd;
                            try
                            {
                                if (!subEnum.MoveNext()) break;
                                sd = subEnum.Current;
                            }
                            catch { break; }

                            if ((sd.Attributes & FileAttributes.ReparsePoint) != 0) continue;
                            if (ShouldSkipSubfolderDuringOrderScan(sd, cruiseCutoff)) continue;
                            if (visitedDirs.Add(sd.FullName)) pendingDirs.Push(sd);
                        }
                    }
                    finally
                    {
                        try { subEnum.Dispose(); } catch { }
                    }
                }
            }

            if (candidates.Count == 0 || token.IsCancellationRequested)
                return bestOrderId;

            // Evaluate lowest-ID candidates first across bounded CPU cores so we converge rapidly
            candidates.Sort((a, b) => CompareOrderIdsAscending(a.OrderId, b.OrderId));
            object bestLock = new object();
            int maxWorkers = Math.Max(2, Math.Min(Environment.ProcessorCount, 4));
            try
            {
                Parallel.ForEach(
                    candidates,
                    new ParallelOptions
                    {
                        MaxDegreeOfParallelism = maxWorkers,
                        CancellationToken = token
                    },
                    cand =>
                    {
                        if (token.IsCancellationRequested) return;
                        string snapshotBest;
                        lock (bestLock) { snapshotBest = bestOrderId; }
                        if (CompareOrderIdsAscending(cand.OrderId, snapshotBest) >= 0) return;

                        string content = Program.SafeReadAllText(cand.TxtPath);
                        if (string.IsNullOrWhiteSpace(content)) return;

                        var otherPhotos = ExtractOrderPhotoFileNames(content);
                        if (otherPhotos.Count == targetPhotos.Count && otherPhotos.SetEquals(targetPhotos))
                        {
                            lock (bestLock)
                            {
                                if (CompareOrderIdsAscending(cand.OrderId, bestOrderId) < 0)
                                {
                                    bestOrderId = cand.OrderId;
                                }
                            }
                        }
                    }
                );
            }
            catch (OperationCanceledException) { }

            return bestOrderId;
        }

        public static CabinOrderInfo ParseOrderFileContent(string filePath, string orderId, string cabin, string fullText, string printedDir)
        {
            var info = new CabinOrderInfo
            {
                OrderId = orderId,
                Cabin = cabin,
                SourcePath = filePath
            };

            var sizeMatch = SizeMatchRegex.Match(fullText);
            if (sizeMatch.Success) info.PrintSize = sizeMatch.Groups[1].Value.Trim();

            var printNameMatch = PrintNameMatchRegex.Match(fullText);
            if (printNameMatch.Success) info.PrintName = printNameMatch.Groups[1].Value.Trim();

            var typeMatch = OrderFirstNameRegex.Match(fullText);
            if (typeMatch.Success) info.OrderType = typeMatch.Groups[1].Value.Trim();

            var qtyMatch = OrderQtyRegex.Match(fullText);
            if (qtyMatch.Success && int.TryParse(qtyMatch.Groups[1].Value, out int q)) info.Qty = q;

            var rawFiles = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            string[] lines = fullText.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries);
            foreach (var line in lines)
            {
                int fpIdx = line.IndexOf("FilePath", StringComparison.OrdinalIgnoreCase);
                if (fpIdx >= 0)
                {
                    int eqIdx = line.IndexOf('=', fpIdx);
                    if (eqIdx >= 0)
                    {
                        string rawPath = line.Substring(eqIdx + 1).Trim().Trim('"', '\'');
                        if (!string.IsNullOrEmpty(rawPath) && rawPath.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) < 0)
                            rawFiles.Add(rawPath);
                    }
                }
            }

            if (rawFiles.Count == 0)
            {
                foreach (Match m in PhotoRegex.Matches(fullText))
                {
                    string fName = SafeGetFileName(m.Groups[1].Value.Trim());
                    if (!string.IsNullOrEmpty(fName) && fName.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) < 0)
                        rawFiles.Add(fName);
                }
            }

            var candidatePaths = new List<string>(rawFiles.Count);
            foreach (string item in rawFiles)
            {
                if (SafeIsPathRooted(item))
                {
                    candidatePaths.Add(item);
                }
                else
                {
                    string safeName = SafeGetFileName(item);
                    if (!string.IsNullOrEmpty(safeName))
                        candidatePaths.Add(Path.Combine(printedDir, safeName));
                }
            }

            info.FilePaths.AddRange(
                DeduplicatePathsByFileName(candidatePaths, printedDir, null, sortByFileName: false)
            );

            return info;
        }

        public static void AppendPrintBlocksForItem(AppConfig config, StringBuilder sb, string sizeName, int qty, string mediaType, string filePath, bool appendAuto4W, bool isFlattenedBorder)
        {
            if (isFlattenedBorder)
            {
                string cleanBorderSize = string.IsNullOrWhiteSpace(sizeName) ? "8x10" : sizeName.Trim();
                MediaSizeRule borderRule = config.GetEffectiveRule(cleanBorderSize);
                string resolvedSize = string.IsNullOrWhiteSpace(borderRule.Block1Size) ? cleanBorderSize : borderRule.Block1Size;
                string resolvedPrintName = string.IsNullOrWhiteSpace(borderRule.Block1PrintName) ? resolvedSize : borderRule.Block1PrintName;

                sb.AppendLine("Qty=" + qty);
                sb.AppendLine("Size=" + resolvedSize);
                sb.AppendLine("PrintName=" + resolvedPrintName);
                sb.AppendLine("Media=" + mediaType);
                sb.AppendLine("FilePath=" + filePath);
                sb.AppendLine();

                if (appendAuto4W)
                {
                    sb.AppendLine("Qty=" + qty);
                    sb.AppendLine("Size=4-Wallets (vert)");
                    sb.AppendLine("PrintName=4-Wallets (vert)");
                    sb.AppendLine("Media=Glossy");
                    sb.AppendLine("FilePath=" + filePath);
                    sb.AppendLine();
                }
                return;
            }

            MediaSizeRule rule = config.GetEffectiveRule(sizeName);

            sb.AppendLine("Qty=" + qty);
            sb.AppendLine("Size=" + rule.Block1Size);
            sb.AppendLine("PrintName=" + rule.Block1PrintName);
            sb.AppendLine("Media=" + mediaType);
            sb.AppendLine("FilePath=" + filePath);
            sb.AppendLine();

            if (rule.IsMultiBlock && !string.IsNullOrWhiteSpace(rule.Block2Size))
            {
                sb.AppendLine("Qty=" + qty);
                sb.AppendLine("Size=" + rule.Block2Size);
                sb.AppendLine("PrintName=" + (string.IsNullOrWhiteSpace(rule.Block2PrintName) ? rule.Block2Size : rule.Block2PrintName));
                sb.AppendLine("Media=" + mediaType);
                sb.AppendLine("FilePath=" + filePath);
                sb.AppendLine();
            }
            else if (appendAuto4W)
            {
                sb.AppendLine("Qty=" + qty);
                sb.AppendLine("Size=4-Wallets (vert)");
                sb.AppendLine("PrintName=4-Wallets (vert)");
                sb.AppendLine("Media=Glossy");
                sb.AppendLine("FilePath=" + filePath);
                sb.AppendLine();
            }
        }

        public static void AutoCopyPrintedPhotosForHybridShip(AppConfig config, string cabinNum, IEnumerable<string> filePaths, Action<string>? onWarning = null)
        {
            if (!config.HybridShip) return;
            string safeCabin = SanitizePathToken(cabinNum);
            if (string.IsNullOrWhiteSpace(config.ToPrintFolder) || string.IsNullOrWhiteSpace(safeCabin)) return;

            try
            {
                string cabinDestDir = Path.Combine(config.ToPrintFolder, safeCabin);
                Directory.CreateDirectory(cabinDestDir);
                var validSources = new List<(string SrcPath, string DestFile)>();
                foreach (string srcPath in filePaths)
                {
                    if (string.IsNullOrWhiteSpace(srcPath) || !File.Exists(srcPath)) continue;
                    string fileName = SafeGetFileName(srcPath);
                    if (string.IsNullOrEmpty(fileName) ||
                        fileName.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) >= 0) continue;
                    string destFile = Path.Combine(cabinDestDir, fileName);
                    if (!File.Exists(destFile))
                        validSources.Add((srcPath, destFile));
                }

                if (validSources.Count == 1)
                {
                    CopyFileSharedBuffered(validSources[0].SrcPath, validSources[0].DestFile);
                }
                else if (validSources.Count > 1)
                {
                    int maxWorkers = Math.Max(2, Math.Min(Environment.ProcessorCount / 2, 3));
                    Parallel.ForEach(
                        validSources,
                        new ParallelOptions { MaxDegreeOfParallelism = maxWorkers },
                        item => CopyFileSharedBuffered(item.SrcPath, item.DestFile)
                    );
                }
            }
            catch (Exception ex)
            {
                onWarning?.Invoke("HybridShip copy warning: " + ex.Message);
            }
        }

        private static int ReadFullBlock(FileStream fs, byte[] buffer, int count)
        {
            int totalRead = 0;
            while (totalRead < count)
            {
                int read = fs.Read(buffer, totalRead, count - totalRead);
                if (read == 0) break;
                totalRead += read;
            }
            return totalRead;
        }

        public static bool AreFilesIdentical(string file1, string file2)
        {
            const int BufferSize = 65536; // 64KB chunk reads for fast 3-4MB USB/SMB validation
            byte[]? b1 = null;
            byte[]? b2 = null;
            try
            {
                var fi1 = new FileInfo(file1);
                var fi2 = new FileInfo(file2);
                if (!fi1.Exists || !fi2.Exists || fi1.Length != fi2.Length) return false;
                if (Math.Abs((fi1.LastWriteTimeUtc - fi2.LastWriteTimeUtc).TotalSeconds) <= 2.0) return true;

                b1 = ArrayPool<byte>.Shared.Rent(BufferSize);
                b2 = ArrayPool<byte>.Shared.Rent(BufferSize);

                using var fs1 = new FileStream(file1, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete, BufferSize, FileOptions.SequentialScan);
                using var fs2 = new FileStream(file2, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete, BufferSize, FileOptions.SequentialScan);
                while (true)
                {
                    int r1 = ReadFullBlock(fs1, b1, BufferSize);
                    int r2 = ReadFullBlock(fs2, b2, BufferSize);
                    if (r1 != r2) return false;
                    if (r1 == 0) return true;
                    if (!b1.AsSpan(0, r1).SequenceEqual(b2.AsSpan(0, r2))) return false;
                }
            }
            catch { return false; }
            finally
            {
                if (b1 != null) ArrayPool<byte>.Shared.Return(b1);
                if (b2 != null) ArrayPool<byte>.Shared.Return(b2);
            }
        }

        public static string ReadImportFileText(string path)
        {
            string extension = Path.GetExtension(path);
            if (extension.Equals(".xlsx", StringComparison.OrdinalIgnoreCase))
            {
                using ZipArchive archive = ZipFile.OpenRead(path);
                XNamespace ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
                var sharedStrings = new List<string>();
                ZipArchiveEntry? sharedEntry = archive.GetEntry("xl/sharedStrings.xml");
                if (sharedEntry != null)
                {
                    using var sharedStream = sharedEntry.Open();
                    XDocument sharedDoc = XDocument.Load(sharedStream);
                    foreach (XElement item in sharedDoc.Descendants(ns + "si"))
                        sharedStrings.Add(string.Concat(item.Descendants(ns + "t").Select(t => t.Value)));
                }

                ZipArchiveEntry? sheetEntry = archive.GetEntry("xl/worksheets/sheet1.xml");
                if (sheetEntry == null)
                    throw new InvalidDataException("The workbook does not contain a readable first worksheet.");

                using var sheetStream = sheetEntry.Open();
                XDocument sheetDoc = XDocument.Load(sheetStream);
                var output = new StringBuilder();
                foreach (XElement row in sheetDoc.Descendants(ns + "row"))
                {
                    var cells = new SortedDictionary<int, string>();
                    int maxColumn = -1;
                    foreach (XElement cell in row.Elements(ns + "c"))
                    {
                        string reference = (string?)cell.Attribute("r") ?? string.Empty;
                        int column = GetExcelColumnIndex(reference);
                        if (column < 0) continue;
                        string type = (string?)cell.Attribute("t") ?? string.Empty;
                        string value;
                        if (type == "s")
                        {
                            string rawIndex = cell.Element(ns + "v")?.Value ?? string.Empty;
                            value = int.TryParse(rawIndex, out int index) && index >= 0 && index < sharedStrings.Count
                                ? sharedStrings[index] : string.Empty;
                        }
                        else if (type == "inlineStr")
                            value = string.Concat(cell.Descendants(ns + "t").Select(t => t.Value));
                        else
                            value = cell.Element(ns + "v")?.Value ?? string.Empty;
                        cells[column] = value;
                        if (column > maxColumn) maxColumn = column;
                    }
                    if (maxColumn >= 0)
                    {
                        for (int column = 0; column <= maxColumn; column++)
                        {
                            if (column > 0) output.Append('\t');
                            if (cells.TryGetValue(column, out string? value))
                                output.Append(value.Replace("\r", " ").Replace("\n", " "));
                        }
                        output.AppendLine();
                    }
                }
                return output.ToString();
            }

            if (extension.Equals(".xls", StringComparison.OrdinalIgnoreCase))
            {
                string rawContent = File.ReadAllText(path);
                if (rawContent.IndexOf("<table", StringComparison.OrdinalIgnoreCase) >= 0)
                    return StripHtmlTags(rawContent);
                throw new NotSupportedException("Legacy binary .xls files are not supported directly. Save as .xlsx or copy from Excel and paste via clipboard import.");
            }

            return File.ReadAllText(path);
        }

        private static int GetExcelColumnIndex(string cellReference)
        {
            int index = 0;
            int letters = 0;
            foreach (char c in cellReference)
            {
                if (c >= 'A' && c <= 'Z') { index = index * 26 + (c - 'A' + 1); letters++; }
                else if (c >= 'a' && c <= 'z') { index = index * 26 + (char.ToUpperInvariant(c) - 'A' + 1); letters++; }
                else break;
            }
            return letters == 0 ? -1 : index - 1;
        }
    }
}
