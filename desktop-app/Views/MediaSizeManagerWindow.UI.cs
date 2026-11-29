using System.Windows;
using System.Windows.Controls;

namespace LabTools.Views
{
    public partial class MediaSizeManagerWindow
    {
        private ListBox LstSizes = null!;
        private TextBox TxtName = null!;
        private CheckBox ChkMultiBlock = null!;
        private TextBox TxtBlock1Size = null!;
        private TextBox TxtBlock1PrintName = null!;
        private TextBox TxtBlock2Size = null!;
        private TextBox TxtBlock2PrintName = null!;

        private void InitializeComponent()
        {
            XamlViewHelper.ConfigureFluentWindow(this, "Manage Media Sizes & Print Rules", 720, 480, ResizeMode.CanMinimize, WindowStartupLocation.CenterOwner);
            var root = XamlViewHelper.LoadRoot(MediaSizesXaml);
            Content = root;

            LstSizes = XamlViewHelper.Require<ListBox>(root, "LstSizes");
            TxtName = XamlViewHelper.Require<TextBox>(root, "TxtName");
            ChkMultiBlock = XamlViewHelper.Require<CheckBox>(root, "ChkMultiBlock");
            TxtBlock1Size = XamlViewHelper.Require<TextBox>(root, "TxtBlock1Size");
            TxtBlock1PrintName = XamlViewHelper.Require<TextBox>(root, "TxtBlock1PrintName");
            TxtBlock2Size = XamlViewHelper.Require<TextBox>(root, "TxtBlock2Size");
            TxtBlock2PrintName = XamlViewHelper.Require<TextBox>(root, "TxtBlock2PrintName");

            XamlViewHelper.Require<Grid>(root, "TitleBarGrid").MouseLeftButtonDown += TitleBar_MouseLeftButtonDown;
            XamlViewHelper.Require<Button>(root, "BtnCloseTop").Click += BtnClose_Click;
            LstSizes.SelectionChanged += LstSizes_SelectionChanged;
            ChkMultiBlock.Checked += ChkMultiBlock_Changed;
            ChkMultiBlock.Unchecked += ChkMultiBlock_Changed;
            XamlViewHelper.Require<Button>(root, "BtnSaveRule").Click += BtnSaveRule_Click;
            XamlViewHelper.Require<Button>(root, "BtnRemove").Click += BtnRemove_Click;
            XamlViewHelper.Require<Button>(root, "BtnReset").Click += BtnReset_Click;
            XamlViewHelper.Require<Button>(root, "BtnCloseBottom").Click += BtnClose_Click;
        }

        private const string MediaSizesXaml = @"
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
    <TextBlock Text=""Media Sizes &amp; Multi-Block Printer Rules"" FontFamily=""{DynamicResource LabFontDisplay}"" FontSize=""13.5"" FontWeight=""Bold"" Foreground=""{DynamicResource LabAccentHeaderBrush}"" VerticalAlignment=""Center"" Margin=""16,0""/>
    <Button x:Name=""BtnCloseTop"" Style=""{DynamicResource ChromeCloseButtonStyle}"" HorizontalAlignment=""Right"" Margin=""0,0,6,0"">
      <Path Data=""{DynamicResource IconClose}"" Stroke=""{Binding Foreground, RelativeSource={RelativeSource AncestorType=Button}}"" StrokeThickness=""1.6"" Width=""10"" Height=""10"" Stretch=""Uniform""/>
    </Button>
  </Grid>

  <Grid Grid.Row=""1"" Margin=""14,12"">
    <Grid.ColumnDefinitions>
      <ColumnDefinition Width=""240""/>
      <ColumnDefinition Width=""12""/>
      <ColumnDefinition Width=""*""/>
    </Grid.ColumnDefinitions>

    <Border Grid.Column=""0"" Style=""{DynamicResource FluentCardStyle}"">
      <Grid>
        <Grid.RowDefinitions>
          <RowDefinition Height=""Auto""/>
          <RowDefinition Height=""*""/>
        </Grid.RowDefinitions>
        <TextBlock Text=""CONFIGURED SIZES"" Style=""{DynamicResource CardHeaderTextStyle}""/>
        <Border Grid.Row=""1"" CornerRadius=""8"" Background=""{DynamicResource LabInputBgBrush}"" BorderBrush=""{DynamicResource LabInputBorderBrush}"" BorderThickness=""1"" ClipToBounds=""True"">
          <ListBox x:Name=""LstSizes"" Background=""Transparent"" BorderThickness=""0"" Padding=""4"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontSize=""12""/>
        </Border>
      </Grid>
    </Border>

    <Border Grid.Column=""2"" Style=""{DynamicResource FluentCardStyle}"">
      <StackPanel>
        <TextBlock Text=""RULE CONFIGURATION"" Style=""{DynamicResource CardHeaderTextStyle}""/>
        <TextBlock Text=""Display Size Name:"" Style=""{DynamicResource FieldLabelStyle}"" Margin=""0,0,0,4""/>
        <TextBox x:Name=""TxtName"" Height=""34"" Style=""{DynamicResource FluentInputTextBoxStyle}"" Margin=""0,0,0,10""/>

        <TextBlock Text=""Block 1 Size / PrintName:"" Style=""{DynamicResource FieldLabelStyle}"" Margin=""0,0,0,4""/>
        <Grid Margin=""0,0,0,10"">
          <Grid.ColumnDefinitions>
            <ColumnDefinition Width=""*""/>
            <ColumnDefinition Width=""8""/>
            <ColumnDefinition Width=""*""/>
          </Grid.ColumnDefinitions>
          <TextBox x:Name=""TxtBlock1Size"" Grid.Column=""0"" Height=""34"" Tag=""Size (e.g. 8x10)"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>
          <TextBox x:Name=""TxtBlock1PrintName"" Grid.Column=""2"" Height=""34"" Tag=""PrintName"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>
        </Grid>

        <CheckBox x:Name=""ChkMultiBlock"" Content=""Enable Second Block (Combo Print)"" Foreground=""{DynamicResource LabTextPrimaryBrush}"" FontWeight=""SemiBold"" FontSize=""12"" Padding=""6,0,0,0"" VerticalContentAlignment=""Center"" Margin=""0,0,0,8""/>

        <TextBlock Text=""Block 2 Size / PrintName:"" Style=""{DynamicResource FieldLabelStyle}"" Margin=""0,0,0,4""/>
        <Grid Margin=""0,0,0,12"">
          <Grid.ColumnDefinitions>
            <ColumnDefinition Width=""*""/>
            <ColumnDefinition Width=""8""/>
            <ColumnDefinition Width=""*""/>
          </Grid.ColumnDefinitions>
          <TextBox x:Name=""TxtBlock2Size"" Grid.Column=""0"" Height=""34"" Tag=""Size (e.g. 4W)"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>
          <TextBox x:Name=""TxtBlock2PrintName"" Grid.Column=""2"" Height=""34"" Tag=""PrintName"" Style=""{DynamicResource FluentInputTextBoxStyle}""/>
        </Grid>

        <StackPanel Orientation=""Horizontal"">
          <Button x:Name=""BtnSaveRule"" Content=""Save / Add Rule"" Height=""34"" Padding=""14,0"" Style=""{DynamicResource PrimaryTealButtonStyle}"" Margin=""0,0,8,0""/>
          <Button x:Name=""BtnRemove"" Content=""Remove Selected"" Height=""34"" Padding=""14,0"" Style=""{DynamicResource DangerFluentButtonStyle}""/>
        </StackPanel>
      </StackPanel>
    </Border>
  </Grid>

  <Grid Grid.Row=""2"" Margin=""14,0,14,14"">
    <Button x:Name=""BtnReset"" Content=""Reset Factory Defaults"" Height=""32"" Style=""{DynamicResource SecondaryFluentButtonStyle}"" HorizontalAlignment=""Left""/>
    <Button x:Name=""BtnCloseBottom"" Content=""Done"" Width=""100"" Height=""32"" Style=""{DynamicResource PrimaryBlueButtonStyle}"" HorizontalAlignment=""Right""/>
  </Grid>
</Grid>";
    }
}
