using System.Windows;
using System.Windows.Controls;
using System.Windows.Shapes;

namespace LabTools.Views
{
    public partial class MainWindow
    {
        private TextBlock TxtTitleBarVoyage = null!;
        private CheckBox ChkThemeToggle = null!;
        private Path IconThemeGlyph = null!;
        private TextBlock TxtThemeLabel = null!;
        private TextBlock TxtFilesFound = null!;
        private TextBox TxtSearch = null!;
        private Button BtnFind = null!;
        private ProgressBar ProgressBarMain = null!;
        private ListBox LstFiles = null!;
        private TextBlock TxtMachineStatus = null!;
        private ComboBox CmbOrderType = null!;
        private TextBox TxtPrintCabin = null!;
        private TextBox TxtPrintQty = null!;
        private ComboBox CmbMachine = null!;
        private ComboBox CmbPrintSize = null!;
        private CheckBox ChkAuto4W = null!;
        private Button BtnPrint = null!;
        private TextBox TxtUsbDrive = null!;
        private TextBox TxtUsbCabin = null!;
        private TextBlock TxtNextCanvasNo = null!;
        private TextBox TxtCanvasCabin = null!;
        private ComboBox CmbCanvasSize = null!;
        private TextBox TxtSeller = null!;
        private TextBlock TxtPreviewFileName = null!;
        private Image ImgMainPreview = null!;
        private Grid IdleLogoPanel = null!;
        private Grid ViewfinderBrackets = null!;
        private TextBlock TxtLastOrder = null!;
        private TextBlock TxtCabinOrdersHeader = null!;
        private ListBox LstCabinOrders = null!;
        private TextBlock TxtHubCanvasHeader = null!;
        private ListBox LstHubCanvasOrders = null!;
        private TextBlock TxtStatusLeft = null!;
        private TextBlock TxtStatusRight = null!;

        private void InitializeComponent()
        {
            XamlViewHelper.ConfigureFluentWindow(this, "LabTools v4.0", 980, 820, ResizeMode.CanMinimize, WindowStartupLocation.CenterScreen);
            AllowDrop = true;
            DragEnter += Window_DragEnter;
            Drop += Window_Drop;
            PreviewKeyDown += Window_PreviewKeyDown;

            var root = XamlViewHelper.LoadRoot(MainWindowXaml);
            Content = root;

            TxtTitleBarVoyage = XamlViewHelper.Require<TextBlock>(root, "TxtTitleBarVoyage");
            ChkThemeToggle = XamlViewHelper.Require<CheckBox>(root, "ChkThemeToggle");
            IconThemeGlyph = XamlViewHelper.Require<Path>(root, "IconThemeGlyph");
            TxtThemeLabel = XamlViewHelper.Require<TextBlock>(root, "TxtThemeLabel");
            TxtFilesFound = XamlViewHelper.Require<TextBlock>(root, "TxtFilesFound");
            TxtSearch = XamlViewHelper.Require<TextBox>(root, "TxtSearch");
            BtnFind = XamlViewHelper.Require<Button>(root, "BtnFind");
            ProgressBarMain = XamlViewHelper.Require<ProgressBar>(root, "ProgressBarMain");
            LstFiles = XamlViewHelper.Require<ListBox>(root, "LstFiles");
            TxtMachineStatus = XamlViewHelper.Require<TextBlock>(root, "TxtMachineStatus");
            CmbOrderType = XamlViewHelper.Require<ComboBox>(root, "CmbOrderType");
            TxtPrintCabin = XamlViewHelper.Require<TextBox>(root, "TxtPrintCabin");
            TxtPrintQty = XamlViewHelper.Require<TextBox>(root, "TxtPrintQty");
            CmbMachine = XamlViewHelper.Require<ComboBox>(root, "CmbMachine");
            CmbPrintSize = XamlViewHelper.Require<ComboBox>(root, "CmbPrintSize");
            ChkAuto4W = XamlViewHelper.Require<CheckBox>(root, "ChkAuto4W");
            BtnPrint = XamlViewHelper.Require<Button>(root, "BtnPrint");
            TxtUsbDrive = XamlViewHelper.Require<TextBox>(root, "TxtUsbDrive");
            TxtUsbCabin = XamlViewHelper.Require<TextBox>(root, "TxtUsbCabin");
            TxtNextCanvasNo = XamlViewHelper.Require<TextBlock>(root, "TxtNextCanvasNo");
            TxtCanvasCabin = XamlViewHelper.Require<TextBox>(root, "TxtCanvasCabin");
            CmbCanvasSize = XamlViewHelper.Require<ComboBox>(root, "CmbCanvasSize");
            TxtSeller = XamlViewHelper.Require<TextBox>(root, "TxtSeller");
            TxtPreviewFileName = XamlViewHelper.Require<TextBlock>(root, "TxtPreviewFileName");
            ImgMainPreview = XamlViewHelper.Require<Image>(root, "ImgMainPreview");
            IdleLogoPanel = XamlViewHelper.Require<Grid>(root, "IdleLogoPanel");
            ViewfinderBrackets = XamlViewHelper.Require<Grid>(root, "ViewfinderBrackets");
            TxtLastOrder = XamlViewHelper.Require<TextBlock>(root, "TxtLastOrder");
            TxtCabinOrdersHeader = XamlViewHelper.Require<TextBlock>(root, "TxtCabinOrdersHeader");
            LstCabinOrders = XamlViewHelper.Require<ListBox>(root, "LstCabinOrders");
            TxtHubCanvasHeader = XamlViewHelper.Require<TextBlock>(root, "TxtHubCanvasHeader");
            LstHubCanvasOrders = XamlViewHelper.Require<ListBox>(root, "LstHubCanvasOrders");
            TxtStatusLeft = XamlViewHelper.Require<TextBlock>(root, "TxtStatusLeft");
            TxtStatusRight = XamlViewHelper.Require<TextBlock>(root, "TxtStatusRight");

            // Wire events
            XamlViewHelper.Require<Grid>(root, "TitleBarGrid").MouseLeftButtonDown += TitleBar_MouseLeftButtonDown;
            XamlViewHelper.Require<Button>(root, "BtnMinimize").Click += BtnMinimize_Click;
            XamlViewHelper.Require<Button>(root, "BtnClose").Click += BtnClose_Click;
            ChkThemeToggle.Click += ChkThemeToggle_Click;
            XamlViewHelper.Require<Button>(root, "BtnHelp").Click += BtnHelp_Click;
            XamlViewHelper.Require<Button>(root, "BtnHistory").Click += BtnHistory_Click;
            XamlViewHelper.Require<Button>(root, "BtnSettings").Click += BtnSettings_Click;

            TxtSearch.KeyDown += TxtSearch_KeyDown;
            BtnFind.Click += BtnFind_Click;
            XamlViewHelper.Require<Button>(root, "BtnClearAll").Click += BtnClearAll_Click;
            XamlViewHelper.Require<Button>(root, "BtnOtherSource").Click += BtnOtherSource_Click;
            XamlViewHelper.Require<Button>(root, "BtnExcelList").Click += BtnExcelList_Click;
            XamlViewHelper.Require<Button>(root, "BtnCheckOrders").Click += BtnCheckOrders_Click;
            LstFiles.SelectionChanged += LstFiles_SelectionChanged;
            LstFiles.AddHandler(CheckBox.ClickEvent, new RoutedEventHandler(FileItemCheckBox_Click));
            XamlViewHelper.Require<Button>(root, "BtnSelectAll").Click += BtnSelectAll_Click;
            XamlViewHelper.Require<Button>(root, "BtnUnselectAll").Click += BtnUnselectAll_Click;

            TxtPrintCabin.TextChanged += TxtPrintCabin_TextChanged;
            XamlViewHelper.Require<Button>(root, "BtnQtyMinus").Click += BtnQtyMinus_Click;
            XamlViewHelper.Require<Button>(root, "BtnQtyPlus").Click += BtnQtyPlus_Click;
            CmbMachine.SelectionChanged += CmbMachine_SelectionChanged;
            XamlViewHelper.Require<Button>(root, "BtnManageSizes").Click += BtnManageSizes_Click;
            XamlViewHelper.Require<Button>(root, "BtnManageTemplates").Click += BtnManageTemplates_Click;
            BtnPrint.Click += BtnPrint_Click;

            TxtUsbDrive.TextChanged += TxtUsbDrive_TextChanged;
            TxtUsbCabin.TextChanged += TxtUsbCabin_TextChanged;
            XamlViewHelper.Require<Button>(root, "BtnCopyUsb").Click += BtnCopyUsb_Click;
            XamlViewHelper.Require<Button>(root, "BtnCopyDownloads").Click += BtnCopyDownloads_Click;
            TxtCanvasCabin.TextChanged += TxtCanvasCabin_TextChanged;
            XamlViewHelper.Require<Button>(root, "BtnPostCanvas").Click += BtnPostCanvas_Click;

            XamlViewHelper.Require<Border>(root, "PreviewBorder").MouseLeftButtonDown += PreviewBox_MouseLeftButtonDown;
            LstCabinOrders.MouseDoubleClick += LstCabinOrders_MouseDoubleClick;
            LstHubCanvasOrders.SelectionChanged += LstHubCanvasOrders_SelectionChanged;
            LstHubCanvasOrders.MouseDoubleClick += LstHubCanvasOrders_MouseDoubleClick;
        }

        private const string MainWindowXaml = @"
<Grid xmlns=""http://schemas.microsoft.com/winfx/2006/xaml/presentation""
      xmlns:x=""http://schemas.microsoft.com/winfx/2006/xaml""
      Background=""{DynamicResource LabCanvasBrush}""
      UseLayoutRounding=""True""
      SnapsToDevicePixels=""True"">
  <Grid.RowDefinitions>
    <RowDefinition Height=""44""/>
    <RowDefinition Height=""42""/>
    <RowDefinition Height=""*""/>
    <RowDefinition Height=""28""/>
  </Grid.RowDefinitions>

  <!-- ROW 0: SINGLE UNIFIED FLUENT TITLE BAR (CENTERED BIG BOLD VOYAGE CODE) -->
  <Grid x:Name=""TitleBarGrid"" Grid.Row=""0"" Background=""{DynamicResource LabTitleBarBrush}"">
    <Border BorderBrush=""{DynamicResource LabHairlineBrush}"" BorderThickness=""0,0,0,1"" IsHitTestVisible=""False""/>

    <StackPanel Orientation=""Horizontal"" VerticalAlignment=""Center"" HorizontalAlignment=""Left"" Margin=""14,0,0,0"" IsHitTestVisible=""False"">
      <Border Width=""26"" Height=""26"" CornerRadius=""7"" Background=""#FF141722"" BorderBrush=""#4873DAFF"" BorderThickness=""1"" Margin=""0,0,9,0"">
        <StackPanel VerticalAlignment=""Center"" HorizontalAlignment=""Center"">
          <TextBlock Text=""px"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""10.5"" FontWeight=""Bold"" Foreground=""White"" HorizontalAlignment=""Center"" Margin=""0,-1,0,1""/>
          <UniformGrid Columns=""5"" Width=""18"" Height=""2.5"">
            <Border Background=""#EF4444""/>
            <Border Background=""#F59E0B""/>
            <Border Background=""#22C55E""/>
            <Border Background=""#38BDF8""/>
            <Border Background=""#A855F7""/>
          </UniformGrid>
        </StackPanel>
      </Border>
      <TextBlock Text=""LabTools"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""14"" FontWeight=""Bold"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" VerticalAlignment=""Center""/>
      <Border Background=""#241884F7"" BorderBrush=""#4838BDF8"" BorderThickness=""1"" CornerRadius=""5"" Padding=""5,1"" Margin=""6,0,0,0"" VerticalAlignment=""Center"">
        <TextBlock Text=""v4.0"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""10"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}""/>
      </Border>
    </StackPanel>

    <TextBlock x:Name=""TxtTitleBarVoyage""
               Text=""PO101126""
               FontFamily=""{DynamicResource LabFontDisplay}""
               FontSize=""22""
               FontWeight=""Bold""
               Foreground=""{DynamicResource LabAccentHeaderBrush}""
               HorizontalAlignment=""Center""
               VerticalAlignment=""Center""
               IsHitTestVisible=""False""/>

    <StackPanel Orientation=""Horizontal"" HorizontalAlignment=""Right"" VerticalAlignment=""Center"" Margin=""0,0,6,0"">
      <Button x:Name=""BtnMinimize"" Style=""{DynamicResource ChromeIconButtonStyle}"" ToolTip=""Minimize"">
        <Path Data=""{DynamicResource IconMinimize}"" Stroke=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=Button}}"" StrokeThickness=""1.6"" Width=""11"" Height=""11"" Stretch=""Uniform""/>
      </Button>
      <Button x:Name=""BtnClose"" Style=""{DynamicResource ChromeCloseButtonStyle}"" ToolTip=""Close"">
        <Path Data=""{DynamicResource IconClose}"" Stroke=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=Button}}"" StrokeThickness=""1.6"" Width=""10"" Height=""10"" Stretch=""Uniform""/>
      </Button>
    </StackPanel>
  </Grid>

  <!-- ROW 1: UTILITY TOOLBAR -->
  <Grid Grid.Row=""1"" Margin=""14,4,14,0"">
    <StackPanel Orientation=""Horizontal"" VerticalAlignment=""Center"" HorizontalAlignment=""Left"">
      <CheckBox x:Name=""ChkThemeToggle"" Style=""{DynamicResource FluentCapsuleToggleStyle}"">
        <StackPanel Orientation=""Horizontal"" VerticalAlignment=""Center"">
          <Path x:Name=""IconThemeGlyph"" Data=""{DynamicResource IconMoon}"" Stroke=""{DynamicResource LabAccentHeaderBrush}"" StrokeThickness=""1.7"" Width=""14"" Height=""14"" Stretch=""Uniform"" Margin=""0,0,6,0""/>
          <TextBlock x:Name=""TxtThemeLabel"" Text=""Slate Dark"" FontSize=""12"" FontWeight=""SemiBold"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" VerticalAlignment=""Center""/>
        </StackPanel>
      </CheckBox>
    </StackPanel>

    <StackPanel Orientation=""Horizontal"" VerticalAlignment=""Center"" HorizontalAlignment=""Right"">
      <Button x:Name=""BtnHelp"" Style=""{DynamicResource SecondaryFluentButtonStyle}"" Height=""30"" Margin=""0,0,8,0"" ToolTip=""Operator Guide (F1)"">
        <StackPanel Orientation=""Horizontal"">
          <Path Data=""{DynamicResource IconHelp}"" Stroke=""{DynamicResource LabAccentHeaderBrush}"" StrokeThickness=""1.7"" Width=""13"" Height=""13"" Stretch=""Uniform"" Margin=""0,0,6,0""/>
          <TextBlock Text=""Help""/>
        </StackPanel>
      </Button>

      <Button x:Name=""BtnHistory"" Style=""{DynamicResource SecondaryFluentButtonStyle}"" Height=""30"" Margin=""0,0,8,0"" ToolTip=""Voyage Order History (Ctrl+H)"">
        <StackPanel Orientation=""Horizontal"">
          <Path Data=""{DynamicResource IconHistory}"" Stroke=""{DynamicResource LabAccentHeaderBrush}"" StrokeThickness=""1.7"" Width=""13"" Height=""13"" Stretch=""Uniform"" Margin=""0,0,6,0""/>
          <TextBlock Text=""Voyage Order History""/>
        </StackPanel>
      </Button>

      <Button x:Name=""BtnSettings"" Style=""{DynamicResource SecondaryFluentButtonStyle}"" Height=""30"" ToolTip=""Settings &amp; Sync All Folders"">
        <StackPanel Orientation=""Horizontal"">
          <Path Data=""{DynamicResource IconSettings}"" Stroke=""{DynamicResource LabAccentHeaderBrush}"" StrokeThickness=""1.7"" Width=""13"" Height=""13"" Stretch=""Uniform"" Margin=""0,0,6,0""/>
          <TextBlock Text=""Settings / Folders""/>
        </StackPanel>
      </Button>
    </StackPanel>
  </Grid>

  <!-- ROW 2: MAIN 2-COLUMN WORKSPACE -->
  <Grid Grid.Row=""2"" Margin=""14,6,14,8"">
    <Grid.ColumnDefinitions>
      <ColumnDefinition Width=""562""/>
      <ColumnDefinition Width=""12""/>
      <ColumnDefinition Width=""*""/>
    </Grid.ColumnDefinitions>

    <!-- LEFT COLUMN -->
    <Grid Grid.Column=""0"">
      <Grid.RowDefinitions>
        <RowDefinition Height=""*""/>
        <RowDefinition Height=""10""/>
        <RowDefinition Height=""Auto""/>
        <RowDefinition Height=""10""/>
        <RowDefinition Height=""Auto""/>
      </Grid.RowDefinitions>

      <!-- CARD 1: SEARCH & PHOTO QUEUE -->
      <Border Grid.Row=""0"" Style=""{DynamicResource FluentCardStyle}"">
        <Grid>
          <Grid.RowDefinitions>
            <RowDefinition Height=""Auto""/>
            <RowDefinition Height=""Auto""/>
            <RowDefinition Height=""Auto""/>
            <RowDefinition Height=""Auto""/>
            <RowDefinition Height=""*""/>
            <RowDefinition Height=""Auto""/>
          </Grid.RowDefinitions>

          <Grid Grid.Row=""0"">
            <TextBlock Text=""SEARCH &amp; PHOTO QUEUE"" Style=""{DynamicResource CardHeaderTextStyle}""/>
            <Border HorizontalAlignment=""Right"" VerticalAlignment=""Top"" Background=""#201884F7"" BorderBrush=""#401884F7"" BorderThickness=""1"" CornerRadius=""6"" Padding=""8,2"">
              <TextBlock x:Name=""TxtFilesFound"" Text=""0 Files Found"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""10.5"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}""/>
            </Border>
          </Grid>

          <Grid Grid.Row=""1"" Margin=""0,0,0,8"">
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""*""/>
              <ColumnDefinition Width=""7""/>
              <ColumnDefinition Width=""80""/>
              <ColumnDefinition Width=""6""/>
              <ColumnDefinition Width=""72""/>
            </Grid.ColumnDefinitions>

            <TextBox x:Name=""TxtSearch"" Grid.Column=""0"" Height=""34"" Style=""{DynamicResource FluentInputTextBoxStyle}"" Tag=""FileName - OrderID - Cabin No""/>

            <Button x:Name=""BtnFind"" Grid.Column=""2"" Height=""34"" Style=""{DynamicResource PrimaryBlueButtonStyle}"">
              <StackPanel Orientation=""Horizontal"">
                <Path Data=""{DynamicResource IconSearch}"" Stroke=""White"" StrokeThickness=""1.8"" Width=""12"" Height=""12"" Stretch=""Uniform"" Margin=""0,0,5,0""/>
                <TextBlock Text=""Find""/>
              </StackPanel>
            </Button>

            <Button x:Name=""BtnClearAll"" Grid.Column=""4"" Height=""34"" Content=""Clear"" Style=""{DynamicResource SecondaryFluentButtonStyle}""/>
          </Grid>

          <Grid Grid.Row=""2"" Margin=""0,0,0,8"">
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""*""/>
              <ColumnDefinition Width=""7""/>
              <ColumnDefinition Width=""*""/>
              <ColumnDefinition Width=""7""/>
              <ColumnDefinition Width=""*""/>
            </Grid.ColumnDefinitions>

            <Button x:Name=""BtnOtherSource"" Grid.Column=""0"" Height=""30"" Style=""{DynamicResource SecondaryFluentButtonStyle}"">
              <StackPanel Orientation=""Horizontal"">
                <Path Data=""{DynamicResource IconFolder}"" Stroke=""{DynamicResource LabAccentHeaderBrush}"" StrokeThickness=""1.6"" Width=""12"" Height=""12"" Stretch=""Uniform"" Margin=""0,0,6,0""/>
                <TextBlock Text=""Other Source""/>
              </StackPanel>
            </Button>

            <Button x:Name=""BtnExcelList"" Grid.Column=""2"" Height=""30"" Style=""{DynamicResource SecondaryFluentButtonStyle}"">
              <StackPanel Orientation=""Horizontal"">
                <Path Data=""{DynamicResource IconImport}"" Stroke=""{DynamicResource LabAccentHeaderBrush}"" StrokeThickness=""1.6"" Width=""12"" Height=""12"" Stretch=""Uniform"" Margin=""0,0,6,0""/>
                <TextBlock Text=""Import List""/>
              </StackPanel>
            </Button>

            <Button x:Name=""BtnCheckOrders"" Grid.Column=""4"" Height=""30"" Style=""{DynamicResource SecondaryFluentButtonStyle}"">
              <StackPanel Orientation=""Horizontal"">
                <Path Data=""{DynamicResource IconOrders}"" Stroke=""{DynamicResource LabAccentHeaderBrush}"" StrokeThickness=""1.6"" Width=""12"" Height=""12"" Stretch=""Uniform"" Margin=""0,0,6,0""/>
                <TextBlock Text=""Check Orders""/>
              </StackPanel>
            </Button>
          </Grid>

          <ProgressBar x:Name=""ProgressBarMain"" Grid.Row=""3"" Style=""{DynamicResource SleekProgressBarStyle}"" Margin=""0,0,0,6"" Minimum=""0"" Maximum=""100"" Value=""0"" Visibility=""Collapsed""/>

          <Border Grid.Row=""4"" CornerRadius=""8"" Background=""{DynamicResource LabInputBgBrush}"" BorderBrush=""{DynamicResource LabInputBorderBrush}"" BorderThickness=""1"" ClipToBounds=""True"">
            <ListBox x:Name=""LstFiles"" Background=""Transparent"" BorderThickness=""0"" Padding=""4"" ScrollViewer.HorizontalScrollBarVisibility=""Disabled"">
              <ListBox.ItemTemplate>
                <DataTemplate>
                  <CheckBox IsChecked=""{Binding IsChecked, Mode=TwoWay}"" Content=""{Binding FileName}"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""11.5"" Margin=""2,2""/>
                </DataTemplate>
              </ListBox.ItemTemplate>
            </ListBox>
          </Border>

          <Grid Grid.Row=""5"" Margin=""0,8,0,0"">
            <StackPanel Orientation=""Horizontal"" HorizontalAlignment=""Left"">
              <Button x:Name=""BtnSelectAll"" Content=""Select All"" Style=""{DynamicResource SecondaryFluentButtonStyle}"" Height=""28"" Padding=""12,0"" Margin=""0,0,6,0""/>
              <Button x:Name=""BtnUnselectAll"" Content=""Unselect All"" Style=""{DynamicResource SecondaryFluentButtonStyle}"" Height=""28"" Padding=""12,0""/>
            </StackPanel>
            <TextBlock Text=""Drag &amp; drop photos anywhere to queue"" FontSize=""10.5"" Foreground=""{DynamicResource LabTextMutedBrush}"" VerticalAlignment=""Center"" HorizontalAlignment=""Right""/>
          </Grid>
        </Grid>
      </Border>

      <!-- CARD 2: PRINT DISPATCH -->
      <Border Grid.Row=""2"" Style=""{DynamicResource FluentCardStyle}"">
        <StackPanel>
          <Grid>
            <TextBlock Text=""PRINT DISPATCH"" Style=""{DynamicResource CardHeaderTextStyle}""/>
            <StackPanel Orientation=""Horizontal"" HorizontalAlignment=""Right"" VerticalAlignment=""Top"">
              <TextBlock x:Name=""TxtMachineStatus"" Text=""● Checking..."" FontSize=""11"" FontWeight=""Bold"" Foreground=""{DynamicResource LabStatusAmberBrush}"" VerticalAlignment=""Center""/>
            </StackPanel>
          </Grid>

          <Grid Margin=""0,0,0,9"">
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""Auto""/>
              <ColumnDefinition Width=""138""/>
              <ColumnDefinition Width=""8""/>
              <ColumnDefinition Width=""Auto""/>
              <ColumnDefinition Width=""70""/>
              <ColumnDefinition Width=""8""/>
              <ColumnDefinition Width=""Auto""/>
              <ColumnDefinition Width=""78""/>
              <ColumnDefinition Width=""8""/>
              <ColumnDefinition Width=""*""/>
            </Grid.ColumnDefinitions>

            <TextBlock Grid.Column=""0"" Text=""Type:"" Style=""{DynamicResource FieldLabelStyle}"" Margin=""0,0,5,0""/>
            <ComboBox x:Name=""CmbOrderType"" Grid.Column=""1"" Height=""34"" FontSize=""12"" Padding=""10,7,8,5"" VerticalContentAlignment=""Center"" SelectedIndex=""0"">
              <ComboBoxItem Content=""Manual Order""/>
              <ComboBoxItem Content=""Package""/>
            </ComboBox>

            <TextBlock Grid.Column=""3"" Text=""Cabin:"" Style=""{DynamicResource FieldLabelStyle}"" Margin=""0,0,5,0""/>
            <TextBox x:Name=""TxtPrintCabin"" Grid.Column=""4"" Height=""34"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>

            <TextBlock Grid.Column=""6"" Text=""Qty:"" Style=""{DynamicResource FieldLabelStyle}"" Margin=""0,0,5,0""/>
            <Grid Grid.Column=""7"">
              <Grid.ColumnDefinitions>
                <ColumnDefinition Width=""22""/>
                <ColumnDefinition Width=""*""/>
                <ColumnDefinition Width=""22""/>
              </Grid.ColumnDefinitions>
              <Button x:Name=""BtnQtyMinus"" Grid.Column=""0"" Content=""−"" Height=""34"" Padding=""0"" Style=""{DynamicResource SecondaryFluentButtonStyle}""/>
              <TextBox x:Name=""TxtPrintQty"" Grid.Column=""1"" Text=""1"" Height=""34"" Padding=""0"" TextAlignment=""Center"" FontFamily=""{DynamicResource LabFontMono}"" FontWeight=""Bold"" Style=""{DynamicResource FluentInputTextBoxStyle}"" Margin=""2,0""/>
              <Button x:Name=""BtnQtyPlus"" Grid.Column=""2"" Content=""+"" Height=""34"" Padding=""0"" Style=""{DynamicResource SecondaryFluentButtonStyle}""/>
            </Grid>

            <ComboBox x:Name=""CmbMachine"" Grid.Column=""9"" Height=""34"" FontSize=""12"" Padding=""10,7,8,5"" VerticalContentAlignment=""Center"">
              <ComboBoxItem Content=""Machine A""/>
              <ComboBoxItem Content=""Machine B""/>
              <ComboBoxItem Content=""Machine C""/>
              <ComboBoxItem Content=""Machine D""/>
            </ComboBox>
          </Grid>

          <Grid Margin=""0,0,0,10"">
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""Auto""/>
              <ColumnDefinition Width=""*""/>
              <ColumnDefinition Width=""6""/>
              <ColumnDefinition Width=""Auto""/>
              <ColumnDefinition Width=""6""/>
              <ColumnDefinition Width=""Auto""/>
              <ColumnDefinition Width=""10""/>
              <ColumnDefinition Width=""Auto""/>
            </Grid.ColumnDefinitions>

            <TextBlock Grid.Column=""0"" Text=""Size:"" Style=""{DynamicResource FieldLabelStyle}"" Margin=""0,0,5,0""/>
            <ComboBox x:Name=""CmbPrintSize"" Grid.Column=""1"" Height=""34"" IsEditable=""True"" FontSize=""12"" Padding=""10,0,8,0"" VerticalContentAlignment=""Center""/>
            <Button x:Name=""BtnManageSizes"" Grid.Column=""3"" Content=""Sizes"" MinWidth=""58"" Height=""34"" Padding=""12,0"" Style=""{DynamicResource SecondaryFluentButtonStyle}""/>
            <Button x:Name=""BtnManageTemplates"" Grid.Column=""5"" Content=""Templates"" MinWidth=""88"" Height=""34"" Padding=""12,0"" Style=""{DynamicResource SecondaryFluentButtonStyle}""/>
            <CheckBox x:Name=""ChkAuto4W"" Grid.Column=""7"" Content=""+ Auto 4W"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""12"" FontWeight=""SemiBold"" Padding=""6,0,0,0"" VerticalContentAlignment=""Center"" VerticalAlignment=""Center""/>
          </Grid>

          <Button x:Name=""BtnPrint"" Height=""38"" Style=""{DynamicResource PrimaryTealButtonStyle}"" ToolTip=""Dispatch Checked Photos To Printer (Ctrl+P)"">
            <StackPanel Orientation=""Horizontal"">
              <Path Data=""{DynamicResource IconPrint}"" Stroke=""White"" StrokeThickness=""1.7"" Width=""15"" Height=""15"" Stretch=""Uniform"" Margin=""0,0,8,0""/>
              <TextBlock Text=""Send Order To Print"" FontSize=""12.5"" FontWeight=""Bold""/>
            </StackPanel>
          </Button>
        </StackPanel>
      </Border>

      <!-- CARD 3: USB TRANSFER & REORGANIZED CANVAS ORDER STUDIO -->
      <Border Grid.Row=""4"" Style=""{DynamicResource FluentCardStyle}"">
        <StackPanel>
          <TextBlock Text=""USB TRANSFER &amp; CANVAS ORDER STUDIO"" Style=""{DynamicResource CardHeaderTextStyle}""/>

          <Grid Margin=""0,0,0,10"">
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""Auto""/>
              <ColumnDefinition Width=""46""/>
              <ColumnDefinition Width=""10""/>
              <ColumnDefinition Width=""Auto""/>
              <ColumnDefinition Width=""82""/>
              <ColumnDefinition Width=""10""/>
              <ColumnDefinition Width=""*""/>
              <ColumnDefinition Width=""8""/>
              <ColumnDefinition Width=""*""/>
            </Grid.ColumnDefinitions>

            <TextBlock Grid.Column=""0"" Text=""USB:"" Style=""{DynamicResource FieldLabelStyle}"" Margin=""0,0,6,0""/>
            <TextBox x:Name=""TxtUsbDrive"" Grid.Column=""1"" Text=""D"" Height=""34"" Padding=""0"" TextAlignment=""Center"" FontFamily=""{DynamicResource LabFontMono}"" FontWeight=""Bold"" CharacterCasing=""Upper"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>

            <TextBlock Grid.Column=""3"" Text=""Cabin:"" Style=""{DynamicResource FieldLabelStyle}"" Margin=""0,0,6,0""/>
            <TextBox x:Name=""TxtUsbCabin"" Grid.Column=""4"" Height=""34"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>

            <Button x:Name=""BtnCopyUsb"" Grid.Column=""6"" Height=""34"" Style=""{DynamicResource PrimaryBlueButtonStyle}"">
              <StackPanel Orientation=""Horizontal"">
                <Path Data=""{DynamicResource IconUsb}"" Stroke=""White"" StrokeThickness=""1.7"" Width=""13"" Height=""13"" Stretch=""Uniform"" Margin=""0,0,6,0""/>
                <TextBlock Text=""Copy To USB""/>
              </StackPanel>
            </Button>

            <Button x:Name=""BtnCopyDownloads"" Grid.Column=""8"" Height=""34"" Style=""{DynamicResource SecondaryFluentButtonStyle}"">
              <StackPanel Orientation=""Horizontal"">
                <Path Data=""{DynamicResource IconDownload}"" Stroke=""{DynamicResource LabAccentHeaderBrush}"" StrokeThickness=""1.7"" Width=""13"" Height=""13"" Stretch=""Uniform"" Margin=""0,0,6,0""/>
                <TextBlock Text=""Copy To DL""/>
              </StackPanel>
            </Button>
          </Grid>

          <Border Height=""1"" Background=""{DynamicResource LabHairlineBrush}"" Margin=""0,0,0,10""/>

          <!-- Left-Aligned Inline NEXT CANVAS NO. 001 -->
          <StackPanel Orientation=""Horizontal"" VerticalAlignment=""Center"" Margin=""0,0,0,9"">
            <TextBlock Text=""NEXT CANVAS NO."" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""11"" FontWeight=""Bold"" Foreground=""{DynamicResource LabTextSecondaryBrush}"" VerticalAlignment=""Center""/>
            <Border Background=""#1F0F9D8A"" BorderBrush=""#5515B8A2"" BorderThickness=""1"" CornerRadius=""6"" Padding=""10,2"" Margin=""10,0,0,0"">
              <TextBlock x:Name=""TxtNextCanvasNo"" Text=""001"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""16"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}""/>
            </Border>
          </StackPanel>

          <Grid>
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""*""/>
              <ColumnDefinition Width=""10""/>
              <ColumnDefinition Width=""168""/>
            </Grid.ColumnDefinitions>

            <Grid Grid.Column=""0"">
              <Grid.RowDefinitions>
                <RowDefinition Height=""Auto""/>
                <RowDefinition Height=""8""/>
                <RowDefinition Height=""Auto""/>
              </Grid.RowDefinitions>

              <Grid Grid.Row=""0"">
                <Grid.ColumnDefinitions>
                  <ColumnDefinition Width=""46""/>
                  <ColumnDefinition Width=""100""/>
                  <ColumnDefinition Width=""12""/>
                  <ColumnDefinition Width=""38""/>
                  <ColumnDefinition Width=""*""/>
                </Grid.ColumnDefinitions>

                <TextBlock Grid.Column=""0"" Text=""Cabin:"" Style=""{DynamicResource FieldLabelStyle}""/>
                <TextBox x:Name=""TxtCanvasCabin"" Grid.Column=""1"" Height=""34"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>

                <TextBlock Grid.Column=""3"" Text=""Size:"" Style=""{DynamicResource FieldLabelStyle}""/>
                <ComboBox x:Name=""CmbCanvasSize"" Grid.Column=""4"" Height=""34"" FontSize=""12"" Padding=""10,7,8,5"" VerticalContentAlignment=""Center"" SelectedIndex=""1"">
                  <ComboBoxItem Content=""11x14""/>
                  <ComboBoxItem Content=""16x20""/>
                  <ComboBoxItem Content=""20x24""/>
                  <ComboBoxItem Content=""20x30""/>
                  <ComboBoxItem Content=""24x36""/>
                </ComboBox>
              </Grid>

              <Grid Grid.Row=""2"">
                <Grid.ColumnDefinitions>
                  <ColumnDefinition Width=""46""/>
                  <ColumnDefinition Width=""*""/>
                </Grid.ColumnDefinitions>
                <TextBlock Grid.Column=""0"" Text=""Seller:"" Style=""{DynamicResource FieldLabelStyle}""/>
                <TextBox x:Name=""TxtSeller"" Grid.Column=""1"" Height=""34"" Tag=""Seller ID / Name (default FREE)"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>
              </Grid>
            </Grid>

            <Button x:Name=""BtnPostCanvas"" Grid.Column=""2"" Style=""{DynamicResource PrimaryTealButtonStyle}"" VerticalAlignment=""Stretch"">
              <StackPanel VerticalAlignment=""Center"" HorizontalAlignment=""Center"">
                <Path Data=""{DynamicResource IconCanvas}"" Stroke=""White"" StrokeThickness=""1.7"" Width=""18"" Height=""18"" Stretch=""Uniform"" HorizontalAlignment=""Center"" Margin=""0,0,0,5""/>
                <TextBlock Text=""Post Canvas Order"" FontSize=""12"" FontWeight=""Bold"" HorizontalAlignment=""Center""/>
              </StackPanel>
            </Button>
          </Grid>
        </StackPanel>
      </Border>
    </Grid>

    <!-- RIGHT COLUMN -->
    <Grid Grid.Column=""2"">
      <Grid.RowDefinitions>
        <RowDefinition Height=""226""/>
        <RowDefinition Height=""10""/>
        <RowDefinition Height=""Auto""/>
        <RowDefinition Height=""10""/>
        <RowDefinition Height=""*""/>
        <RowDefinition Height=""10""/>
        <RowDefinition Height=""1.15*""/>
      </Grid.RowDefinitions>

      <!-- CARD 4: LIVE PHOTO PREVIEW -->
      <Border Grid.Row=""0"" Style=""{DynamicResource FluentCardStyle}"">
        <Grid>
          <Grid.RowDefinitions>
            <RowDefinition Height=""Auto""/>
            <RowDefinition Height=""*""/>
          </Grid.RowDefinitions>
          <Grid Grid.Row=""0"">
            <TextBlock Text=""LIVE PHOTO PREVIEW"" Style=""{DynamicResource CardHeaderTextStyle}""/>
            <TextBlock x:Name=""TxtPreviewFileName"" Text=""Idle Viewfinder"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""10"" Foreground=""{DynamicResource LabTextMutedBrush}"" HorizontalAlignment=""Right"" VerticalAlignment=""Top""/>
          </Grid>

          <Border x:Name=""PreviewBorder"" Grid.Row=""1"" Background=""{DynamicResource LabPreviewBgBrush}"" CornerRadius=""8"" BorderBrush=""{DynamicResource LabHairlineBrush}"" BorderThickness=""1"" ClipToBounds=""True"" Cursor=""Hand"">
            <Grid>
              <Image x:Name=""ImgMainPreview"" Stretch=""Uniform"" Margin=""4"" Visibility=""Collapsed""/>

              <Grid x:Name=""IdleLogoPanel"">
                <Grid x:Name=""ViewfinderBrackets"" Margin=""14"" Opacity=""0.72"">
                  <Grid.Triggers>
                    <EventTrigger RoutedEvent=""Loaded"">
                      <BeginStoryboard>
                        <Storyboard RepeatBehavior=""Forever"" AutoReverse=""True"">
                          <DoubleAnimation Storyboard.TargetProperty=""Opacity"" From=""0.45"" To=""0.95"" Duration=""0:0:1.2""/>
                        </Storyboard>
                      </BeginStoryboard>
                    </EventTrigger>
                  </Grid.Triggers>
                  <Path Data=""M0,14 L0,0 L14,0"" Stroke=""#8A93A2"" StrokeThickness=""1.8"" HorizontalAlignment=""Left"" VerticalAlignment=""Top""/>
                  <Path Data=""M0,0 L14,0 L14,14"" Stroke=""#8A93A2"" StrokeThickness=""1.8"" HorizontalAlignment=""Right"" VerticalAlignment=""Top""/>
                  <Path Data=""M0,0 L0,14 L14,14"" Stroke=""#8A93A2"" StrokeThickness=""1.8"" HorizontalAlignment=""Left"" VerticalAlignment=""Bottom""/>
                  <Path Data=""M0,14 L14,14 L14,0"" Stroke=""#8A93A2"" StrokeThickness=""1.8"" HorizontalAlignment=""Right"" VerticalAlignment=""Bottom""/>
                </Grid>

                <StackPanel VerticalAlignment=""Center"" HorizontalAlignment=""Center"">
                  <TextBlock Text=""pixels"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""38"" FontWeight=""Bold"" Foreground=""#F5F6F8"" HorizontalAlignment=""Center"" Margin=""0,-6,0,5""/>
                  <UniformGrid Columns=""7"" Width=""168"" Height=""7"" Margin=""0,0,0,7"">
                    <Border Background=""#808285"" CornerRadius=""2,0,0,2""/>
                    <Border Background=""#00A6CE""/>
                    <Border Background=""#0076BA""/>
                    <Border Background=""#00428A""/>
                    <Border Background=""#48B04B""/>
                    <Border Background=""#F4AD33""/>
                    <Border Background=""#E31B7B"" CornerRadius=""0,2,2,0""/>
                  </UniformGrid>
                  <TextBlock Text=""P H O T O L A B"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""11.5"" FontWeight=""SemiBold"" Foreground=""#8A919E"" HorizontalAlignment=""Center""/>
                </StackPanel>
              </Grid>
            </Grid>
          </Border>
        </Grid>
      </Border>

      <!-- CARD 5: LIVE FOLDER MONITOR -->
      <Border Grid.Row=""2"" Style=""{DynamicResource FluentCardStyle}"" Padding=""12,8"">
        <Grid>
          <Grid.RowDefinitions>
            <RowDefinition Height=""Auto""/>
            <RowDefinition Height=""Auto""/>
          </Grid.RowDefinitions>
          <Grid Grid.Row=""0"">
            <TextBlock Text=""LIVE FOLDER MONITOR"" Style=""{DynamicResource CardHeaderTextStyle}"" Margin=""0,0,0,3""/>
            <TextBlock Text=""ActiveVoyage.txt Synced"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""10"" Foreground=""{DynamicResource LabStatusGreenBrush}"" HorizontalAlignment=""Right""/>
          </Grid>
          <TextBlock x:Name=""TxtLastOrder"" Grid.Row=""1"" Text=""Monitoring Downloads hotfolder..."" FontSize=""12"" FontWeight=""SemiBold"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" TextTrimming=""CharacterEllipsis""/>
        </Grid>
      </Border>

      <!-- CARD 6: CABIN ORDERS -->
      <Border Grid.Row=""4"" Style=""{DynamicResource FluentCardStyle}"">
        <Grid>
          <Grid.RowDefinitions>
            <RowDefinition Height=""Auto""/>
            <RowDefinition Height=""*""/>
          </Grid.RowDefinitions>
          <TextBlock x:Name=""TxtCabinOrdersHeader"" Text=""CABIN ORDERS (0)"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <Border Grid.Row=""1"" CornerRadius=""8"" Background=""{DynamicResource LabInputBgBrush}"" BorderBrush=""{DynamicResource LabInputBorderBrush}"" BorderThickness=""1"" ClipToBounds=""True"">
            <ListBox x:Name=""LstCabinOrders"" Background=""Transparent"" BorderThickness=""0"" Padding=""4"" HorizontalContentAlignment=""Stretch"" ScrollViewer.HorizontalScrollBarVisibility=""Disabled"">
              <ListBox.ItemTemplate>
                <DataTemplate>
                  <Grid Margin=""2,3"">
                    <TextBlock Text=""{Binding DisplayOrderId}"" FontFamily=""{DynamicResource LabFontMono}"" FontWeight=""Bold"" FontSize=""11.5"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" HorizontalAlignment=""Left""/>
                    <TextBlock Text=""{Binding DisplayRightBadge}"" FontSize=""11"" FontWeight=""SemiBold"" Foreground=""{DynamicResource LabAccentHeaderBrush}"" HorizontalAlignment=""Right""/>
                  </Grid>
                </DataTemplate>
              </ListBox.ItemTemplate>
            </ListBox>
          </Border>
        </Grid>
      </Border>

      <!-- CARD 7: HUBAPP CANVAS ORDERS -->
      <Border Grid.Row=""6"" Style=""{DynamicResource FluentCardStyle}"">
        <Grid>
          <Grid.RowDefinitions>
            <RowDefinition Height=""Auto""/>
            <RowDefinition Height=""*""/>
          </Grid.RowDefinitions>
          <TextBlock x:Name=""TxtHubCanvasHeader"" Text=""HUBAPP CANVAS ORDERS (0)"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <Border Grid.Row=""1"" CornerRadius=""8"" Background=""{DynamicResource LabInputBgBrush}"" BorderBrush=""{DynamicResource LabInputBorderBrush}"" BorderThickness=""1"" ClipToBounds=""True"">
            <ListBox x:Name=""LstHubCanvasOrders"" Background=""Transparent"" BorderThickness=""0"" Padding=""4"" HorizontalContentAlignment=""Stretch"" ScrollViewer.HorizontalScrollBarVisibility=""Disabled"">
              <ListBox.ItemTemplate>
                <DataTemplate>
                  <Grid Margin=""2,3"">
                    <Grid.ColumnDefinitions>
                      <ColumnDefinition Width=""46""/>
                      <ColumnDefinition Width=""*""/>
                      <ColumnDefinition Width=""Auto""/>
                    </Grid.ColumnDefinitions>
                    <Border Grid.Column=""0"" Width=""40"" Height=""30"" CornerRadius=""4"" Background=""#FF181A20"" BorderBrush=""#36FFFFFF"" BorderThickness=""1"" ClipToBounds=""True"">
                      <Image Source=""{Binding Thumbnail}"" Stretch=""UniformToFill""/>
                    </Border>
                    <StackPanel Grid.Column=""1"" VerticalAlignment=""Center"" Margin=""6,0"">
                      <TextBlock Text=""{Binding DisplayTitle}"" FontSize=""11.5"" FontWeight=""Bold"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" TextTrimming=""CharacterEllipsis""/>
                      <TextBlock Text=""{Binding PhotoName}"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""10"" Foreground=""{DynamicResource LabTextSecondaryBrush}"" TextTrimming=""CharacterEllipsis""/>
                    </StackPanel>
                    <TextBlock Grid.Column=""2"" Text=""{Binding SellerBadge}"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""10.5"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}"" VerticalAlignment=""Center""/>
                  </Grid>
                </DataTemplate>
              </ListBox.ItemTemplate>
            </ListBox>
          </Border>
        </Grid>
      </Border>
    </Grid>
  </Grid>

  <!-- ROW 3: BOTTOM STATUS BAR -->
  <Grid Grid.Row=""3"" Background=""{DynamicResource LabStatusBarBrush}"">
    <Border BorderBrush=""{DynamicResource LabHairlineBrush}"" BorderThickness=""0,1,0,0"" IsHitTestVisible=""False""/>
    <TextBlock x:Name=""TxtStatusLeft"" Text=""● Ready"" FontSize=""11"" Foreground=""{DynamicResource LabTextSecondaryBrush}"" VerticalAlignment=""Center"" HorizontalAlignment=""Left"" Margin=""14,0,0,0""/>
    <TextBlock Text=""Created by Gil"" FontSize=""11"" FontWeight=""SemiBold"" Foreground=""{DynamicResource LabTextMutedBrush}"" VerticalAlignment=""Center"" HorizontalAlignment=""Center""/>
    <TextBlock x:Name=""TxtStatusRight"" Text=""○ HybridShip OFF"" FontSize=""11"" FontWeight=""Bold"" Foreground=""{DynamicResource LabTextSecondaryBrush}"" VerticalAlignment=""Center"" HorizontalAlignment=""Right"" Margin=""0,0,14,0""/>
  </Grid>
</Grid>";
    }
}
