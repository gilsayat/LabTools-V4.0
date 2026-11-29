using System;
using System.Collections.Generic;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;

namespace LabTools.Views
{
    public partial class MediaSizeManagerWindow : Wpf.Ui.Controls.FluentWindow
    {
        private readonly AppConfig _config;

        public MediaSizeManagerWindow(AppConfig config)
        {
            InitializeComponent();
            _config = config;
            RefreshList();
            UpdateBlock2Enabled();
        }

        private void RefreshList()
        {
            LstSizes.ItemsSource = null;
            LstSizes.ItemsSource = _config.MediaSizes.ToList();
        }

        private void UpdateBlock2Enabled()
        {
            bool multi = ChkMultiBlock.IsChecked == true;
            TxtBlock2Size.IsEnabled = multi;
            TxtBlock2PrintName.IsEnabled = multi;
        }

        private void ChkMultiBlock_Changed(object sender, RoutedEventArgs e) => UpdateBlock2Enabled();

        private void LstSizes_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (LstSizes.SelectedItem is not string sizeName) return;
            var rule = _config.GetEffectiveRule(sizeName);
            TxtName.Text = rule.Name;
            ChkMultiBlock.IsChecked = rule.IsMultiBlock;
            TxtBlock1Size.Text = rule.Block1Size;
            TxtBlock1PrintName.Text = rule.Block1PrintName;
            TxtBlock2Size.Text = rule.Block2Size;
            TxtBlock2PrintName.Text = rule.Block2PrintName;
            UpdateBlock2Enabled();
        }

        private void BtnSaveRule_Click(object sender, RoutedEventArgs e)
        {
            string name = TxtName.Text.Trim();
            if (string.IsNullOrWhiteSpace(name))
            {
                System.Windows.MessageBox.Show(this, "Enter a media size name first.", "Missing Name", System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Warning);
                return;
            }

            if (!_config.MediaSizes.Any(s => s.Equals(name, StringComparison.OrdinalIgnoreCase)))
                _config.MediaSizes.Add(name);

            string b1Size = string.IsNullOrWhiteSpace(TxtBlock1Size.Text) ? name : TxtBlock1Size.Text.Trim();
            string b1Print = string.IsNullOrWhiteSpace(TxtBlock1PrintName.Text) ? b1Size : TxtBlock1PrintName.Text.Trim();
            bool multi = ChkMultiBlock.IsChecked == true;

            _config.MediaSizeRules.RemoveAll(r => r.Name.Equals(name, StringComparison.OrdinalIgnoreCase));
            _config.MediaSizeRules.Add(new MediaSizeRule
            {
                Name = name,
                IsMultiBlock = multi,
                Block1Size = b1Size,
                Block1PrintName = b1Print,
                Block2Size = multi ? TxtBlock2Size.Text.Trim() : "",
                Block2PrintName = multi ? TxtBlock2PrintName.Text.Trim() : ""
            });

            _config.Save(syncAllFoldersAcrossPcs: false);
            RefreshList();
            LstSizes.SelectedItem = _config.MediaSizes.FirstOrDefault(s => s.Equals(name, StringComparison.OrdinalIgnoreCase));
        }

        private void BtnRemove_Click(object sender, RoutedEventArgs e)
        {
            if (LstSizes.SelectedItem is not string name) return;
            _config.MediaSizes.RemoveAll(s => s.Equals(name, StringComparison.OrdinalIgnoreCase));
            _config.MediaSizeRules.RemoveAll(r => r.Name.Equals(name, StringComparison.OrdinalIgnoreCase));
            _config.Save(syncAllFoldersAcrossPcs: false);
            RefreshList();
        }

        private void BtnReset_Click(object sender, RoutedEventArgs e)
        {
            if (System.Windows.MessageBox.Show(this, "Reset media sizes to factory defaults?", "Confirm Reset", System.Windows.MessageBoxButton.YesNo, System.Windows.MessageBoxImage.Question) != System.Windows.MessageBoxResult.Yes)
                return;

            _config.MediaSizes = new List<string>(MainForm.DefaultMediaSizes);
            _config.MediaSizeRules.Clear();
            _config.Save(syncAllFoldersAcrossPcs: false);
            RefreshList();
        }

        private void BtnClose_Click(object sender, RoutedEventArgs e) => Close();

        private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (e.LeftButton == MouseButtonState.Pressed) DragMove();
        }
    }
}
