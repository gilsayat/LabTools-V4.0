import { AppConfig, MediaSizeRule, ThemePalette } from '../types';

export const APP_TITLE = 'LabTools v4.0';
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

export const CANVAS_SIZES: string[] = ['16x20', '20x30', '11x14', '8x10'];

export const DEFAULT_CONFIG: AppConfig = {
  MasterSyncFolder: 'Z:\\PhotoLab\\EHM\\GIL',
  PrintedFolder: 'Z:\\Printed',
  OrdersFolder: 'Z:\\PixelsOrder\\Processed',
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
    darkBackground: isDark ? '#26282C' : '#F0F2F6',
    panelBackground: isDark ? '#32343A' : '#FFFFFF',
    secondaryBackground: isDark ? '#3E4148' : '#E8EAF0',
    secondaryHover: isDark ? '#4A4E56' : '#DADEE6',
    cardBorderColor: isDark ? '#52565E' : '#CED2DA',
    winBarBg: isDark ? '#1C1E22' : '#E0E2E8',
    navBarBg: isDark ? '#212327' : '#F8F9FC',
    accentBlue: '#1884F7',
    accentBlueHover: '#2E94FF',
    accentTeal: '#109888',
    accentTealHover: '#16AC9A',
    textPrimary: isDark ? '#F5F6F8' : '#1C1E22',
    textSecondary: isDark ? '#ACB0B8' : '#6C7078',
    textAccentHeader: isDark ? '#73DAFF' : '#0070A8',
    canvasHeaderText: isDark ? '#69E4DA' : '#0C7A6E',
    statusGreen: isDark ? '#44DC6C' : '#18963A',
    dangerRed: '#D73A49',
  };
}
