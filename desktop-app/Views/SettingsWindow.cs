using System;
using System.Collections.Generic;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using Microsoft.Win32;

namespace LabTools.Views
{
    public partial class SettingsWindow : Wpf.Ui.Controls.FluentWindow
    {
        private readonly AppConfig _config;
        private readonly Action? _onProductionToolsChanged;
        private readonly Dictionary<string, System.Windows.Controls.TextBox> _inputs = new Dictionary<string, System.Windows.Controls.TextBox>(StringComparer.OrdinalIgnoreCase);

        public bool SyncedAllFolders { get; private set; }

        public SettingsWindow(AppConfig config, Action? onProductionToolsChanged = null)
        {
            InitializeComponent();
            _config = config;
            _onProductionToolsChanged = onProductionToolsChanged;

            TxtMasterSync.Text = config.MasterSyncFolder;
            _inputs["MasterSync"] = TxtMasterSync;
            ChkHybridShip.IsChecked = config.HybridShip;

            AddFolderRow(FolderRowsPanel, "Printed Folder:", "PrintedFolder", config.PrintedFolder);
            AddFolderRow(FolderRowsPanel, "Orders Folder:", "OrdersFolder", config.OrdersFolder);
            AddFolderRow(FolderRowsPanel, "Downloads Folder:", "DownloadsFolder", config.DownloadsFolder);
            AddFolderRow(FolderRowsPanel, "To Print Folder:", "ToPrintFolder", config.ToPrintFolder);
            AddFolderRow(FolderRowsPanel, "Bordered Prints:", "BorderedPrintsFolder", config.BorderedPrintsFolder);
            AddFolderRow(FolderRowsPanel, "Printshop (Canvas):", "PrintshopFolder", config.PrintshopFolder);
            AddFolderRow(FolderRowsPanel, "HubApp Canvas:", "HubAppCanvasFolder", config.HubAppCanvasFolder);
            AddFolderRow(FolderRowsPanel, "Copyright Folder:", "CopyrightFolder", config.CopyrightFolder);
            AddFolderRow(FolderRowsPanel, "CC Folder:", "CCFolder", config.CCFolder);

            AddFolderRow(MachineRowsPanel, "Machine A:", "MachineA", config.MachineA);
            AddFolderRow(MachineRowsPanel, "Machine B:", "MachineB", config.MachineB);
            AddFolderRow(MachineRowsPanel, "Machine C:", "MachineC", config.MachineC);
            AddFolderRow(MachineRowsPanel, "Machine D:", "MachineD", config.MachineD);
        }

        private void BtnManageMediaSizes_Click(object sender, RoutedEventArgs e)
        {
            var win = new MediaSizeManagerWindow(_config) { Owner = this };
            win.ShowDialog();
            _onProductionToolsChanged?.Invoke();
        }

        private void BtnManageTemplates_Click(object sender, RoutedEventArgs e)
        {
            var win = new TemplateManagerWindow(_config) { Owner = this };
            win.ShowDialog();
            _onProductionToolsChanged?.Invoke();
        }

        private void AddFolderRow(StackPanel container, string label, string key, string initialValue)
        {
            var grid = new Grid { Margin = new Thickness(0, 0, 0, 8) };
            grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(155) });
            grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(1, GridUnitType.Star) });
            grid.ColumnDefinitions.Add(new ColumnDefinition { Width = new GridLength(80) });

            var lbl = new System.Windows.Controls.TextBlock
            {
                Text = label,
                Style = (Style)FindResource("FieldLabelStyle")
            };
            Grid.SetColumn(lbl, 0);

            var tb = new System.Windows.Controls.TextBox
            {
                Text = initialValue ?? "",
                Height = 34,
                Margin = new Thickness(0, 0, 8, 0),
                Style = (Style)FindResource("FluentInputTextBoxStyle")
            };
            Grid.SetColumn(tb, 1);
            _inputs[key] = tb;

            var btn = new System.Windows.Controls.Button
            {
                Content = "Browse",
                Height = 34,
                Tag = key,
                Style = (Style)FindResource("SecondaryFluentButtonStyle")
            };
            btn.Click += BrowseFolder_Click;
            Grid.SetColumn(btn, 2);

            grid.Children.Add(lbl);
            grid.Children.Add(tb);
            grid.Children.Add(btn);
            container.Children.Add(grid);
        }

        private void BrowseFolder_Click(object sender, RoutedEventArgs e)
        {
            if (sender is not System.Windows.Controls.Button btn || btn.Tag is not string key) return;
            if (!_inputs.TryGetValue(key, out var tb)) return;

            var dlg = new OpenFolderDialog
            {
                Title = $"Select {key}",
                InitialDirectory = System.IO.Directory.Exists(tb.Text) ? tb.Text : ""
            };
            if (dlg.ShowDialog(this) == true && !string.IsNullOrWhiteSpace(dlg.FolderName))
            {
                tb.Text = dlg.FolderName;
            }
        }

        private void ApplyInputsToConfig()
        {
            _config.MasterSyncFolder = TxtMasterSync.Text.Trim();
            _config.HybridShip = ChkHybridShip.IsChecked == true;
            _config.PrintedFolder = _inputs["PrintedFolder"].Text.Trim();
            _config.OrdersFolder = _inputs["OrdersFolder"].Text.Trim();
            _config.DownloadsFolder = _inputs["DownloadsFolder"].Text.Trim();
            _config.ToPrintFolder = _inputs["ToPrintFolder"].Text.Trim();
            _config.BorderedPrintsFolder = _inputs["BorderedPrintsFolder"].Text.Trim();
            _config.PrintshopFolder = _inputs["PrintshopFolder"].Text.Trim();
            _config.HubAppCanvasFolder = _inputs["HubAppCanvasFolder"].Text.Trim();
            _config.CopyrightFolder = _inputs["CopyrightFolder"].Text.Trim();
            _config.CCFolder = _inputs["CCFolder"].Text.Trim();
            _config.MachineA = _inputs["MachineA"].Text.Trim();
            _config.MachineB = _inputs["MachineB"].Text.Trim();
            _config.MachineC = _inputs["MachineC"].Text.Trim();
            _config.MachineD = _inputs["MachineD"].Text.Trim();
        }

        private void BtnSaveLocal_Click(object sender, RoutedEventArgs e)
        {
            ApplyInputsToConfig();
            _config.Save(syncAllFoldersAcrossPcs: false);
            SyncedAllFolders = false;
            DialogResult = true;
            Close();
        }

        private void BtnSyncAll_Click(object sender, RoutedEventArgs e)
        {
            var confirm = System.Windows.MessageBox.Show(
                this,
                "Push these folder paths to ActiveVoyage.txt and sync ALL networked LabTools workstations?\n\nEach workstation's local Machine, USB Drive, HybridShip, and Theme will stay untouched.",
                "Confirm Sync All Folders",
                System.Windows.MessageBoxButton.YesNo,
                System.Windows.MessageBoxImage.Question);

            if (confirm != System.Windows.MessageBoxResult.Yes) return;

            ApplyInputsToConfig();
            _config.Save(syncAllFoldersAcrossPcs: true);
            SyncedAllFolders = true;
            System.Windows.MessageBox.Show(
                this,
                "All folder paths have been published to the shared One-File Brain (ActiveVoyage.txt).\nConnected office PCs will sync automatically.",
                "Sync All Folders Complete",
                System.Windows.MessageBoxButton.OK,
                System.Windows.MessageBoxImage.Information);
            DialogResult = true;
            Close();
        }

        private void BtnCancel_Click(object sender, RoutedEventArgs e)
        {
            DialogResult = false;
            Close();
        }

        private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (e.LeftButton == MouseButtonState.Pressed) DragMove();
        }
    }
}
