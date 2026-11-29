using System;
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
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Xml.Linq;

namespace LabTools
{
    // Preserved static Program & MainForm helper classes so user's original AppConfig.cs compiles verbatim unchanged
    public static class Program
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

        public static void SafeWriteAllText(string path, string content)
        {
            const int maxAttempts = 15;
            for (int attempt = 1; ; attempt++)
            {
                try { File.WriteAllText(path, content, Encoding.UTF8); return; }
                catch (IOException) when (attempt < maxAttempts) { Thread.Sleep(200); }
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
        public const string AppTitle = "LabTools v4.0";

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
        public string OrderType { get; set; } = "";
        public int Qty { get; set; } = 1;
        public string SourcePath { get; set; } = "";
        public List<string> FilePaths { get; set; } = new List<string>();

        public string DisplayOrderId => "#" + OrderId;
        public string DisplayRightBadge
        {
            get
            {
                string sizePart = string.IsNullOrEmpty(PrintSize) ? "" : " • " + PrintSize;
                return $"{FilePaths.Count} photo{(FilePaths.Count == 1 ? "" : "s")}{sizePart}";
            }
        }
    }

    public class HubCanvasItem : INotifyPropertyChanged
    {
        private ImageSource? _thumbnail;
        public string FileName { get; set; } = "";
        public string FullPath { get; set; } = "";
        public string Cabin { get; set; } = "";
        public string CanvasSize { get; set; } = "16x20";
        public string PhotoName { get; set; } = "";
        public string Seller { get; set; } = "APP";

        public ImageSource? Thumbnail
        {
            get => _thumbnail;
            set
            {
                if (!ReferenceEquals(_thumbnail, value))
                {
                    _thumbnail = value;
                    PropertyChanged?.Invoke(this, new PropertyChangedEventArgs(nameof(Thumbnail)));
                }
            }
        }

        public string DisplayTitle => $"{(string.IsNullOrWhiteSpace(Cabin) ? "Cabin ?" : "Cabin " + Cabin)} • {CanvasSize}";
        public string SellerBadge => $"[{Seller}]";

        public event PropertyChangedEventHandler? PropertyChanged;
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

    public static class LabEngine
    {
        public static readonly HashSet<string> ImageExtensions = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        { ".jpg", ".jpeg", ".png", ".bmp", ".gif", ".tif", ".tiff", ".webp" };

        public static readonly Regex OrderSearchRegex = new Regex(@"^\d{7,8}$", RegexOptions.Compiled);
        public static readonly Regex CabinSearchRegex = new Regex(@"^\d{4,5}$", RegexOptions.Compiled);
        public static readonly Regex PhotoRegex = new Regex(@"\b([pP]\d{6,12}(?:\.[jJ][pP][eE]?[gG])?|[A-Za-z0-9_\-\.]+\.(?:jpe?g|png|tif|bmp))\b", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        public static readonly Regex CabinMatchRegex = new Regex(@"(?:ExtCabin|Cabin)\s*=\s*([0-9A-Za-z]+)", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        public static readonly Regex SizeMatchRegex = new Regex(@"(?:Size|PrintName)\s*=\s*([^\r\n]+)", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        public static readonly Regex ExactPhotoRegex = new Regex(@"^[pP]\d{9}$", RegexOptions.IgnoreCase | RegexOptions.Compiled);
        public static readonly Regex HtmlRowRegex = new Regex(@"<tr\b[^>]*>(.*?)</tr>", RegexOptions.IgnoreCase | RegexOptions.Singleline | RegexOptions.Compiled);
        public static readonly Regex HtmlCellRegex = new Regex(@"<td\b[^>]*>(.*?)</td>", RegexOptions.IgnoreCase | RegexOptions.Singleline | RegexOptions.Compiled);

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
            string withPipes = Regex.Replace(input, @"<br\s*/?>", " | ", RegexOptions.IgnoreCase);
            string stripped = Regex.Replace(withPipes, @"<[^>]+>", string.Empty);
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
            Program.SafeWriteAllText(xlsPath, html.ToString());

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

        public static IEnumerable<string> FastEnumerateImageFiles(string root, CancellationToken token)
        {
            var pending = new Stack<string>();
            pending.Push(root);
            while (pending.Count > 0)
            {
                if (token.IsCancellationRequested) yield break;
                string current = pending.Pop();

                IEnumerable<string>? files = null;
                try { files = Directory.EnumerateFiles(current); } catch { }

                if (files != null)
                {
                    foreach (string file in files)
                    {
                        if (token.IsCancellationRequested) yield break;
                        string fileName = Path.GetFileName(file);
                        if (fileName.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) >= 0) continue;
                        string ext = Path.GetExtension(file);
                        if (ImageExtensions.Contains(ext) || ExactPhotoRegex.IsMatch(fileName))
                            yield return file;
                    }
                }

                IEnumerable<string>? dirs = null;
                try { dirs = Directory.EnumerateDirectories(current); } catch { }
                if (dirs != null)
                {
                    foreach (string dir in dirs) pending.Push(dir);
                }
            }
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

            var typeMatch = Regex.Match(fullText, @"OrderFirstName\s*=\s*([^\r\n]+)", RegexOptions.IgnoreCase);
            if (typeMatch.Success) info.OrderType = typeMatch.Groups[1].Value.Trim();

            var qtyMatch = Regex.Match(fullText, @"Qty\s*=\s*(\d+)", RegexOptions.IgnoreCase);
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
                    string fName = Path.GetFileName(m.Groups[1].Value.Trim());
                    if (!string.IsNullOrEmpty(fName) && fName.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) < 0)
                        rawFiles.Add(fName);
                }
            }

            foreach (string item in rawFiles)
            {
                if (Path.IsPathRooted(item))
                    info.FilePaths.Add(item);
                else
                    info.FilePaths.Add(Path.Combine(printedDir, Path.GetFileName(item)));
            }

            return info;
        }

        public static void AppendPrintBlocksForItem(AppConfig config, StringBuilder sb, string sizeName, int qty, string mediaType, string filePath, bool appendAuto4W, bool isFlattenedBorder)
        {
            if (isFlattenedBorder)
            {
                sb.AppendLine("Qty=" + qty);
                sb.AppendLine("Size=8x10");
                sb.AppendLine("PrintName=8x10");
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
                foreach (string srcPath in filePaths)
                {
                    if (string.IsNullOrWhiteSpace(srcPath) || !File.Exists(srcPath)) continue;
                    string fileName = Path.GetFileName(srcPath);
                    if (fileName.IndexOf("Copyright Release", StringComparison.OrdinalIgnoreCase) >= 0) continue;
                    string destFile = Path.Combine(cabinDestDir, fileName);
                    if (!File.Exists(destFile))
                        File.Copy(srcPath, destFile, false);
                }
            }
            catch (Exception ex)
            {
                onWarning?.Invoke("HybridShip copy warning: " + ex.Message);
            }
        }

        public static bool AreFilesIdentical(string file1, string file2)
        {
            try
            {
                var fi1 = new FileInfo(file1);
                var fi2 = new FileInfo(file2);
                if (!fi1.Exists || !fi2.Exists || fi1.Length != fi2.Length) return false;
                if (Math.Abs((fi1.LastWriteTimeUtc - fi2.LastWriteTimeUtc).TotalSeconds) <= 2.0) return true;

                using var fs1 = new FileStream(file1, FileMode.Open, FileAccess.Read, FileShare.ReadWrite, 65536);
                using var fs2 = new FileStream(file2, FileMode.Open, FileAccess.Read, FileShare.ReadWrite, 65536);
                byte[] b1 = new byte[64 * 1024];
                byte[] b2 = new byte[64 * 1024];
                while (true)
                {
                    int r1 = fs1.Read(b1, 0, b1.Length);
                    int r2 = fs2.Read(b2, 0, b2.Length);
                    if (r1 != r2) return false;
                    if (r1 == 0) return true;
                    if (!b1.AsSpan(0, r1).SequenceEqual(b2.AsSpan(0, r2))) return false;
                }
            }
            catch { return false; }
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

        public static BitmapImage? LoadBitmapSafe(string fullPath, int decodePixelWidth = 0)
        {
            if (string.IsNullOrWhiteSpace(fullPath) || !File.Exists(fullPath)) return null;
            try
            {
                byte[] bytes = File.ReadAllBytes(fullPath);
                using var ms = new MemoryStream(bytes);
                var bmp = new BitmapImage();
                bmp.BeginInit();
                bmp.CacheOption = BitmapCacheOption.OnLoad;
                if (decodePixelWidth > 0) bmp.DecodePixelWidth = decodePixelWidth;
                bmp.StreamSource = ms;
                bmp.EndInit();
                bmp.Freeze();
                return bmp;
            }
            catch { return null; }
        }

        public static void SaveBitmapAsJpeg(BitmapSource source, string destPath, int quality = 95)
        {
            string? dir = Path.GetDirectoryName(destPath);
            if (!string.IsNullOrWhiteSpace(dir)) Directory.CreateDirectory(dir);
            var encoder = new JpegBitmapEncoder { QualityLevel = quality };
            encoder.Frames.Add(BitmapFrame.Create(source));
            using var fs = new FileStream(destPath, FileMode.Create, FileAccess.Write, FileShare.None);
            encoder.Save(fs);
        }

        public static BitmapImage? LoadEmbeddedPortrait()
        {
            try
            {
                using Stream? s = Assembly.GetExecutingAssembly().GetManifestResourceStream("LabTools.gil_portrait.jpg");
                if (s == null) return null;
                var bmp = new BitmapImage();
                bmp.BeginInit();
                bmp.CacheOption = BitmapCacheOption.OnLoad;
                bmp.StreamSource = s;
                bmp.EndInit();
                bmp.Freeze();
                return bmp;
            }
            catch { return null; }
        }
    }
}
