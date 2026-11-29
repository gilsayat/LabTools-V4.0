using System.Windows;
using System.Windows.Controls;
using System.Windows.Shapes;

namespace LabTools.Views
{
    public partial class HelpWindow
    {
        private Ellipse PortraitCircle = null!;

        private void InitializeComponent()
        {
            XamlViewHelper.ConfigureFluentWindow(this, "LabTools v4.0 — Operator Guide", 760, 680, ResizeMode.CanMinimize, WindowStartupLocation.CenterOwner);
            var root = XamlViewHelper.LoadRoot(HelpXaml);
            Content = root;

            PortraitCircle = XamlViewHelper.Require<Ellipse>(root, "PortraitCircle");
            XamlViewHelper.Require<Grid>(root, "TitleBarGrid").MouseLeftButtonDown += TitleBar_MouseLeftButtonDown;
            XamlViewHelper.Require<Button>(root, "BtnCloseTop").Click += BtnClose_Click;
            XamlViewHelper.Require<Button>(root, "BtnCloseBottom").Click += BtnClose_Click;
        }

        private const string HelpXaml = @"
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
    <TextBlock Text=""LabTools v4.0 — Operator Guide &amp; Quick Reference"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""13.5"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}"" VerticalAlignment=""Center"" Margin=""16,0""/>
    <Button x:Name=""BtnCloseTop"" Style=""{DynamicResource ChromeCloseButtonStyle}"" HorizontalAlignment=""Right"" Margin=""0,0,6,0"">
      <Path Data=""{DynamicResource IconClose}"" Stroke=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=Button}}"" StrokeThickness=""1.6"" Width=""10"" Height=""10"" Stretch=""Uniform""/>
    </Button>
  </Grid>

  <ScrollViewer Grid.Row=""1"" VerticalScrollBarVisibility=""Auto"" Margin=""14,12,14,10"">
    <StackPanel>
      <!-- Intro Header -->
      <Border Style=""{DynamicResource FluentCardStyle}"" Margin=""0,0,0,10"">
        <Grid>
          <Grid.ColumnDefinitions>
            <ColumnDefinition Width=""Auto""/>
            <ColumnDefinition Width=""*""/>
          </Grid.ColumnDefinitions>
          <Border Width=""74"" Height=""74"" CornerRadius=""37"" Background=""#FF0E1117"" BorderBrush=""#6038BDF8"" BorderThickness=""1.5"" Margin=""0,0,16,0"" VerticalAlignment=""Center"">
            <Ellipse x:Name=""PortraitCircle"" Width=""70"" Height=""70""/>
          </Border>
          <StackPanel Grid.Column=""1"" VerticalAlignment=""Center"">
            <TextBlock Text=""LabTools v4.0"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""18"" FontWeight=""Bold"" Foreground=""{DynamicResource LabTextPrimaryBrush}""/>
            <TextBlock Text=""Created by Gil Sayat  •  Inspired by Hassan / MTP"" FontSize=""12"" FontWeight=""SemiBold"" Foreground=""{DynamicResource LabAccentHeaderBrush}"" Margin=""0,2,0,5""/>
            <TextBlock Text=""Complete Photo Lab workstation for instant cabin and order lookup, direct printer dispatch, border adjustment, USB and digital transfers, Canvas Order Studio, and multi-PC ActiveVoyage.txt sync."" FontSize=""11.5"" Foreground=""{DynamicResource LabTextSecondaryBrush}"" TextWrapping=""Wrap""/>
          </StackPanel>
        </Grid>
      </Border>

      <!-- Section 1: Daily Setup & Sync -->
      <Border Style=""{DynamicResource FluentCardStyle}"" Margin=""0,0,0,10"">
        <StackPanel>
          <TextBlock Text=""1. FIRST-TIME &amp; NEW VOYAGE SETUP (MULTI-PC SYNC)"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <TextBlock Text=""•  Open Settings / Folders to confirm your Master Sync Folder (ActiveVoyage.txt), production folders, and Machine A–D printer hotfolders."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Click 'Sync All Folders Across Network PCs' to push shared folder paths to every connected lab computer (v3.92 &amp; v4.0 compatible) without overwriting each PC's local Machine, USB Drive, HybridShip mode, or Dark/Light theme."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  To change the active Cruise/Voyage code at the start of a cruise, open Voyage Order History (Ctrl + H) and update the active voyage code — all synced PCs update automatically."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap""/>
        </StackPanel>
      </Border>

      <!-- Section 2: Searching & Queuing -->
      <Border Style=""{DynamicResource FluentCardStyle}"" Margin=""0,0,0,10"">
        <StackPanel>
          <TextBlock Text=""2. SEARCHING &amp; QUEUING PHOTOS"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <TextBlock Text=""•  Type a Cabin No. (e.g. 1234), 7–8 digit Order ID, or one or more photo filenames (separated by spaces or commas) in the search box and press Enter or click Find."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Use Other Source to load photos from an external folder, Import List to batch-import filenames from TXT/CSV/clipboard, or Check Orders to list all orders for a cabin."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Drag and drop individual photos or entire folders from Windows Explorer anywhere onto LabTools to queue them immediately."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Check or uncheck photos in the queue (or use Select All / Unselect All). Click any file to inspect it in Live Preview."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap""/>
        </StackPanel>
      </Border>

      <!-- Section 3: Print Dispatch -->
      <Border Style=""{DynamicResource FluentCardStyle}"" Margin=""0,0,0,10"">
        <StackPanel>
          <TextBlock Text=""3. PRINT DISPATCH, AUTO 4W &amp; CUSTOM BORDERS"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <TextBlock Text=""•  Select your target Machine (A–D) and verify the green '● Online (Ready)' indicator before printing."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Enter the guest's Cabin No., set Qty using − / +, and check Auto 4W if you want a matching 4-Wallets sheet automatically included."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Choose a Size and Order Type (Manual Order, Package, Pre-Paid PKG, Onboard PKG) — both Size and Type also allow manual typing for custom requests — then click PRINT (or Ctrl + P)."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Duplicate Print Guard warns you automatically if the same Cabin + Size + Photo was already printed on the current voyage. Selecting a Border template opens the Border Adjustment Studio to zoom and position before printing."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  To add or edit Media Sizes &amp; Multi-Block Rules or Custom Border PNG Templates, open Settings / Folders → Production Tools."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap""/>
        </StackPanel>
      </Border>

      <!-- Section 4: USB & Digital Transfer -->
      <Border Style=""{DynamicResource FluentCardStyle}"" Margin=""0,0,0,10"">
        <StackPanel>
          <TextBlock Text=""4. USB TRANSFER &amp; DIGITAL DOWNLOADS (COPY TO DL)"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <TextBlock Text=""•  Enter the USB drive letter (e.g. D) and Cabin No., then click Copy To USB to copy all checked photos plus Copyright Release.jpg with live progress tracking."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Click Copy To DL to copy checked photos straight into the Cabin Downloads hotfolder for digital delivery."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap""/>
        </StackPanel>
      </Border>

      <!-- Section 5: Canvas Order Studio & HubApp -->
      <Border Style=""{DynamicResource FluentCardStyle}"" Margin=""0,0,0,10"">
        <StackPanel>
          <TextBlock Text=""5. CANVAS ORDER STUDIO &amp; HUBAPP CANVAS ORDERS"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <TextBlock Text=""•  NEXT CANVAS NO. automatically tracks and increments sequential canvas numbers across networked PCs."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Check the photo(s), verify Cabin, pick 16x20 or 20x30 (or type a custom size manually), enter Seller ID / Name (defaults to FREE), and click Post Canvas Order."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Double-click any order in HUBAPP CANVAS ORDERS on the right to auto-load Cabin, Size, Seller, and Photo for one-click posting."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap""/>
        </StackPanel>
      </Border>

      <!-- Section 6: Live Monitors & History -->
      <Border Style=""{DynamicResource FluentCardStyle}"" Margin=""0,0,0,10"">
        <StackPanel>
          <TextBlock Text=""6. LIVE PREVIEW, FOLDER MONITOR &amp; VOYAGE HISTORY"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <TextBlock Text=""•  Double-click the Live Preview image to open a full-size preview window. Watch LIVE FOLDER MONITOR for bold real-time incoming cabin order alerts."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Double-click any order in CABIN ORDERS or Voyage Order History (Ctrl + H) to inspect all photos inside that order and import selected shots directly into your queue or reprint."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Enable HybridShip Mode inside Settings / Folders when working on a HybridShip voyage to automatically mirror printed photos to Cabin Downloads."" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap""/>
        </StackPanel>
      </Border>

      <!-- Section 7: Keyboard Shortcuts -->
      <Border Style=""{DynamicResource FluentCardStyle}"">
        <StackPanel>
          <TextBlock Text=""7. KEYBOARD SHORTCUTS"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <Grid>
            <Grid.ColumnDefinitions>
              <ColumnDefinition Width=""*""/>
              <ColumnDefinition Width=""12""/>
              <ColumnDefinition Width=""*""/>
            </Grid.ColumnDefinitions>
            <StackPanel Grid.Column=""0"">
              <TextBlock Text=""•  Ctrl + F   — Focus Search Box"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" FontWeight=""Medium"" Margin=""0,0,0,4""/>
              <TextBlock Text=""•  Enter      — Run Search Immediately"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" FontWeight=""Medium"" Margin=""0,0,0,4""/>
              <TextBlock Text=""•  Ctrl + P   — Send Checked Photos To Print"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" FontWeight=""Medium""/>
            </StackPanel>
            <StackPanel Grid.Column=""2"">
              <TextBlock Text=""•  Ctrl + H   — Open Voyage Order History"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" FontWeight=""Medium"" Margin=""0,0,0,4""/>
              <TextBlock Text=""•  F1         — Open This Operator Guide"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" FontWeight=""Medium"" Margin=""0,0,0,4""/>
              <TextBlock Text=""•  Double-Click — Preview Order / Load HubApp Canvas"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""11.5"" FontWeight=""Medium""/>
            </StackPanel>
          </Grid>
        </StackPanel>
      </Border>
    </StackPanel>
  </ScrollViewer>

  <Grid Grid.Row=""2"" Margin=""14,0,14,14"">
    <TextBlock Text=""LabTools v4.0  •  Photo Lab Workstation"" FontSize=""11"" FontWeight=""SemiBold"" Foreground=""{DynamicResource LabTextMutedBrush}"" VerticalAlignment=""Center"" HorizontalAlignment=""Left""/>
    <Button x:Name=""BtnCloseBottom"" Content=""Close Guide"" Style=""{DynamicResource PrimaryBlueButtonStyle}"" Width=""124"" Height=""34"" HorizontalAlignment=""Right""/>
  </Grid>
</Grid>";
    }
}
