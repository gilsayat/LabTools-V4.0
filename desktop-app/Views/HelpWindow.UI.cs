using System.Windows;
using System.Windows.Controls;

namespace LabTools.Views
{
    public partial class HelpWindow
    {
        private Image ImgCreatorPortrait = null!;

        private void InitializeComponent()
        {
            XamlViewHelper.ConfigureFluentWindow(this, "LabTools v4.0 — Operator Guide", 700, 620, ResizeMode.CanMinimize, WindowStartupLocation.CenterOwner);
            var root = XamlViewHelper.LoadRoot(HelpXaml);
            Content = root;

            ImgCreatorPortrait = XamlViewHelper.Require<Image>(root, "ImgCreatorPortrait");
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
    <TextBlock Text=""LabTools v4.0 — Operator Guide &amp; Credits"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""13.5"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}"" VerticalAlignment=""Center"" Margin=""16,0""/>
    <Button x:Name=""BtnCloseTop"" Style=""{DynamicResource ChromeCloseButtonStyle}"" HorizontalAlignment=""Right"" Margin=""0,0,6,0"">
      <Path Data=""{DynamicResource IconClose}"" Stroke=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=Button}}"" StrokeThickness=""1.6"" Width=""10"" Height=""10"" Stretch=""Uniform""/>
    </Button>
  </Grid>

  <ScrollViewer Grid.Row=""1"" VerticalScrollBarVisibility=""Auto"" Margin=""14,12"">
    <StackPanel>
      <Border Style=""{DynamicResource FluentCardStyle}"" Margin=""0,0,0,12"">
        <Grid>
          <Grid.ColumnDefinitions>
            <ColumnDefinition Width=""Auto""/>
            <ColumnDefinition Width=""*""/>
          </Grid.ColumnDefinitions>
          <Border Width=""84"" Height=""84"" CornerRadius=""42"" BorderBrush=""#5538BDF8"" BorderThickness=""1.5"" ClipToBounds=""True"" Margin=""0,0,16,0"">
            <Image x:Name=""ImgCreatorPortrait"" Stretch=""UniformToFill""/>
          </Border>
          <StackPanel Grid.Column=""1"" VerticalAlignment=""Center"">
            <TextBlock Text=""LabTools v4.0 — Native Fluent Edition"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""17"" FontWeight=""Bold"" Foreground=""{DynamicResource LabTextPrimaryBrush}""/>
            <TextBlock Text=""Created by Gil Sayat  •  Inspired by Hassan / MTP"" FontSize=""12"" FontWeight=""SemiBold"" Foreground=""{DynamicResource LabAccentHeaderBrush}"" Margin=""0,3,0,5""/>
            <TextBlock Text=""Multi-PC One-File Brain (ActiveVoyage.txt) sync, instant order search, duplicate print guard, border adjustment studio, and direct printshop canvas dispatch."" FontSize=""11.5"" Foreground=""{DynamicResource LabTextSecondaryBrush}"" TextWrapping=""Wrap""/>
          </StackPanel>
        </Grid>
      </Border>

      <Border Style=""{DynamicResource FluentCardStyle}"" Margin=""0,0,0,10"">
        <StackPanel>
          <TextBlock Text=""KEYBOARD SHORTCUTS"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <TextBlock Text=""•  Ctrl + F   — Focus Search Box (Cabin, Order ID, or Photo Filename)"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""12"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Ctrl + P   — Send Checked Photos To Print"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""12"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Ctrl + H   — Open Voyage Order History"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""12"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  F1         — Open Operator Guide"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""12""/>
        </StackPanel>
      </Border>

      <Border Style=""{DynamicResource FluentCardStyle}"" Margin=""0,0,0,10"">
        <StackPanel>
          <TextBlock Text=""MULTI-PC SYNC (ONE-FILE BRAIN)"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <TextBlock Text=""•  ActiveVoyage.txt stores Voyage Code, sequential Order IDs, Media Sizes, Templates, and per-PC workstation profiles."" Foreground=""{DynamicResource LabTextSecondaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Click 'Sync All Folders' in Settings to broadcast shared network paths across all connected office PCs (v3.92 &amp; v4.0 compatible) without overwriting each workstation's local Machine, USB Drive, HybridShip, or Theme."" Foreground=""{DynamicResource LabTextSecondaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap""/>
        </StackPanel>
      </Border>

      <Border Style=""{DynamicResource FluentCardStyle}"">
        <StackPanel>
          <TextBlock Text=""QUICK WORKFLOW TIPS"" Style=""{DynamicResource CardHeaderTextStyle}""/>
          <TextBlock Text=""•  Double-click any order in Cabin Orders or Voyage Order History to preview all photos before importing or reprinting."" Foreground=""{DynamicResource LabTextSecondaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Double-click any HubApp Canvas Order to auto-load Cabin, Size, Seller, and Photo for one-click canvas posting."" Foreground=""{DynamicResource LabTextSecondaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap"" Margin=""0,0,0,4""/>
          <TextBlock Text=""•  Drag and drop photos or folders directly onto LabTools from Windows Explorer to queue them immediately."" Foreground=""{DynamicResource LabTextSecondaryBrush}"" FontSize=""11.5"" TextWrapping=""Wrap""/>
        </StackPanel>
      </Border>
    </StackPanel>
  </ScrollViewer>

  <Grid Grid.Row=""2"" Margin=""14,0,14,14"">
    <Button x:Name=""BtnCloseBottom"" Content=""Close Guide"" Style=""{DynamicResource PrimaryBlueButtonStyle}"" Width=""124"" Height=""34"" HorizontalAlignment=""Right""/>
  </Grid>
</Grid>";
    }
}
