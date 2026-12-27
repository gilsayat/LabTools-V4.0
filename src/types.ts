export type MachineName = 'Machine A' | 'Machine B' | 'Machine C' | 'Machine D';

export interface MediaSizeRule {
  Name: string;
  IsMultiBlock: boolean;
  Block1Size: string;
  Block1PrintName: string;
  Block2Size: string;
  Block2PrintName: string;
}

export type BorderLayoutMode = 'single' | 'dual-lr' | 'dual-tb' | 'quad' | 'dual-auto' | 'custom';

export type CustomBorderSlotShape = 'rect' | 'ellipse';

export interface CustomBorderSlot {
  id: string;
  label: string;
  shape: CustomBorderSlotShape;
  x: number; // normalized 0..1 relative to border width
  y: number; // normalized 0..1 relative to border height
  w: number; // normalized 0..1 relative to border width
  h: number; // normalized 0..1 relative to border height
}

export interface CustomTemplateRecord {
  Name: string;
  Path: string;
  IsDual: boolean;
  LayoutMode?: BorderLayoutMode;
  PaperSize?: string;
  Slots?: CustomBorderSlot[];
  ImageDataUrl?: string;
}

export interface AppConfig {
  MasterSyncFolder: string;
  PrintedFolder: string;
  OrdersFolder: string;
  IncomingOrdersFolder: string;
  DownloadsFolder: string;
  BorderedPrintsFolder: string;
  PrintshopFolder: string;
  HubAppCanvasFolder: string;
  CopyrightFolder: string;
  CCFolder: string;
  DestinationForWhiteImages: string;
  ToPrintFolder: string;
  MachineA: string;
  MachineB: string;
  MachineC: string;
  MachineD: string;

  CurrentVoyage: string;
  LastOrderId: number;
  FolderSyncVersion: number;

  HybridShip: boolean;
  SelectedMachine: MachineName;
  UsbDrive: string;
  IsDarkModePreference: boolean;

  MediaSizes: string[];
  MediaSizeRules: MediaSizeRule[];
  CustomTemplates: CustomTemplateRecord[];
}

export interface HistoryRecord {
  Timestamp: string;
  OrderId: string;
  Cabin: string;
  Machine: string;
  PrintSize: string;
  Quantity: string;
  Category: string;
  FilesRaw: string;
  TicketPayload?: string;
}

export interface CanvasHistoryRecord {
  Timestamp: string;
  CanvasNumber: string;
  Cabin: string;
  Size: string;
  Seller: string;
  PhotoName: string;
  PostedFileName: string;
  SourceType: string;
  SourcePath: string;
  ExistsInPrintshop?: boolean;
}

export interface FileItem {
  id: string;
  FileName: string;
  FullPath: string;
  Checked: boolean;
  Cabin?: string;
  PreviewUrl?: string;
}

export interface CabinOrderInfo {
  OrderId: string;
  Cabin: string;
  PrintSize: string;
  PrintName?: string;
  OrderType: string;
  Qty: number;
  SourcePath: string;
  IsFromHistory?: boolean;
  FilePaths: string[];
}

export interface HubCanvasItem {
  id: string;
  FileName: string;
  FullPath: string;
  Cabin: string;
  CanvasSize: string;
  PhotoName: string;
  Seller: string;
  PreviewUrl?: string;
}

export interface PrintshopCanvasOrder {
  CanvasNumber: string;
  FileName: string;
  Cabin: string;
  Size: string;
  Seller: string;
  Timestamp: string;
}

export interface ThemePalette {
  isDark: boolean;
  darkBackground: string;
  panelBackground: string;
  secondaryBackground: string;
  secondaryHover: string;
  cardBorderColor: string;
  winBarBg: string;
  navBarBg: string;
  accentBlue: string;
  accentBlueHover: string;
  accentTeal: string;
  accentTealHover: string;
  textPrimary: string;
  textSecondary: string;
  textAccentHeader: string;
  canvasHeaderText: string;
  statusGreen: string;
  dangerRed: string;
}

export interface ModalPromptConfig {
  title: string;
  message: string;
  variant: 'info' | 'success' | 'warning' | 'error' | 'confirm';
  confirmLabel?: string;
  cancelLabel?: string;
  ticketPreview?: string;
  ticketFileName?: string;
  checkboxOption?: {
    label: string;
    description?: string;
    defaultChecked: boolean;
  };
  onConfirm?: (checked?: boolean) => void;
  onCancel?: () => void;
}
