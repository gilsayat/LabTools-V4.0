using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Threading;
using System.Windows;
using System.Windows.Input;
using Wpf.Ui.Controls;

namespace LabTools.Views
{
    public partial class HistoryWindow : FluentWindow
    {
        private readonly AppConfig _config;
        private readonly Func<string, bool, List<HistoryRecord>> _loadRecords;
        private readonly Action<string> _onVoyageUpdated;
        private readonly Action<CabinOrderInfo, List<string>, string> _onImportOrderPhotos;
        private readonly Action<string, string, string> _onLoadSearchFromHistory;
        private readonly Func<string> _allocateOrderId;
        private readonly Action<string, string, string, string, int, string, List<string>> _logOrderHistory;
        private readonly Action<string> _clearVoyageHistory;

        public HistoryWindow(
            AppConfig config,
            Func<string, bool, List<HistoryRecord>> loadRecords,
            Action<string> onVoyageUpdated,
            Action<CabinOrderInfo, List<string>, string> onImportOrderPhotos,
            Action<string, string, string> onLoadSearchFromHistory,
            Func<string> allocateOrderId,
            Action<string, string, string, string, int, string, List<string>> logOrderHistory,
            Action<string> clearVoyageHistory)
        {
            InitializeComponent();
            _config = config;
            _loadRecords = loadRecords;
            _onVoyageUpdated = onVoyageUpdated;
            _onImportOrderPhotos = onImportOrderPhotos;
            _onLoadSearchFromHistory = onLoadSearchFromHistory;
            _allocateOrderId = allocateOrderId;
            _logOrderHistory = logOrderHistory;
            _clearVoyageHistory = clearVoyageHistory;

            TxtVoyage.Text = LabEngine.GetNetworkVoyage(_config);
            ReloadHistory();
        }

        private void ReloadHistory()
        {
            string voyageName = LabEngine.GetNetworkVoyage(_config);
            TxtVoyage.Text = voyageName;
            var records = _loadRecords(voyageName, true);
            var reversed = Enumerable.Reverse(records).ToList();
            GridHistory.ItemsSource = reversed;

            int totalOrders = reversed.Count;
            int totalPrints = 0, countA = 0, countB = 0, countC = 0, countD = 0;
            foreach (var r in reversed)
            {
                int q = int.TryParse(r.Quantity, out int parsed) ? parsed : 1;
                totalPrints += q;
                if (r.Machine.Equals("Machine A", StringComparison.OrdinalIgnoreCase)) countA += q;
                else if (r.Machine.Equals("Machine B", StringComparison.OrdinalIgnoreCase)) countB += q;
                else if (r.Machine.Equals("Machine C", StringComparison.OrdinalIgnoreCase)) countC += q;
                else if (r.Machine.Equals("Machine D", StringComparison.OrdinalIgnoreCase)) countD += q;
            }

            TxtSummary.Text = $"Orders: {totalOrders}   •   Total Prints: {totalPrints}   •   A: {countA}  |  B: {countB}  |  C: {countC}  |  D: {countD}";
        }

        private void BtnSaveVoyage_Click(object sender, RoutedEventArgs e)
        {
            string v = LabEngine.SanitizePathToken(TxtVoyage.Text).ToUpperInvariant();
            if (string.IsNullOrEmpty(v)) return;

            var confirm = System.Windows.MessageBox.Show(
                this,
                $"Do you want to change the current cruise to {v}?",
                "Confirm Cruise Update",
                System.Windows.MessageBoxButton.YesNo,
                System.Windows.MessageBoxImage.Question);

            if (confirm == System.Windows.MessageBoxResult.Yes)
            {
                _onVoyageUpdated(v);
                ReloadHistory();
                System.Windows.MessageBox.Show(this, $"Voyage set to {v}. Network synced successfully.", "Voyage Updated", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Information);
            }
            else
            {
                TxtVoyage.Text = LabEngine.GetNetworkVoyage(_config);
            }
        }

        private void GridHistory_MouseDoubleClick(object sender, MouseButtonEventArgs e)
        {
            if (GridHistory.SelectedItem is not HistoryRecord rec) return;

            string printedDir = !string.IsNullOrWhiteSpace(_config.PrintedFolder) ? _config.PrintedFolder : @"Z:\Printed";
            var orderInfo = new CabinOrderInfo
            {
                OrderId = rec.OrderId,
                Cabin = rec.Cabin,
                PrintSize = rec.PrintSize,
                OrderType = rec.Category,
                Qty = int.TryParse(rec.Quantity, out int qVal) ? qVal : 1,
                SourcePath = LabEngine.GetUnifiedHistoryFilePath(_config, LabEngine.GetNetworkVoyage(_config))
            };

            if (!string.IsNullOrWhiteSpace(rec.FilesRaw))
            {
                foreach (var f in rec.FilesRaw.Split(new[] { " | " }, StringSplitOptions.RemoveEmptyEntries))
                {
                    string trimmed = f.Trim();
                    if (string.IsNullOrEmpty(trimmed)) continue;
                    if (Path.IsPathRooted(trimmed) && File.Exists(trimmed))
                        orderInfo.FilePaths.Add(trimmed);
                    else
                        orderInfo.FilePaths.Add(Path.Combine(printedDir, Path.GetFileName(trimmed)));
                }
            }

            if (orderInfo.FilePaths.Count == 0)
            {
                System.Windows.MessageBox.Show(this, "No photo filenames were recorded for this order.", "No Photos Found", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Information);
                return;
            }

            var viewer = new OrderPhotoViewerWindow(orderInfo, printedDir) { Owner = this };
            if (viewer.ShowDialog() == true && viewer.SelectedPhotoPaths.Count > 0)
            {
                _onImportOrderPhotos(orderInfo, viewer.SelectedPhotoPaths, rec.Machine);
                Close();
            }
        }

        private void BtnLoadPhotos_Click(object sender, RoutedEventArgs e)
        {
            if (GridHistory.SelectedItem is not HistoryRecord rec)
            {
                System.Windows.MessageBox.Show(this, "Please select an order from the list first.", "No Order Selected", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Information);
                return;
            }

            var targetFiles = (rec.FilesRaw ?? "").Split(new[] { " | " }, StringSplitOptions.RemoveEmptyEntries).Select(f => f.Trim()).ToList();
            if (targetFiles.Count == 0)
            {
                System.Windows.MessageBox.Show(this, "Could not find original file names for this order.", "Files Not Found", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Error);
                return;
            }

            string searchStr = string.Join(",", targetFiles);
            _onLoadSearchFromHistory(searchStr, rec.Cabin, rec.Machine);
            Close();
        }

        private void BtnInstantReprint_Click(object sender, RoutedEventArgs e)
        {
            if (GridHistory.SelectedItem is not HistoryRecord rec)
            {
                System.Windows.MessageBox.Show(this, "Please select an order from the list first.", "No Order Selected", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Information);
                return;
            }

            if (System.Windows.MessageBox.Show(this, "Are you sure you want to instantly reprint this entire order directly to the machine?", "Confirm Instant Reprint", System.Windows.MessageBoxButton.YesNo, System.Windows.MessageBoxImage.Question) != System.Windows.MessageBoxResult.Yes)
                return;

            var targetFiles = (rec.FilesRaw ?? "").Split(new[] { " | " }, StringSplitOptions.RemoveEmptyEntries).Select(f => f.Trim()).ToList();
            if (targetFiles.Count == 0)
            {
                System.Windows.MessageBox.Show(this, "Could not find file list for this order in history.", "Error", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Error);
                return;
            }

            string printedDir = !string.IsNullOrWhiteSpace(_config.PrintedFolder) ? _config.PrintedFolder : @"Z:\Printed";
            var foundPaths = new List<string>();
            var missingNames = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

            foreach (var f in targetFiles)
            {
                string safeFile = Path.GetFileName(f);
                string possiblePath = Path.Combine(printedDir, safeFile);
                if (File.Exists(possiblePath)) foundPaths.Add(possiblePath);
                else missingNames.Add(safeFile);
            }

            if (missingNames.Count > 0 && Directory.Exists(printedDir))
            {
                foreach (string file in LabEngine.FastEnumerateImageFiles(printedDir, CancellationToken.None))
                {
                    if (missingNames.Remove(Path.GetFileName(file)))
                    {
                        foundPaths.Add(file);
                        if (missingNames.Count == 0) break;
                    }
                }
            }

            if (foundPaths.Count == 0)
            {
                System.Windows.MessageBox.Show(this, "Could not physically locate the original files in the Printed folder.", "Files Missing", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Error);
                return;
            }

            try
            {
                string machineTargetFolder = LabEngine.GetMachineFolder(_config, rec.Machine);
                Directory.CreateDirectory(machineTargetFolder);

                string orderType = string.IsNullOrWhiteSpace(rec.Category) ? "Manual Order" : rec.Category;
                var sb = new StringBuilder();
                sb.AppendLine("OrderReferenceID=");
                sb.AppendLine("OrderFirstName = " + orderType);
                sb.AppendLine("OrderLastName = REPRINT");
                sb.AppendLine("ExtCabin = " + LabEngine.SanitizePathToken(rec.Cabin));
                sb.AppendLine("ExtFolio = ");
                sb.AppendLine();

                string cleanSize = rec.PrintSize.Replace(" + Auto 4W", "").Replace(" (Canvas Copy)", "").Replace(" (canvas copy)", "");
                bool appendAuto4W = rec.PrintSize.Contains("+ Auto 4W");
                int totalLoggedQty = int.TryParse(rec.Quantity, out int parsedQty) ? parsedQty : 1;
                int perPhotoQty = Math.Max(1, totalLoggedQty / Math.Max(1, targetFiles.Count));

                foreach (var path in foundPaths)
                {
                    LabEngine.AppendPrintBlocksForItem(_config, sb, cleanSize, perPhotoQty, "Glossy", path, appendAuto4W, false);
                }

                string newOrderId = _allocateOrderId();
                string tempFilePath = Path.Combine(machineTargetFolder, newOrderId + ".tmp");
                string finalFilePath = Path.Combine(machineTargetFolder, newOrderId + ".txt");
                Program.SafeWriteAllText(tempFilePath, sb.ToString());
                File.Move(tempFilePath, finalFilePath, overwrite: true);

                LabEngine.AutoCopyPrintedPhotosForHybridShip(_config, rec.Cabin, foundPaths);
                _logOrderHistory(newOrderId, rec.Cabin, rec.Machine, rec.PrintSize, foundPaths.Count * perPhotoQty, "REPRINT", targetFiles);

                System.Windows.MessageBox.Show(this, "Instant reprint successfully dispatched as Order " + newOrderId, "Reprint Sent", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Information);
                ReloadHistory();
            }
            catch (Exception ex)
            {
                System.Windows.MessageBox.Show(this, "Reprint failed: " + ex.Message, "Error", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Error);
            }
        }

        private void BtnClearHistory_Click(object sender, RoutedEventArgs e)
        {
            if (System.Windows.MessageBox.Show(this, "Are you sure you want to completely clear the order history for the current voyage? This cannot be undone.", "Confirm Clear", System.Windows.MessageBoxButton.YesNo, System.Windows.MessageBoxImage.Warning) == System.Windows.MessageBoxResult.Yes)
            {
                try
                {
                    _clearVoyageHistory(LabEngine.GetNetworkVoyage(_config));
                    ReloadHistory();
                }
                catch (Exception ex)
                {
                    System.Windows.MessageBox.Show(this, "Could not clear history: " + ex.Message, "Error", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Error);
                }
            }
        }

        private void BtnClose_Click(object sender, RoutedEventArgs e) => Close();

        private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (e.LeftButton == MouseButtonState.Pressed) DragMove();
        }
    }
}
