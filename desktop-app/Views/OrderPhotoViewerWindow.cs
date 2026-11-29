using System;
using System.Collections.Generic;
using System.Collections.ObjectModel;
using System.IO;
using System.Linq;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;

namespace LabTools.Views
{
    public class OrderPhotoViewerWindow : Wpf.Ui.Controls.FluentWindow
    {
        private readonly ObservableCollection<FileItem> _items = new ObservableCollection<FileItem>();
        public List<string> SelectedPhotoPaths { get; } = new List<string>();

        private TextBlock TxtHeaderTitle = null!;
        private TextBlock TxtSelectionInfo = null!;
        private ListBox LstOrderPhotos = null!;
        private Image ImgPreview = null!;
        private TextBlock TxtPreviewFallback = null!;
        private TextBlock TxtPhotoPath = null!;

        public OrderPhotoViewerWindow(CabinOrderInfo order, string printedFolder)
        {
            InitializeComponent();

            string sizeLabel = string.IsNullOrWhiteSpace(order.PrintSize) ? "" : $"  •  {order.PrintSize}";
            TxtHeaderTitle.Text = $"Order #{order.OrderId}  •  Cabin {order.Cabin}{sizeLabel}";

            foreach (string rawPath in order.FilePaths)
            {
                string resolved = ResolvePhotoPath(rawPath, printedFolder);
                _items.Add(new FileItem
                {
                    FileName = Path.GetFileName(resolved),
                    FullPath = resolved,
                    IsChecked = true
                });
            }

            LstOrderPhotos.ItemsSource = _items;
            UpdateSelectionLabel();

            if (_items.Count > 0)
            {
                LstOrderPhotos.SelectedIndex = 0;
            }
        }

        private void InitializeComponent()
        {
            XamlViewHelper.ConfigureFluentWindow(this, "Order Photo Preview", 860, 580, ResizeMode.CanMinimize, WindowStartupLocation.CenterOwner);
            var root = XamlViewHelper.LoadRoot(ViewerXaml);
            Content = root;

            TxtHeaderTitle = XamlViewHelper.Require<TextBlock>(root, "TxtHeaderTitle");
            TxtSelectionInfo = XamlViewHelper.Require<TextBlock>(root, "TxtSelectionInfo");
            LstOrderPhotos = XamlViewHelper.Require<ListBox>(root, "LstOrderPhotos");
            ImgPreview = XamlViewHelper.Require<Image>(root, "ImgPreview");
            TxtPreviewFallback = XamlViewHelper.Require<TextBlock>(root, "TxtPreviewFallback");
            TxtPhotoPath = XamlViewHelper.Require<TextBlock>(root, "TxtPhotoPath");

            XamlViewHelper.Require<Grid>(root, "TitleBarGrid").MouseLeftButtonDown += TitleBar_MouseLeftButtonDown;
            XamlViewHelper.Require<Button>(root, "BtnCloseTop").Click += BtnCancel_Click;
            LstOrderPhotos.SelectionChanged += LstOrderPhotos_SelectionChanged;
            LstOrderPhotos.AddHandler(CheckBox.ClickEvent, new RoutedEventHandler(PhotoCheckBox_Click));
            XamlViewHelper.Require<Button>(root, "BtnSelectAll").Click += BtnSelectAll_Click;
            XamlViewHelper.Require<Button>(root, "BtnUnselectAll").Click += BtnUnselectAll_Click;
            XamlViewHelper.Require<Button>(root, "BtnCancel").Click += BtnCancel_Click;
            XamlViewHelper.Require<Button>(root, "BtnImport").Click += BtnImport_Click;
        }

        private static string ResolvePhotoPath(string rawPath, string printedFolder)
        {
            if (File.Exists(rawPath)) return rawPath;
            string name = Path.GetFileName(rawPath);
            if (!string.IsNullOrWhiteSpace(printedFolder))
            {
                string direct = Path.Combine(printedFolder, name);
                if (File.Exists(direct)) return direct;
            }
            return rawPath;
        }

        private void UpdateSelectionLabel()
        {
            int checkedCount = _items.Count(i => i.IsChecked);
            TxtSelectionInfo.Text = $"ORDER PHOTOS ({checkedCount}/{_items.Count} SELECTED)";
        }

        private void LstOrderPhotos_SelectionChanged(object sender, SelectionChangedEventArgs e)
        {
            if (LstOrderPhotos.SelectedItem is FileItem item)
            {
                TxtPhotoPath.Text = item.FullPath;
                var bmp = LabEngine.LoadBitmapSafe(item.FullPath, 960);
                if (bmp != null)
                {
                    ImgPreview.Source = bmp;
                    TxtPreviewFallback.Visibility = Visibility.Collapsed;
                }
                else
                {
                    ImgPreview.Source = null;
                    TxtPreviewFallback.Text = $"Photo file not found on disk:\n{item.FileName}";
                    TxtPreviewFallback.Visibility = Visibility.Visible;
                }
            }
        }

        private void PhotoCheckBox_Click(object sender, RoutedEventArgs e) => UpdateSelectionLabel();

        private void BtnSelectAll_Click(object sender, RoutedEventArgs e)
        {
            foreach (var item in _items) item.IsChecked = true;
            UpdateSelectionLabel();
        }

        private void BtnUnselectAll_Click(object sender, RoutedEventArgs e)
        {
            foreach (var item in _items) item.IsChecked = false;
            UpdateSelectionLabel();
        }

        private void BtnImport_Click(object sender, RoutedEventArgs e)
        {
            SelectedPhotoPaths.Clear();
            SelectedPhotoPaths.AddRange(_items.Where(i => i.IsChecked).Select(i => i.FullPath));
            if (SelectedPhotoPaths.Count == 0)
            {
                MessageBox.Show(this, "Please check at least one photo to import.", "No Photos Selected", MessageBoxButton.OK, MessageBoxImage.Information);
                return;
            }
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

        private const string ViewerXaml = @"
<Grid xmlns=""http://schemas.microsoft.com/winfx/2006/xaml/presentation""
      xmlns:x=""http://schemas.microsoft.com/winfx/2006/xaml""
      Background=""{DynamicResource LabCanvasBrush}""
      UseLayoutRounding=""True""
      SnapsToDevicePixels=""True"">
  <Grid.RowDefinitions>
    <RowDefinition Height=""42""/>
    <RowDefinition Height=""*""/>
    <RowDefinition Height=""Auto""/>
  </Grid.RowDefinitions>

  <Grid x:Name=""TitleBarGrid"" Grid.Row=""0"" Background=""{DynamicResource LabTitleBarBrush}"">
    <Border BorderBrush=""{DynamicResource LabHairlineBrush}"" BorderThickness=""0,0,0,1"" IsHitTestVisible=""False""/>
    <TextBlock x:Name=""TxtHeaderTitle"" Text=""Order Photo Preview"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""13.5"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}"" VerticalAlignment=""Center"" Margin=""16,0""/>
    <Button x:Name=""BtnCloseTop"" Style=""{DynamicResource ChromeCloseButtonStyle}"" HorizontalAlignment=""Right"" Margin=""0,0,6,0"">
      <Path Data=""{DynamicResource IconClose}"" Stroke=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=Button}}"" StrokeThickness=""1.6"" Width=""10"" Height=""10"" Stretch=""Uniform""/>
    </Button>
  </Grid>

  <Grid Grid.Row=""1"" Margin=""14,12"">
    <Grid.ColumnDefinitions>
      <ColumnDefinition Width=""270""/>
      <ColumnDefinition Width=""12""/>
      <ColumnDefinition Width=""*""/>
    </Grid.ColumnDefinitions>

    <Border Grid.Column=""0"" Style=""{DynamicResource FluentCardStyle}"">
      <Grid>
        <Grid.RowDefinitions>
          <RowDefinition Height=""Auto""/>
          <RowDefinition Height=""*""/>
          <RowDefinition Height=""Auto""/>
        </Grid.RowDefinitions>
        <TextBlock x:Name=""TxtSelectionInfo"" Text=""ORDER PHOTOS"" Style=""{DynamicResource CardHeaderTextStyle}""/>
        <Border Grid.Row=""1"" CornerRadius=""8"" Background=""{DynamicResource LabInputBgBrush}"" BorderBrush=""{DynamicResource LabInputBorderBrush}"" BorderThickness=""1"" ClipToBounds=""True"">
          <ListBox x:Name=""LstOrderPhotos"" Background=""Transparent"" BorderThickness=""0"" Padding=""3"" ItemContainerStyle=""{DynamicResource CompactListBoxItemStyle}"" ScrollViewer.HorizontalScrollBarVisibility=""Disabled"">
            <ListBox.ItemTemplate>
              <DataTemplate>
                <CheckBox IsChecked=""{Binding IsChecked, Mode=TwoWay}"" Content=""{Binding FileName}"" Style=""{DynamicResource CompactCheckBoxStyle}"" Foreground=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=ListBoxItem}}"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""11.5""/>
              </DataTemplate>
            </ListBox.ItemTemplate>
          </ListBox>
        </Border>
        <StackPanel Grid.Row=""2"" Orientation=""Horizontal"" Margin=""0,8,0,0"">
          <Button x:Name=""BtnSelectAll"" Content=""Select All"" Height=""28"" Padding=""12,0"" Style=""{DynamicResource SecondaryFluentButtonStyle}"" Margin=""0,0,6,0""/>
          <Button x:Name=""BtnUnselectAll"" Content=""Unselect All"" Height=""28"" Padding=""12,0"" Style=""{DynamicResource SecondaryFluentButtonStyle}""/>
        </StackPanel>
      </Grid>
    </Border>

    <Border Grid.Column=""2"" Style=""{DynamicResource FluentCardStyle}"">
      <Grid>
        <Grid.RowDefinitions>
          <RowDefinition Height=""*""/>
          <RowDefinition Height=""Auto""/>
        </Grid.RowDefinitions>
        <Border Grid.Row=""0"" Background=""{DynamicResource LabPreviewBgBrush}"" CornerRadius=""8"" BorderBrush=""{DynamicResource LabHairlineBrush}"" BorderThickness=""1"" ClipToBounds=""True"">
          <Grid>
            <Image x:Name=""ImgPreview"" Stretch=""Uniform"" Margin=""6""/>
            <TextBlock x:Name=""TxtPreviewFallback"" Text=""Select a photo to preview"" Foreground=""{DynamicResource LabTextMutedBrush}"" FontSize=""12.5"" TextAlignment=""Center"" HorizontalAlignment=""Center"" VerticalAlignment=""Center"" Visibility=""Collapsed""/>
          </Grid>
        </Border>
        <TextBlock x:Name=""TxtPhotoPath"" Grid.Row=""1"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""10.5"" Foreground=""{DynamicResource LabTextSecondaryBrush}"" TextTrimming=""CharacterEllipsis"" Margin=""2,8,2,0""/>
      </Grid>
    </Border>
  </Grid>

  <Grid Grid.Row=""2"" Margin=""14,0,14,14"">
    <StackPanel Orientation=""Horizontal"" HorizontalAlignment=""Right"">
      <Button x:Name=""BtnCancel"" Content=""Cancel"" Width=""94"" Height=""34"" Style=""{DynamicResource SecondaryFluentButtonStyle}"" Margin=""0,0,8,0""/>
      <Button x:Name=""BtnImport"" Content=""Import Checked Photos"" Width=""175"" Height=""34"" Style=""{DynamicResource PrimaryTealButtonStyle}""/>
    </StackPanel>
  </Grid>
</Grid>";
    }
}
