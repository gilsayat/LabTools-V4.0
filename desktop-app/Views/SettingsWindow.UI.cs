using System.Windows;
using System.Windows.Controls;

namespace LabTools.Views
{
    public partial class SettingsWindow
    {
        private TextBox TxtMasterSync = null!;
        private CheckBox ChkHybridShip = null!;
        private StackPanel FolderRowsPanel = null!;
        private StackPanel MachineRowsPanel = null!;

        private void InitializeComponent()
        {
            XamlViewHelper.ConfigureFluentWindow(this, "Settings & Network Folders", 760, 720, ResizeMode.CanMinimize, WindowStartupLocation.CenterOwner);
            var root = XamlViewHelper.LoadRoot(SettingsXaml);
            Content = root;

            TxtMasterSync = XamlViewHelper.Require<TextBox>(root, "TxtMasterSync");
            ChkHybridShip = XamlViewHelper.Require<CheckBox>(root, "ChkHybridShip");
            FolderRowsPanel = XamlViewHelper.Require<StackPanel>(root, "FolderRowsPanel");
            MachineRowsPanel = XamlViewHelper.Require<StackPanel>(root, "MachineRowsPanel");

            XamlViewHelper.Require<Grid>(root, "TitleBarGrid").MouseLeftButtonDown += TitleBar_MouseLeftButtonDown;
            XamlViewHelper.Require<Button>(root, "BtnCloseTop").Click += BtnCancel_Click;
            XamlViewHelper.Require<Button>(root, "BtnBrowseMasterSync").Click += BrowseFolder_Click;
            XamlViewHelper.Require<Button>(root, "BtnManageMediaSizes").Click += BtnManageMediaSizes_Click;
            XamlViewHelper.Require<Button>(root, "BtnManageTemplates").Click += BtnManageTemplates_Click;
            XamlViewHelper.Require<Button>(root, "BtnSyncAll").Click += BtnSyncAll_Click;
            XamlViewHelper.Require<Button>(root, "BtnSaveLocal").Click += BtnSaveLocal_Click;
            XamlViewHelper.Require<Button>(root, "BtnCancel").Click += BtnCancel_Click;
        }

        private const string SettingsXaml = @"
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
    <TextBlock Text=""Settings, Production Tools &amp; Multi-PC Network Folders"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""13.5"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}"" VerticalAlignment=""Center"" Margin=""16,0""/>
    <Button x:Name=""BtnCloseTop"" Style=""{DynamicResource ChromeCloseButtonStyle}"" HorizontalAlignment=""Right"" Margin=""0,0,6,0"">
      <Path Data=""{DynamicResource IconClose}"" Stroke=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=Button}}"" StrokeThickness=""1.6"" Width=""10"" Height=""10"" Stretch=""Uniform""/>
    </Button>
  </Grid>

  <ScrollViewer Grid.Row=""1"" VerticalScrollBarVisibility=""Auto"" Margin=""14,12"">
    <StackPanel>
      <!-- Master Sync Folder & Workstation HybridShip Toggle -->
      <Border Style=""{DynamicResource FluentCardStyle}"" Margin=""0,0,0,12"">
        <StackPanel>
          <TextBlock Text=""MASTER SYNC FOLDER (ACTIVEVOYAGE.TXT)"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <Grid Margin=""0,0,0,10"">
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""155""/>
              <ColumnDefinition Width=""*""/>
              <ColumnDefinition Width=""80""/>
            </Grid.ColumnDefinitions>
            <TextBlock Grid.Column=""0"" Text=""Master Sync Folder:"" Style=""{DynamicResource FieldLabelStyle}""/>
            <TextBox x:Name=""TxtMasterSync"" Grid.Column=""1"" Height=""34"" Margin=""0,0,8,0"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>
            <Button x:Name=""BtnBrowseMasterSync"" Grid.Column=""2"" Content=""Browse"" Height=""34"" Tag=""MasterSync"" Style=""{DynamicResource SecondaryFluentButtonStyle}""/>
          </Grid>

          <CheckBox x:Name=""ChkHybridShip"" Style=""{DynamicResource FluentCapsuleToggleStyle}"">
            <TextBlock Text=""HybridShip Mode (Auto-copy printed photos to Cabin Downloads folder on this PC)"" FontSize=""11.5"" FontWeight=""SemiBold"" Foreground=""{DynamicResource LabTextPrimaryBrush}""/>
          </CheckBox>
        </StackPanel>
      </Border>

      <!-- Production Tools: Media Sizes & Border PNG Templates -->
      <Border Style=""{DynamicResource FluentCardStyle}"" Margin=""0,0,0,12"">
        <StackPanel>
          <TextBlock Text=""PRODUCTION TOOLS (MEDIA SIZES &amp; BORDER TEMPLATES)"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <Grid>
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""*""/>
              <ColumnDefinition Width=""10""/>
              <ColumnDefinition Width=""*""/>
            </Grid.ColumnDefinitions>
            <Button x:Name=""BtnManageMediaSizes"" Grid.Column=""0"" Height=""36"" Style=""{DynamicResource SecondaryFluentButtonStyle}"">
              <StackPanel Orientation=""Horizontal"">
                <Path Data=""{DynamicResource IconPrint}"" Stroke=""{DynamicResource LabAccentHeaderBrush}"" StrokeThickness=""1.6"" Width=""14"" Height=""14"" Stretch=""Uniform"" Margin=""0,0,8,0""/>
                <TextBlock Text=""Manage Media Sizes &amp; Print Rules"" FontWeight=""SemiBold""/>
              </StackPanel>
            </Button>
            <Button x:Name=""BtnManageTemplates"" Grid.Column=""2"" Height=""36"" Style=""{DynamicResource SecondaryFluentButtonStyle}"">
              <StackPanel Orientation=""Horizontal"">
                <Path Data=""{DynamicResource IconCanvas}"" Stroke=""{DynamicResource LabAccentHeaderBrush}"" StrokeThickness=""1.6"" Width=""14"" Height=""14"" Stretch=""Uniform"" Margin=""0,0,8,0""/>
                <TextBlock Text=""Manage Border PNG Templates"" FontWeight=""SemiBold""/>
              </StackPanel>
            </Button>
          </Grid>
        </StackPanel>
      </Border>

      <!-- Production Folders -->
      <Border Style=""{DynamicResource FluentCardStyle}"" Margin=""0,0,0,12"">
        <StackPanel>
          <TextBlock Text=""PRODUCTION FOLDERS"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <StackPanel x:Name=""FolderRowsPanel""/>
        </StackPanel>
      </Border>

      <!-- Printer Hotfolders -->
      <Border Style=""{DynamicResource FluentCardStyle}"">
        <StackPanel>
          <TextBlock Text=""PRINTER MACHINE HOTFOLDERS"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <StackPanel x:Name=""MachineRowsPanel""/>
        </StackPanel>
      </Border>
    </StackPanel>
  </ScrollViewer>

  <Grid Grid.Row=""2"" Margin=""14,0,14,14"">
    <Button x:Name=""BtnSyncAll"" Height=""36"" Style=""{DynamicResource PrimaryTealButtonStyle}"" HorizontalAlignment=""Left"" Padding=""14,0"">
      <StackPanel Orientation=""Horizontal"">
        <Path Data=""{DynamicResource IconSync}"" Stroke=""White"" StrokeThickness=""1.7"" Width=""14"" Height=""14"" Stretch=""Uniform"" Margin=""0,0,7,0""/>
        <TextBlock Text=""Sync All Folders Across Network PCs"" FontWeight=""Bold""/>
      </StackPanel>
    </Button>

    <StackPanel Orientation=""Horizontal"" HorizontalAlignment=""Right"">
      <Button x:Name=""BtnCancel"" Content=""Cancel"" Width=""90"" Height=""36"" Style=""{DynamicResource SecondaryFluentButtonStyle}"" Margin=""0,0,8,0""/>
      <Button x:Name=""BtnSaveLocal"" Content=""Save Local Only"" Width=""130"" Height=""36"" Style=""{DynamicResource PrimaryBlueButtonStyle}""/>
    </StackPanel>
  </Grid>
</Grid>";
    }
}
