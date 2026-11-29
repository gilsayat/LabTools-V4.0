using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using Microsoft.Win32;

namespace LabTools.Views
{
    public class TemplateManagerWindow : Wpf.Ui.Controls.FluentWindow
    {
        private readonly AppConfig _config;
        private ListBox LstTemplates = null!;
        private TextBox TxtTemplateName = null!;
        private TextBox TxtTemplatePath = null!;
        private CheckBox ChkIsDual = null!;

        public TemplateManagerWindow(AppConfig config)
        {
            InitializeComponent();
            _config = config;
            RefreshList();
        }

        private void InitializeComponent()
        {
            XamlViewHelper.ConfigureFluentWindow(this, "Manage Border Templates", 660, 440, ResizeMode.CanMinimize, WindowStartupLocation.CenterOwner);
            var root = XamlViewHelper.LoadRoot(TemplateXaml);
            Content = root;

            LstTemplates = XamlViewHelper.Require<ListBox>(root, "LstTemplates");
            TxtTemplateName = XamlViewHelper.Require<TextBox>(root, "TxtTemplateName");
            TxtTemplatePath = XamlViewHelper.Require<TextBox>(root, "TxtTemplatePath");
            ChkIsDual = XamlViewHelper.Require<CheckBox>(root, "ChkIsDual");

            XamlViewHelper.Require<Grid>(root, "TitleBarGrid").MouseLeftButtonDown += TitleBar_MouseLeftButtonDown;
            XamlViewHelper.Require<Button>(root, "BtnCloseTop").Click += BtnClose_Click;
            XamlViewHelper.Require<Button>(root, "BtnBrowse").Click += BtnBrowse_Click;
            XamlViewHelper.Require<Button>(root, "BtnAdd").Click += BtnAdd_Click;
            XamlViewHelper.Require<Button>(root, "BtnRemove").Click += BtnRemove_Click;
            XamlViewHelper.Require<Button>(root, "BtnCloseBottom").Click += BtnClose_Click;
        }

        private void RefreshList()
        {
            LstTemplates.Items.Clear();
            foreach (var t in _config.CustomTemplates)
            {
                LstTemplates.Items.Add($"{t.Name}  |  {(t.IsDual ? "Dual" : "Single")}  |  {t.Path}");
            }
        }

        private void BtnBrowse_Click(object sender, RoutedEventArgs e)
        {
            var ofd = new OpenFileDialog { Title = "Select Border PNG", Filter = "PNG Images|*.png|All Files|*.*" };
            if (ofd.ShowDialog(this) == true)
                TxtTemplatePath.Text = ofd.FileName;
        }

        private void BtnAdd_Click(object sender, RoutedEventArgs e)
        {
            string name = TxtTemplateName.Text.Trim();
            string path = TxtTemplatePath.Text.Trim();
            if (string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(path))
            {
                MessageBox.Show(this, "Enter both a template name and PNG file path.", "Missing Fields", MessageBoxButton.OK, MessageBoxImage.Warning);
                return;
            }

            _config.CustomTemplates.RemoveAll(t => t.Name.Equals(name, StringComparison.OrdinalIgnoreCase));
            _config.CustomTemplates.Add(new CustomTemplateRecord
            {
                Name = name,
                Path = path,
                IsDual = ChkIsDual.IsChecked == true
            });
            _config.Save(syncAllFoldersAcrossPcs: false);
            TxtTemplateName.Clear();
            TxtTemplatePath.Clear();
            ChkIsDual.IsChecked = false;
            RefreshList();
        }

        private void BtnRemove_Click(object sender, RoutedEventArgs e)
        {
            int idx = LstTemplates.SelectedIndex;
            if (idx < 0 || idx >= _config.CustomTemplates.Count) return;
            _config.CustomTemplates.RemoveAt(idx);
            _config.Save(syncAllFoldersAcrossPcs: false);
            RefreshList();
        }

        private void BtnClose_Click(object sender, RoutedEventArgs e) => Close();

        private void TitleBar_MouseLeftButtonDown(object sender, MouseButtonEventArgs e)
        {
            if (e.LeftButton == MouseButtonState.Pressed) DragMove();
        }

        private const string TemplateXaml = @"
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
    <TextBlock Text=""Custom Border PNG Templates"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""13.5"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}"" VerticalAlignment=""Center"" Margin=""16,0""/>
    <Button x:Name=""BtnCloseTop"" Style=""{DynamicResource ChromeCloseButtonStyle}"" HorizontalAlignment=""Right"" Margin=""0,0,6,0"">
      <Path Data=""{DynamicResource IconClose}"" Stroke=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=Button}}"" StrokeThickness=""1.6"" Width=""10"" Height=""10"" Stretch=""Uniform""/>
    </Button>
  </Grid>

  <Grid Grid.Row=""1"" Margin=""14,12"">
    <Grid.RowDefinitions>
      <RowDefinition Height=""*""/>
      <RowDefinition Height=""10""/>
      <RowDefinition Height=""Auto""/>
    </Grid.RowDefinitions>

    <Border Grid.Row=""0"" Style=""{DynamicResource FluentCardStyle}"">
      <Grid>
        <Grid.RowDefinitions>
          <RowDefinition Height=""Auto""/>
          <RowDefinition Height=""*""/>
        </Grid.RowDefinitions>
        <TextBlock Text=""REGISTERED TEMPLATES"" Style=""{DynamicResource CardHeaderTextStyle}""/>
        <Border Grid.Row=""1"" CornerRadius=""8"" Background=""{DynamicResource LabInputBgBrush}"" BorderBrush=""{DynamicResource LabInputBorderBrush}"" BorderThickness=""1"" ClipToBounds=""True"">
          <ListBox x:Name=""LstTemplates"" Background=""Transparent"" BorderThickness=""0"" Padding=""4"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""11.5""/>
        </Border>
      </Grid>
    </Border>

    <Border Grid.Row=""2"" Style=""{DynamicResource FluentCardStyle}"">
      <StackPanel>
        <TextBlock Text=""ADD / UPDATE TEMPLATE"" Style=""{DynamicResource CardHeaderTextStyle}""/>
        <Grid Margin=""0,0,0,8"">
          <Grid.ColumnDefinitions>
            <ColumnDefinition Width=""180""/>
            <ColumnDefinition Width=""8""/>
            <ColumnDefinition Width=""*""/>
            <ColumnDefinition Width=""8""/>
            <ColumnDefinition Width=""82""/>
          </Grid.ColumnDefinitions>
          <TextBox x:Name=""TxtTemplateName"" Grid.Column=""0"" Height=""34"" Tag=""Template Name"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>
          <TextBox x:Name=""TxtTemplatePath"" Grid.Column=""2"" Height=""34"" Tag=""Path to Border PNG"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>
          <Button x:Name=""BtnBrowse"" Grid.Column=""4"" Content=""Browse"" Height=""34"" Style=""{DynamicResource SecondaryFluentButtonStyle}""/>
        </Grid>

        <Grid>
          <CheckBox x:Name=""ChkIsDual"" Content=""Dual-Photo Split Border Template"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontWeight=""SemiBold"" FontSize=""12"" Padding=""6,0,0,0"" VerticalContentAlignment=""Center"" VerticalAlignment=""Center"" HorizontalAlignment=""Left""/>
          <StackPanel Orientation=""Horizontal"" HorizontalAlignment=""Right"">
            <Button x:Name=""BtnAdd"" Content=""Save Template"" Height=""34"" Padding=""14,0"" Style=""{DynamicResource PrimaryTealButtonStyle}"" Margin=""0,0,8,0""/>
            <Button x:Name=""BtnRemove"" Content=""Remove"" Height=""34"" Padding=""14,0"" Style=""{DynamicResource DangerFluentButtonStyle}""/>
          </StackPanel>
        </Grid>
      </StackPanel>
    </Border>
  </Grid>

  <Grid Grid.Row=""2"" Margin=""14,0,14,14"">
    <Button x:Name=""BtnCloseBottom"" Content=""Done"" Width=""100"" Height=""32"" Style=""{DynamicResource PrimaryBlueButtonStyle}"" HorizontalAlignment=""Right""/>
  </Grid>
</Grid>";
    }
}
