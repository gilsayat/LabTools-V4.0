import { AppConfig, BorderLayoutMode, CustomTemplateRecord, MediaSizeRule, ThemePalette } from '../types';

export const APP_TITLE = 'LabTools v4.3';
export const PUBLISHER = 'Gil Sayat';

export const DEFAULT_MEDIA_SIZES: string[] = [
  '8x10',
  '4x6',
  '5x7',
  '2-5x7',
  '4x8',
  '4-Wallets (vert)',
  'Wallet Combo (4W)',
  '8x10 and 4W on (10in)',
  '5x7 and 4-Wallet Combo (8x10)',
  '8x10 PORTHOLE 8in',
  '8x10 Port Hole',
  '8X10 Mini PORTHOLE',
];

export const ORDER_TYPES: string[] = [
  'Manual Order',
  'Package',
  'Pre-Paid PKG',
  'Onboard PKG',
];

export const CANVAS_SIZES: string[] = ['16x20', '20x30'];

export const DEFAULT_CONFIG: AppConfig = {
  MasterSyncFolder: 'Z:\\PhotoLab\\EHM\\GIL',
  PrintedFolder: 'Z:\\Printed',
  OrdersFolder: 'Z:\\PixelsOrder\\Processed',
  IncomingOrdersFolder: '',
  DownloadsFolder: 'C:\\Downloads',
  BorderedPrintsFolder: 'Z:\\PixelsOrder\\Prints',
  PrintshopFolder: 'Z:\\PhotoLab\\Printshop',
  HubAppCanvasFolder: 'Z:\\PixelsOrder\\HubAppCanvas',
  CopyrightFolder: 'Z:\\PhotoLab\\Misc',
  CCFolder: 'Z:\\CC',
  DestinationForWhiteImages: 'Z:\\WhiteImages',
  ToPrintFolder: 'Z:\\ToPrint',
  MachineA: 'Z:\\MachineA',
  MachineB: 'Z:\\MachineB',
  MachineC: 'Z:\\MachineC',
  MachineD: 'Z:\\MachineD',

  CurrentVoyage: 'PO101126',
  LastOrderId: 6000004,
  FolderSyncVersion: 1,

  HybridShip: false,
  SelectedMachine: 'Machine C',
  UsbDrive: 'D',
  IsDarkModePreference: true,

  MediaSizes: [...DEFAULT_MEDIA_SIZES],
  MediaSizeRules: [],
  CustomTemplates: [],
};

const CONFIG_STORAGE_KEY = 'labtools_v392_config';

export function loadConfig(): AppConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppConfig>;
      return {
        ...DEFAULT_CONFIG,
        ...parsed,
        MediaSizes:
          parsed.MediaSizes && parsed.MediaSizes.length > 0
            ? parsed.MediaSizes
            : [...DEFAULT_MEDIA_SIZES],
        MediaSizeRules: parsed.MediaSizeRules ?? [],
        CustomTemplates: parsed.CustomTemplates ?? [],
      };
    }
  } catch {
    // fallback to defaults
  }
  return { ...DEFAULT_CONFIG, MediaSizes: [...DEFAULT_MEDIA_SIZES] };
}

export function saveConfig(config: AppConfig): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore quota errors
  }
}

export function sanitizePathToken(input: string | null | undefined, fallback = ''): string {
  if (!input || !input.trim()) return fallback;
  const cleaned = input
    .trim()
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/^\.+|\.+$/g, '');
  return cleaned || fallback;
}

export function buildDefaultRule(sizeName: string): MediaSizeRule {
  const cleanName = (sizeName || '').trim();
  const lower = cleanName.toLowerCase();

  // Rule 1: If it contains "Combo", it is always 1 sheet (Single Block)
  if (lower.includes('combo')) {
    return {
      Name: cleanName,
      IsMultiBlock: false,
      Block1Size: cleanName,
      Block1PrintName: cleanName,
      Block2Size: '',
      Block2PrintName: '',
    };
  }

  // Rule 2: Specific preset for 8x10 and 4W on (10in)
  if (lower === '8x10 and 4w on (10in)') {
    return {
      Name: cleanName,
      IsMultiBlock: true,
      Block1Size: '8x10',
      Block1PrintName: '8x10 Print',
      Block2Size: '4-Wallets (vert)',
      Block2PrintName: '4-Wallets (vert)',
    };
  }

  // Rule 3: Generic "and" (without "Combo") splits into 2 blocks
  const andIdx = lower.indexOf(' and ');
  if (andIdx > 0) {
    const part1 = cleanName.substring(0, andIdx).trim();
    let part2 = cleanName.substring(andIdx + 5).trim();
    const onIdx = part2.toLowerCase().indexOf(' on ');
    if (onIdx > 0) part2 = part2.substring(0, onIdx).trim();

    const b1Size = part1;
    const b1Print = part1.toLowerCase() === '8x10' ? '8x10 Print' : part1;

    const p2Lower = part2.toLowerCase();
    const b2Size =
      p2Lower === '4w' || p2Lower.startsWith('4-wallet')
        ? '4-Wallets (vert)'
        : part2;
    const b2Print = b2Size;

    return {
      Name: cleanName,
      IsMultiBlock: true,
      Block1Size: b1Size,
      Block1PrintName: b1Print,
      Block2Size: b2Size,
      Block2PrintName: b2Print,
    };
  }

  // Rule 4: Preset for 4-2.5x3.5 Wallets (8x10)
  if (lower === '4-2.5x3.5 wallets (8x10)' || lower === '4-2.5x3.5wallets(8x10)') {
    return {
      Name: cleanName,
      IsMultiBlock: false,
      Block1Size: '4-2.5x3.5Wallets(8x10)',
      Block1PrintName: '4-2.5x3.5 Wallets (8x10)',
      Block2Size: '',
      Block2PrintName: '',
    };
  }

  // Default: Single block
  return {
    Name: cleanName,
    IsMultiBlock: false,
    Block1Size: cleanName,
    Block1PrintName: cleanName,
    Block2Size: '',
    Block2PrintName: '',
  };
}

export function getEffectiveRule(config: AppConfig, sizeName: string): MediaSizeRule {
  const cleanName = (sizeName || '').trim();
  const saved = config.MediaSizeRules.find(
    (r) => r.Name.toLowerCase() === cleanName.toLowerCase()
  );
  if (saved && saved.Block1Size.trim()) {
    return {
      Name: cleanName,
      IsMultiBlock: saved.IsMultiBlock,
      Block1Size: saved.Block1Size,
      Block1PrintName: saved.Block1PrintName.trim() || saved.Block1Size,
      Block2Size: saved.Block2Size,
      Block2PrintName: saved.Block2PrintName.trim() || saved.Block2Size,
    };
  }
  return buildDefaultRule(cleanName);
}

export function getThemePalette(isDark: boolean): ThemePalette {
  return {
    isDark,
    darkBackground: isDark ? '#1D1F24' : '#F2F4F8',
    panelBackground: isDark ? '#282B32' : '#FFFFFF',
    secondaryBackground: isDark ? '#1E2026' : '#F5F7FB',
    secondaryHover: isDark ? '#343842' : '#E6EBF3',
    cardBorderColor: isDark ? '#3D424D' : '#C8D3E1',
    winBarBg: isDark ? '#181A20' : '#E4E8F0',
    navBarBg: isDark ? '#1F2228' : '#F7F9FC',
    accentBlue: '#1884F7',
    accentBlueHover: '#2E96FF',
    accentTeal: '#0F9D8A',
    accentTealHover: '#15B8A2',
    textPrimary: isDark ? '#F3F6FA' : '#111620',
    textSecondary: isDark ? '#AEB6C4' : '#535D6E',
    textAccentHeader: isDark ? '#73DAFF' : '#006CA3',
    canvasHeaderText: isDark ? '#73DAFF' : '#006CA3',
    statusGreen: isDark ? '#36E08A' : '#0D8A4B',
    dangerRed: '#D73A49',
  };
}

export function resolveTemplateLayoutMode(
  tpl?: Pick<CustomTemplateRecord, 'IsDual' | 'LayoutMode' | 'Slots'> | null
): BorderLayoutMode {
  if (tpl?.Slots && tpl.Slots.length > 0) {
    return 'custom';
  }
  const raw = (tpl?.LayoutMode || '').trim().toLowerCase();
  if (
    raw === 'single' ||
    raw === 'dual-lr' ||
    raw === 'dual-tb' ||
    raw === 'quad' ||
    raw === 'dual-auto' ||
    raw === 'custom'
  ) {
    return raw;
  }
  return tpl?.IsDual ? 'dual-auto' : 'single';
}

export function resolveTemplatePaperSize(
  tpl?: Pick<CustomTemplateRecord, 'PaperSize'> | null
): string {
  const clean = (tpl?.PaperSize || '').trim();
  return clean || '8x10';
}

export function getBorderLayoutLabel(
  mode: BorderLayoutMode,
  slotCount?: number
): string {
  switch (mode) {
    case 'custom':
      return slotCount && slotCount > 0
        ? `Custom (${slotCount} ${slotCount === 1 ? 'Zone' : 'Zones'})`
        : 'Custom Zones';
    case 'dual-lr':
      return '2-Photo L/R';
    case 'dual-tb':
      return '2-Photo T/B';
    case 'quad':
      return '4-Photo 2x2';
    case 'dual-auto':
      return '2-Photo Split';
    default:
      return 'Single';
  }
}
