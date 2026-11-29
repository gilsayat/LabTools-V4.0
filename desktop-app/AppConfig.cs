using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;

namespace LabTools
{
    public class MediaSizeRule
    {
        public string Name { get; set; } = "";
        public bool IsMultiBlock { get; set; } = false;
        public string Block1Size { get; set; } = "";
        public string Block1PrintName { get; set; } = "";
        public string Block2Size { get; set; } = "";
        public string Block2PrintName { get; set; } = "";
    }

    public class CustomTemplateRecord
    {
        public string Name { get; set; } = "";
        public string Path { get; set; } = "";
        public bool IsDual { get; set; } = false;
    }

    public class AppConfig
    {
        private static readonly JsonSerializerOptions JsonOptions = new JsonSerializerOptions
        {
            WriteIndented = true,
            PropertyNameCaseInsensitive = true
        };

        private static readonly object SyncLock = new object();

        public string MasterSyncFolder { get; set; } = @"Z:\PhotoLab\EHM\GIL";
        public string PrintedFolder { get; set; } = @"Z:\Printed";
        public string OrdersFolder { get; set; } = @"Z:\PixelsOrder\Processed";
        public string DownloadsFolder { get; set; } = @"C:\Downloads";
        public string ToPrintFolder { get; set; } = @"Z:\ToPrint";
        public string BorderedPrintsFolder { get; set; } = @"Z:\PixelsOrder\Prints";
        public string PrintshopFolder { get; set; } = @"Z:\PhotoLab\Printshop";
        public string HubAppCanvasFolder { get; set; } = @"Z:\PixelsOrder\HubAppCanvas";
        public string CopyrightFolder { get; set; } = @"Z:\PhotoLab\Misc";
        public string CCFolder { get; set; } = @"Z:\CC";
        public string DestinationForWhiteImages { get; set; } = @"Z:\WhiteImages";
        public string MachineA { get; set; } = @"Z:\MachineA";
        public string MachineB { get; set; } = @"Z:\MachineB";
        public string MachineC { get; set; } = @"Z:\MachineC";
        public string MachineD { get; set; } = @"Z:\MachineD";

        public string CurrentVoyage { get; set; } = "PO101126";
        public int LastOrderId { get; set; } = 6000000;
        public long FolderSyncVersion { get; set; } = 1;

        public bool HybridShip { get; set; } = false;
        public string SelectedMachine { get; set; } = "Machine C";
        public string UsbDrive { get; set; } = "D";
        public bool IsDarkModePreference { get; set; } = true;

        public List<string> MediaSizes { get; set; } = new List<string>(MainForm.DefaultMediaSizes);
        public List<MediaSizeRule> MediaSizeRules { get; set; } = new List<MediaSizeRule>();
        public List<CustomTemplateRecord> CustomTemplates { get; set; } = new List<CustomTemplateRecord>();

        private static string GetLocalConfigPath()
        {
            string dir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "LabTools"
            );
            Directory.CreateDirectory(dir);
            return Path.Combine(dir, "config.json");
        }

        private static string? FindExistingLocalConfigPath()
        {
            string primary = GetLocalConfigPath();
            if (File.Exists(primary)) return primary;

            try
            {
                string dir = Path.GetDirectoryName(primary)!;
                if (Directory.Exists(dir))
                {
                    foreach (string f in Directory.EnumerateFiles(dir, "*.json", SearchOption.TopDirectoryOnly))
                    {
                        try
                        {
                            string text = Program.SafeReadAllText(f);
                            if (text.Contains("MasterSyncFolder", StringComparison.OrdinalIgnoreCase) ||
                                text.Contains("CurrentVoyage", StringComparison.OrdinalIgnoreCase))
                            {
                                return f;
                            }
                        }
                        catch { }
                    }
                }
            }
            catch { }

            try
            {
                string exeDir = AppContext.BaseDirectory;
                string portableLocal = Path.Combine(exeDir, "config.json");
                if (File.Exists(portableLocal)) return portableLocal;
            }
            catch { }

            return null;
        }

        public static string ResolveMasterDirectoryPath(string? configuredPath)
        {
            string raw = string.IsNullOrWhiteSpace(configuredPath) ? @"Z:\PhotoLab\EHM\GIL" : configuredPath.Trim();
            try
            {
                if (File.Exists(raw))
                {
                    return Path.GetDirectoryName(raw) ?? @"Z:\PhotoLab\EHM\GIL";
                }
                if (Directory.Exists(raw))
                {
                    return raw;
                }
                if (Path.HasExtension(raw))
                {
                    return Path.GetDirectoryName(raw) ?? @"Z:\PhotoLab\EHM\GIL";
                }
            }
            catch { }
            return raw;
        }

        public static string ResolveMasterFilePath(string? configuredPath)
        {
            string raw = string.IsNullOrWhiteSpace(configuredPath) ? @"Z:\PhotoLab\EHM\GIL" : configuredPath.Trim();
            try
            {
                if (File.Exists(raw))
                {
                    return raw;
                }
                if (!Directory.Exists(raw) && Path.HasExtension(raw))
                {
                    return raw;
                }

                string dir = raw;
                if (Directory.Exists(dir))
                {
                    // Auto-discover the existing hidden or visible master sync file created by previous LabTools versions
                    var candidates = new List<(string FilePath, bool IsHidden, DateTime LastWrite)>();
                    foreach (string file in Directory.EnumerateFiles(dir, "*", SearchOption.TopDirectoryOnly))
                    {
                        try
                        {
                            var fi = new FileInfo(file);
                            if (fi.Length == 0 || fi.Length > 2 * 1024 * 1024) continue;
                            string ext = fi.Extension.ToLowerInvariant();
                            if (ext == ".jpg" || ext == ".jpeg" || ext == ".png" || ext == ".xls" || ext == ".xlsx" || ext == ".exe" || ext == ".dll")
                                continue;

                            bool isHidden = (fi.Attributes & FileAttributes.Hidden) == FileAttributes.Hidden;
                            string text = Program.SafeReadAllText(file).Trim();
                            if (string.IsNullOrEmpty(text)) continue;

                            if (text.StartsWith("{") &&
                                (text.Contains("CurrentVoyage", StringComparison.OrdinalIgnoreCase) ||
                                 text.Contains("LastOrderId", StringComparison.OrdinalIgnoreCase) ||
                                 text.Contains("FolderSyncVersion", StringComparison.OrdinalIgnoreCase)))
                            {
                                candidates.Add((file, isHidden, fi.LastWriteTimeUtc));
                            }
                        }
                        catch { }
                    }

                    if (candidates.Count > 0)
                    {
                        return candidates
                            .OrderByDescending(c => c.IsHidden)
                            .ThenByDescending(c => c.LastWrite)
                            .First()
                            .FilePath;
                    }

                    // Fallback check for legacy single-line voyage text file (hidden or visible)
                    string[] legacyNames = { ".labtools_master.json", ".labtools_sync.json", "labtools_sync.json", "voyage.txt", "current_voyage.txt" };
                    foreach (string name in legacyNames)
                    {
                        string candidate = Path.Combine(dir, name);
                        if (File.Exists(candidate)) return candidate;
                    }
                }

                return Path.Combine(dir, ".labtools_master.json");
            }
            catch
            {
                return Path.Combine(@"Z:\PhotoLab\EHM\GIL", ".labtools_master.json");
            }
        }

        private static AppConfig? TryReadJsonFile(string path)
        {
            if (string.IsNullOrWhiteSpace(path) || !File.Exists(path)) return null;
            try
            {
                string raw = Program.SafeReadAllText(path).Trim();
                if (string.IsNullOrEmpty(raw)) return null;

                if (raw.StartsWith("{"))
                {
                    return JsonSerializer.Deserialize<AppConfig>(raw, JsonOptions);
                }

                // Legacy single-line voyage file
                string firstLine = raw.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries).FirstOrDefault()?.Trim() ?? "";
                if (!string.IsNullOrEmpty(firstLine))
                {
                    return new AppConfig { CurrentVoyage = firstLine };
                }
            }
            catch { }
            return null;
        }

        private static void SafeWriteHiddenMasterJson(string masterFile, AppConfig payload)
        {
            string? dir = Path.GetDirectoryName(masterFile);
            if (!string.IsNullOrWhiteSpace(dir))
                Directory.CreateDirectory(dir);

            if (File.Exists(masterFile))
            {
                try
                {
                    var attrs = File.GetAttributes(masterFile);
                    File.SetAttributes(masterFile, attrs & ~FileAttributes.ReadOnly & ~FileAttributes.Hidden);
                }
                catch { }
            }

            string json = JsonSerializer.Serialize(payload, JsonOptions);
            Program.SafeWriteAllText(masterFile, json);

            try
            {
                File.SetAttributes(masterFile, File.GetAttributes(masterFile) | FileAttributes.Hidden);
            }
            catch { }
        }

        public static AppConfig Load()
        {
            lock (SyncLock)
            {
                AppConfig local = new AppConfig();
                string? existingLocal = FindExistingLocalConfigPath();
                if (!string.IsNullOrEmpty(existingLocal))
                {
                    var parsedLocal = TryReadJsonFile(existingLocal);
                    if (parsedLocal != null) local = parsedLocal;
                }

                local.NormalizeDefaults();

                // Merge shared master sync configuration from network drive
                string masterFile = ResolveMasterFilePath(local.MasterSyncFolder);
                var master = TryReadJsonFile(masterFile);
                if (master != null)
                {
                    bool localNeedsSave = false;

                    if (!string.IsNullOrWhiteSpace(master.CurrentVoyage))
                    {
                        local.CurrentVoyage = master.CurrentVoyage.Trim().ToUpperInvariant();
                    }
                    if (master.LastOrderId > local.LastOrderId)
                    {
                        local.LastOrderId = master.LastOrderId;
                    }
                    if (master.MediaSizes != null && master.MediaSizes.Count > 0)
                    {
                        local.MediaSizes = new List<string>(master.MediaSizes);
                    }
                    if (master.MediaSizeRules != null)
                    {
                        local.MediaSizeRules = new List<MediaSizeRule>(master.MediaSizeRules);
                    }
                    if (master.CustomTemplates != null)
                    {
                        local.CustomTemplates = new List<CustomTemplateRecord>(master.CustomTemplates);
                    }

                    if (master.FolderSyncVersion > local.FolderSyncVersion)
                    {
                        local.FolderSyncVersion = master.FolderSyncVersion;
                        if (!string.IsNullOrWhiteSpace(master.PrintedFolder)) local.PrintedFolder = master.PrintedFolder;
                        if (!string.IsNullOrWhiteSpace(master.OrdersFolder)) local.OrdersFolder = master.OrdersFolder;
                        if (!string.IsNullOrWhiteSpace(master.DownloadsFolder)) local.DownloadsFolder = master.DownloadsFolder;
                        if (!string.IsNullOrWhiteSpace(master.ToPrintFolder)) local.ToPrintFolder = master.ToPrintFolder;
                        if (!string.IsNullOrWhiteSpace(master.BorderedPrintsFolder)) local.BorderedPrintsFolder = master.BorderedPrintsFolder;
                        if (!string.IsNullOrWhiteSpace(master.PrintshopFolder)) local.PrintshopFolder = master.PrintshopFolder;
                        if (!string.IsNullOrWhiteSpace(master.HubAppCanvasFolder)) local.HubAppCanvasFolder = master.HubAppCanvasFolder;
                        if (!string.IsNullOrWhiteSpace(master.CopyrightFolder)) local.CopyrightFolder = master.CopyrightFolder;
                        if (!string.IsNullOrWhiteSpace(master.CCFolder)) local.CCFolder = master.CCFolder;
                        if (!string.IsNullOrWhiteSpace(master.DestinationForWhiteImages)) local.DestinationForWhiteImages = master.DestinationForWhiteImages;
                        if (!string.IsNullOrWhiteSpace(master.MachineA)) local.MachineA = master.MachineA;
                        if (!string.IsNullOrWhiteSpace(master.MachineB)) local.MachineB = master.MachineB;
                        if (!string.IsNullOrWhiteSpace(master.MachineC)) local.MachineC = master.MachineC;
                        if (!string.IsNullOrWhiteSpace(master.MachineD)) local.MachineD = master.MachineD;
                        localNeedsSave = true;
                    }

                    if (localNeedsSave)
                    {
                        try
                        {
                            Program.SafeWriteAllText(GetLocalConfigPath(), JsonSerializer.Serialize(local, JsonOptions));
                        }
                        catch { }
                    }
                }

                local.NormalizeDefaults();
                return local;
            }
        }

        private void NormalizeDefaults()
        {
            if (string.IsNullOrWhiteSpace(MasterSyncFolder)) MasterSyncFolder = @"Z:\PhotoLab\EHM\GIL";
            if (string.IsNullOrWhiteSpace(PrintedFolder)) PrintedFolder = @"Z:\Printed";
            if (string.IsNullOrWhiteSpace(OrdersFolder)) OrdersFolder = @"Z:\PixelsOrder\Processed";
            if (string.IsNullOrWhiteSpace(DownloadsFolder)) DownloadsFolder = @"C:\Downloads";
            if (string.IsNullOrWhiteSpace(ToPrintFolder)) ToPrintFolder = @"Z:\ToPrint";
            if (string.IsNullOrWhiteSpace(BorderedPrintsFolder)) BorderedPrintsFolder = @"Z:\PixelsOrder\Prints";
            if (string.IsNullOrWhiteSpace(PrintshopFolder)) PrintshopFolder = @"Z:\PhotoLab\Printshop";
            if (string.IsNullOrWhiteSpace(HubAppCanvasFolder)) HubAppCanvasFolder = @"Z:\PixelsOrder\HubAppCanvas";
            if (string.IsNullOrWhiteSpace(CopyrightFolder)) CopyrightFolder = @"Z:\PhotoLab\Misc";
            if (string.IsNullOrWhiteSpace(CCFolder)) CCFolder = @"Z:\CC";
            if (string.IsNullOrWhiteSpace(MachineA)) MachineA = @"Z:\MachineA";
            if (string.IsNullOrWhiteSpace(MachineB)) MachineB = @"Z:\MachineB";
            if (string.IsNullOrWhiteSpace(MachineC)) MachineC = @"Z:\MachineC";
            if (string.IsNullOrWhiteSpace(MachineD)) MachineD = @"Z:\MachineD";
            if (string.IsNullOrWhiteSpace(CurrentVoyage)) CurrentVoyage = "PO101126";
            if (string.IsNullOrWhiteSpace(SelectedMachine)) SelectedMachine = "Machine C";
            if (string.IsNullOrWhiteSpace(UsbDrive)) UsbDrive = "D";
            if (MediaSizes == null || MediaSizes.Count == 0) MediaSizes = new List<string>(MainForm.DefaultMediaSizes);
            MediaSizeRules ??= new List<MediaSizeRule>();
            CustomTemplates ??= new List<CustomTemplateRecord>();
        }

        public void Save(bool syncAllFoldersAcrossPcs = false)
        {
            lock (SyncLock)
            {
                NormalizeDefaults();

                // Update network master sync file if reachable
                try
                {
                    string masterFile = ResolveMasterFilePath(MasterSyncFolder);
                    string masterDir = ResolveMasterDirectoryPath(MasterSyncFolder);
                    if (!string.IsNullOrWhiteSpace(masterDir) && Directory.Exists(masterDir))
                    {
                        var master = TryReadJsonFile(masterFile) ?? new AppConfig();

                        master.CurrentVoyage = CurrentVoyage;
                        master.LastOrderId = Math.Max(master.LastOrderId, LastOrderId);
                        LastOrderId = master.LastOrderId;

                        master.MediaSizes = new List<string>(MediaSizes);
                        master.MediaSizeRules = new List<MediaSizeRule>(MediaSizeRules);
                        master.CustomTemplates = new List<CustomTemplateRecord>(CustomTemplates);

                        if (syncAllFoldersAcrossPcs)
                        {
                            long nextVersion = Math.Max(master.FolderSyncVersion, FolderSyncVersion) + 1;
                            master.FolderSyncVersion = nextVersion;
                            FolderSyncVersion = nextVersion;

                            master.PrintedFolder = PrintedFolder;
                            master.OrdersFolder = OrdersFolder;
                            master.DownloadsFolder = DownloadsFolder;
                            master.ToPrintFolder = ToPrintFolder;
                            master.BorderedPrintsFolder = BorderedPrintsFolder;
                            master.PrintshopFolder = PrintshopFolder;
                            master.HubAppCanvasFolder = HubAppCanvasFolder;
                            master.CopyrightFolder = CopyrightFolder;
                            master.CCFolder = CCFolder;
                            master.DestinationForWhiteImages = DestinationForWhiteImages;
                            master.MachineA = MachineA;
                            master.MachineB = MachineB;
                            master.MachineC = MachineC;
                            master.MachineD = MachineD;
                        }

                        SafeWriteHiddenMasterJson(masterFile, master);
                    }
                }
                catch { }

                // Always persist local PC config
                try
                {
                    Program.SafeWriteAllText(GetLocalConfigPath(), JsonSerializer.Serialize(this, JsonOptions));
                }
                catch { }
            }
        }

        public int AllocateNextOrderId(Func<int> legacyDiskScanner)
        {
            lock (SyncLock)
            {
                int currentMax = Math.Max(6000000, LastOrderId);

                try
                {
                    string masterFile = ResolveMasterFilePath(MasterSyncFolder);
                    var master = TryReadJsonFile(masterFile);
                    if (master != null && master.LastOrderId > currentMax)
                    {
                        currentMax = master.LastOrderId;
                    }
                }
                catch { }

                if (currentMax <= 6000000 && legacyDiskScanner != null)
                {
                    try
                    {
                        int scanned = legacyDiskScanner();
                        if (scanned > currentMax) currentMax = scanned;
                    }
                    catch { }
                }

                int nextId = currentMax + 1;
                if (nextId > 9999999) nextId = 6000001;

                LastOrderId = nextId;
                Save(syncAllFoldersAcrossPcs: false);
                return nextId;
            }
        }

        public MediaSizeRule GetEffectiveRule(string? sizeName)
        {
            string cleanName = (sizeName ?? "").Trim();
            var saved = MediaSizeRules?.FirstOrDefault(r =>
                !string.IsNullOrWhiteSpace(r.Name) &&
                r.Name.Equals(cleanName, StringComparison.OrdinalIgnoreCase));

            if (saved != null && !string.IsNullOrWhiteSpace(saved.Block1Size))
            {
                return new MediaSizeRule
                {
                    Name = cleanName,
                    IsMultiBlock = saved.IsMultiBlock,
                    Block1Size = saved.Block1Size,
                    Block1PrintName = string.IsNullOrWhiteSpace(saved.Block1PrintName) ? saved.Block1Size : saved.Block1PrintName,
                    Block2Size = saved.Block2Size ?? "",
                    Block2PrintName = string.IsNullOrWhiteSpace(saved.Block2PrintName) ? (saved.Block2Size ?? "") : saved.Block2PrintName
                };
            }

            string lower = cleanName.ToLowerInvariant();

            if (lower.Contains("combo"))
            {
                return new MediaSizeRule
                {
                    Name = cleanName,
                    IsMultiBlock = false,
                    Block1Size = cleanName,
                    Block1PrintName = cleanName
                };
            }

            if (lower == "8x10 and 4w on (10in)")
            {
                return new MediaSizeRule
                {
                    Name = cleanName,
                    IsMultiBlock = true,
                    Block1Size = "8x10",
                    Block1PrintName = "8x10 Print",
                    Block2Size = "4-Wallets (vert)",
                    Block2PrintName = "4-Wallets (vert)"
                };
            }

            int andIdx = lower.IndexOf(" and ", StringComparison.Ordinal);
            if (andIdx > 0)
            {
                string part1 = cleanName.Substring(0, andIdx).Trim();
                string part2 = cleanName.Substring(andIdx + 5).Trim();
                int onIdx = part2.IndexOf(" on ", StringComparison.OrdinalIgnoreCase);
                if (onIdx > 0) part2 = part2.Substring(0, onIdx).Trim();

                string b1Size = part1;
                string b1Print = part1.Equals("8x10", StringComparison.OrdinalIgnoreCase) ? "8x10 Print" : part1;

                string p2Lower = part2.ToLowerInvariant();
                string b2Size = (p2Lower == "4w" || p2Lower.StartsWith("4-wallet")) ? "4-Wallets (vert)" : part2;

                return new MediaSizeRule
                {
                    Name = cleanName,
                    IsMultiBlock = true,
                    Block1Size = b1Size,
                    Block1PrintName = b1Print,
                    Block2Size = b2Size,
                    Block2PrintName = b2Size
                };
            }

            if (lower == "4-2.5x3.5 wallets (8x10)" || lower == "4-2.5x3.5wallets(8x10)")
            {
                return new MediaSizeRule
                {
                    Name = cleanName,
                    IsMultiBlock = false,
                    Block1Size = "4-2.5x3.5Wallets(8x10)",
                    Block1PrintName = "4-2.5x3.5 Wallets (8x10)"
                };
            }

            return new MediaSizeRule
            {
                Name = cleanName,
                IsMultiBlock = false,
                Block1Size = cleanName,
                Block1PrintName = cleanName
            };
        }
    }
}
