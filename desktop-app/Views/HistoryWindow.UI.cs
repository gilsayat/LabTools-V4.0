using System.Windows;
using System.Windows.Controls;

namespace LabTools.Views
{
    public partial class HistoryWindow
    {
        private TextBox TxtVoyage = null!;
        private TextBlock TxtSummary = null!;
        private DataGrid GridHistory = null!;

        private void InitializeComponent()
        {
            XamlViewHelper.ConfigureFluentWindow(this, "Voyage Order History", 980, 620, ResizeMode.CanMinimize, WindowStartupLocation.CenterOwner);
            var root = XamlViewHelper.LoadRoot(HistoryXaml);
            Content = root;

            TxtVoyage = XamlViewHelper.Require<TextBox>(root, "TxtVoyage");
            TxtSummary = XamlViewHelper.Require<TextBlock>(root, "TxtSummary");
            GridHistory = XamlViewHelper.Require<DataGrid>(root, "GridHistory");

            XamlViewHelper.Require<Grid>(root, "TitleBarGrid").MouseLeftButtonDown += TitleBar_MouseLeftButtonDown;
            XamlViewHelper.Require<Button>(root, "BtnCloseTop").Click += BtnClose_Click;
            XamlViewHelper.Require<Button>(root, "BtnSaveVoyage").Click += BtnSaveVoyage_Click;
            GridHistory.MouseDoubleClick += GridHistory_MouseDoubleClick;
            XamlViewHelper.Require<Button>(root, "BtnLoadPhotos").Click += BtnLoadPhotos_Click;
            XamlViewHelper.Require<Button>(root, "BtnInstantReprint").Click += BtnInstantReprint_Click;
            XamlViewHelper.Require<Button>(root, "BtnClearHistory").Click += BtnClearHistory_Click;
            XamlViewHelper.Require<Button>(root, "BtnCloseBottom").Click += BtnClose_Click;
        }

        private const string HistoryXaml = @"
<Grid xmlns=""http://schemas.microsoft.com/winfx/2006/xaml/presentation""
      xmlns:x=""http://schemas.microsoft.com/winfx/2006/xaml""
      Background=""{DynamicResource LabCanvasBrush}""
      UseLayoutRounding=""True""
      SnapsToDevicePixels=""True"">
  <Grid.RowDefinitions>
    <RowDefinition Height=""42""/>
    <RowDefinition Height=""Auto""/>
    <RowDefinition Height=""*""/>
    <RowDefinition Height=""Auto""/>
  </Grid.RowDefinitions>

  <Grid x:Name=""TitleBarGrid"" Grid.Row=""0"" Background=""{DynamicResource LabTitleBarBrush}"">
    <Border BorderBrush=""{DynamicResource LabHairlineBrush}"" BorderThickness=""0,0,0,1"" IsHitTestVisible=""False""/>
    <TextBlock Text=""Voyage Order History — Double-Click Any Order To Preview Photos"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""13.5"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}"" VerticalAlignment=""Center"" Margin=""16,0""/>
    <Button x:Name=""BtnCloseTop"" Style=""{DynamicResource ChromeCloseButtonStyle}"" HorizontalAlignment=""Right"" Margin=""0,0,6,0"">
      <Path Data=""{DynamicResource IconClose}"" Stroke=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=Button}}"" StrokeThickness=""1.6"" Width=""10"" Height=""10"" Stretch=""Uniform""/>
    </Button>
  </Grid>

  <!-- Voyage Bar & KPI Summary Strip -->
  <Border Grid.Row=""1"" Style=""{DynamicResource FluentCardStyle}"" Margin=""14,12,14,10"">
    <Grid>
      <Grid.RowDefinitions>
        <RowDefinition Height=""Auto""/>
        <RowDefinition Height=""8""/>
        <RowDefinition Height=""Auto""/>
      </Grid.RowDefinitions>

      <StackPanel Grid.Row=""0"" Orientation=""Horizontal"" VerticalAlignment=""Center"">
        <TextBlock Text=""Active Voyage Code:"" Style=""{DynamicResource FieldLabelStyle}"" Margin=""0,0,8,0""/>
        <TextBox x:Name=""TxtVoyage"" Width=""146"" Height=""34"" FontFamily=""{DynamicResource LabFontMono}"" FontWeight=""Bold"" CharacterCasing=""Upper"" Style=""{DynamicResource FluentInputTextBoxStyle}"" Margin=""0,0,8,0""/>
        <Button x:Name=""BtnSaveVoyage"" Content=""Update &amp; Sync Voyage"" Height=""34"" Padding=""14,0"" Style=""{DynamicResource PrimaryBlueButtonStyle}""/>
      </StackPanel>

      <Border Grid.Row=""2"" Background=""{DynamicResource LabSummaryBgBrush}"" BorderBrush=""{DynamicResource LabHairlineBrush}"" BorderThickness=""1"" CornerRadius=""8"" Padding=""12,7"">
        <TextBlock x:Name=""TxtSummary"" Text=""Orders: 0   •   Total Prints: 0"" FontFamily=""{DynamicResource LabFontMono}"" FontSize=""11.5"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}""/>
      </Border>
    </Grid>
  </Border>

  <!-- History DataGrid -->
  <Border Grid.Row=""2"" Style=""{DynamicResource FluentCardStyle}"" Margin=""14,0,14,10"" Padding=""8"">
    <DataGrid x:Name=""GridHistory""
              AutoGenerateColumns=""False""
              IsReadOnly=""True""
              SelectionMode=""Single""
              HeadersVisibility=""Column""
              GridLinesVisibility=""Horizontal""
              Background=""{DynamicResource LabInputBgBrush}""
              RowBackground=""{DynamicResource LabInputBgBrush}""
              Foreground=""{DynamicResource LabTextPrimaryBrush}""
              BorderBrush=""{DynamicResource LabInputBorderBrush}""
              BorderThickness=""1""
              FontSize=""11.5"">
      <DataGrid.Columns>
        <DataGridTextColumn Header=""Time"" Binding=""{Binding Timestamp}"" Width=""130""/>
        <DataGridTextColumn Header=""Order ID"" Binding=""{Binding OrderId}"" Width=""96""/>
        <DataGridTextColumn Header=""Cabin"" Binding=""{Binding Cabin}"" Width=""72""/>
        <DataGridTextColumn Header=""Machine"" Binding=""{Binding Machine}"" Width=""90""/>
        <DataGridTextColumn Header=""Print Size"" Binding=""{Binding PrintSize}"" Width=""175""/>
        <DataGridTextColumn Header=""Qty"" Binding=""{Binding Quantity}"" Width=""48""/>
        <DataGridTextColumn Header=""Category"" Binding=""{Binding Category}"" Width=""98""/>
        <DataGridTextColumn Header=""Files"" Binding=""{Binding FilesRaw}"" Width=""*""/>
      </DataGrid.Columns>
    </DataGrid>
  </Border>

  <!-- Footer Actions -->
  <Grid Grid.Row=""3"" Margin=""14,0,14,14"">
    <StackPanel Orientation=""Horizontal"" HorizontalAlignment=""Left"">
      <Button x:Name=""BtnLoadPhotos"" Content=""Load Order Photos"" Height=""34"" Style=""{DynamicResource PrimaryBlueButtonStyle}"" Margin=""0,0,8,0""/>
      <Button x:Name=""BtnInstantReprint"" Content=""Instant Reprint"" Height=""34"" Style=""{DynamicResource PrimaryTealButtonStyle}"" Margin=""0,0,8,0""/>
      <Button x:Name=""BtnClearHistory"" Content=""Clear Voyage History"" Height=""34"" Style=""{DynamicResource DangerFluentButtonStyle}""/>
    </StackPanel>
    <Button x:Name=""BtnCloseBottom"" Content=""Close"" Width=""100"" Height=""34"" Style=""{DynamicResource SecondaryFluentButtonStyle}"" HorizontalAlignment=""Right""/>
  </Grid>
</Grid>";
    }
}
