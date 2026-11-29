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
        private TextBlock TxtFilesCountNum = null!;
        private TextBlock TxtFilesCountSub = null!;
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
        private Border[] IdleSwatches = null!;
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
            TxtFilesCountNum = XamlViewHelper.Require<TextBlock>(root, "TxtFilesCountNum");
            TxtFilesCountSub = XamlViewHelper.Require<TextBlock>(root, "TxtFilesCountSub");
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
            IdleSwatches = new[]
            {
                XamlViewHelper.Require<Border>(root, "Swatch0"),
                XamlViewHelper.Require<Border>(root, "Swatch1"),
                XamlViewHelper.Require<Border>(root, "Swatch2"),
                XamlViewHelper.Require<Border>(root, "Swatch3"),
                XamlViewHelper.Require<Border>(root, "Swatch4"),
                XamlViewHelper.Require<Border>(root, "Swatch5"),
                XamlViewHelper.Require<Border>(root, "Swatch6"),
            };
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
    <RowDefinition Height=""40""/>
    <RowDefinition Height=""*""/>
    <RowDefinition Height=""28""/>
  </Grid.RowDefinitions>

  <!-- ROW 0: SINGLE UNIFIED TITLE BAR (CENTERED BIG BOLD VOYAGE CODE) -->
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

      <Button x:Name=""BtnSettings"" Style=""{DynamicResource SecondaryFluentButtonStyle}"" Height=""30"" ToolTip=""Settings, Production Tools &amp; Sync All Folders"">
        <StackPanel Orientation=""Horizontal"">
          <Path Data=""{DynamicResource IconSettings}"" Stroke=""{DynamicResource LabAccentHeaderBrush}"" StrokeThickness=""1.7"" Width=""13"" Height=""13"" Stretch=""Uniform"" Margin=""0,0,6,0""/>
          <TextBlock Text=""Settings / Folders""/>
        </StackPanel>
      </Button>
    </StackPanel>
  </Grid>

  <!-- ROW 2: MAIN 2-COLUMN WORKSPACE (1:1 BLENDED LAYOUT) -->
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
            <RowDefinition Height=""*""/>
            <RowDefinition Height=""Auto""/>
          </Grid.RowDefinitions>

          <TextBlock Grid.Row=""0"" Text=""SEARCH &amp; PHOTO QUEUE"" Style=""{DynamicResource CardHeaderTextStyle}""/>

          <!-- Search Input + Find + Clear All -->
          <Grid Grid.Row=""1"" Margin=""0,0,0,7"">
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""*""/>
              <ColumnDefinition Width=""7""/>
              <ColumnDefinition Width=""82""/>
              <ColumnDefinition Width=""6""/>
              <ColumnDefinition Width=""82""/>
            </Grid.ColumnDefinitions>

            <TextBox x:Name=""TxtSearch"" Grid.Column=""0"" Height=""34"" Style=""{DynamicResource FluentInputTextBoxStyle}"" Tag=""FileName - OrderID - Cabin No""/>

            <Button x:Name=""BtnFind"" Grid.Column=""2"" Height=""34"" Style=""{DynamicResource PrimaryBlueButtonStyle}"">
              <StackPanel Orientation=""Horizontal"">
                <Path Data=""{DynamicResource IconSearch}"" Stroke=""White"" StrokeThickness=""1.8"" Width=""12"" Height=""12"" Stretch=""Uniform"" Margin=""0,0,5,0""/>
                <TextBlock Text=""Find""/>
              </StackPanel>
            </Button>

            <Button x:Name=""BtnClearAll"" Grid.Column=""4"" Height=""34"" Content=""Clear All"" Style=""{DynamicResource SecondaryFluentButtonStyle}""/>
          </Grid>

          <!-- 3 Utility Action Buttons -->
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

          <!-- File Queue + Right Selection & Counter Sidebar -->
          <Grid Grid.Row=""3"">
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""*""/>
              <ColumnDefinition Width=""10""/>
              <ColumnDefinition Width=""122""/>
            </Grid.ColumnDefinitions>

            <Border Grid.Column=""0"" CornerRadius=""8"" Background=""{DynamicResource LabInputBgBrush}"" BorderBrush=""{DynamicResource LabInputBorderBrush}"" BorderThickness=""1"" ClipToBounds=""True"">
              <ListBox x:Name=""LstFiles""
                       Background=""Transparent""
                       BorderThickness=""0""
                       Padding=""3""
                       ItemContainerStyle=""{DynamicResource CompactListBoxItemStyle}""
                       ScrollViewer.HorizontalScrollBarVisibility=""Disabled"">
                <ListBox.ItemTemplate>
                  <DataTemplate>
                    <CheckBox IsChecked=""{Binding IsChecked, Mode=TwoWay}""
                              Content=""{Binding FileName}""
                              Style=""{DynamicResource CompactCheckBoxStyle}""
                              Foreground=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=ListBoxItem}}""
                              FontFamily=""{DynamicResource LabFontMono}""
                              FontSize=""11.5""
                              FontWeight=""Medium""/>
                  </DataTemplate>
                </ListBox.ItemTemplate>
              </ListBox>
            </Border>

            <Grid Grid.Column=""2"">
              <Grid.RowDefinitions>
                <RowDefinition Height=""Auto""/>
                <RowDefinition Height=""Auto""/>
                <RowDefinition Height=""*""/>
              </Grid.RowDefinitions>

              <Button x:Name=""BtnSelectAll"" Grid.Row=""0"" Content=""Select All"" Height=""31"" Style=""{DynamicResource SecondaryFluentButtonStyle}"" Margin=""0,0,0,6""/>
              <Button x:Name=""BtnUnselectAll"" Grid.Row=""1"" Content=""Unselect All"" Height=""31"" Style=""{DynamicResource SecondaryFluentButtonStyle}"" Margin=""0,0,0,8""/>

              <Border Grid.Row=""2"" CornerRadius=""8"" Background=""{DynamicResource LabSummaryBgBrush}"" BorderBrush=""{DynamicResource LabInputBorderBrush}"" BorderThickness=""1"" Padding=""6"">
                <StackPanel VerticalAlignment=""Center"" HorizontalAlignment=""Center"">
                  <TextBlock x:Name=""TxtFilesCountNum"" Text=""0"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""18"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}"" HorizontalAlignment=""Center""/>
                  <TextBlock x:Name=""TxtFilesCountSub"" Text=""Files Found"" FontSize=""10.5"" FontWeight=""SemiBold"" Foreground=""{DynamicResource LabTextSecondaryBrush}"" HorizontalAlignment=""Center"" Margin=""0,2,0,0""/>
                  <TextBlock Text=""Drag &amp; drop files"" FontSize=""9.5"" Foreground=""{DynamicResource LabTextMutedBrush}"" HorizontalAlignment=""Center"" Margin=""0,6,0,0""/>
                </StackPanel>
              </Border>
            </Grid>
          </Grid>

          <!-- Sleek Progress Track -->
          <ProgressBar x:Name=""ProgressBarMain"" Grid.Row=""4"" Style=""{DynamicResource SleekProgressBarStyle}"" Margin=""0,7,0,0"" Minimum=""0"" Maximum=""100"" Value=""0"" Visibility=""Collapsed""/>
        </Grid>
      </Border>

      <!-- CARD 2: PRINT DISPATCH (4 CLEAN ROWS + FULL-HEIGHT RIGHT PRINT BUTTON) -->
      <Border Grid.Row=""2"" Style=""{DynamicResource FluentCardStyle}"">
        <StackPanel>
          <TextBlock Text=""PRINT DISPATCH"" Style=""{DynamicResource CardHeaderTextStyle}""/>

          <Grid>
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""*""/>
              <ColumnDefinition Width=""12""/>
              <ColumnDefinition Width=""148""/>
            </Grid.ColumnDefinitions>

            <!-- 4 Clean Uncrowded Input Rows -->
            <StackPanel Grid.Column=""0"">
              <!-- Row 1: Machine + Live Online Status -->
              <Grid Margin=""0,0,0,7"">
                <Grid.ColumnDefinitions>
                  <ColumnDefinition Width=""56""/>
                  <ColumnDefinition Width=""132""/>
                  <ColumnDefinition Width=""10""/>
                  <ColumnDefinition Width=""*""/>
                </Grid.ColumnDefinitions>
                <TextBlock Grid.Column=""0"" Text=""Machine:"" Style=""{DynamicResource FieldLabelStyle}""/>
                <ComboBox x:Name=""CmbMachine"" Grid.Column=""1"" Height=""34"" FontSize=""12.5"" FontWeight=""Medium"" Padding=""10,7,8,5"" VerticalContentAlignment=""Center"">
                  <ComboBoxItem Content=""Machine A""/>
                  <ComboBoxItem Content=""Machine B""/>
                  <ComboBoxItem Content=""Machine C""/>
                  <ComboBoxItem Content=""Machine D""/>
                </ComboBox>
                <TextBlock x:Name=""TxtMachineStatus"" Grid.Column=""3"" Text=""● Checking..."" FontSize=""11.5"" FontWeight=""Bold"" Foreground=""{DynamicResource LabStatusAmberBrush}"" VerticalAlignment=""Center"" TextTrimming=""CharacterEllipsis""/>
              </Grid>

              <!-- Row 2: Cabin + Qty + Auto 4W -->
              <Grid Margin=""0,0,0,7"">
                <Grid.ColumnDefinitions>
                  <ColumnDefinition Width=""56""/>
                  <ColumnDefinition Width=""88""/>
                  <ColumnDefinition Width=""10""/>
                  <ColumnDefinition Width=""Auto""/>
                  <ColumnDefinition Width=""80""/>
                  <ColumnDefinition Width=""10""/>
                  <ColumnDefinition Width=""*""/>
                </Grid.ColumnDefinitions>
                <TextBlock Grid.Column=""0"" Text=""Cabin:"" Style=""{DynamicResource FieldLabelStyle}""/>
                <TextBox x:Name=""TxtPrintCabin"" Grid.Column=""1"" Height=""34"" Tag=""ex. 1234"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>

                <TextBlock Grid.Column=""3"" Text=""Qty:"" Style=""{DynamicResource FieldLabelStyle}"" Margin=""0,0,5,0""/>
                <Grid Grid.Column=""4"">
                  <Grid.ColumnDefinitions>
                    <ColumnDefinition Width=""22""/>
                    <ColumnDefinition Width=""*""/>
                    <ColumnDefinition Width=""22""/>
                  </Grid.ColumnDefinitions>
                  <Button x:Name=""BtnQtyMinus"" Grid.Column=""0"" Content=""−"" Height=""34"" Padding=""0"" Style=""{DynamicResource SecondaryFluentButtonStyle}""/>
                  <TextBox x:Name=""TxtPrintQty"" Grid.Column=""1"" Text=""1"" Height=""34"" Padding=""0"" TextAlignment=""Center"" FontFamily=""{DynamicResource LabFontMono}"" FontWeight=""Bold"" Style=""{DynamicResource FluentInputTextBoxStyle}"" Margin=""2,0""/>
                  <Button x:Name=""BtnQtyPlus"" Grid.Column=""2"" Content=""+"" Height=""34"" Padding=""0"" Style=""{DynamicResource SecondaryFluentButtonStyle}""/>
                </Grid>

                <CheckBox x:Name=""ChkAuto4W"" Grid.Column=""6"" Content=""Auto 4W"" Style=""{DynamicResource CompactCheckBoxStyle}"" FontWeight=""SemiBold"" HorizontalAlignment=""Left""/>
              </Grid>

              <!-- Row 3: Full-Width Editable Print Size -->
              <Grid Margin=""0,0,0,7"">
                <Grid.ColumnDefinitions>
                  <ColumnDefinition Width=""56""/>
                  <ColumnDefinition Width=""*""/>
                </Grid.ColumnDefinitions>
                <TextBlock Grid.Column=""0"" Text=""Size:"" Style=""{DynamicResource FieldLabelStyle}""/>
                <ComboBox x:Name=""CmbPrintSize"" Grid.Column=""1"" Height=""34"" IsEditable=""True"" FontSize=""12.5"" FontWeight=""Medium"" Padding=""10,0,8,0"" VerticalContentAlignment=""Center""/>
              </Grid>

              <!-- Row 4: Full-Width Editable Order Type -->
              <Grid>
                <Grid.ColumnDefinitions>
                  <ColumnDefinition Width=""56""/>
                  <ColumnDefinition Width=""*""/>
                </Grid.ColumnDefinitions>
                <TextBlock Grid.Column=""0"" Text=""Type:"" Style=""{DynamicResource FieldLabelStyle}""/>
                <ComboBox x:Name=""CmbOrderType"" Grid.Column=""1"" Height=""34"" IsEditable=""True"" FontSize=""12.5"" FontWeight=""Medium"" Padding=""10,0,8,0"" VerticalContentAlignment=""Center"" SelectedIndex=""0"">
                  <ComboBoxItem Content=""Manual Order""/>
                  <ComboBoxItem Content=""Package""/>
                  <ComboBoxItem Content=""Pre-Paid PKG""/>
                  <ComboBoxItem Content=""Onboard PKG""/>
                </ComboBox>
              </Grid>
            </StackPanel>

            <!-- Big Full-Height Right-Side Teal PRINT Button -->
            <Button x:Name=""BtnPrint"" Grid.Column=""2"" Style=""{DynamicResource PrimaryTealButtonStyle}"" VerticalAlignment=""Stretch"" ToolTip=""Dispatch Checked Photos To Printer (Ctrl+P)"">
              <StackPanel VerticalAlignment=""Center"" HorizontalAlignment=""Center"">
                <Path Data=""{DynamicResource IconPrint}"" Stroke=""White"" StrokeThickness=""1.8"" Width=""24"" Height=""24"" Stretch=""Uniform"" HorizontalAlignment=""Center"" Margin=""0,0,0,6""/>
                <TextBlock Text=""PRINT"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""18"" FontWeight=""Bold"" HorizontalAlignment=""Center""/>
                <TextBlock Text=""Ctrl + P"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""10"" Opacity=""0.82"" HorizontalAlignment=""Center"" Margin=""0,3,0,0""/>
              </StackPanel>
            </Button>
          </Grid>
        </StackPanel>
      </Border>

      <!-- CARD 3: USB TRANSFER & CANVAS ORDER STUDIO -->
      <Border Grid.Row=""4"" Style=""{DynamicResource FluentCardStyle}"">
        <StackPanel>
          <TextBlock Text=""USB TRANSFER &amp; CANVAS ORDER STUDIO"" Style=""{DynamicResource CardHeaderTextStyle}""/>

          <Grid Margin=""0,0,0,9"">
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""Auto""/>
              <ColumnDefinition Width=""44""/>
              <ColumnDefinition Width=""10""/>
              <ColumnDefinition Width=""Auto""/>
              <ColumnDefinition Width=""88""/>
              <ColumnDefinition Width=""10""/>
              <ColumnDefinition Width=""*""/>
              <ColumnDefinition Width=""8""/>
              <ColumnDefinition Width=""*""/>
            </Grid.ColumnDefinitions>

            <TextBlock Grid.Column=""0"" Text=""USB:"" Style=""{DynamicResource FieldLabelStyle}"" Margin=""0,0,6,0""/>
            <TextBox x:Name=""TxtUsbDrive"" Grid.Column=""1"" Text=""D"" Height=""34"" Padding=""0"" TextAlignment=""Center"" FontFamily=""{DynamicResource LabFontMono}"" FontWeight=""Bold"" CharacterCasing=""Upper"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>

            <TextBlock Grid.Column=""3"" Text=""Cabin:"" Style=""{DynamicResource FieldLabelStyle}"" Margin=""0,0,6,0""/>
            <TextBox x:Name=""TxtUsbCabin"" Grid.Column=""4"" Height=""34"" Tag=""ex. 1234"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>

            <Button x:Name=""BtnCopyUsb"" Grid.Column=""6"" Height=""34"" Style=""{DynamicResource PrimaryBlueButtonStyle}"">
              <StackPanel Orientation=""Horizontal"">
                <Path Data=""{DynamicResource IconUsb}"" Stroke=""White"" StrokeThickness=""1.7"" Width=""13"" Height=""13"" Stretch=""Uniform"" Margin=""0,0,6,0""/>
                <TextBlock Text=""Copy To USB""/>
              </StackPanel>
            </Button>

            <Button x:Name=""BtnCopyDownloads"" Grid.Column=""8"" Height=""34"" Style=""{DynamicResource PrimaryBlueButtonStyle}"">
              <StackPanel Orientation=""Horizontal"">
                <Path Data=""{DynamicResource IconDownload}"" Stroke=""White"" StrokeThickness=""1.7"" Width=""13"" Height=""13"" Stretch=""Uniform"" Margin=""0,0,6,0""/>
                <TextBlock Text=""Copy To DL""/>
              </StackPanel>
            </Button>
          </Grid>

          <Border Height=""1"" Background=""{DynamicResource LabHairlineBrush}"" Margin=""0,0,0,9""/>

          <!-- Left-Aligned Inline NEXT CANVAS NO. 001 -->
          <StackPanel Orientation=""Horizontal"" VerticalAlignment=""Center"" Margin=""0,0,0,8"">
            <TextBlock Text=""NEXT CANVAS NO."" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""11"" FontWeight=""Bold"" Foreground=""{DynamicResource LabTextSecondaryBrush}"" VerticalAlignment=""Center""/>
            <Border Background=""#1F0F9D8A"" BorderBrush=""#5515B8A2"" BorderThickness=""1"" CornerRadius=""6"" Padding=""10,2"" Margin=""10,0,0,0"">
              <TextBlock x:Name=""TxtNextCanvasNo"" Text=""001"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""16"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}""/>
            </Border>
          </StackPanel>

          <Grid>
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""*""/>
              <ColumnDefinition Width=""12""/>
              <ColumnDefinition Width=""148""/>
            </Grid.ColumnDefinitions>

            <Grid Grid.Column=""0"">
              <Grid.RowDefinitions>
                <RowDefinition Height=""Auto""/>
                <RowDefinition Height=""7""/>
                <RowDefinition Height=""Auto""/>
              </Grid.RowDefinitions>

              <Grid Grid.Row=""0"">
                <Grid.ColumnDefinitions>
                  <ColumnDefinition Width=""46""/>
                  <ColumnDefinition Width=""96""/>
                  <ColumnDefinition Width=""12""/>
                  <ColumnDefinition Width=""38""/>
                  <ColumnDefinition Width=""*""/>
                </Grid.ColumnDefinitions>

                <TextBlock Grid.Column=""0"" Text=""Cabin:"" Style=""{DynamicResource FieldLabelStyle}""/>
                <TextBox x:Name=""TxtCanvasCabin"" Grid.Column=""1"" Height=""34"" Tag=""ex. 1234"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>

                <TextBlock Grid.Column=""3"" Text=""Size:"" Style=""{DynamicResource FieldLabelStyle}""/>
                <ComboBox x:Name=""CmbCanvasSize"" Grid.Column=""4"" Height=""34"" IsEditable=""True"" FontSize=""12.5"" FontWeight=""Medium"" Padding=""10,0,8,0"" VerticalContentAlignment=""Center"" SelectedIndex=""0"">
                  <ComboBoxItem Content=""16x20""/>
                  <ComboBoxItem Content=""20x30""/>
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

    <!-- RIGHT COLUMN (4 STACKED CARDS) -->
    <Grid Grid.Column=""2"">
      <Grid.RowDefinitions>
        <RowDefinition Height=""214""/>
        <RowDefinition Height=""10""/>
        <RowDefinition Height=""Auto""/>
        <RowDefinition Height=""10""/>
        <RowDefinition Height=""*""/>
        <RowDefinition Height=""10""/>
        <RowDefinition Height=""1.15*""/>
      </Grid.RowDefinitions>

      <!-- CARD 4: LIVE PREVIEW (WITH 60FPS ANIMATED VIEWFINDER + SPECTRUM WAVE) -->
      <Border Grid.Row=""0"" Style=""{DynamicResource FluentCardStyle}"">
        <Grid>
          <Grid.RowDefinitions>
            <RowDefinition Height=""Auto""/>
            <RowDefinition Height=""*""/>
          </Grid.RowDefinitions>
          <Grid Grid.Row=""0"">
            <TextBlock Text=""LIVE PREVIEW"" Style=""{DynamicResource CardHeaderTextStyle}""/>
            <TextBlock x:Name=""TxtPreviewFileName"" Text=""Idle Viewfinder"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""10"" Foreground=""{DynamicResource LabTextMutedBrush}"" HorizontalAlignment=""Right"" VerticalAlignment=""Top""/>
          </Grid>

          <Border x:Name=""PreviewBorder"" Grid.Row=""1"" Background=""{DynamicResource LabPreviewBgBrush}"" CornerRadius=""8"" BorderBrush=""{DynamicResource LabHairlineBrush}"" BorderThickness=""1"" ClipToBounds=""True"" Cursor=""Hand"">
            <Grid>
              <Image x:Name=""ImgMainPreview"" Stretch=""Uniform"" Margin=""4"" Visibility=""Collapsed""/>

              <Grid x:Name=""IdleLogoPanel"" Background=""#FF121316"">
                <!-- Breathing Corner Viewfinder Brackets (Animated by 60fps DispatcherTimer) -->
                <Grid x:Name=""ViewfinderBrackets"" Margin=""14"" Opacity=""0.72"">
                  <Path Data=""M0,15 L0,0 L15,0"" Stroke=""#8A93A2"" StrokeThickness=""2"" HorizontalAlignment=""Left"" VerticalAlignment=""Top""/>
                  <Path Data=""M0,0 L15,0 L15,15"" Stroke=""#8A93A2"" StrokeThickness=""2"" HorizontalAlignment=""Right"" VerticalAlignment=""Top""/>
                  <Path Data=""M0,0 L0,15 L15,15"" Stroke=""#8A93A2"" StrokeThickness=""2"" HorizontalAlignment=""Left"" VerticalAlignment=""Bottom""/>
                  <Path Data=""M0,15 L15,15 L15,0"" Stroke=""#8A93A2"" StrokeThickness=""2"" HorizontalAlignment=""Right"" VerticalAlignment=""Bottom""/>
                </Grid>

                <!-- pixels Wordmark + Animated 7-Swatch CMYK/RGB Spectrum Wave + PHOTOLAB -->
                <StackPanel VerticalAlignment=""Center"" HorizontalAlignment=""Center"">
                  <TextBlock Text=""pixels"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""40"" FontWeight=""Bold"" Foreground=""#F5F6F8"" HorizontalAlignment=""Center"" Margin=""0,-8,0,6""/>
                  <UniformGrid Columns=""7"" Width=""176"" Height=""11"" Margin=""0,0,0,8"">
                    <Border x:Name=""Swatch0"" Background=""#808285"" CornerRadius=""2,0,0,2"">
                      <Border.RenderTransform><TranslateTransform Y=""0""/></Border.RenderTransform>
                    </Border>
                    <Border x:Name=""Swatch1"" Background=""#00A6CE"">
                      <Border.RenderTransform><TranslateTransform Y=""0""/></Border.RenderTransform>
                    </Border>
                    <Border x:Name=""Swatch2"" Background=""#0076BA"">
                      <Border.RenderTransform><TranslateTransform Y=""0""/></Border.RenderTransform>
                    </Border>
                    <Border x:Name=""Swatch3"" Background=""#00428A"">
                      <Border.RenderTransform><TranslateTransform Y=""0""/></Border.RenderTransform>
                    </Border>
                    <Border x:Name=""Swatch4"" Background=""#48B04B"">
                      <Border.RenderTransform><TranslateTransform Y=""0""/></Border.RenderTransform>
                    </Border>
                    <Border x:Name=""Swatch5"" Background=""#F4AD33"">
                      <Border.RenderTransform><TranslateTransform Y=""0""/></Border.RenderTransform>
                    </Border>
                    <Border x:Name=""Swatch6"" Background=""#E31B7B"" CornerRadius=""0,2,2,0"">
                      <Border.RenderTransform><TranslateTransform Y=""0""/></Border.RenderTransform>
                    </Border>
                  </UniformGrid>
                  <TextBlock Text=""P H O T O L A B"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""12"" FontWeight=""SemiBold"" Foreground=""#84868A"" HorizontalAlignment=""Center""/>
                </StackPanel>
              </Grid>
            </Grid>
          </Border>
        </Grid>
      </Border>

      <!-- CARD 5: LIVE FOLDER MONITOR (BIGGER, BOLD, HIGH-VISIBILITY ORDER CABIN READOUT) -->
      <Border Grid.Row=""2"" Style=""{DynamicResource FluentCardStyle}"" Padding=""12,9"">
        <Grid>
          <Grid.RowDefinitions>
            <RowDefinition Height=""Auto""/>
            <RowDefinition Height=""Auto""/>
          </Grid.RowDefinitions>
          <Grid Grid.Row=""0"">
            <TextBlock Text=""LIVE FOLDER MONITOR"" Style=""{DynamicResource CardHeaderTextStyle}"" Margin=""0,0,0,4""/>
            <TextBlock Text=""ActiveVoyage.txt Synced"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""10"" FontWeight=""SemiBold"" Foreground=""{DynamicResource LabStatusGreenBrush}"" HorizontalAlignment=""Right""/>
          </Grid>
          <TextBlock x:Name=""TxtLastOrder""
                     Grid.Row=""1""
                     Text=""Waiting for incoming orders...""
                     FontFamily=""{DynamicResource LabFontDisplay}""
                     FontSize=""16""
                     FontWeight=""Bold""
                     Foreground=""{DynamicResource LabStatusGreenBrush}""
                     HorizontalAlignment=""Center""
                     TextTrimming=""CharacterEllipsis""
                     Margin=""0,2,0,1""/>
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
            <ListBox x:Name=""LstCabinOrders""
                     Background=""Transparent""
                     BorderThickness=""0""
                     Padding=""3""
                     ItemContainerStyle=""{DynamicResource CompactListBoxItemStyle}""
                     HorizontalContentAlignment=""Stretch""
                     ScrollViewer.HorizontalScrollBarVisibility=""Disabled"">
              <ListBox.ItemTemplate>
                <DataTemplate>
                  <Grid>
                    <TextBlock Text=""{Binding DisplayOrderId}""
                               FontFamily=""{DynamicResource LabFontMono}""
                               FontWeight=""Bold""
                               FontSize=""11.5""
                               Foreground=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=ListBoxItem}}""
                               HorizontalAlignment=""Left""
                               VerticalAlignment=""Center""/>
                    <TextBlock Text=""{Binding DisplayRightBadge}""
                               FontSize=""11""
                               FontWeight=""SemiBold""
                               Foreground=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=ListBoxItem}}""
                               Opacity=""0.88""
                               HorizontalAlignment=""Right""
                               VerticalAlignment=""Center""/>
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
            <ListBox x:Name=""LstHubCanvasOrders""
                     Background=""Transparent""
                     BorderThickness=""0""
                     Padding=""3""
                     ItemContainerStyle=""{DynamicResource HubCanvasListBoxItemStyle}""
                     HorizontalContentAlignment=""Stretch""
                     ScrollViewer.HorizontalScrollBarVisibility=""Disabled"">
              <ListBox.ItemTemplate>
                <DataTemplate>
                  <Grid>
                    <Grid.ColumnDefinitions>
                      <ColumnDefinition Width=""44""/>
                      <ColumnDefinition Width=""*""/>
                      <ColumnDefinition Width=""Auto""/>
                    </Grid.ColumnDefinitions>
                    <Border Grid.Column=""0"" Width=""38"" Height=""28"" CornerRadius=""4"" Background=""#FF181A20"" BorderBrush=""#36FFFFFF"" BorderThickness=""1"" ClipToBounds=""True"">
                      <Image Source=""{Binding Thumbnail}"" Stretch=""UniformToFill""/>
                    </Border>
                    <StackPanel Grid.Column=""1"" VerticalAlignment=""Center"" Margin=""6,0"">
                      <TextBlock Text=""{Binding DisplayTitle}"" FontSize=""11.5"" FontWeight=""Bold"" Foreground=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=ListBoxItem}}"" TextTrimming=""CharacterEllipsis""/>
                      <TextBlock Text=""{Binding PhotoName}"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""10"" Foreground=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=ListBoxItem}}"" Opacity=""0.78"" TextTrimming=""CharacterEllipsis""/>
                    </StackPanel>
                    <TextBlock Grid.Column=""2"" Text=""{Binding SellerBadge}"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""10.5"" FontWeight=""Bold"" Foreground=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=ListBoxItem}}"" VerticalAlignment=""Center""/>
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
