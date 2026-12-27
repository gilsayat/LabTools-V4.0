import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ClipboardList,
  Download,
  FileSpreadsheet,
  FolderOpen,
  HelpCircle,
  History,
  Image as ImageIcon,
  Minus,
  Printer,
  Search,
  Settings,
  Usb,
  X,
} from 'lucide-react';
import {
  AppConfig,
  BorderLayoutMode,
  CabinOrderInfo,
  CanvasHistoryRecord,
  CustomBorderSlot,
  FileItem,
  HistoryRecord,
  HubCanvasItem,
  MachineName,
  ModalPromptConfig,
} from './types';
import {
  APP_TITLE,
  CANVAS_SIZES,
  DEFAULT_MEDIA_SIZES,
  ORDER_TYPES,
  getEffectiveRule,
  getThemePalette,
  loadConfig,
  resolveTemplateLayoutMode,
  resolveTemplatePaperSize,
  sanitizePathToken,
  saveConfig,
} from './lib/configEngine';
import { getCabinOrderTileSizeLabel } from './lib/cabinOrderDisplay';
import {
  VirtualPhotoAsset,
  generateBuiltInBorderPng,
  getFileNameFromPath,
  getSeededCabinOrders,
  getSeededHistoryRecords,
  getSeededHubCanvasOrders,
  getSeededPhotoCatalog,
  toFileItem,
} from './lib/sampleData';
import { buildPrintTicket, formatTimestamp } from './lib/ticketEngine';
import { SplashOverlay } from './components/SplashOverlay';
import { IdleLogoCanvas } from './components/IdleLogoCanvas';
import { EditableComboBox, LabCard, ThemeToggleSwitch } from './components/LabCard';
import { PromptDialog } from './components/PromptDialog';
import { ImportListModal } from './components/ImportListModal';
import { OrderHistoryModal } from './components/OrderHistoryModal';
import { SettingsModal } from './components/SettingsModal';
import { MediaSizeManagerModal } from './components/MediaSizeManagerModal';
import { TemplateManagerModal } from './components/TemplateManagerModal';
import { OrderPhotoViewerModal } from './components/OrderPhotoViewerModal';
import { BorderAdjustModal } from './components/BorderAdjustModal';
import { HelpModal } from './components/HelpModal';
import { InteractiveBanana } from './components/InteractiveBanana';
import { BananaBroadsideModal } from './components/BananaBroadsideModal';
import { FeedJaromeModal } from './components/FeedJaromeModal';
import { isFeedJaromeTrigger } from './lib/feedJaromeRules';
import {
  ChristmasJaromeOverlay,
  isChristmasCameoTrigger,
} from './components/ChristmasJaromeOverlay';
import { PWAInstallButton } from './components/PWAInstallButton';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  invokeNative,
  isWebView2Host,
  onNativeEvent,
  sendAppReady,
  sendDroppedFiles,
  sendWindowCommand,
} from './lib/desktopBridge';
import labtoolsGsLogo from './assets/labtools-gs-logo.png';

const HISTORY_STORAGE_KEY = 'labtools_v392_history_by_voyage';
const CANVAS_HISTORY_STORAGE_KEY = 'labtools_v44_canvas_history_by_voyage';
const HUB_CANVAS_STORAGE_KEY = 'labtools_v392_hub_canvas';
const NEXT_CANVAS_STORAGE_KEY = 'labtools_v392_next_canvas_num';

const MACHINES: MachineName[] = ['Machine A', 'Machine B', 'Machine C', 'Machine D'];
const IMAGE_EXT_REGEX = /\.(jpe?g|png|bmp|gif|tiff?|webp)$/i;
const ORDER_SEARCH_REGEX = /^\d{7,8}$/;
const CABIN_SEARCH_REGEX = /^\d{4,5}$/;
const EXACT_PHOTO_REGEX = /^[pP]\d{6,12}$/;
const DEFAULT_PORTHOLE_8IN_PATH =
  'z:\\photolab\\poborders\\digital borders unzip\\misc\\PORTHOLE.png';
const DEFAULT_MINI_PORTHOLE_PATH = 'Z:\\PhotoLab\\Borders\\Misc\\MiniPorthole.png';

function toNativePhotoUrl(fullPath: string, cabinHint?: string): string {
  const base = `https://labtools.local/local-photo?path=${encodeURIComponent(fullPath)}`;
  const cleanCabin = (cabinHint || '').trim();
  return cleanCabin ? `${base}&cabin=${encodeURIComponent(cleanCabin)}` : base;
}

function isPathUnderFolder(fullPath: string, folderRoot?: string): boolean {
  const cleanPath = (fullPath || '').trim().replace(/\//g, '\\').toLowerCase();
  const cleanRoot = (folderRoot || '').trim().replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase();
  if (!cleanPath || !cleanRoot) return false;
  return cleanPath === cleanRoot || cleanPath.startsWith(`${cleanRoot}\\`);
}

function getPhotoSourcePriority(
  fullPath: string,
  printedFolder?: string,
  downloadsFolder?: string
): number {
  if (isPathUnderFolder(fullPath, printedFolder)) return 0;
  if (isPathUnderFolder(fullPath, downloadsFolder)) return 1;
  return 2;
}

function deduplicateFileItemsByFileName(
  items: FileItem[],
  printedFolder?: string,
  downloadsFolder?: string,
  sortByFileName = true
): FileItem[] {
  const winners = new Map<string, { item: FileItem; priority: number; order: number }>();
  let seq = 0;

  for (const item of items) {
    const key = (item.FileName || getFileNameFromPath(item.FullPath)).trim().toLowerCase();
    if (!key) continue;
    const priority = getPhotoSourcePriority(item.FullPath, printedFolder, downloadsFolder);
    const existing = winners.get(key);
    if (!existing) {
      winners.set(key, { item, priority, order: seq++ });
    } else if (priority < existing.priority) {
      winners.set(key, { item, priority, order: existing.order });
    }
  }

  const list = Array.from(winners.values());
  if (sortByFileName) {
    list.sort((a, b) => a.item.FileName.localeCompare(b.item.FileName, undefined, { sensitivity: 'base' }));
  } else {
    list.sort((a, b) => a.order - b.order);
  }
  return list.map((x) => x.item);
}

function mergeFileItemsByFileName(
  existing: FileItem[],
  incoming: FileItem[],
  printedFolder?: string,
  downloadsFolder?: string
): { merged: FileItem[]; addedCount: number } {
  const merged = [...existing];
  const indexByName = new Map<string, number>();

  for (let i = 0; i < merged.length; i++) {
    const key = (merged[i].FileName || getFileNameFromPath(merged[i].FullPath)).trim().toLowerCase();
    if (key && !indexByName.has(key)) {
      indexByName.set(key, i);
    }
  }

  const uniqueIncoming = deduplicateFileItemsByFileName(
    incoming,
    printedFolder,
    downloadsFolder,
    false
  );

  let addedCount = 0;
  for (const item of uniqueIncoming) {
    const key = (item.FileName || getFileNameFromPath(item.FullPath)).trim().toLowerCase();
    if (!key) continue;
    const existingIdx = indexByName.get(key);
    if (existingIdx === undefined) {
      indexByName.set(key, merged.length);
      merged.push(item);
      addedCount++;
    } else {
      const existingPrio = getPhotoSourcePriority(
        merged[existingIdx].FullPath,
        printedFolder,
        downloadsFolder
      );
      const incomingPrio = getPhotoSourcePriority(item.FullPath, printedFolder, downloadsFolder);
      if (incomingPrio < existingPrio) {
        merged[existingIdx] = { ...item, Checked: merged[existingIdx].Checked };
      }
    }
  }

  return { merged, addedCount };
}

function compareOrderIdsAsc(a: string, b: string): number {
  const left = (a || '').trim();
  const right = (b || '').trim();
  if (/^\d+$/.test(left) && /^\d+$/.test(right)) {
    const diff = Number(left) - Number(right);
    if (diff !== 0) return diff;
  }
  return left.localeCompare(right, undefined, { sensitivity: 'base' });
}

function buildOrderPhotoSetSignature(filePaths: string[]): string {
  const uniqueNames = new Set<string>();
  for (const fp of filePaths) {
    const name = getFileNameFromPath(fp).trim();
    if (!name || name.toLowerCase().includes('copyright release')) continue;
    uniqueNames.add(name.toLowerCase());
  }
  if (uniqueNames.size === 0) return '';
  return Array.from(uniqueNames).sort().join('|');
}

function deduplicateOrdersKeepLowestId(orders: CabinOrderInfo[]): CabinOrderInfo[] {
  const winnersBySig = new Map<string, CabinOrderInfo>();
  const preservedHistory: CabinOrderInfo[] = [];
  const seenHistoryIds = new Set<string>();
  const unkeyed: CabinOrderInfo[] = [];

  for (const order of orders) {
    if (order.IsFromHistory) {
      const idKey = (order.OrderId || '').trim().toLowerCase();
      if (!idKey || !seenHistoryIds.has(idKey)) {
        if (idKey) seenHistoryIds.add(idKey);
        preservedHistory.push(order);
      }
      continue;
    }

    const sig = buildOrderPhotoSetSignature(order.FilePaths ?? []);
    if (!sig) {
      unkeyed.push(order);
      continue;
    }
    const existing = winnersBySig.get(sig);
    if (!existing || compareOrderIdsAsc(order.OrderId, existing.OrderId) < 0) {
      winnersBySig.set(sig, order);
    }
  }

  return [...preservedHistory, ...Array.from(winnersBySig.values()), ...unkeyed].sort((a, b) =>
    compareOrderIdsAsc(b.OrderId, a.OrderId)
  );
}

function areHubCanvasListsEqual(a: HubCanvasItem[], b: HubCanvasItem[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (
      a[i].id !== b[i].id ||
      (a[i].PreviewUrl || '') !== (b[i].PreviewUrl || '') ||
      a[i].FileName !== b[i].FileName
    ) {
      return false;
    }
  }
  return true;
}

const HUB_THUMB_RETRY_DELAYS_MS = [450, 1000, 2000];

function toNativeThumbUrl(src: string): string {
  if (!src.startsWith('https://labtools.local/local-photo')) return src;
  if (/(?:[?&])thumb=1(?:&|$)/i.test(src)) return src;
  return `${src}${src.includes('?') ? '&' : '?'}thumb=1`;
}

const HubCanvasThumb: React.FC<{ src?: string; alt: string }> = React.memo(({ src, alt }) => {
  const [attempt, setAttempt] = useState(0);
  const [waitingRetry, setWaitingRetry] = useState(false);
  const [exhausted, setExhausted] = useState(false);
  const retryTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (retryTimerRef.current) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    setAttempt(0);
    setWaitingRetry(false);
    setExhausted(false);
    return () => {
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, [src]);

  if (!src || waitingRetry || exhausted) {
    return (
      <div className="w-[40px] h-[30px] rounded-[3px] bg-[#18191D] border border-zinc-600 overflow-hidden shrink-0 flex items-center justify-center">
        <ImageIcon size={13} className="text-zinc-500" />
      </div>
    );
  }

  const thumbBase = toNativeThumbUrl(src);
  const effectiveSrc =
    attempt === 0
      ? thumbBase
      : `${thumbBase}${thumbBase.includes('?') ? '&' : '?'}r=${attempt}`;

  return (
    <div className="w-[40px] h-[30px] rounded-[3px] bg-[#18191D] border border-zinc-600 overflow-hidden shrink-0 flex items-center justify-center">
      <img
        src={effectiveSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => {
          if (attempt < HUB_THUMB_RETRY_DELAYS_MS.length) {
            const delay = HUB_THUMB_RETRY_DELAYS_MS[attempt];
            setWaitingRetry(true);
            retryTimerRef.current = window.setTimeout(() => {
              retryTimerRef.current = null;
              setAttempt((a) => a + 1);
              setWaitingRetry(false);
            }, delay);
          } else {
            setExhausted(true);
          }
        }}
        className="w-full h-full object-cover"
      />
    </div>
  );
});

interface FileQueueRowProps {
  item: FileItem;
  isSelected: boolean;
  accentBlue: string;
  textPrimary: string;
  onSelect: (item: FileItem) => void;
  onToggleChecked: (id: string, checked: boolean) => void;
}

const FileQueueRow: React.FC<FileQueueRowProps> = React.memo(
  ({ item, isSelected, accentBlue, textPrimary, onSelect, onToggleChecked }) => (
    <div
      onClick={() => onSelect(item)}
      className="h-[26px] px-2 rounded-[5px] mb-[1px] flex items-center gap-2 cursor-pointer text-[11.5px] font-mono font-medium transition-colors"
      style={{
        backgroundColor: isSelected ? accentBlue : 'transparent',
        color: isSelected ? '#FFFFFF' : textPrimary,
      }}
    >
      <input
        type="checkbox"
        checked={item.Checked}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => onToggleChecked(item.id, e.target.checked)}
        className="cursor-pointer shrink-0 w-[14px] h-[14px] accent-[#1884F7]"
      />
      <span className="truncate">{item.FileName}</span>
    </div>
  )
);

interface CabinOrderRowProps {
  order: CabinOrderInfo;
  isSelected: boolean;
  accentBlue: string;
  textPrimary: string;
  textAccentHeader: string;
  onSelect: (order: CabinOrderInfo) => void;
  onOpenViewer: (order: CabinOrderInfo) => void;
}

const CabinOrderRow: React.FC<CabinOrderRowProps> = React.memo(
  ({
    order,
    isSelected,
    accentBlue,
    textPrimary,
    textAccentHeader,
    onSelect,
    onOpenViewer,
  }) => {
    const sizeLabel = getCabinOrderTileSizeLabel(order);
    return (
      <div
        onClick={() => onSelect(order)}
        onDoubleClick={() => onOpenViewer(order)}
        title="Double-click to view & select photos"
        className="px-2 h-[26px] rounded-[5px] mb-[1px] flex items-center justify-between gap-2 cursor-pointer text-[11.5px]"
        style={{
          backgroundColor: isSelected ? accentBlue : 'transparent',
          color: isSelected ? '#FFFFFF' : textPrimary,
        }}
      >
        <span className="font-mono font-bold shrink-0">#{order.OrderId}</span>
        <span
          className="text-[11px] font-semibold truncate"
          style={{
            color: isSelected ? '#FFFFFF' : textAccentHeader,
          }}
        >
          {order.FilePaths.length} photo
          {order.FilePaths.length === 1 ? '' : 's'}
          {sizeLabel ? ` • ${sizeLabel}` : ''}
        </span>
      </div>
    );
  }
);

interface HubCanvasOrderRowProps {
  item: HubCanvasItem;
  isSelected: boolean;
  accentBlue: string;
  cardBorderColor: string;
  textPrimary: string;
  textSecondary: string;
  textAccentHeader: string;
  onSelect: (item: HubCanvasItem) => void;
  onDoubleClickPost: (item: HubCanvasItem) => void;
}

const HubCanvasOrderRow: React.FC<HubCanvasOrderRowProps> = React.memo(
  ({
    item,
    isSelected,
    accentBlue,
    cardBorderColor,
    textPrimary,
    textSecondary,
    textAccentHeader,
    onSelect,
    onDoubleClickPost,
  }) => (
    <div
      onClick={() => onSelect(item)}
      onDoubleClick={() => onDoubleClickPost(item)}
      title="Double-click to post canvas order"
      className="px-2 py-1 flex items-center gap-2 cursor-pointer border-b last:border-b-0"
      style={{
        backgroundColor: isSelected ? accentBlue : 'transparent',
        borderColor: cardBorderColor,
        color: isSelected ? '#FFFFFF' : textPrimary,
      }}
    >
      <HubCanvasThumb src={item.PreviewUrl} alt={item.PhotoName} />
      <div className="flex-1 min-w-0 leading-tight">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11.5px] font-bold truncate">
            Cabin {item.Cabin || '?'} • {item.CanvasSize}
          </span>
          <span
            className="text-[10.5px] font-bold shrink-0"
            style={{
              color: isSelected ? '#FFFFFF' : textAccentHeader,
            }}
          >
            [{item.Seller}]
          </span>
        </div>
        <div
          className="text-[10.5px] truncate mt-0.5"
          style={{
            color: isSelected ? '#E1EEFF' : textSecondary,
          }}
        >
          {item.PhotoName}
        </div>
      </div>
    </div>
  )
);

interface NativeInitResponse {
  config: AppConfig;
  nextCanvasNumber: number;
  hubCanvasOrders: HubCanvasItem[];
  lastOrderText: string;
  history: HistoryRecord[];
  canvasHistory?: CanvasHistoryRecord[];
}

interface NativeSaveConfigResponse {
  saved?: boolean;
  config?: AppConfig;
  nextCanvasNumber?: number;
  hubCanvasOrders?: HubCanvasItem[] | null;
  lastOrderText?: string | null;
}

interface NativeSearchResponse {
  files: FileItem[];
  cabin?: string;
  size?: string;
  isOrder?: boolean;
  orderId?: string;
  statusMessage?: string;
  cancelled?: boolean;
}

interface NativeSaveBorderedPhotoResponse {
  fileName: string;
  fullPath: string;
  previewUrl?: string;
}

interface NativePrintResponse {
  orderId: string;
  ticketPayload: string;
  ticketFileName: string;
  message: string;
  statusMessage: string;
  history: HistoryRecord[];
  lastOrderId?: number;
}

interface NativeCanvasResponse {
  canvasNumbers: string[];
  nextCanvasNumber: number;
  hubCanvasOrders?: HubCanvasItem[];
  canvasHistory?: CanvasHistoryRecord[];
  doneFilePath?: string;
  statusMessage: string;
}

interface NativeRepostCanvasResponse {
  canvasNumber: string;
  postedFileName: string;
  nextCanvasNumber: number;
  canvasHistory?: CanvasHistoryRecord[];
  message: string;
  statusMessage: string;
}

interface NativeResolvedCanvasPhotoResponse {
  FileName: string;
  FullPath: string;
  PreviewUrl?: string;
  ThumbUrl?: string;
}

interface NativeResolveBorderResponse {
  found: boolean;
  cancelled?: boolean;
  browsed?: boolean;
  path?: string;
  previewUrl?: string;
}

interface BorderQueueState {
  items: FileItem[];
  index: number;
  flattenedItems: FileItem[];
  borderUrl: string;
  borderPath?: string;
  layoutMode: BorderLayoutMode;
  customSlots?: CustomBorderSlot[];
  ticketPrintSize: string;
  prefix: string;
  printSize: string;
  orderType: string;
  cabinNum: string;
  qty: number;
  appendAuto4W: boolean;
  selectedMachine: MachineName;
  isCustomTemplate: boolean;
}

export default function App() {
  const [showSplash, setShowSplash] = useState(() => !isWebView2Host());
  const [config, setConfig] = useState<AppConfig>(() => loadConfig());
  const palette = useMemo(
    () => getThemePalette(config.IsDarkModePreference),
    [config.IsDarkModePreference]
  );

  // Virtual seeded photo catalog & processed orders (only used in standalone web preview; desktop uses native C# filesystem)
  const [photoCatalog, setPhotoCatalog] = useState<VirtualPhotoAsset[]>(() =>
    isWebView2Host() ? [] : getSeededPhotoCatalog(config.PrintedFolder, config.DownloadsFolder)
  );
  const processedOrders = useMemo(
    () => (isWebView2Host() ? [] : getSeededCabinOrders(config.PrintedFolder, config.OrdersFolder)),
    [config.PrintedFolder, config.OrdersFolder]
  );

  // Voyage History persisted by voyage code (desktop mode hydrates live voyage history from native host)
  const [historyByVoyage, setHistoryByVoyage] = useState<Record<string, HistoryRecord[]>>(() => {
    if (isWebView2Host()) return {};
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as Record<string, HistoryRecord[]>;
    } catch {
      // ignore
    }
    return { [config.CurrentVoyage]: getSeededHistoryRecords() };
  });

  // Posted Canvas History per Voyage — desktop mode hydrates live from <Voyage> Canvas History.xls
  const [canvasHistoryByVoyage, setCanvasHistoryByVoyage] = useState<
    Record<string, CanvasHistoryRecord[]>
  >(() => {
    if (isWebView2Host()) return {};
    try {
      const raw = localStorage.getItem(CANVAS_HISTORY_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as Record<string, CanvasHistoryRecord[]>;
    } catch {
      // ignore
    }
    return {};
  });

  // HubApp Canvas Orders — desktop mode reflects live folder contents (never stale localStorage)
  const [hubCanvasOrders, setHubCanvasOrders] = useState<HubCanvasItem[]>(() => {
    if (isWebView2Host()) return [];
    try {
      const raw = localStorage.getItem(HUB_CANVAS_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as HubCanvasItem[];
    } catch {
      // ignore
    }
    return getSeededHubCanvasOrders(config.HubAppCanvasFolder);
  });

  // Next Canvas Number — desktop mode always reflects live Printshop folder contents (never stale localStorage)
  const [nextCanvasNumber, setNextCanvasNumber] = useState<number>(() => {
    if (isWebView2Host()) return 1;
    try {
      const raw = localStorage.getItem(NEXT_CANVAS_STORAGE_KEY);
      const parsed = raw ? parseInt(raw, 10) : 1;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
    } catch {
      return 1;
    }
  });

  // Search & Photo Queue state
  const [searchText, setSearchText] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewLabel, setPreviewLabel] = useState<string>('');
  const [previewLoadFailed, setPreviewLoadFailed] = useState(false);

  useEffect(() => {
    setPreviewLoadFailed(false);
  }, [previewUrl]);
  const [progress, setProgress] = useState<{ visible: boolean; percent: number }>({
    visible: false,
    percent: 0,
  });
  const [isDragOver, setIsDragOver] = useState(false);
  const headerLogoRef = useRef<HTMLImageElement | null>(null);

  // Print Dispatch state
  const [machineStatus, setMachineStatus] = useState<'checking' | 'online' | 'offline'>('online');
  const [cabinNumber, setCabinNumber] = useState('');
  const [printQty, setPrintQty] = useState(1);
  const [auto4W, setAuto4W] = useState(false);
  const [printSize, setPrintSize] = useState(() =>
    config.MediaSizes.includes('4-Wallets (vert)')
      ? '4-Wallets (vert)'
      : config.MediaSizes[0] || '4-Wallets (vert)'
  );
  const [orderType, setOrderType] = useState('Manual Order');

  // USB & Canvas Studio state
  const [usbDrive, setUsbDrive] = useState(config.UsbDrive || 'D');
  const [canvasSize, setCanvasSize] = useState('16x20');
  const [seller, setSeller] = useState('');

  // Right Column Cards state
  const [lastOrderText, setLastOrderText] = useState('Latest Order: Cabin 7204');
  const [isFlashingOrder, setIsFlashingOrder] = useState(false);
  const [cabinOrders, setCabinOrders] = useState<CabinOrderInfo[]>([]);
  const [cabinOrdersTitle, setCabinOrdersTitle] = useState('CABIN ORDERS (0)');
  const [selectedCabinOrderId, setSelectedCabinOrderId] = useState<string | null>(null);
  const [selectedHubId, setSelectedHubId] = useState<string | null>(null);

  // Status bar
  const [statusMessage, setStatusMessage] = useState(
    'Ready — Try searching Cabin 7204, 8112, 9045, Order 2206840, or drag & drop photos.'
  );

  // Modals
  const [prompt, setPrompt] = useState<ModalPromptConfig | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [mediaSizesOpen, setMediaSizesOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [viewerOrder, setViewerOrder] = useState<CabinOrderInfo | null>(null);
  const [borderQueue, setBorderQueue] = useState<BorderQueueState | null>(null);
  const [bananaGameOpen, setBananaGameOpen] = useState(false);
  const [feedJaromeOpen, setFeedJaromeOpen] = useState(false);
  const [christmasCameoOpen, setChristmasCameoOpen] = useState(false);
  const [christmasCameoKey, setChristmasCameoKey] = useState(0);

  const filePickerRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchTimerRef = useRef<number | null>(null);
  const searchRequestIdRef = useRef<number>(0);
  const borderApplyBusyRef = useRef<boolean>(false);
  const printDispatchBusyRef = useRef<boolean>(false);
  const copyTransferBusyRef = useRef<boolean>(false);
  const canvasPostBusyRef = useRef<boolean>(false);
  const copyRafRef = useRef<number | null>(null);
  const progressHideTimerRef = useRef<number | null>(null);
  const orderFlashTimerRef = useRef<number | null>(null);
  const foldersRef = useRef({
    printed: config.PrintedFolder,
    downloads: config.DownloadsFolder,
  });
  foldersRef.current.printed = config.PrintedFolder;
  foldersRef.current.downloads = config.DownloadsFolder;
  const filesRef = useRef<FileItem[]>(files);
  filesRef.current = files;
  const hubCanvasOrdersRef = useRef<HubCanvasItem[]>(hubCanvasOrders);
  hubCanvasOrdersRef.current = hubCanvasOrders;
  const photoCatalogRef = useRef<VirtualPhotoAsset[]>(photoCatalog);
  photoCatalogRef.current = photoCatalog;
  const skipNextNativeSaveRef = useRef<boolean>(true);
  const nativeInitDoneRef = useRef<boolean>(false);

  const handleCabinInputChange = useCallback((rawValue: string) => {
    setCabinNumber(rawValue.replace(/\D+/g, ''));
  }, []);

  const handleCabinKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.length === 1 && !/^\d$/.test(e.key)) {
      e.preventDefault();
    }
  }, []);
  const isOnline = useOnlineStatus();
  const isNativeDesktop = isWebView2Host();

  // Keep browser tab / standalone PWA window title synced with active voyage
  useEffect(() => {
    document.title = `${APP_TITLE} — ${config.CurrentVoyage}`;
  }, [config.CurrentVoyage]);

  // Keep root document backdrop synced to active theme so desktop window edges never flash or show off-color seams
  useEffect(() => {
    document.documentElement.style.backgroundColor = palette.darkBackground;
    document.body.style.backgroundColor = palette.darkBackground;
  }, [palette.darkBackground]);

  // Ensure drag-over blue border highlight always clears if drag exits window or window loses focus
  useEffect(() => {
    const clearDrag = () => setIsDragOver(false);
    window.addEventListener('dragend', clearDrag);
    window.addEventListener('blur', clearDrag);
    return () => {
      window.removeEventListener('dragend', clearDrag);
      window.removeEventListener('blur', clearDrag);
    };
  }, []);

  // Hydrate real Windows lab state & subscribe to FileSystemWatcher push events in WebView2 desktop host
  useEffect(() => {
    if (!isNativeDesktop) return;
    let active = true;
    let readySent = false;

    const notifyReadyAfterPaint = () => {
      if (readySent) return;
      readySent = true;
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          sendAppReady();
        });
      });
    };

    const fallbackReadyTimer = window.setTimeout(notifyReadyAfterPaint, 1600);

    invokeNative<NativeInitResponse>('init')
      .then((data) => {
        if (!active || !data) return;
        skipNextNativeSaveRef.current = true;
        nativeInitDoneRef.current = true;
        if (data.config) {
          setConfig(data.config);
          if (data.config.UsbDrive) setUsbDrive(data.config.UsbDrive);
          if (data.config.MediaSizes?.length > 0) {
            setPrintSize(
              data.config.MediaSizes.includes('4-Wallets (vert)')
                ? '4-Wallets (vert)'
                : data.config.MediaSizes[0]
            );
          }
          setHistoryByVoyage((prev) => ({
            ...prev,
            [data.config.CurrentVoyage]: data.history ?? [],
          }));
          if (Array.isArray(data.canvasHistory)) {
            setCanvasHistoryByVoyage((prev) => ({
              ...prev,
              [data.config.CurrentVoyage]: data.canvasHistory ?? [],
            }));
          }
        }
        if (typeof data.nextCanvasNumber === 'number' && data.nextCanvasNumber > 0) {
          setNextCanvasNumber(data.nextCanvasNumber);
        }
        if (Array.isArray(data.hubCanvasOrders)) {
          setHubCanvasOrders(data.hubCanvasOrders);
        }
        if (typeof data.lastOrderText === 'string' && data.lastOrderText) {
          setLastOrderText(data.lastOrderText);
        }
        setStatusMessage('Ready — Connected to ActiveVoyage.txt & Lab HotFolders.');
        notifyReadyAfterPaint();
      })
      .catch(() => {
        nativeInitDoneRef.current = true;
        notifyReadyAfterPaint();
      });

    const unsub = onNativeEvent((eventName, payload) => {
      if (!active) return;
      const obj = (payload ?? {}) as Record<string, unknown>;
      if (eventName === 'configChanged' && obj.config) {
        skipNextNativeSaveRef.current = true;
        const incoming = obj.config as AppConfig;
        setConfig(incoming);
        if (incoming.UsbDrive) setUsbDrive(incoming.UsbDrive);
        if (Array.isArray(obj.history)) {
          setHistoryByVoyage((prev) => ({
            ...prev,
            [incoming.CurrentVoyage]: obj.history as HistoryRecord[],
          }));
        }
        if (Array.isArray(obj.canvasHistory)) {
          setCanvasHistoryByVoyage((prev) => ({
            ...prev,
            [incoming.CurrentVoyage]: obj.canvasHistory as CanvasHistoryRecord[],
          }));
        }
        if (typeof obj.nextCanvasNumber === 'number' && obj.nextCanvasNumber > 0) {
          const nextNum = obj.nextCanvasNumber;
          setNextCanvasNumber((prev) => (prev === nextNum ? prev : nextNum));
        }
        if (Array.isArray(obj.hubCanvasOrders)) {
          const nextHub = obj.hubCanvasOrders as HubCanvasItem[];
          setHubCanvasOrders((prev) => (areHubCanvasListsEqual(prev, nextHub) ? prev : nextHub));
        }
        if (typeof obj.lastOrderText === 'string' && obj.lastOrderText) {
          setLastOrderText(obj.lastOrderText);
        }
      } else if (eventName === 'downloadOrder' && typeof obj.folderName === 'string') {
        setLastOrderText(`Order Received: Cabin ${obj.folderName}`);
        setIsFlashingOrder(true);
        if (orderFlashTimerRef.current) window.clearTimeout(orderFlashTimerRef.current);
        orderFlashTimerRef.current = window.setTimeout(() => {
          setIsFlashingOrder(false);
          orderFlashTimerRef.current = null;
        }, 6000);
      } else if (eventName === 'hubCanvasUpdated' && Array.isArray(obj.items)) {
        const nextHub = obj.items as HubCanvasItem[];
        setHubCanvasOrders((prev) => (areHubCanvasListsEqual(prev, nextHub) ? prev : nextHub));
      } else if (
        eventName === 'nextCanvasUpdated' &&
        typeof obj.nextCanvasNumber === 'number'
      ) {
        const nextNum = obj.nextCanvasNumber;
        setNextCanvasNumber((prev) => (prev === nextNum ? prev : nextNum));
      } else if (eventName === 'progress') {
        const pct = typeof obj.percent === 'number' ? obj.percent : 0;
        const visible = Boolean(obj.visible);
        setProgress({ visible, percent: pct });
        if (typeof obj.statusMessage === 'string' && obj.statusMessage) {
          setStatusMessage(obj.statusMessage);
        }
      } else if (eventName === 'usbDriveDetected' && typeof obj.driveLetter === 'string') {
        const letter = obj.driveLetter
          .trim()
          .toUpperCase()
          .replace(/[^A-Z]/g, '')
          .slice(0, 1);
        if (letter) {
          const label = typeof obj.volumeLabel === 'string' ? obj.volumeLabel.trim() : '';
          setUsbDrive(letter);
          setConfig((prev) => {
            if (prev.UsbDrive === letter) return prev;
            skipNextNativeSaveRef.current = true;
            return { ...prev, UsbDrive: letter };
          });
          setStatusMessage(
            label
              ? `USB detected: ${letter}:\\ (${label}) — selected for USB transfer.`
              : `USB detected: ${letter}:\\ — selected for USB transfer.`
          );
        }
      } else if (eventName === 'filesDropped' && Array.isArray(obj.items)) {
        const dropped = obj.items as FileItem[];
        if (dropped.length === 0) return;
        const { merged, addedCount } = mergeFileItemsByFileName(
          filesRef.current,
          dropped,
          foldersRef.current.printed,
          foldersRef.current.downloads
        );
        filesRef.current = merged;
        setFiles(merged);
        if (merged.length > 0) {
          const last = merged[merged.length - 1];
          setSelectedFileId(last.id);
          setPreviewUrl(last.PreviewUrl || toNativePhotoUrl(last.FullPath));
          setPreviewLabel(last.FileName);
        }
        setStatusMessage(
          `Added ${addedCount} image(s) from Windows Explorer. Selected for print.`
        );
      }
    });

    return () => {
      active = false;
      window.clearTimeout(fallbackReadyTimer);
      unsub();
    };
  }, [isNativeDesktop]);

  // Debounced background folder metadata check on window focus (skips re-render when unchanged)
  useEffect(() => {
    if (!isNativeDesktop) return;
    let debounceTimer: number | null = null;
    let inFlight = false;

    const scheduleRefresh = () => {
      if (!nativeInitDoneRef.current) return;
      if (document.visibilityState === 'hidden') return;
      if (debounceTimer !== null) {
        window.clearTimeout(debounceTimer);
      }
      debounceTimer = window.setTimeout(() => {
        debounceTimer = null;
        if (inFlight || document.visibilityState === 'hidden') return;
        inFlight = true;
        invokeNative<{
          unchanged?: boolean;
          nextCanvasNumber?: number | null;
          hubCanvasOrders?: HubCanvasItem[] | null;
        }>('refreshCanvasState', {})
          .then((res) => {
            if (!res || res.unchanged) return;
            if (typeof res.nextCanvasNumber === 'number' && res.nextCanvasNumber > 0) {
              const nextNum = res.nextCanvasNumber;
              setNextCanvasNumber((prev) => (prev === nextNum ? prev : nextNum));
            }
            if (Array.isArray(res.hubCanvasOrders)) {
              const nextHub = res.hubCanvasOrders;
              setHubCanvasOrders((prev) =>
                areHubCanvasListsEqual(prev, nextHub) ? prev : nextHub
              );
            }
          })
          .catch(() => {})
          .finally(() => {
            inFlight = false;
          });
      }, 280);
    };

    window.addEventListener('focus', scheduleRefresh);
    document.addEventListener('visibilitychange', scheduleRefresh);
    return () => {
      if (debounceTimer !== null) window.clearTimeout(debounceTimer);
      window.removeEventListener('focus', scheduleRefresh);
      document.removeEventListener('visibilitychange', scheduleRefresh);
    };
  }, [isNativeDesktop]);

  // Clean up any active animation frames or timers on unmount
  useEffect(() => {
    return () => {
      if (copyRafRef.current) window.cancelAnimationFrame(copyRafRef.current);
      if (progressHideTimerRef.current) window.clearTimeout(progressHideTimerRef.current);
      if (searchTimerRef.current) window.clearTimeout(searchTimerRef.current);
      if (orderFlashTimerRef.current) window.clearTimeout(orderFlashTimerRef.current);
    };
  }, []);

  // Persist config, history, hub canvas, next canvas number
  useEffect(() => {
    saveConfig(config);
    if (isNativeDesktop && nativeInitDoneRef.current) {
      if (skipNextNativeSaveRef.current) {
        skipNextNativeSaveRef.current = false;
      } else {
        invokeNative<NativeSaveConfigResponse>('saveConfig', { config, syncAllPcs: false })
          .then((res) => {
            if (typeof res?.nextCanvasNumber === 'number' && res.nextCanvasNumber > 0) {
              setNextCanvasNumber(res.nextCanvasNumber);
            }
            if (Array.isArray(res?.hubCanvasOrders)) {
              setHubCanvasOrders(res.hubCanvasOrders);
            }
            if (typeof res?.lastOrderText === 'string' && res.lastOrderText) {
              setLastOrderText(res.lastOrderText);
            }
          })
          .catch(() => {});
      }
    }
  }, [config, isNativeDesktop]);

  useEffect(() => {
    if (isNativeDesktop) return;
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(historyByVoyage));
    } catch {
      // ignore
    }
  }, [historyByVoyage, isNativeDesktop]);

  useEffect(() => {
    if (isNativeDesktop) return;
    try {
      localStorage.setItem(
        CANVAS_HISTORY_STORAGE_KEY,
        JSON.stringify(canvasHistoryByVoyage)
      );
    } catch {
      // ignore
    }
  }, [canvasHistoryByVoyage, isNativeDesktop]);

  useEffect(() => {
    if (isNativeDesktop) return;
    try {
      localStorage.setItem(HUB_CANVAS_STORAGE_KEY, JSON.stringify(hubCanvasOrders));
    } catch {
      // ignore
    }
  }, [hubCanvasOrders, isNativeDesktop]);

  useEffect(() => {
    if (isNativeDesktop) return;
    try {
      localStorage.setItem(NEXT_CANVAS_STORAGE_KEY, String(nextCanvasNumber));
    } catch {
      // ignore
    }
  }, [nextCanvasNumber, isNativeDesktop]);

  // Machine health check animation when machine changes
  useEffect(() => {
    setMachineStatus('checking');
    if (isNativeDesktop) {
      let active = true;
      invokeNative<{ online: boolean }>('checkMachine', {
        machine: config.SelectedMachine,
      })
        .then((res) => {
          if (active) setMachineStatus(res?.online ? 'online' : 'offline');
        })
        .catch(() => {
          if (active) setMachineStatus('offline');
        });
      return () => {
        active = false;
      };
    }

    const machinePath =
      config.SelectedMachine === 'Machine A'
        ? config.MachineA
        : config.SelectedMachine === 'Machine B'
        ? config.MachineB
        : config.SelectedMachine === 'Machine D'
        ? config.MachineD
        : config.MachineC;

    const timer = window.setTimeout(() => {
      setMachineStatus(machinePath.trim() ? 'online' : 'offline');
    }, 220);

    return () => window.clearTimeout(timer);
  }, [
    isNativeDesktop,
    config.SelectedMachine,
    config.MachineA,
    config.MachineB,
    config.MachineC,
    config.MachineD,
  ]);

  // Combined print size options (MediaSizes + CustomTemplates)
  const allPrintSizeOptions = useMemo(() => {
    const list: string[] = [];
    const seen = new Set<string>();
    const baseSizes =
      Array.isArray(config.MediaSizes) && config.MediaSizes.length > 0
        ? config.MediaSizes
        : DEFAULT_MEDIA_SIZES;
    for (const s of baseSizes) {
      const lower = s.toLowerCase();
      if (lower === '8x10 (canvas copy)') continue;
      if (!seen.has(lower)) {
        seen.add(lower);
        list.push(s);
      }
    }
    for (const t of Array.isArray(config.CustomTemplates) ? config.CustomTemplates : []) {
      const lower = t.Name.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        list.push(t.Name);
      }
    }
    return list;
  }, [config.MediaSizes, config.CustomTemplates]);

  const currentVoyageRecords = historyByVoyage[config.CurrentVoyage] ?? [];
  const currentVoyageCanvasRecords = canvasHistoryByVoyage[config.CurrentVoyage] ?? [];

  const checkedFiles = useMemo(() => files.filter((f) => f.Checked), [files]);

  const showAlert = useCallback(
    (
      title: string,
      message: string,
      variant: 'info' | 'success' | 'warning' | 'error' = 'info',
      extra?: { ticketPreview?: string; ticketFileName?: string }
    ) => {
      setPrompt({
        title,
        message,
        variant,
        ticketPreview: extra?.ticketPreview,
        ticketFileName: extra?.ticketFileName,
      });
    },
    []
  );

  const showConfirm = useCallback(
    (
      title: string,
      message: string,
      onConfirm: (checked?: boolean) => void,
      onCancel?: () => void,
      options?: {
        confirmLabel?: string;
        cancelLabel?: string;
        checkboxOption?: ModalPromptConfig['checkboxOption'];
      }
    ) => {
      setPrompt({
        title,
        message,
        variant: 'confirm',
        confirmLabel: options?.confirmLabel,
        cancelLabel: options?.cancelLabel,
        checkboxOption: options?.checkboxOption,
        onConfirm,
        onCancel,
      });
    },
    []
  );

  const resolvePreviewUrlForPath = useCallback(
    (fullPath: string, cabinHint?: string): string | undefined => {
      const lowerFull = fullPath.toLowerCase();
      const fileName = getFileNameFromPath(fullPath).toLowerCase();
      const queueMatch = filesRef.current.find(
        (f) =>
          f.FullPath.toLowerCase() === lowerFull ||
          f.FileName.toLowerCase() === fileName
      );
      if (queueMatch?.PreviewUrl) return queueMatch.PreviewUrl;

      const hubMatch = hubCanvasOrdersRef.current.find(
        (h) =>
          h.FullPath.toLowerCase() === lowerFull ||
          h.FileName.toLowerCase() === fileName
      );
      if (hubMatch?.PreviewUrl) return hubMatch.PreviewUrl;

      if (isNativeDesktop) {
        return toNativePhotoUrl(fullPath, cabinHint);
      }

      const catalogMatch = photoCatalogRef.current.find(
        (p) =>
          p.fullPath.toLowerCase() === lowerFull ||
          p.fileName.toLowerCase() === fileName
      );
      return catalogMatch?.previewUrl;
    },
    [isNativeDesktop]
  );

  const handleSelectFileRow = useCallback((item: FileItem) => {
    setSelectedFileId(item.id);
    setPreviewUrl(item.PreviewUrl || null);
    setPreviewLabel(item.FileName);
  }, []);

  const handleToggleFileChecked = useCallback((id: string, checked: boolean) => {
    setFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, Checked: checked } : f))
    );
  }, []);

  const handleSelectCabinOrderRow = useCallback((order: CabinOrderInfo) => {
    setSelectedCabinOrderId(order.OrderId);
    setStatusMessage(
      `Selected Order ${order.OrderId} (${order.FilePaths.length} photos) - Double-click to view & select photos.`
    );
  }, []);

  const handleOpenCabinOrderViewer = useCallback((order: CabinOrderInfo) => {
    setViewerOrder(order);
  }, []);

  const handleSelectHubCanvasRow = useCallback((item: HubCanvasItem) => {
    setSelectedHubId(item.id);
    setPreviewLoadFailed(false);
    setPreviewUrl(item.PreviewUrl || null);
    setPreviewLabel(item.FileName);
    setStatusMessage(
      `HubApp Canvas: Cabin ${item.Cabin} • ${item.CanvasSize} • ${item.PhotoName} (${item.Seller}) - Double-click to post.`
    );
  }, []);

  const allocateOrderId = useCallback((): string => {
    let nextId = Math.max(6000000, config.LastOrderId) + 1;
    if (nextId > 9999999) nextId = 6000001;
    setConfig((prev) => ({ ...prev, LastOrderId: nextId }));
    return String(nextId).padStart(7, '0');
  }, [config.LastOrderId]);

  const logHistoryRecord = useCallback(
    (record: HistoryRecord) => {
      setHistoryByVoyage((prev) => {
        const list = prev[config.CurrentVoyage] ?? [];
        return {
          ...prev,
          [config.CurrentVoyage]: [...list, record],
        };
      });
    },
    [config.CurrentVoyage]
  );

  const triggerOrderMonitorFlash = useCallback((folderName: string) => {
    setLastOrderText(`Order Received: Cabin ${folderName}`);
    setIsFlashingOrder(true);
    if (orderFlashTimerRef.current) window.clearTimeout(orderFlashTimerRef.current);
    orderFlashTimerRef.current = window.setTimeout(() => {
      setIsFlashingOrder(false);
      orderFlashTimerRef.current = null;
    }, 6000);
  }, []);

  // Shared pre-task reset so prior search photos, cabin, seller, or cabin orders never bleed into a new task
  const resetActiveTaskWorkspace = useCallback(() => {
    setFiles([]);
    setSelectedFileId(null);
    setPreviewUrl(null);
    setPreviewLabel('');
    setCabinNumber('');
    setSeller('');
    setCabinOrders([]);
    setCabinOrdersTitle('CABIN ORDERS (0)');
    setSelectedCabinOrderId(null);
    setPrintQty(1);
  }, []);

  // Pre-built O(1) lookup indexes for web preview (skipped in native desktop mode where C# handles all searches)
  const searchIndexes = useMemo(() => {
    const byCabin = new Map<string, VirtualPhotoAsset[]>();
    const byFileBase = new Map<string, VirtualPhotoAsset[]>();
    const byFileName = new Map<string, VirtualPhotoAsset[]>();
    const processedOrderById = new Map<string, CabinOrderInfo>();
    const historyOrderById = new Map<string, HistoryRecord>();

    if (isNativeDesktop) {
      return {
        byCabin,
        byFileBase,
        byFileName,
        processedOrderById,
        historyOrderById,
      };
    }

    for (const p of photoCatalog) {
      const cabinKey = p.cabin.toLowerCase();
      const cabinBucket = byCabin.get(cabinKey);
      if (cabinBucket) cabinBucket.push(p);
      else byCabin.set(cabinKey, [p]);

      const fullKey = p.fileName.toLowerCase();
      const fullBucket = byFileName.get(fullKey);
      if (fullBucket) fullBucket.push(p);
      else byFileName.set(fullKey, [p]);

      const baseKey = p.fileName.replace(/\.[^.]+$/, '').toLowerCase();
      const baseBucket = byFileBase.get(baseKey);
      if (baseBucket) baseBucket.push(p);
      else byFileBase.set(baseKey, [p]);
    }

    for (const o of processedOrders) {
      processedOrderById.set(o.OrderId.toLowerCase(), o);
    }

    for (const r of currentVoyageRecords) {
      historyOrderById.set(r.OrderId.toLowerCase(), r);
    }

    return {
      byCabin,
      byFileBase,
      byFileName,
      processedOrderById,
      historyOrderById,
    };
  }, [isNativeDesktop, photoCatalog, processedOrders, currentVoyageRecords]);

  // ========================================================================
  // SEARCH ENGINE (Cabin, Order ID, or Photo Filename — Instant Indexed)
  // ========================================================================
  const runSearch = useCallback(
    (rawQuery: string, options?: { preserveCabin?: string }) => {
      const query = rawQuery.trim();

      // Hidden arcade trigger: searching "banana" opens Banana Broadside overlay with zero side effects
      if (query.toLowerCase() === 'banana') {
        searchInputRef.current?.blur();
        setBananaGameOpen(true);
        return;
      }

      // Hidden arcade trigger: searching "jarome daniels" skips file search and opens Feed Jarome
      if (isFeedJaromeTrigger(query)) {
        searchInputRef.current?.blur();
        setFeedJaromeOpen(true);
        return;
      }

      // Hidden holiday trigger: searching "christmas" launches the 15s Sneaky Santa Jarome cameo
      if (isChristmasCameoTrigger(query)) {
        searchInputRef.current?.blur();
        setChristmasCameoKey((k) => k + 1);
        setChristmasCameoOpen(true);
        return;
      }

      if (searchTimerRef.current) {
        window.clearTimeout(searchTimerRef.current);
      }
      if (progressHideTimerRef.current) {
        window.clearTimeout(progressHideTimerRef.current);
      }

      resetActiveTaskWorkspace();
      if (options?.preserveCabin) {
        setCabinNumber(options.preserveCabin);
      }

      if (!query) {
        setIsSearching(false);
        setProgress({ visible: false, percent: 0 });
        setStatusMessage('Ready');
        return;
      }

      if (query.length <= 3) {
        setIsSearching(false);
        setProgress({ visible: false, percent: 0 });
        setStatusMessage('Ready - Found 0 matching files.');
        return;
      }

      const requestId = ++searchRequestIdRef.current;

      if (isNativeDesktop) {
        setIsSearching(true);
        setProgress({ visible: true, percent: 25 });
        setStatusMessage(`Searching for "${query}"...`);
        invokeNative<NativeSearchResponse>('search', { query }, 30000)
          .then((res) => {
            if (requestId !== searchRequestIdRef.current || res?.cancelled) return;
            const rawMatched = (res?.files ?? []).map((f) => ({
              ...f,
              PreviewUrl: f.PreviewUrl || toNativePhotoUrl(f.FullPath),
            }));
            const matched = deduplicateFileItemsByFileName(
              rawMatched,
              foldersRef.current.printed,
              foldersRef.current.downloads,
              true
            );
            setFiles(matched);
            if (res?.cabin) setCabinNumber(res.cabin.replace(/\D+/g, '') || res.cabin);
            else if (options?.preserveCabin)
              setCabinNumber(options.preserveCabin.replace(/\D+/g, '') || options.preserveCabin);
            if (res?.size) setPrintSize(res.size);
            if (res?.isOrder) setPrintQty(1);
            if (matched.length > 0) {
              setSelectedFileId(matched[0].id);
              setPreviewUrl(matched[0].PreviewUrl || null);
              setPreviewLabel(matched[0].FileName);
            }
            setStatusMessage(
              res?.statusMessage || `Ready - Found ${matched.length} matching files.`
            );
          })
          .catch((err: Error) => {
            if (requestId !== searchRequestIdRef.current) return;
            setStatusMessage(`Search error: ${err.message}`);
          })
          .finally(() => {
            if (requestId !== searchRequestIdRef.current) return;
            setIsSearching(false);
            setProgress({ visible: true, percent: 100 });
            progressHideTimerRef.current = window.setTimeout(() => {
              setProgress({ visible: false, percent: 0 });
            }, 180);
          });
        return;
      }

      const queryWithoutExt = query.replace(/\.(txt|jpe?g)$/i, '').trim();
      let matchedItems: FileItem[] = [];
      let foundCabin = '';
      let isOrderSearch = false;
      let matchedOrderId = queryWithoutExt;

      // 1. Cabin Search (4-5 chars) — unchanged logic, O(1) indexed
      if (
        CABIN_SEARCH_REGEX.test(query) ||
        (query.length >= 4 && query.length <= 5 && !query.includes(' ') && !query.includes(','))
      ) {
        foundCabin = query;
        const hits = searchIndexes.byCabin.get(query.toLowerCase()) ?? [];
        matchedItems = hits.map(toFileItem);
      }
      // 2. Order ID Search (7-8 digits) — unchanged logic, O(1) indexed
      else if (ORDER_SEARCH_REGEX.test(queryWithoutExt)) {
        isOrderSearch = true;
        const orderKey = queryWithoutExt.toLowerCase();
        const procOrder = searchIndexes.processedOrderById.get(orderKey);
        const histRec = searchIndexes.historyOrderById.get(orderKey);

        if (procOrder) {
          matchedOrderId = procOrder.OrderId;
          foundCabin = procOrder.Cabin;
          matchedItems = procOrder.FilePaths.map((fp) => {
            const name = getFileNameFromPath(fp);
            return {
              id: `${fp}_${Math.random().toString(36).slice(2, 7)}`,
              FileName: name,
              FullPath: fp,
              Checked: true,
              Cabin: procOrder.Cabin,
              PreviewUrl: resolvePreviewUrlForPath(fp),
            };
          });
        } else if (histRec) {
          matchedOrderId = histRec.OrderId;
          foundCabin = histRec.Cabin;
          const fileNames = histRec.FilesRaw.split(' | ')
            .map((s) => s.trim())
            .filter(Boolean);
          matchedItems = fileNames.map((fn) => {
            const fullPath = `${config.PrintedFolder}\\${fn}`;
            return {
              id: `${fullPath}_${Math.random().toString(36).slice(2, 7)}`,
              FileName: fn,
              FullPath: fullPath,
              Checked: true,
              Cabin: histRec.Cabin,
              PreviewUrl: resolvePreviewUrlForPath(fullPath),
            };
          });
        }

        // Read-only duplicate order check in memory: if another order has the exact same photo set
        // with a lower Order ID number (e.g. 1111113 vs 1111114), display the lower Order ID.
        if (matchedItems.length > 0) {
          const targetSig = buildOrderPhotoSetSignature(matchedItems.map((m) => m.FullPath));
          if (targetSig) {
            for (const cand of searchIndexes.processedOrderById.values()) {
              if (compareOrderIdsAsc(cand.OrderId, matchedOrderId) >= 0) continue;
              if (buildOrderPhotoSetSignature(cand.FilePaths) === targetSig) {
                matchedOrderId = cand.OrderId;
              }
            }
            for (const cand of searchIndexes.historyOrderById.values()) {
              if (compareOrderIdsAsc(cand.OrderId, matchedOrderId) >= 0) continue;
              const candFiles = cand.FilesRaw.split(' | ')
                .map((s) => s.trim())
                .filter(Boolean);
              if (buildOrderPhotoSetSignature(candFiles) === targetSig) {
                matchedOrderId = cand.OrderId;
              }
            }
          }
        }
      }
      // 3. Strict Exact Photo Filename Search (PrintedFolder + subfolders only, ignores extension)
      else {
        const printedRootNorm = config.PrintedFolder.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
        const isInPrintedFolder = (fullPath: string) => {
          if (!printedRootNorm) return false;
          const pNorm = fullPath.replace(/\\/g, '/').toLowerCase();
          return pNorm === printedRootNorm || pNorm.startsWith(`${printedRootNorm}/`);
        };

        const exactKeys = new Set<string>();
        for (const rawPart of query.split(/[,\s\t\r\n]+/)) {
          let cleaned = rawPart.trim().replace(/^"+|"+$/g, '');
          if (!cleaned) continue;
          const lastSlash = Math.max(cleaned.lastIndexOf('\\'), cleaned.lastIndexOf('/'));
          if (lastSlash >= 0 && lastSlash < cleaned.length - 1) {
            cleaned = cleaned.slice(lastSlash + 1).trim();
          }
          if (!cleaned) continue;
          const withoutImgExt = cleaned
            .replace(/\.(jpe?g|png|bmp|gif|tiff?|webp)$/i, '')
            .trim();
          if (withoutImgExt) exactKeys.add(withoutImgExt.toLowerCase());
          exactKeys.add(cleaned.toLowerCase());
        }

        const seenPaths = new Set<string>();
        const collected: VirtualPhotoAsset[] = [];

        for (const key of exactKeys) {
          const byBase = searchIndexes.byFileBase.get(key);
          if (byBase) {
            for (const p of byBase) {
              if (isInPrintedFolder(p.fullPath) && !seenPaths.has(p.fullPath)) {
                seenPaths.add(p.fullPath);
                collected.push(p);
              }
            }
          }
          const byName = searchIndexes.byFileName.get(key);
          if (byName) {
            for (const p of byName) {
              if (isInPrintedFolder(p.fullPath) && !seenPaths.has(p.fullPath)) {
                seenPaths.add(p.fullPath);
                collected.push(p);
              }
            }
          }
        }

        matchedItems = collected.map(toFileItem);
      }

      matchedItems = deduplicateFileItemsByFileName(
        matchedItems,
        config.PrintedFolder,
        config.DownloadsFolder,
        true
      );
      setFiles(matchedItems);
      if (foundCabin) {
        setCabinNumber(foundCabin);
      } else if (options?.preserveCabin) {
        setCabinNumber(options.preserveCabin);
      }

      if (matchedItems.length > 0) {
        setSelectedFileId(matchedItems[0].id);
        setPreviewUrl(matchedItems[0].PreviewUrl || null);
        setPreviewLabel(matchedItems[0].FileName);
      }

      if (isOrderSearch) {
        setPrintQty(1);
        if (matchedItems.length > 0) {
          setStatusMessage(
            `Found Order ${matchedOrderId} with ${matchedItems.length} photo(s) (ready to print).`
          );
        } else {
          setStatusMessage(
            `Order ${matchedOrderId} not found in current cruise (${config.CurrentVoyage}) or photos not in ${config.PrintedFolder}.`
          );
        }
      } else {
        setStatusMessage(`Ready - Found ${matchedItems.length} matching files.`);
      }

      setIsSearching(false);
      setProgress({ visible: true, percent: 100 });
      progressHideTimerRef.current = window.setTimeout(() => {
        setProgress({ visible: false, percent: 0 });
      }, 180);
    },
    [
      isNativeDesktop,
      resetActiveTaskWorkspace,
      searchIndexes,
      photoCatalog,
      config.PrintedFolder,
      config.CurrentVoyage,
      resolvePreviewUrlForPath,
    ]
  );

  const handleClearAll = () => {
    searchRequestIdRef.current += 1;
    if (searchTimerRef.current) {
      window.clearTimeout(searchTimerRef.current);
    }
    if (copyRafRef.current) {
      window.cancelAnimationFrame(copyRafRef.current);
      copyRafRef.current = null;
    }
    if (progressHideTimerRef.current) {
      window.clearTimeout(progressHideTimerRef.current);
    }
    setIsSearching(false);
    setProgress({ visible: false, percent: 0 });
    setSearchText('');
    resetActiveTaskWorkspace();
    setStatusMessage('Cleared all search results, cabin numbers, seller, and order IDs.');
  };

  // ========================================================================
  // ADD REAL USER IMAGES (File Picker & Drag-and-Drop with Real-Time %)
  // ========================================================================
  const addUploadedFiles = useCallback(
    (fileList: FileList | File[]) => {
      const arr = Array.from(fileList).filter((f) => {
        if (f.name.toLowerCase().includes('copyright release')) return false;
        return IMAGE_EXT_REGEX.test(f.name) || f.type.startsWith('image/');
      });
      if (arr.length === 0) return;

      let loadedCount = 0;
      setProgress({ visible: true, percent: 1 });
      setStatusMessage(`Loading local photos... 1% (0/${arr.length})`);

      Promise.all(
        arr.map(
          (file) =>
            new Promise<FileItem>((resolve) => {
              const reader = new FileReader();
              reader.onload = () => {
                loadedCount += 1;
                const pct = Math.max(1, Math.min(100, Math.round((loadedCount / arr.length) * 100)));
                setProgress({ visible: true, percent: pct });
                setStatusMessage(
                  `Loading local photos... ${pct}% (${loadedCount}/${arr.length} — ${file.name})`
                );
                resolve({
                  id: `${file.name}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  FileName: file.name,
                  FullPath: `${config.PrintedFolder}\\${file.name}`,
                  Checked: true,
                  PreviewUrl: typeof reader.result === 'string' ? reader.result : undefined,
                });
              };
              reader.readAsDataURL(file);
            })
        )
      ).then((newItems) => {
        progressHideTimerRef.current = window.setTimeout(() => {
          setProgress({ visible: false, percent: 0 });
        }, 240);
        setFiles((prev) => {
          const { merged, addedCount } = mergeFileItemsByFileName(
            prev,
            newItems,
            config.PrintedFolder,
            config.DownloadsFolder
          );
          if (merged.length > 0) {
            const last = merged[merged.length - 1];
            setSelectedFileId(last.id);
            setPreviewUrl(last.PreviewUrl || null);
            setPreviewLabel(last.FileName);
          }
          setStatusMessage(
            `Added ${addedCount} image(s) from local source. Selected for print.`
          );
          return merged;
        });

        // Also register in photoCatalog so future searches/reprints can preview them
        setPhotoCatalog((prev) => {
          const existing = new Set(prev.map((p) => p.fileName.toLowerCase()));
          const additions: VirtualPhotoAsset[] = newItems
            .filter((n) => !existing.has(n.FileName.toLowerCase()) && n.PreviewUrl)
            .map((n) => ({
              fileName: n.FileName,
              fullPath: n.FullPath,
              cabin: cabinNumber || 'LOCAL',
              title: 'Imported Photo',
              scene: 'sunset',
              previewUrl: n.PreviewUrl!,
            }));
          return [...prev, ...additions];
        });
      });
    },
    [config.PrintedFolder, cabinNumber]
  );

  // ========================================================================
  // IMPORT CSV / CLIPBOARD LIST
  // ========================================================================
  const handleImportRawList = (rawText: string) => {
    if (isNativeDesktop) {
      invokeNative<FileItem[]>('importList', { rawText })
        .then((resolved) => {
          const items = deduplicateFileItemsByFileName(
            (resolved ?? []).map((f) => ({
              ...f,
              PreviewUrl: f.PreviewUrl || toNativePhotoUrl(f.FullPath),
            })),
            config.PrintedFolder,
            config.DownloadsFolder,
            true
          );
          setFiles(items);
          if (items.length > 0) {
            setSelectedFileId(items[0].id);
            setPreviewUrl(items[0].PreviewUrl || null);
            setPreviewLabel(items[0].FileName);
          } else {
            setPreviewUrl(null);
          }
          setStatusMessage(`Imported ${items.length} file(s) successfully.`);
          showAlert(
            'Import Complete',
            `Successfully resolved and imported ${items.length} file reference(s).`,
            'info'
          );
        })
        .catch((err: Error) => {
          showAlert('Import Error', err.message, 'error');
        });
      return;
    }

    const lines = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const targetNamesByLower = new Map<string, string>();
    for (const line of lines) {
      const parts = line.split(/[\t,]+/);
      for (const part of parts) {
        const clean = part.replace(/^["'\s]+|["'\s]+$/g, '');
        if (!clean) continue;
        const lower = clean.toLowerCase();
        if (lower === 'file name' || lower === 'filename' || lower === 'filepath') continue;
        if (lower.includes('copyright release')) continue;
        const fn = getFileNameFromPath(clean);
        const key = fn.toLowerCase();
        if (key && !targetNamesByLower.has(key)) {
          targetNamesByLower.set(key, fn);
        }
      }
    }

    const resolvedRaw: FileItem[] = [];
    const seenBases = new Set<string>();
    for (const target of targetNamesByLower.values()) {
      const targetBase = target.replace(/\.[^.]+$/, '').toLowerCase();
      if (targetBase && seenBases.has(targetBase)) continue;
      const catalogHits = photoCatalog.filter(
        (p) =>
          p.fileName.toLowerCase() === target.toLowerCase() ||
          p.fileName.replace(/\.[^.]+$/, '').toLowerCase() === targetBase
      );
      if (catalogHits.length > 0) {
        catalogHits.sort(
          (a, b) =>
            getPhotoSourcePriority(a.fullPath, config.PrintedFolder, config.DownloadsFolder) -
            getPhotoSourcePriority(b.fullPath, config.PrintedFolder, config.DownloadsFolder)
        );
        const best = catalogHits[0];
        resolvedRaw.push(toFileItem(best));
        seenBases.add(best.fileName.replace(/\.[^.]+$/, '').toLowerCase());
      } else {
        resolvedRaw.push({
          id: `imp_${target}_${Math.random().toString(36).slice(2, 6)}`,
          FileName: target,
          FullPath: `${config.PrintedFolder}\\${target}`,
          Checked: true,
        });
        if (targetBase) seenBases.add(targetBase);
      }
    }

    const resolved = deduplicateFileItemsByFileName(
      resolvedRaw,
      config.PrintedFolder,
      config.DownloadsFolder,
      true
    );
    setFiles(resolved);
    if (resolved.length > 0) {
      setSelectedFileId(resolved[0].id);
      setPreviewUrl(resolved[0].PreviewUrl || null);
      setPreviewLabel(resolved[0].FileName);
    } else {
      setPreviewUrl(null);
    }
    setStatusMessage(`Imported ${resolved.length} file(s) successfully.`);
    showAlert(
      'Import Complete',
      `Successfully resolved and imported ${resolved.length} file reference(s).`,
      'info'
    );
  };

  // ========================================================================
  // CHECK ORDER IDS FOR CABIN
  // ========================================================================
  const handleCheckOrderIds = () => {
    const targetCabin = searchText.trim() || cabinNumber.trim();
    if (!targetCabin) {
      showAlert(
        'Missing Cabin Number',
        'Please enter a cabin number in the search bar or cabin field to look up orders.',
        'info'
      );
      return;
    }

    if (searchTimerRef.current) {
      window.clearTimeout(searchTimerRef.current);
    }
    setIsSearching(false);
    setProgress({ visible: false, percent: 0 });
    resetActiveTaskWorkspace();

    if (isNativeDesktop) {
      setStatusMessage(`Checking orders for Cabin ${targetCabin}...`);
      setCabinOrdersTitle('SEARCHING ORDERS...');
      invokeNative<
        | CabinOrderInfo[]
        | {
            orders?: CabinOrderInfo[];
            elapsedSeconds?: number;
            indexedCount?: number;
            statusMessage?: string;
          }
      >('checkOrders', { cabin: targetCabin })
        .then((res) => {
          const rawList = Array.isArray(res) ? res : (res?.orders ?? []);
          const list = deduplicateOrdersKeepLowestId(rawList);
          const nativeStatus = !Array.isArray(res) ? res?.statusMessage : undefined;
          setCabinOrders(list);
          setCabinOrdersTitle(`CABIN ${targetCabin} ORDERS (${list.length})`);
          setSelectedCabinOrderId(list[0]?.OrderId ?? null);
          if (list.length > 0) {
            setCabinNumber(targetCabin);
            setStatusMessage(
              (list.length === rawList.length ? nativeStatus : undefined) ||
                `Found ${list.length} order(s) for Cabin ${targetCabin}. Double-click an order to view photos.`
            );
          } else {
            setStatusMessage(
              nativeStatus ||
                `No order tickets found for Cabin ${targetCabin} in current cruise (${config.CurrentVoyage}).`
            );
            showAlert(
              'No Orders Found',
              `No orders matching Cabin '${targetCabin}' (since ${config.CurrentVoyage} 12:00 PM start) were found in:\n${config.OrdersFolder}`,
              'info'
            );
          }
        })
        .catch((err: Error) => {
          setCabinOrdersTitle('CABIN ORDERS (0)');
          showAlert('Order Scan Error', err.message, 'error');
        });
      return;
    }

    const matched: CabinOrderInfo[] = [];
    const seenIds = new Set<string>();
    const historyOrderIds = new Set<string>(
      currentVoyageRecords.map((r) => (r.OrderId || '').trim().toLowerCase()).filter(Boolean)
    );

    for (const order of processedOrders) {
      if (
        order.Cabin.toLowerCase() === targetCabin.toLowerCase() &&
        !seenIds.has(order.OrderId)
      ) {
        seenIds.add(order.OrderId);
        matched.push({
          ...order,
          IsFromHistory: historyOrderIds.has((order.OrderId || '').trim().toLowerCase()),
        });
      }
    }

    for (const rec of currentVoyageRecords) {
      if (
        rec.Cabin.toLowerCase() === targetCabin.toLowerCase() &&
        !seenIds.has(rec.OrderId)
      ) {
        seenIds.add(rec.OrderId);
        const filePaths = rec.FilesRaw.split(' | ')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((fn) => `${config.PrintedFolder}\\${getFileNameFromPath(fn)}`);
        matched.push({
          OrderId: rec.OrderId,
          Cabin: rec.Cabin,
          PrintSize: rec.PrintSize,
          OrderType: rec.Category || 'Package',
          Qty: parseInt(rec.Quantity, 10) || 1,
          SourcePath: `${config.OrdersFolder}\\${config.CurrentVoyage} Print History.xls`,
          IsFromHistory: true,
          FilePaths: filePaths,
        });
      }
    }

    const deduped = deduplicateOrdersKeepLowestId(matched);
    setCabinOrders(deduped);
    setCabinOrdersTitle(`CABIN ${targetCabin} ORDERS (${deduped.length})`);
    setSelectedCabinOrderId(deduped[0]?.OrderId ?? null);

    if (deduped.length > 0) {
      setCabinNumber(targetCabin);
      setStatusMessage(
        `Found ${deduped.length} order(s) for Cabin ${targetCabin}. Double-click an order to view photos.`
      );
    } else {
      setStatusMessage(
        `No order tickets found for Cabin ${targetCabin} in current cruise (${config.CurrentVoyage}).`
      );
      showAlert(
        'No Orders Found',
        `No orders matching Cabin '${targetCabin}' (current cruise ${config.CurrentVoyage}) were found in:\n${config.OrdersFolder}`,
        'info'
      );
    }
  };

  const handleImportPhotosFromOrder = (
    order: CabinOrderInfo,
    selectedPaths: string[]
  ) => {
    const incoming: FileItem[] = selectedPaths.map((path) => ({
      id: `${path}_${Math.random().toString(36).slice(2, 7)}`,
      FileName: getFileNameFromPath(path),
      FullPath: path,
      Checked: true,
      Cabin: order.Cabin,
      PreviewUrl: resolvePreviewUrlForPath(path, order.Cabin),
    }));

    setFiles((prev) => {
      const { merged, addedCount } = mergeFileItemsByFileName(
        prev,
        incoming,
        config.PrintedFolder,
        config.DownloadsFolder
      );
      if (merged.length > 0) {
        const last = merged[merged.length - 1];
        setSelectedFileId(last.id);
        setPreviewUrl(last.PreviewUrl || null);
        setPreviewLabel(last.FileName);
      }
      setStatusMessage(
        `Imported ${addedCount} photo(s) from Order ${order.OrderId} for Cabin ${order.Cabin}.`
      );
      return merged;
    });

    if (order.Cabin) setCabinNumber(order.Cabin.replace(/\D+/g, '') || order.Cabin);
    setPrintQty(1);
    if (historyOpen) setHistoryOpen(false);
  };

  // ========================================================================
  // PRINT DISPATCH ENGINE (Standard + Border Adjustment Pipeline)
  // ========================================================================
  const finalizePrintDispatch = useCallback(
    (params: {
      itemsToPrint: FileItem[];
      printSize: string;
      ticketPrintSize: string;
      orderType: string;
      cabinNum: string;
      qty: number;
      appendAuto4W: boolean;
      isFlattenedBorder: boolean;
      isCustomTemplate: boolean;
      selectedMachine: MachineName;
    }) => {
      const {
        itemsToPrint,
        printSize: activePrintSize,
        ticketPrintSize,
        orderType: activeOrderType,
        cabinNum,
        qty,
        appendAuto4W,
        isFlattenedBorder,
        isCustomTemplate,
        selectedMachine,
      } = params;

      if (isNativeDesktop) {
        if (printDispatchBusyRef.current) return;
        printDispatchBusyRef.current = true;
        setStatusMessage(`Dispatching ${itemsToPrint.length} file(s) to ${selectedMachine}...`);
        invokeNative<NativePrintResponse>('print', {
          items: itemsToPrint.map((item) => ({
            FileName: item.FileName,
            FullPath: item.FullPath,
            FlattenedDataUrl:
              isFlattenedBorder && item.PreviewUrl?.startsWith('data:image/')
                ? item.PreviewUrl
                : null,
          })),
          printSize: activePrintSize,
          ticketPrintSize,
          orderType: activeOrderType,
          cabinNum,
          qty,
          appendAuto4W,
          isFlattenedBorder,
          isCustomTemplate,
          selectedMachine,
        })
          .then((res) => {
            if (Array.isArray(res?.history)) {
              setHistoryByVoyage((prev) => ({
                ...prev,
                [config.CurrentVoyage]: res.history,
              }));
            }
            if (typeof res?.lastOrderId === 'number' && res.lastOrderId !== config.LastOrderId) {
              skipNextNativeSaveRef.current = true;
              setConfig((prev) =>
                prev.LastOrderId === res.lastOrderId
                  ? prev
                  : { ...prev, LastOrderId: res.lastOrderId! }
              );
            }
            setStatusMessage(
              res?.statusMessage ||
                `Printed ${itemsToPrint.length} file(s) as Order #${res?.orderId} on ${selectedMachine}.`
            );
            showAlert(
              'Print Job Created',
              res?.message ||
                `${itemsToPrint.length} file(s) successfully dispatched to ${selectedMachine} (Order #${res?.orderId}).`,
              'success'
            );
          })
          .catch((err: Error) => {
            showAlert('Print Error', err.message, 'error');
          })
          .finally(() => {
            printDispatchBusyRef.current = false;
          });
        return;
      }

      const orderId = allocateOrderId();
      const ticketPayload = buildPrintTicket({
        config,
        orderFirstName: activeOrderType,
        cabinNum,
        printSize: isFlattenedBorder ? ticketPrintSize : activePrintSize,
        qty,
        items: itemsToPrint,
        appendAuto4W,
        isFlattenedBorder,
      });

      let auditSize = isCustomTemplate
        ? activePrintSize
        : isFlattenedBorder
        ? ticketPrintSize
        : activePrintSize;
      if (appendAuto4W) auditSize += ' + Auto 4W';

      logHistoryRecord({
        Timestamp: formatTimestamp(),
        OrderId: orderId,
        Cabin: cabinNum,
        Machine: selectedMachine,
        PrintSize: auditSize,
        Quantity: String(itemsToPrint.length * qty),
        Category: activeOrderType,
        FilesRaw: itemsToPrint.map((x) => x.FileName).join(' | '),
        TicketPayload: ticketPayload,
      });

      const hybridNote = config.HybridShip
        ? `\nHybridShip: Auto-copied ${itemsToPrint.length} photo(s) to ${config.ToPrintFolder}\\${cabinNum}`
        : '';

      setStatusMessage(
        `Printed ${itemsToPrint.length} file(s) as Order #${orderId} on ${selectedMachine}.`
      );
      showAlert(
        'Print Job Created',
        `${itemsToPrint.length} file(s) successfully dispatched to ${selectedMachine} (Order #${orderId}).${hybridNote}`,
        'success'
      );
    },
    [allocateOrderId, config, isNativeDesktop, logHistoryRecord, showAlert]
  );

  const handleExecutePrint = () => {
    if (checkedFiles.length === 0) {
      showAlert(
        'No Files Selected',
        'Please check at least one file in the list to print.',
        'warning'
      );
      return;
    }

    const cleanCabin = sanitizePathToken(cabinNumber);
    if (!cleanCabin) {
      showAlert(
        'Missing Cabin Number',
        'Enter a cabin number before printing.',
        'warning'
      );
      return;
    }

    const activeSize = printSize.trim() || '4-Wallets (vert)';
    const activeRule = getEffectiveRule(config, activeSize);
    const isWalletSize =
      activeSize.toLowerCase().includes('wallet') ||
      activeSize.toLowerCase().includes('4w') ||
      activeRule.IsMultiBlock;
    const appendAuto4W = auto4W && !isWalletSize;

    const customTpl = config.CustomTemplates.find(
      (t) => t.Name.toLowerCase() === activeSize.toLowerCase()
    );
    const isCustomTemplate = !!customTpl;
    const isMiniPortHole = activeSize.toLowerCase().includes('mini porthole');
    const isPortHole =
      activeSize.toLowerCase().includes('porthole') && !isMiniPortHole;

    const activeOrderType = orderType.trim() || 'Manual Order';
    const safeQty = Math.max(1, printQty);

    const proceedPrintDispatch = async () => {
      if (isCustomTemplate || isPortHole || isMiniPortHole) {
        const layoutMode: BorderLayoutMode = isCustomTemplate
          ? resolveTemplateLayoutMode(customTpl)
          : isMiniPortHole
          ? 'dual-auto'
          : 'single';
        const expectedPath = isCustomTemplate
          ? (customTpl?.Path || '').trim()
          : isMiniPortHole
          ? DEFAULT_MINI_PORTHOLE_PATH
          : DEFAULT_PORTHOLE_8IN_PATH;
        const prefix = isCustomTemplate
          ? 'CUSTOM_'
          : isMiniPortHole
          ? 'MINIPORTHOLE_'
          : 'PORTHOLE_';

        let borderUrl = '';
        let borderPath = expectedPath;

        if (isNativeDesktop) {
          try {
            const resolved = await invokeNative<NativeResolveBorderResponse>('resolveBorderFile', {
              expectedPath,
              borderLabel: activeSize,
              forceBrowse: false,
            });
            if (!resolved || !resolved.found || !resolved.previewUrl) {
              setStatusMessage('Print job cancelled — border PNG was not selected.');
              return;
            }
            borderUrl = resolved.previewUrl;
            borderPath = resolved.path || expectedPath;
          } catch (err) {
            showAlert(
              'Border Load Error',
              err instanceof Error ? err.message : 'Unable to locate the border PNG file.',
              'error'
            );
            return;
          }
        } else {
          borderUrl =
            (isCustomTemplate && customTpl?.ImageDataUrl) ||
            generateBuiltInBorderPng(layoutMode !== 'single');
        }

        const customSlots =
          isCustomTemplate && customTpl?.Slots && customTpl.Slots.length > 0
            ? customTpl.Slots
            : undefined;
        const ticketPaperSize = isCustomTemplate
          ? resolveTemplatePaperSize(customTpl)
          : '8x10';

        setBorderQueue({
          items: checkedFiles,
          index: 0,
          flattenedItems: [],
          borderUrl,
          borderPath,
          layoutMode,
          customSlots,
          ticketPrintSize: ticketPaperSize,
          prefix,
          printSize: activeSize,
          orderType: activeOrderType,
          cabinNum: cleanCabin,
          qty: safeQty,
          appendAuto4W,
          selectedMachine: config.SelectedMachine,
          isCustomTemplate,
        });
        return;
      }

      finalizePrintDispatch({
        itemsToPrint: checkedFiles,
        printSize: activeSize,
        ticketPrintSize: activeSize,
        orderType: activeOrderType,
        cabinNum: cleanCabin,
        qty: safeQty,
        appendAuto4W,
        isFlattenedBorder: false,
        isCustomTemplate: false,
        selectedMachine: config.SelectedMachine,
      });
    };

    // Duplicate Print Guard: warn operator only when the exact same photo count and exact same filenames
    // (for the same Cabin + Print Size) already exist in the current voyage's Print History
    const selectedFileNames = new Set(
      checkedFiles.map((f) => f.FileName.trim().toLowerCase()).filter(Boolean)
    );
    const duplicateMatch = [...currentVoyageRecords]
      .reverse()
      .find((rec) => {
        if (rec.Cabin.toLowerCase() !== cleanCabin.toLowerCase()) return false;
        const recBaseSize = rec.PrintSize.replace(' + Auto 4W', '').trim().toLowerCase();
        if (recBaseSize !== activeSize.toLowerCase()) return false;
        const recFileSet = new Set(
          rec.FilesRaw.split(' | ')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean)
        );
        if (recFileSet.size === 0 || recFileSet.size !== selectedFileNames.size) {
          return false;
        }
        for (const fn of selectedFileNames) {
          if (!recFileSet.has(fn)) return false;
        }
        return true;
      });

    if (duplicateMatch) {
      const matchedNames = duplicateMatch.FilesRaw.split(' | ')
        .map((s) => s.trim())
        .filter(Boolean);
      showConfirm(
        'Duplicate Print Warning',
        `An identical order was already printed in voyage ${config.CurrentVoyage}:\n\n` +
          `Prior Order: #${duplicateMatch.OrderId} (${duplicateMatch.Timestamp})\n` +
          `Cabin: ${duplicateMatch.Cabin} • Size: ${duplicateMatch.PrintSize} • ${duplicateMatch.Machine}\n` +
          `Photo(s) (${matchedNames.length}): ${matchedNames.join(', ')}\n\n` +
          `Do you still want to send this print job?`,
        () => {
          void proceedPrintDispatch();
        }
      );
      return;
    }

    void proceedPrintDispatch();
  };

  const handleBorderApply = async (flattenedDataUrl: string) => {
    if (!borderQueue || borderApplyBusyRef.current) return;
    borderApplyBusyRef.current = true;
    const queueSnapshot = borderQueue;
    const currentItem = queueSnapshot.items[queueSnapshot.index];
    const baseName = currentItem.FileName.replace(/\.[^.]+$/, '');
    const candidateName = `${queueSnapshot.prefix}${baseName}.jpg`;
    const destDir = config.BorderedPrintsFolder || 'Z:\\PixelsOrder\\Prints';

    try {
      let savedFullPath = `${destDir}\\${candidateName}`;
      let savedFileName = candidateName;
      let itemPreviewUrl: string | undefined = flattenedDataUrl;

      // On desktop, immediately persist each flattened JPEG to disk so multi-photo border jobs
      // never buffer multi-MB Base64 arrays in React state or overload WebView2 postMessage IPC.
      if (isNativeDesktop) {
        setStatusMessage(
          `Saving bordered photo ${queueSnapshot.index + 1}/${queueSnapshot.items.length}...`
        );
        const saved = await invokeNative<NativeSaveBorderedPhotoResponse>(
          'saveBorderedPhoto',
          {
            fileName: candidateName,
            dataUrl: flattenedDataUrl,
          },
          60000
        );
        if (saved?.fullPath) {
          savedFullPath = saved.fullPath;
          savedFileName = saved.fileName || candidateName;
          itemPreviewUrl = saved.previewUrl || `${toNativePhotoUrl(saved.fullPath)}&v=${Date.now()}`;
        }
      }

      const flattenedFile: FileItem = {
        id: `flat_${Date.now()}_${queueSnapshot.index}`,
        FileName: savedFileName,
        FullPath: savedFullPath,
        Checked: true,
        Cabin: queueSnapshot.cabinNum,
        PreviewUrl: itemPreviewUrl,
      };

      const nextFlattened = [...queueSnapshot.flattenedItems, flattenedFile];
      const nextIdx = queueSnapshot.index + 1;

      if (nextIdx < queueSnapshot.items.length) {
        setBorderQueue({
          ...queueSnapshot,
          index: nextIdx,
          flattenedItems: nextFlattened,
        });
      } else {
        setPreviewUrl(itemPreviewUrl || null);
        setPreviewLabel(savedFileName);
        setBorderQueue(null);
        finalizePrintDispatch({
          itemsToPrint: nextFlattened,
          printSize: queueSnapshot.printSize,
          ticketPrintSize: queueSnapshot.ticketPrintSize || '8x10',
          orderType: queueSnapshot.orderType,
          cabinNum: queueSnapshot.cabinNum,
          qty: queueSnapshot.qty,
          appendAuto4W: queueSnapshot.appendAuto4W,
          isFlattenedBorder: true,
          isCustomTemplate: queueSnapshot.isCustomTemplate,
          selectedMachine: queueSnapshot.selectedMachine,
        });
      }
    } catch (err) {
      showAlert(
        'Border Save Error',
        err instanceof Error ? err.message : 'Unable to save flattened bordered photo.',
        'error'
      );
    } finally {
      borderApplyBusyRef.current = false;
    }
  };

  // ========================================================================
  // USB & DOWNLOADS TRANSFER (REAL-TIME 1–100% LOADING BAR + STATUS COUNT)
  // ========================================================================
  const runCopyTransfer = (destinationDir: string, description: string, isDownload: boolean) => {
    if (checkedFiles.length === 0) {
      showAlert(
        'No Files Selected',
        'Please check at least one file to copy.',
        'warning'
      );
      return;
    }

    if (copyRafRef.current) {
      window.cancelAnimationFrame(copyRafRef.current);
      copyRafRef.current = null;
    }
    if (progressHideTimerRef.current) {
      window.clearTimeout(progressHideTimerRef.current);
    }

    const itemsSnapshot = [...checkedFiles];
    const totalFiles = itemsSnapshot.length;
    const targetCabinToken = cabinNumber.trim() ? sanitizePathToken(cabinNumber) : '';
    const durationMs = Math.min(1800, Math.max(680, totalFiles * 190));
    const startTime = performance.now();
    let lastPct = 0;

    setProgress({ visible: true, percent: 1 });
    setStatusMessage(
      `Copying to ${description}... 1% (1/${totalFiles} — ${itemsSnapshot[0].FileName})`
    );

    const stepFrame = (now: number) => {
      const elapsed = now - startTime;
      const ratio = Math.min(1, elapsed / durationMs);
      const pct = Math.max(1, Math.min(100, Math.round(ratio * 100)));

      if (pct !== lastPct) {
        lastPct = pct;
        const fileIndex = Math.min(
          totalFiles - 1,
          Math.floor((pct / 100) * totalFiles)
        );
        const currentFile = itemsSnapshot[fileIndex];
        setProgress({ visible: true, percent: pct });
        setStatusMessage(
          `Copying to ${description}... ${pct}% (${fileIndex + 1}/${totalFiles} — ${currentFile.FileName})`
        );
      }

      if (ratio < 1) {
        copyRafRef.current = window.requestAnimationFrame(stepFrame);
      } else {
        copyRafRef.current = null;
        setProgress({ visible: true, percent: 100 });
        const copyrightNote =
          description === 'USB Drive'
            ? ' (including Copyright Release.jpg)'
            : '';
        setStatusMessage(
          `Copied ${totalFiles}/${totalFiles} files (100%) to ${destinationDir}${copyrightNote}.`
        );
        if (isDownload && targetCabinToken) {
          triggerOrderMonitorFlash(targetCabinToken);
        }
        progressHideTimerRef.current = window.setTimeout(() => {
          setProgress({ visible: false, percent: 0 });
        }, 320);
      }
    };

    copyRafRef.current = window.requestAnimationFrame(stepFrame);
  };

  const handleCopyToUsb = () => {
    const drive = usbDrive.trim().replace(/[:\\]+$/, '');
    if (!drive) {
      showAlert(
        'Missing USB Drive',
        'Please enter a target USB drive letter.',
        'warning'
      );
      return;
    }
    if (isNativeDesktop) {
      if (copyTransferBusyRef.current) return;
      if (checkedFiles.length === 0) {
        showAlert('No Files Selected', 'Please check at least one file to copy.', 'warning');
        return;
      }
      copyTransferBusyRef.current = true;
      invokeNative<{ statusMessage: string }>('copyToUsb', {
        items: checkedFiles.map((f) => ({ FileName: f.FileName, FullPath: f.FullPath })),
        cabin: cabinNumber,
        usbDrive: drive,
      })
        .then((res) => {
          if (res?.statusMessage) setStatusMessage(res.statusMessage);
        })
        .catch((err: Error) => {
          setProgress({ visible: false, percent: 0 });
          showAlert('USB Copy Error', err.message, 'error');
        })
        .finally(() => {
          copyTransferBusyRef.current = false;
        });
      return;
    }
    const cleanCabin = sanitizePathToken(cabinNumber);
    const dest = cleanCabin ? `${drive}:\\${cleanCabin}` : `${drive}:\\`;
    runCopyTransfer(dest, 'USB Drive', false);
  };

  const handleCopyToDownloads = () => {
    if (isNativeDesktop) {
      if (copyTransferBusyRef.current) return;
      if (checkedFiles.length === 0) {
        showAlert('No Files Selected', 'Please check at least one file to copy.', 'warning');
        return;
      }
      copyTransferBusyRef.current = true;
      const cleanCabin = sanitizePathToken(cabinNumber);
      invokeNative<{ statusMessage: string }>('copyToDownloads', {
        items: checkedFiles.map((f) => ({ FileName: f.FileName, FullPath: f.FullPath })),
        cabin: cabinNumber,
      })
        .then((res) => {
          if (res?.statusMessage) setStatusMessage(res.statusMessage);
          if (cleanCabin) triggerOrderMonitorFlash(cleanCabin);
        })
        .catch((err: Error) => {
          setProgress({ visible: false, percent: 0 });
          showAlert('Downloads Copy Error', err.message, 'error');
        })
        .finally(() => {
          copyTransferBusyRef.current = false;
        });
      return;
    }
    const cleanCabin = sanitizePathToken(cabinNumber);
    const dest = cleanCabin
      ? `${config.DownloadsFolder}\\${cleanCabin}`
      : config.DownloadsFolder;
    runCopyTransfer(dest, 'Downloads Folder', true);
  };

  // ========================================================================
  // CANVAS ORDER STUDIO & HUBAPP CANVAS POSTING
  // ========================================================================
  const dispatchCanvas8x10Copies = (
    items: Pick<FileItem, 'FileName' | 'FullPath'>[],
    cabin: string,
    sellerCode: string,
    canvasNumbers: string[],
    appendAuto4W: boolean = false
  ) => {
    const sizeLabel = appendAuto4W ? '8x10 + 4W' : '8x10';
    const historyPrintSize = appendAuto4W ? '8x10 + Auto 4W' : '8x10';

    if (isNativeDesktop) {
      invokeNative<NativePrintResponse>('printCanvas8x10', {
        items,
        cabin,
        sellerCode,
        canvasNumbers,
        selectedMachine: config.SelectedMachine,
        appendAuto4W,
      })
        .then((res) => {
          if (Array.isArray(res?.history)) {
            setHistoryByVoyage((prev) => ({
              ...prev,
              [config.CurrentVoyage]: res.history,
            }));
          }
          if (typeof res?.lastOrderId === 'number') {
            skipNextNativeSaveRef.current = true;
            setConfig((prev) => ({ ...prev, LastOrderId: res.lastOrderId! }));
          }
          setStatusMessage(
            res?.statusMessage ||
              `Dispatched ${sizeLabel} canvas copies (Order #${res?.orderId}) to ${config.SelectedMachine}.`
          );
          showAlert(
            `${sizeLabel} Canvas Copy Dispatched`,
            res?.message ||
              `Dispatched ${items.length} ${sizeLabel} canvas copy print(s) as Order #${res?.orderId} to ${config.SelectedMachine}.`,
            'success'
          );
        })
        .catch((err: Error) => {
          showAlert('Canvas Print Error', err.message, 'error');
        });
      return;
    }

    const orderId = allocateOrderId();
    const canvasHeader = `Canvas NO ${canvasNumbers.join(', ')}`;
    const ticketPayload = buildPrintTicket({
      config,
      orderFirstName: canvasHeader,
      orderLastName: sellerCode,
      cabinNum: cabin,
      printSize: '8x10',
      qty: 1,
      items,
      appendAuto4W,
      isFlattenedBorder: true,
    });

    logHistoryRecord({
      Timestamp: formatTimestamp(),
      OrderId: orderId,
      Cabin: cabin,
      Machine: config.SelectedMachine,
      PrintSize: historyPrintSize,
      Quantity: String(items.length),
      Category: sellerCode,
      FilesRaw: items.map((x) => x.FileName).join(' | '),
      TicketPayload: ticketPayload,
    });

    setStatusMessage(
      `Dispatched ${sizeLabel} canvas copies (Order #${orderId}) to ${config.SelectedMachine}.`
    );
    showAlert(
      `${sizeLabel} Canvas Copy Dispatched`,
      `Dispatched ${items.length} ${sizeLabel} canvas copy print(s) as Order #${orderId} to ${config.SelectedMachine}.`,
      'success'
    );
  };

  const handlePostCanvasOrder = () => {
    if (checkedFiles.length === 0) {
      showAlert(
        'No Selection',
        'Please check at least one file for canvas printing.',
        'warning'
      );
      return;
    }

    const cleanCabin = sanitizePathToken(cabinNumber);
    if (!cleanCabin) {
      showAlert(
        'Missing Cabin',
        'Please enter a cabin number for canvas order.',
        'warning'
      );
      return;
    }

    const cleanSize = sanitizePathToken(canvasSize, '16x20');
    const cleanSeller = sanitizePathToken(seller, 'FREE');
    const itemsSnapshot = [...checkedFiles];

    if (isNativeDesktop) {
      if (canvasPostBusyRef.current) return;
      canvasPostBusyRef.current = true;
      setStatusMessage(`Posting ${itemsSnapshot.length} canvas order(s) to Printshop...`);
      invokeNative<NativeCanvasResponse>('postCanvas', {
        items: itemsSnapshot.map((f) => ({ FileName: f.FileName, FullPath: f.FullPath })),
        cabin: cleanCabin,
        size: cleanSize,
        seller: cleanSeller,
      })
        .then((res) => {
          const generatedNumbers = res?.canvasNumbers ?? [];
          if (typeof res?.nextCanvasNumber === 'number') {
            setNextCanvasNumber(res.nextCanvasNumber);
          }
          if (Array.isArray(res?.canvasHistory)) {
            setCanvasHistoryByVoyage((prev) => ({
              ...prev,
              [config.CurrentVoyage]: res.canvasHistory!,
            }));
          }
          setStatusMessage(
            res?.statusMessage ||
              `Posted ${itemsSnapshot.length} canvas order(s) to Printshop.`
          );
          showConfirm(
            'Canvas Order Created',
            `Successfully generated ${itemsSnapshot.length} Canvas Order(s) (#${generatedNumbers.join(
              ', #'
            )} • Cabin ${cleanCabin} • ${cleanSize} • ${cleanSeller}) in Printshop Folder.\n\nDo you want to print the picture(s) posted as an 8x10 print as well?`,
            (include4W) => {
              dispatchCanvas8x10Copies(
                itemsSnapshot,
                cleanCabin,
                cleanSeller,
                generatedNumbers,
                Boolean(include4W)
              );
            },
            undefined,
            {
              checkboxOption: {
                label: 'Include 4W (4-Wallets) with 8x10 print',
                description: 'Prints one 4-Wallets sheet alongside each 8x10 copy.',
                defaultChecked: true,
              },
            }
          );
        })
        .catch((err: Error) => {
          showAlert('Canvas Error', err.message, 'error');
        })
        .finally(() => {
          canvasPostBusyRef.current = false;
        });
      return;
    }

    const generatedNumbers: string[] = [];
    const newCanvasRecords: CanvasHistoryRecord[] = [];
    const postTimestamp = formatTimestamp();
    let currentNum = nextCanvasNumber;
    for (const item of itemsSnapshot) {
      const numPrefix = String(currentNum).padStart(3, '0');
      const photoBase = sanitizePathToken(item.FileName.replace(/\.[^.]+$/, ''), 'PHOTO');
      const extMatch = item.FileName.match(/\.[^.]+$/);
      const ext = extMatch ? extMatch[0] : '.jpg';
      generatedNumbers.push(numPrefix);
      newCanvasRecords.push({
        Timestamp: postTimestamp,
        CanvasNumber: numPrefix,
        Cabin: cleanCabin,
        Size: cleanSize,
        Seller: cleanSeller,
        PhotoName: item.FileName,
        PostedFileName: `${numPrefix}_${cleanCabin}_${cleanSize}_${photoBase}_${cleanSeller}${ext}`,
        SourceType: 'Manual',
        SourcePath: item.FullPath,
        ExistsInPrintshop: true,
      });
      currentNum++;
    }
    setNextCanvasNumber(currentNum);
    setCanvasHistoryByVoyage((prev) => ({
      ...prev,
      [config.CurrentVoyage]: [...(prev[config.CurrentVoyage] ?? []), ...newCanvasRecords],
    }));

    const postedCount = itemsSnapshot.length;
    setStatusMessage(
      `Posted ${postedCount} canvas order(s) (${generatedNumbers.join(', ')}) to Printshop (${config.PrintshopFolder}).`
    );

    showConfirm(
      'Canvas Order Created',
      `Successfully generated ${postedCount} Canvas Order(s) (#${generatedNumbers.join(
        ', #'
      )} • Cabin ${cleanCabin} • ${cleanSize} • ${cleanSeller}) in Printshop Folder.\n\nDo you want to print the picture(s) posted as an 8x10 print as well?`,
      (include4W) => {
        dispatchCanvas8x10Copies(
          itemsSnapshot,
          cleanCabin,
          cleanSeller,
          generatedNumbers,
          Boolean(include4W)
        );
      },
      undefined,
      {
        checkboxOption: {
          label: 'Include 4W (4-Wallets) with 8x10 print',
          description: 'Prints one 4-Wallets sheet alongside each 8x10 copy.',
          defaultChecked: true,
        },
      }
    );
  };

  const handlePostHubCanvasItem = (item: HubCanvasItem) => {
    const numPrefix = String(nextCanvasNumber).padStart(3, '0');
    const cleanCabin = sanitizePathToken(item.Cabin || cabinNumber);
    const cleanSize = sanitizePathToken(item.CanvasSize, '16x20');
    const cleanSeller = sanitizePathToken(item.Seller, 'APP');
    const cleanPhoto = sanitizePathToken(
      item.PhotoName,
      item.FileName.replace(/\.[^.]+$/, '')
    );

    if (cleanCabin) setCabinNumber(cleanCabin);
    setCanvasSize(cleanSize);
    setSeller(cleanSeller);

    showConfirm(
      'Post HubApp Canvas Order',
      `Do you want to post this HubApp Canvas Order?\n\nCanvas No.: ${numPrefix}\nCabin: ${cleanCabin}\nCanvas Size: ${cleanSize}\nPhoto File: ${cleanPhoto}\nSeller: ${cleanSeller}`,
      () => {
        if (!cleanCabin) {
          showAlert(
            'Missing Cabin',
            'Could not detect a Cabin number from the file name. Please enter a Cabin number first.',
            'warning'
          );
          return;
        }

        if (isNativeDesktop) {
          if (canvasPostBusyRef.current) return;
          canvasPostBusyRef.current = true;
          invokeNative<NativeCanvasResponse>('postHubCanvas', {
            fullPath: item.FullPath,
            fileName: item.FileName,
            cabin: cleanCabin,
            size: cleanSize,
            photoName: cleanPhoto,
            seller: cleanSeller,
          })
            .then((res) => {
              const postedNum = res?.canvasNumbers?.[0] || numPrefix;
              if (typeof res?.nextCanvasNumber === 'number') {
                setNextCanvasNumber(res.nextCanvasNumber);
              }
              if (Array.isArray(res?.hubCanvasOrders)) {
                setHubCanvasOrders(res.hubCanvasOrders);
              } else {
                setHubCanvasOrders((prev) => prev.filter((x) => x.id !== item.id));
              }
              if (Array.isArray(res?.canvasHistory)) {
                setCanvasHistoryByVoyage((prev) => ({
                  ...prev,
                  [config.CurrentVoyage]: res.canvasHistory!,
                }));
              }
              setStatusMessage(
                res?.statusMessage ||
                  `Posted Canvas No. ${postedNum} and moved original to Done.`
              );
              const donePath =
                res?.doneFilePath || `${config.HubAppCanvasFolder}\\Done\\${item.FileName}`;
              showConfirm(
                'Canvas Order Created',
                `Successfully posted Canvas No. ${postedNum} to Printshop and moved original to Done.\n\nDo you want to print the picture posted as an 8x10 print as well?`,
                (include4W) => {
                  dispatchCanvas8x10Copies(
                    [{ FileName: item.FileName, FullPath: donePath }],
                    cleanCabin,
                    cleanSeller,
                    [postedNum],
                    Boolean(include4W)
                  );
                },
                undefined,
                {
                  checkboxOption: {
                    label: 'Include 4W (4-Wallets) with 8x10 print',
                    description: 'Prints one 4-Wallets sheet alongside the 8x10 copy.',
                    defaultChecked: true,
                  },
                }
              );
            })
            .catch((err: Error) => {
              showAlert('HubApp Canvas Error', err.message, 'error');
            })
            .finally(() => {
              canvasPostBusyRef.current = false;
            });
          return;
        }

        const newFileName = `${numPrefix}_${cleanCabin}_${cleanSize}_${cleanPhoto}_${cleanSeller}.jpg`;
        const doneFilePath = `${config.HubAppCanvasFolder}\\Done\\${item.FileName}`;

        setHubCanvasOrders((prev) => prev.filter((x) => x.id !== item.id));
        setNextCanvasNumber((prev) => prev + 1);
        setCanvasHistoryByVoyage((prev) => ({
          ...prev,
          [config.CurrentVoyage]: [
            ...(prev[config.CurrentVoyage] ?? []),
            {
              Timestamp: formatTimestamp(),
              CanvasNumber: numPrefix,
              Cabin: cleanCabin,
              Size: cleanSize,
              Seller: cleanSeller,
              PhotoName: item.FileName,
              PostedFileName: newFileName,
              SourceType: 'HubApp',
              SourcePath: doneFilePath,
              ExistsInPrintshop: true,
            },
          ],
        }));
        setStatusMessage(
          `Posted Canvas No. ${numPrefix} (${newFileName}) and moved original to Done.`
        );

        showConfirm(
          'Canvas Order Created',
          `Successfully posted Canvas No. ${numPrefix} to Printshop and moved original to Done.\n\nDo you want to print the picture posted as an 8x10 print as well?`,
          (include4W) => {
            dispatchCanvas8x10Copies(
              [{ FileName: item.FileName, FullPath: doneFilePath }],
              cleanCabin,
              cleanSeller,
              [numPrefix],
              Boolean(include4W)
            );
          },
          undefined,
          {
            checkboxOption: {
              label: 'Include 4W (4-Wallets) with 8x10 print',
              description: 'Prints one 4-Wallets sheet alongside the 8x10 copy.',
              defaultChecked: true,
            },
          }
        );
      }
    );
  };

  // ========================================================================
  // ORDER HISTORY ACTIONS
  // ========================================================================
  const handleSaveVoyage = (newVoyage: string) => {
    const clean = sanitizePathToken(newVoyage, 'PO101126').toUpperCase();
    if (isNativeDesktop) {
      invokeNative<{
        config: AppConfig;
        history: HistoryRecord[];
        canvasHistory?: CanvasHistoryRecord[];
      }>('setVoyage', {
        voyage: clean,
      })
        .then((res) => {
          if (res?.config) {
            skipNextNativeSaveRef.current = true;
            setConfig(res.config);
          } else {
            setConfig((prev) => ({ ...prev, CurrentVoyage: clean }));
          }
          if (Array.isArray(res?.history)) {
            setHistoryByVoyage((prev) => ({ ...prev, [clean]: res.history }));
          }
          if (Array.isArray(res?.canvasHistory)) {
            setCanvasHistoryByVoyage((prev) => ({
              ...prev,
              [clean]: res.canvasHistory ?? [],
            }));
          }
          setStatusMessage(`Voyage set to ${clean}. Network synced successfully.`);
          showAlert(
            'Voyage Updated',
            `Voyage set to ${clean}. Network synced successfully.`,
            'info'
          );
        })
        .catch((err: Error) => {
          showAlert('Voyage Update Error', err.message, 'error');
        });
      return;
    }

    setConfig((prev) => ({ ...prev, CurrentVoyage: clean }));
    setStatusMessage(`Voyage set to ${clean}. Network synced successfully.`);
    showAlert(
      'Voyage Updated',
      `Voyage set to ${clean}. Network synced successfully.`,
      'info'
    );
  };

  const handleLoadHistoryPhotos = (rec: HistoryRecord) => {
    if (MACHINES.includes(rec.Machine as MachineName)) {
      setConfig((prev) => ({ ...prev, SelectedMachine: rec.Machine as MachineName }));
    }
    const fileNames = rec.FilesRaw.split(' | ')
      .map((s) => s.trim())
      .filter(Boolean);
    if (fileNames.length === 0) {
      showAlert(
        'Files Not Found',
        'Could not find the original file names for this order in the database.',
        'error'
      );
      return;
    }
    const queryStr = fileNames.join(',');
    setSearchText(queryStr);
    runSearch(queryStr, { preserveCabin: rec.Cabin });
  };

  const handleInstantReprint = (rec: HistoryRecord) => {
    if (isNativeDesktop) {
      invokeNative<NativePrintResponse>('instantReprint', { record: rec })
        .then((res) => {
          if (Array.isArray(res?.history)) {
            setHistoryByVoyage((prev) => ({
              ...prev,
              [config.CurrentVoyage]: res.history,
            }));
          }
          if (typeof res?.lastOrderId === 'number') {
            skipNextNativeSaveRef.current = true;
            setConfig((prev) => ({ ...prev, LastOrderId: res.lastOrderId! }));
          }
          setStatusMessage(
            res?.statusMessage ||
              `Instant reprint dispatched as Order #${res?.orderId} on ${rec.Machine}.`
          );
          showAlert(
            'Reprint Sent',
            res?.message || `Instant reprint successfully dispatched as Order ${res?.orderId}`,
            'success'
          );
        })
        .catch((err: Error) => {
          showAlert('Reprint Error', err.message, 'error');
        });
      return;
    }

    const targetFiles = rec.FilesRaw.split(' | ')
      .map((s) => s.trim())
      .filter(Boolean);
    if (targetFiles.length === 0) {
      showAlert(
        'Error',
        'Could not find file list for this order in the history file.',
        'error'
      );
      return;
    }

    const cleanSize = rec.PrintSize.replace(' + Auto 4W', '')
      .replace(' (Canvas Copy)', '')
      .replace(' (canvas copy)', '');
    const appendAuto4W = rec.PrintSize.includes('+ Auto 4W');
    const totalLoggedQty = parseInt(rec.Quantity, 10) || 1;
    const perPhotoQty = Math.max(1, Math.floor(totalLoggedQty / Math.max(1, targetFiles.length)));

    const items = targetFiles.map((fn) => ({
      FullPath: `${config.PrintedFolder}\\${getFileNameFromPath(fn)}`,
    }));

    const newOrderId = allocateOrderId();
    const ticketPayload = buildPrintTicket({
      config,
      orderFirstName: rec.Category || 'Package',
      orderLastName: 'REPRINT',
      cabinNum: rec.Cabin,
      printSize: cleanSize,
      qty: perPhotoQty,
      items,
      appendAuto4W,
      isFlattenedBorder: false,
    });

    logHistoryRecord({
      Timestamp: formatTimestamp(),
      OrderId: newOrderId,
      Cabin: rec.Cabin,
      Machine: rec.Machine,
      PrintSize: rec.PrintSize,
      Quantity: String(targetFiles.length * perPhotoQty),
      Category: 'REPRINT',
      FilesRaw: targetFiles.join(' | '),
      TicketPayload: ticketPayload,
    });

    setStatusMessage(`Instant reprint dispatched as Order #${newOrderId} on ${rec.Machine}.`);
    showAlert(
      'Reprint Sent',
      `Instant reprint successfully dispatched as Order ${newOrderId}`,
      'success'
    );
  };

  const handleViewHistoryOrderPhotos = (rec: HistoryRecord) => {
    const fileNames = rec.FilesRaw.split(' | ')
      .map((s) => s.trim())
      .filter(Boolean);

    if (fileNames.length === 0) {
      showAlert(
        'Files Not Found',
        'Could not find any photo filenames for this order in the history log.',
        'info'
      );
      return;
    }

    const filePaths = fileNames.map(
      (fn) => `${config.PrintedFolder}\\${getFileNameFromPath(fn)}`
    );

    setViewerOrder({
      OrderId: rec.OrderId,
      Cabin: rec.Cabin,
      PrintSize: rec.PrintSize,
      OrderType: rec.Category || 'Manual Order',
      Qty: parseInt(rec.Quantity, 10) || 1,
      SourcePath: `${config.OrdersFolder}\\${config.CurrentVoyage} Print History.xls`,
      FilePaths: filePaths,
    });
  };

  const handleClearVoyageHistory = () => {
    if (isNativeDesktop) {
      invokeNative('clearHistory', { voyage: config.CurrentVoyage }).catch(() => {});
    }
    setHistoryByVoyage((prev) => ({
      ...prev,
      [config.CurrentVoyage]: [],
    }));
    setStatusMessage(`Cleared order history for voyage ${config.CurrentVoyage}.`);
  };

  const handleLoadCanvasHistoryPhoto = (rec: CanvasHistoryRecord) => {
    if (rec.Cabin) setCabinNumber(rec.Cabin);
    if (rec.Size) setCanvasSize(rec.Size);
    if (rec.Seller) setSeller(rec.Seller);

    if (isNativeDesktop) {
      invokeNative<NativeResolvedCanvasPhotoResponse>('resolveCanvasPhoto', {
        sourcePath: rec.SourcePath,
        photoName: rec.PhotoName,
        postedFileName: rec.PostedFileName,
        cabin: rec.Cabin,
      })
        .then((resolved) => {
          const item: FileItem = {
            id: `canvas_hist_${Date.now()}_${resolved.FileName}`,
            FileName: resolved.FileName,
            FullPath: resolved.FullPath,
            Checked: true,
            Cabin: rec.Cabin,
            PreviewUrl: resolved.PreviewUrl || toNativePhotoUrl(resolved.FullPath, rec.Cabin),
          };
          setFiles([item]);
          setSelectedFileId(item.id);
          setPreviewUrl(item.PreviewUrl || null);
          setPreviewLabel(item.FileName);
          setStatusMessage(
            `Loaded Canvas #${rec.CanvasNumber} photo (${item.FileName}) into queue.`
          );
        })
        .catch((err: Error) => {
          showAlert('Photo Not Found', err.message, 'warning');
        });
      return;
    }

    const queryStr = rec.PhotoName || getFileNameFromPath(rec.SourcePath);
    if (!queryStr) {
      showAlert('Photo Not Found', 'No photo name was recorded for this canvas order.', 'warning');
      return;
    }
    setSearchText(queryStr);
    runSearch(queryStr, { preserveCabin: rec.Cabin });
  };

  const handleViewCanvasHistoryPhoto = (rec: CanvasHistoryRecord) => {
    if (isNativeDesktop) {
      invokeNative<NativeResolvedCanvasPhotoResponse>('resolveCanvasPhoto', {
        sourcePath: rec.SourcePath,
        photoName: rec.PhotoName,
        postedFileName: rec.PostedFileName,
        cabin: rec.Cabin,
      })
        .then((resolved) => {
          setViewerOrder({
            OrderId: `Canvas #${rec.CanvasNumber}`,
            Cabin: rec.Cabin,
            PrintSize: rec.Size,
            OrderType: `${rec.SourceType || 'Manual'} (${rec.Seller})`,
            Qty: 1,
            SourcePath: resolved.FullPath,
            FilePaths: [resolved.FullPath],
          });
        })
        .catch((err: Error) => {
          showAlert('Photo Not Found', err.message, 'warning');
        });
      return;
    }

    const fallbackPath =
      rec.SourcePath || `${config.PrintedFolder}\\${getFileNameFromPath(rec.PhotoName)}`;
    setViewerOrder({
      OrderId: `Canvas #${rec.CanvasNumber}`,
      Cabin: rec.Cabin,
      PrintSize: rec.Size,
      OrderType: `${rec.SourceType || 'Manual'} (${rec.Seller})`,
      Qty: 1,
      SourcePath: fallbackPath,
      FilePaths: [fallbackPath],
    });
  };

  const handleRepostCanvasHistory = (
    rec: CanvasHistoryRecord,
    useOriginalNumber: boolean
  ) => {
    if (isNativeDesktop) {
      if (canvasPostBusyRef.current) return;
      canvasPostBusyRef.current = true;
      setStatusMessage(
        `Re-posting Canvas #${rec.CanvasNumber} (${rec.PhotoName}) to Printshop...`
      );
      invokeNative<NativeRepostCanvasResponse>('repostCanvas', {
        record: rec,
        useOriginalNumber,
      })
        .then((res) => {
          if (typeof res?.nextCanvasNumber === 'number' && res.nextCanvasNumber > 0) {
            setNextCanvasNumber(res.nextCanvasNumber);
          }
          if (Array.isArray(res?.canvasHistory)) {
            setCanvasHistoryByVoyage((prev) => ({
              ...prev,
              [config.CurrentVoyage]: res.canvasHistory ?? [],
            }));
          }
          setStatusMessage(
            res?.statusMessage ||
              `Re-posted Canvas #${res?.canvasNumber || rec.CanvasNumber} to Printshop.`
          );
          showAlert(
            'Canvas Re-Posted',
            res?.message ||
              `Successfully re-posted Canvas #${res?.canvasNumber || rec.CanvasNumber} to Printshop.`,
            'success'
          );
        })
        .catch((err: Error) => {
          showAlert('Canvas Re-Post Error', err.message, 'error');
        })
        .finally(() => {
          canvasPostBusyRef.current = false;
        });
      return;
    }

    const targetNum = useOriginalNumber
      ? rec.CanvasNumber
      : String(nextCanvasNumber).padStart(3, '0');
    const photoBase = sanitizePathToken(rec.PhotoName.replace(/\.[^.]+$/, ''), 'PHOTO');
    const targetFileName = useOriginalNumber
      ? rec.PostedFileName ||
        `${targetNum}_${rec.Cabin}_${rec.Size}_${photoBase}_${rec.Seller}.jpg`
      : `${targetNum}_${rec.Cabin}_${rec.Size}_${photoBase}_${rec.Seller}.jpg`;

    if (!useOriginalNumber) {
      setNextCanvasNumber((prev) => prev + 1);
      setCanvasHistoryByVoyage((prev) => ({
        ...prev,
        [config.CurrentVoyage]: [
          ...(prev[config.CurrentVoyage] ?? []),
          {
            ...rec,
            Timestamp: formatTimestamp(),
            CanvasNumber: targetNum,
            PostedFileName: targetFileName,
            SourceType: rec.SourceType.includes('Re-Post')
              ? rec.SourceType
              : `${rec.SourceType || 'Manual'} (Re-Post)`,
            ExistsInPrintshop: true,
          },
        ],
      }));
    } else {
      setCanvasHistoryByVoyage((prev) => ({
        ...prev,
        [config.CurrentVoyage]: (prev[config.CurrentVoyage] ?? []).map((item) =>
          item.CanvasNumber === rec.CanvasNumber && item.Timestamp === rec.Timestamp
            ? { ...item, ExistsInPrintshop: true }
            : item
        ),
      }));
    }

    setStatusMessage(`Re-posted Canvas #${targetNum} (${targetFileName}) to Printshop.`);
    showAlert(
      'Canvas Re-Posted',
      `Successfully re-posted Canvas #${targetNum} (${targetFileName}) to Printshop.`,
      'success'
    );
  };

  const handleClearCanvasHistory = () => {
    if (isNativeDesktop) {
      invokeNative('clearCanvasHistory', { voyage: config.CurrentVoyage }).catch(() => {});
    }
    setCanvasHistoryByVoyage((prev) => ({
      ...prev,
      [config.CurrentVoyage]: [],
    }));
    setStatusMessage(`Cleared posted canvas history for voyage ${config.CurrentVoyage}.`);
  };

  // ========================================================================
  // OPERATOR KEYBOARD SHORTCUTS (Ctrl+F, Ctrl+P, Ctrl+H, F1, Esc) & ALT-TAB SEARCH RETURN
  // ========================================================================
  const executePrintRef = useRef(handleExecutePrint);
  executePrintRef.current = handleExecutePrint;

  const snapSearchInputToEnd = useCallback((shouldFocus: boolean) => {
    const el = searchInputRef.current;
    if (!el) return;
    if (shouldFocus) el.focus();
    const end = el.value.length;
    try {
      el.setSelectionRange(end, end);
    } catch {
      // ignore if input type doesn't support selectionRange
    }
    el.scrollLeft = el.scrollWidth;
  }, []);

  useEffect(() => {
    const hasBlockingModal =
      !!prompt ||
      bananaGameOpen ||
      feedJaromeOpen ||
      !!borderQueue ||
      !!viewerOrder ||
      importModalOpen ||
      templatesOpen ||
      mediaSizesOpen ||
      settingsOpen ||
      historyOpen ||
      helpOpen;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (prompt) {
          setPrompt(null);
        } else if (bananaGameOpen || feedJaromeOpen) {
          // Handled inside active mini-game modal (pause / resume / close)
          return;
        } else if (borderQueue) {
          setBorderQueue(null);
          setStatusMessage('Print job cancelled during border adjustment.');
        } else if (viewerOrder) {
          setViewerOrder(null);
        } else if (importModalOpen) {
          setImportModalOpen(false);
        } else if (templatesOpen) {
          setTemplatesOpen(false);
        } else if (mediaSizesOpen) {
          setMediaSizesOpen(false);
        } else if (settingsOpen) {
          setSettingsOpen(false);
        } else if (historyOpen) {
          setHistoryOpen(false);
        } else if (helpOpen) {
          setHelpOpen(false);
        }
        return;
      }

      if (e.key === 'F1' && !hasBlockingModal) {
        e.preventDefault();
        setHelpOpen(true);
        return;
      }

      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();

      if (key === 'f' && !hasBlockingModal) {
        e.preventDefault();
        snapSearchInputToEnd(true);
      } else if (key === 'p' && !hasBlockingModal) {
        e.preventDefault();
        executePrintRef.current();
      } else if (key === 'h' && !hasBlockingModal) {
        e.preventDefault();
        setHistoryOpen(true);
      }
    };

    // When operator Alt-Tabs away to copy/read file names and tabs back, snap caret to end & scroll text left
    const onWindowFocus = () => {
      if (hasBlockingModal) return;
      const el = searchInputRef.current;
      if (!el || !el.value) return;
      const active = document.activeElement;
      if (active === el || active === document.body || active === null) {
        window.requestAnimationFrame(() => snapSearchInputToEnd(true));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('focus', onWindowFocus);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('focus', onWindowFocus);
    };
  }, [
    prompt,
    bananaGameOpen,
    feedJaromeOpen,
    borderQueue,
    viewerOrder,
    importModalOpen,
    templatesOpen,
    mediaSizesOpen,
    settingsOpen,
    historyOpen,
    helpOpen,
    snapSearchInputToEnd,
  ]);

  // ========================================================================
  // GLOBAL DRAG & DROP HANDLERS
  // ========================================================================
  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };
  const onDragLeave = (e: React.DragEvent) => {
    const related = e.relatedTarget as Node | null;
    if (!related || !e.currentTarget.contains(related)) {
      setIsDragOver(false);
    }
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      if (isNativeDesktop && sendDroppedFiles(e.dataTransfer.files)) {
        return;
      }
      addUploadedFiles(e.dataTransfer.files);
    }
  };

  const activeBorderPhoto = borderQueue ? borderQueue.items[borderQueue.index] : null;
  const isDesktopHost =
    isNativeDesktop ||
    (typeof window !== 'undefined' && window.location.hostname === 'labtools.local');

  const handleSplashDone = useCallback(() => {
    setShowSplash(false);
  }, []);

  const handleOpenHistory = () => {
    setHistoryOpen(true);
    if (isNativeDesktop) {
      invokeNative<HistoryRecord[]>('getHistory', { voyage: config.CurrentVoyage })
        .then((records) => {
          if (Array.isArray(records)) {
            setHistoryByVoyage((prev) => ({ ...prev, [config.CurrentVoyage]: records }));
          }
        })
        .catch(() => {});
      invokeNative<CanvasHistoryRecord[]>('getCanvasHistory', {
        voyage: config.CurrentVoyage,
      })
        .then((canvasRecords) => {
          if (Array.isArray(canvasRecords)) {
            setCanvasHistoryByVoyage((prev) => ({
              ...prev,
              [config.CurrentVoyage]: canvasRecords,
            }));
          }
        })
        .catch(() => {});
    }
  };

  const handleOtherSourceClick = () => {
    if (isNativeDesktop) {
      invokeNative<FileItem[]>('browseFiles')
        .then((picked) => {
          if (!Array.isArray(picked) || picked.length === 0) return;
          const items = picked.map((f) => ({
            ...f,
            PreviewUrl: f.PreviewUrl || toNativePhotoUrl(f.FullPath),
          }));
          setFiles((prev) => {
            const { merged, addedCount } = mergeFileItemsByFileName(
              prev,
              items,
              config.PrintedFolder,
              config.DownloadsFolder
            );
            if (merged.length > 0) {
              const last = merged[merged.length - 1];
              setSelectedFileId(last.id);
              setPreviewUrl(last.PreviewUrl || null);
              setPreviewLabel(last.FileName);
            }
            setStatusMessage(
              `Added ${addedCount} image(s) from local source. Selected for print.`
            );
            return merged;
          });
        })
        .catch(() => {});
      return;
    }
    filePickerRef.current?.click();
  };

  return (
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={
        isDesktopHost
          ? 'h-screen w-screen overflow-hidden flex flex-col transition-colors duration-200'
          : 'min-h-screen w-full flex items-center justify-center p-2 sm:p-4 transition-colors duration-200'
      }
      style={{
        backgroundColor: isDesktopHost
          ? palette.darkBackground
          : config.IsDarkModePreference
          ? '#181A1E'
          : '#DCE0E8',
      }}
    >
      {showSplash && (
        <SplashOverlay
          onDone={handleSplashDone}
          getTargetRect={() => headerLogoRef.current?.getBoundingClientRect() ?? null}
        />
      )}

      {/* Main LabTools Workspace Shell */}
      <div
        className={
          isDesktopHost
            ? `relative w-full h-full border overflow-hidden flex flex-col transition-colors duration-200 ${
                isDragOver ? 'ring-2 ring-inset ring-[#1884F7]' : ''
              }`
            : `relative w-full max-w-[960px] md:h-[788px] rounded-[10px] border shadow-2xl overflow-hidden flex flex-col transition-colors duration-200 ${
                isDragOver ? 'ring-2 ring-[#1884F7]' : ''
              }`
        }
        style={{
          backgroundColor: palette.darkBackground,
          borderColor: palette.cardBorderColor,
          color: palette.textPrimary,
        }}
      >
        {/* 1. REAL TITLE BAR (APP NAME + BIG BOLD CENTERED VOYAGE DATE + WINDOW CONTROLS) */}
        <header
          onMouseDown={(e) => {
            if (isDesktopHost && e.button === 0) {
              sendWindowCommand('drag');
            }
          }}
          className="relative h-[38px] pl-3.5 pr-1 flex items-center justify-between gap-2 select-none border-b shrink-0"
          style={{
            backgroundColor: palette.winBarBg,
            borderColor: palette.cardBorderColor,
          }}
        >
          <div className="flex items-center gap-2 z-10 pointer-events-none">
            <img
              ref={headerLogoRef}
              src={labtoolsGsLogo}
              alt="LabTools"
              className="w-[20px] h-[20px] object-contain shrink-0"
            />
            <span
              className="text-[13px] font-bold tracking-[0.01em] whitespace-nowrap"
              style={{ color: palette.textPrimary }}
            >
              {APP_TITLE}
            </span>
          </div>

          <div
            className="absolute left-1/2 -translate-x-1/2 text-[21px] leading-none font-black tracking-[0.10em] uppercase text-center whitespace-nowrap pointer-events-none"
            style={{ color: palette.textAccentHeader }}
            title="Active Cruise / Voyage Code"
          >
            {config.CurrentVoyage}
          </div>

          {isDesktopHost ? (
            <div
              className="flex items-center h-full z-10"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => sendWindowCommand('minimize')}
                title="Minimize"
                aria-label="Minimize window"
                className="w-[40px] h-full flex items-center justify-center transition-colors hover:bg-white/10 cursor-pointer"
                style={{ color: palette.textSecondary }}
              >
                <Minus size={14} />
              </button>
              <button
                type="button"
                onClick={() => sendWindowCommand('close')}
                title="Close"
                aria-label="Close window"
                className="w-[42px] h-full flex items-center justify-center transition-colors hover:bg-[#E81123] hover:text-white cursor-pointer"
                style={{ color: palette.textSecondary }}
              >
                <X size={15} />
              </button>
            </div>
          ) : (
            <div className="w-[82px] hidden sm:block" aria-hidden="true" />
          )}
        </header>

        {/* 2. ACTION HEADER BAR (THEME TOGGLE + HELP / HISTORY / SETTINGS) */}
        <nav
          className="h-[40px] px-3.5 flex items-center justify-between gap-2 select-none border-b shrink-0"
          style={{
            backgroundColor: palette.navBarBg,
            borderColor: palette.cardBorderColor,
          }}
        >
          <div className="flex items-center gap-2.5">
            <ThemeToggleSwitch
              isDark={config.IsDarkModePreference}
              onToggle={() =>
                setConfig((prev) => ({
                  ...prev,
                  IsDarkModePreference: !prev.IsDarkModePreference,
                }))
              }
            />
            <span
              className="hidden sm:inline text-[12px] font-semibold whitespace-nowrap"
              style={{ color: palette.textPrimary }}
            >
              {config.IsDarkModePreference ? 'Slate Dark' : 'Daylight Light'}
            </span>
            <InteractiveBanana
              mode="inflate"
              respawnDelayMs={10000}
              explodedHint="Go find the banana"
              isDark={config.IsDarkModePreference}
            />
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            {!isDesktopHost && <PWAInstallButton palette={palette} compact />}
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              title="Operator Guide (F1)"
              className="inline-flex items-center gap-1.5 px-2.5 h-[30px] rounded-[8px] border text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            >
              <HelpCircle size={13} style={{ color: palette.textAccentHeader }} />
              <span>Help</span>
            </button>
            <button
              type="button"
              onClick={handleOpenHistory}
              title="Voyage Order History (Ctrl+H)"
              className="inline-flex items-center gap-1.5 px-3 h-[30px] rounded-[8px] border text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            >
              <History size={13} style={{ color: palette.textAccentHeader }} />
              <span>Voyage Order History</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 h-[30px] rounded-[8px] border text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: palette.secondaryBackground,
                borderColor: palette.cardBorderColor,
                color: palette.textPrimary,
              }}
            >
              <Settings size={13} style={{ color: palette.textAccentHeader }} />
              <span>Settings / Folders</span>
            </button>
          </div>
        </nav>

        {/* 2. MAIN WORKSPACE: 3-CARD LEFT COLUMN + 4-CARD RIGHT COLUMN (1:1 BLENDED LAYOUT) */}
        <main
          className={
            isDesktopHost
              ? 'flex-1 min-h-0 p-2.5 grid grid-cols-[minmax(0,1.52fr)_minmax(285px,1fr)] gap-2.5'
              : 'flex-1 min-h-0 p-2.5 grid grid-cols-1 md:grid-cols-[minmax(0,1.52fr)_minmax(285px,1fr)] gap-2.5'
          }
        >
          {/* LEFT COLUMN */}
          <div className="flex flex-col gap-2.5 min-w-0 min-h-0">
            {/* CARD 1: PHOTO AND ORDER ID SEARCH */}
            <LabCard
              title="PHOTO AND ORDER ID SEARCH"
              rightBadge={
                <span
                  className="text-[10.5px] font-mono font-bold tabular-nums"
                  style={{ color: palette.textAccentHeader }}
                >
                  {files.length === 0
                    ? '0 Files Found'
                    : `${checkedFiles.length} Checked / ${files.length} Found`}
                </span>
              }
              palette={palette}
              className="flex-1 min-h-0"
            >
              {/* Row 1: Search Input + Find + Clear All */}
              <div className="grid grid-cols-[minmax(0,1fr)_84px_84px] items-center gap-2 mb-1.5 shrink-0">
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchText}
                  onChange={(e) => {
                    const el = e.currentTarget;
                    const val = el.value;
                    const atEnd = (el.selectionStart ?? val.length) >= val.length - 1;
                    setSearchText(val);
                    if (atEnd) {
                      window.requestAnimationFrame(() => {
                        if (searchInputRef.current) {
                          searchInputRef.current.scrollLeft =
                            searchInputRef.current.scrollWidth;
                        }
                      });
                    }
                  }}
                  onPaste={(e) => {
                    const rawClipboard = e.clipboardData?.getData('text') ?? '';
                    if (!/[\r\n\t]/.test(rawClipboard)) return;
                    e.preventDefault();

                    const pastedItems = rawClipboard
                      .split(/[\r\n\t,]+/)
                      .map((part) => part.trim())
                      .filter(Boolean);
                    if (pastedItems.length === 0) return;

                    const joined = pastedItems.join(', ');
                    const el = e.currentTarget;
                    const start = el.selectionStart ?? searchText.length;
                    const end = el.selectionEnd ?? searchText.length;
                    const before = searchText.slice(0, start);
                    const after = searchText.slice(end);

                    const prefix =
                      before.trim().length > 0 && !/[,\s]$/.test(before) ? ', ' : '';
                    const suffix =
                      after.trim().length > 0 && !/^[,\s]/.test(after) ? ', ' : '';
                    const nextVal = `${before}${prefix}${joined}${suffix}${after}`;
                    const caretPos = before.length + prefix.length + joined.length;
                    const pastedAtEnd = end >= searchText.length;

                    setSearchText(nextVal);
                    window.requestAnimationFrame(() => {
                      const input = searchInputRef.current;
                      if (!input) return;
                      try {
                        input.setSelectionRange(caretPos, caretPos);
                      } catch {
                        // ignore selection range errors
                      }
                      if (pastedAtEnd) {
                        input.scrollLeft = input.scrollWidth;
                      }
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      runSearch(searchText);
                    }
                  }}
                  placeholder="FileName - OrderID - Cabin No"
                  className="w-full min-w-0 h-[31px] px-2.5 rounded-[7px] border text-[12.5px] font-medium outline-none focus:ring-1 focus:ring-[#1884F7]"
                  style={{
                    backgroundColor: palette.secondaryBackground,
                    borderColor: palette.cardBorderColor,
                    color: palette.textPrimary,
                  }}
                />
                <button
                  type="button"
                  onClick={() => runSearch(searchText)}
                  disabled={isSearching}
                  className="w-full h-[31px] rounded-[7px] text-[12px] font-semibold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap inline-flex items-center justify-center gap-1.5 hover:opacity-95"
                  style={{ backgroundColor: palette.accentBlue }}
                >
                  <Search size={13} />
                  <span>Find</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="w-full h-[31px] rounded-[7px] border text-[12px] font-semibold cursor-pointer whitespace-nowrap hover:opacity-95"
                  style={{
                    backgroundColor: palette.secondaryBackground,
                    borderColor: palette.cardBorderColor,
                    color: palette.textPrimary,
                  }}
                >
                  Clear All
                </button>
              </div>

              {/* Row 2: 3 Balanced Utility Tiles */}
              <div className="grid grid-cols-3 gap-2 mb-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleOtherSourceClick}
                  className="h-[30px] rounded-[7px] border text-[11.5px] font-semibold cursor-pointer px-2 inline-flex items-center justify-center gap-1.5 truncate hover:opacity-95"
                  style={{
                    backgroundColor: palette.secondaryBackground,
                    borderColor: palette.cardBorderColor,
                    color: palette.textPrimary,
                  }}
                >
                  <FolderOpen size={13} style={{ color: palette.textAccentHeader }} className="shrink-0" />
                  <span className="truncate">Other Source</span>
                </button>
                <input
                  ref={filePickerRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) addUploadedFiles(e.target.files);
                    e.target.value = '';
                  }}
                />

                <button
                  type="button"
                  onClick={() => setImportModalOpen(true)}
                  className="h-[30px] rounded-[7px] border text-[11.5px] font-semibold cursor-pointer px-2 inline-flex items-center justify-center gap-1.5 truncate hover:opacity-95"
                  style={{
                    backgroundColor: palette.secondaryBackground,
                    borderColor: palette.cardBorderColor,
                    color: palette.textPrimary,
                  }}
                >
                  <FileSpreadsheet size={13} style={{ color: palette.textAccentHeader }} className="shrink-0" />
                  <span className="truncate">Import List</span>
                </button>

                <button
                  type="button"
                  onClick={handleCheckOrderIds}
                  className="h-[30px] rounded-[7px] border text-[11.5px] font-semibold cursor-pointer px-2 inline-flex items-center justify-center gap-1.5 truncate hover:opacity-95"
                  style={{
                    backgroundColor: palette.secondaryBackground,
                    borderColor: palette.cardBorderColor,
                    color: palette.textPrimary,
                  }}
                >
                  <ClipboardList size={13} style={{ color: palette.textAccentHeader }} className="shrink-0" />
                  <span className="truncate">Check Orders</span>
                </button>
              </div>

              {/* Row 3: Compact 26px File Queue + Flush Right Action Tiles */}
              <div
                className={
                  isDesktopHost
                    ? 'flex-1 min-h-[126px] grid grid-cols-[minmax(0,1fr)_116px] gap-2'
                    : 'flex-1 min-h-[126px] grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_116px] gap-2'
                }
              >
                <div
                  className="h-full min-h-[126px] overflow-y-auto rounded-[7px] border lab-scroll select-none p-1"
                  style={{
                    backgroundColor: palette.secondaryBackground,
                    borderColor: palette.cardBorderColor,
                  }}
                >
                  {files.length === 0 ? (
                    <div
                      className="h-full flex flex-col items-center justify-center text-center px-4 gap-1"
                      style={{ color: palette.textSecondary }}
                    >
                      <span className="text-[12px] font-semibold">
                        No photos in queue
                      </span>
                      <span className="text-[11px] leading-snug">
                        {isDesktopHost ? (
                          <>Search a Cabin, Order ID, or Photo Filename, or drag &amp; drop photos here</>
                        ) : (
                          <>
                            Search Cabin <strong style={{ color: palette.textPrimary }}>7204</strong>,{' '}
                            <strong style={{ color: palette.textPrimary }}>8112</strong>,{' '}
                            <strong style={{ color: palette.textPrimary }}>9045</strong>, Order{' '}
                            <strong style={{ color: palette.textPrimary }}>2206840</strong>, or drag &amp; drop photos here
                          </>
                        )}
                      </span>
                    </div>
                  ) : (
                    files.map((item) => (
                      <FileQueueRow
                        key={item.id}
                        item={item}
                        isSelected={item.id === selectedFileId}
                        accentBlue={palette.accentBlue}
                        textPrimary={palette.textPrimary}
                        onSelect={handleSelectFileRow}
                        onToggleChecked={handleToggleFileChecked}
                      />
                    ))
                  )}
                </div>

                {/* Right Sidebar Tiles inside Card 1 */}
                <div className="flex flex-col gap-1.5 min-h-0">
                  <button
                    type="button"
                    onClick={() =>
                      setFiles((prev) => prev.map((f) => ({ ...f, Checked: true })))
                    }
                    className="h-[30px] rounded-[7px] border text-[11.5px] font-semibold cursor-pointer shrink-0 hover:opacity-95"
                    style={{
                      backgroundColor: palette.secondaryBackground,
                      borderColor: palette.cardBorderColor,
                      color: palette.textPrimary,
                    }}
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFiles((prev) => prev.map((f) => ({ ...f, Checked: false })))
                    }
                    className="h-[30px] rounded-[7px] border text-[11.5px] font-semibold cursor-pointer shrink-0 hover:opacity-95"
                    style={{
                      backgroundColor: palette.secondaryBackground,
                      borderColor: palette.cardBorderColor,
                      color: palette.textPrimary,
                    }}
                  >
                    Unselect All
                  </button>

                  <div
                    className="flex-1 min-h-[54px] rounded-[7px] border flex flex-col items-center justify-center text-center px-2 py-1"
                    style={{
                      backgroundColor: palette.secondaryBackground,
                      borderColor: palette.cardBorderColor,
                    }}
                  >
                    {files.length === 0 ? (
                      <>
                        <div
                          className="text-[17px] font-mono font-bold leading-none tabular-nums"
                          style={{ color: palette.textAccentHeader }}
                        >
                          0
                        </div>
                        <div
                          className="text-[10px] font-semibold mt-1 uppercase tracking-[0.04em]"
                          style={{ color: palette.textSecondary }}
                        >
                          Files Found
                        </div>
                      </>
                    ) : (
                      <>
                        <div
                          className="text-[15px] font-mono font-bold leading-none tabular-nums"
                          style={{ color: palette.textAccentHeader }}
                        >
                          {checkedFiles.length} / {files.length}
                        </div>
                        <div
                          className="text-[10px] font-semibold mt-1 uppercase tracking-[0.04em]"
                          style={{ color: palette.textSecondary }}
                        >
                          Checked
                        </div>
                      </>
                    )}
                    <div
                      className="text-[9.5px] mt-1 opacity-75 leading-tight"
                      style={{ color: palette.textSecondary }}
                    >
                      Drop photos
                    </div>
                  </div>
                </div>
              </div>

              {/* Real-Time Loading Bar */}
              <div className="h-[4px] mt-1.5 shrink-0">
                {progress.visible && (
                  <div
                    className="w-full h-full rounded overflow-hidden"
                    style={{ backgroundColor: palette.secondaryBackground }}
                  >
                    <div
                      className="h-full transition-[width] duration-100"
                      style={{
                        width: `${progress.percent}%`,
                        backgroundColor: palette.accentBlue,
                      }}
                    />
                  </div>
                )}
              </div>
            </LabCard>

            {/* CARD 2: PRINT DISPATCH (4 CLEAN ROWS + FULL-HEIGHT RIGHT PRINT BUTTON) */}
            <LabCard title="PRINT DISPATCH" palette={palette} className="shrink-0">
              <div
                className={
                  isDesktopHost
                    ? 'grid grid-cols-[minmax(0,1fr)_148px] gap-2.5 items-stretch'
                    : 'grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_148px] gap-2.5 items-stretch'
                }
              >
                <div className="flex flex-col gap-1.5 min-w-0">
                  {/* Row 1: Machine + Live Status */}
                  <div className="flex items-center gap-2 min-w-0">
                    <label
                      className="text-[11.5px] font-semibold w-[54px] shrink-0"
                      style={{ color: palette.textSecondary }}
                    >
                      Machine:
                    </label>
                    <select
                      value={config.SelectedMachine}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          SelectedMachine: e.target.value as MachineName,
                        }))
                      }
                      className="w-[126px] h-[30px] px-2 rounded-[7px] border text-[12.5px] font-medium outline-none shrink-0"
                      style={{
                        backgroundColor: palette.secondaryBackground,
                        borderColor: palette.cardBorderColor,
                        color: palette.textPrimary,
                      }}
                    >
                      {MACHINES.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <span
                      className="text-[11.5px] font-bold truncate"
                      style={{
                        color:
                          machineStatus === 'online'
                            ? palette.statusGreen
                            : machineStatus === 'offline'
                            ? '#F05252'
                            : '#E1AA00',
                      }}
                    >
                      {machineStatus === 'online'
                        ? '● Online (Ready)'
                        : machineStatus === 'offline'
                        ? '● Offline'
                        : '● Checking...'}
                    </span>
                  </div>

                  {/* Row 2: Cabin + Qty Stepper + Auto 4W */}
                  <div className="flex items-center gap-2 min-w-0">
                    <label
                      className="text-[11.5px] font-semibold w-[54px] shrink-0"
                      style={{ color: palette.textSecondary }}
                    >
                      Cabin:
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={cabinNumber}
                      onKeyDown={handleCabinKeyDown}
                      onChange={(e) => handleCabinInputChange(e.target.value)}
                      placeholder="ex. 1234"
                      className="w-[84px] h-[30px] px-2 rounded-[7px] border text-[12.5px] font-medium outline-none focus:ring-1 focus:ring-[#1884F7] shrink-0"
                      style={{
                        backgroundColor: palette.secondaryBackground,
                        borderColor: palette.cardBorderColor,
                        color: palette.textPrimary,
                      }}
                    />

                    <label
                      className="text-[11.5px] font-semibold shrink-0"
                      style={{ color: palette.textSecondary }}
                    >
                      Qty:
                    </label>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPrintQty((q) => Math.max(1, q - 1))}
                        className="w-[22px] h-[30px] rounded-[6px] border text-[13px] font-bold cursor-pointer flex items-center justify-center"
                        style={{
                          backgroundColor: palette.secondaryBackground,
                          borderColor: palette.cardBorderColor,
                          color: palette.textPrimary,
                        }}
                      >
                        −
                      </button>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={2}
                        aria-label="Print quantity"
                        value={printQty}
                        onKeyDown={handleCabinKeyDown}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D+/g, '');
                          const parsed = parseInt(digits, 10);
                          setPrintQty(
                            Number.isFinite(parsed) ? Math.max(1, Math.min(99, parsed)) : 1
                          );
                        }}
                        className="w-[34px] h-[30px] px-0 rounded-[6px] border text-[12.5px] font-mono tabular-nums font-bold text-center outline-none focus:ring-1 focus:ring-[#1884F7]"
                        style={{
                          backgroundColor: palette.secondaryBackground,
                          borderColor: palette.cardBorderColor,
                          color: palette.textPrimary,
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setPrintQty((q) => Math.min(99, q + 1))}
                        className="w-[22px] h-[30px] rounded-[6px] border text-[13px] font-bold cursor-pointer flex items-center justify-center"
                        style={{
                          backgroundColor: palette.secondaryBackground,
                          borderColor: palette.cardBorderColor,
                          color: palette.textPrimary,
                        }}
                      >
                        +
                      </button>
                    </div>

                    <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold ml-1 cursor-pointer select-none whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={auto4W}
                        onChange={(e) => setAuto4W(e.target.checked)}
                        className="w-[14px] h-[14px] accent-[#1884F7] cursor-pointer"
                      />
                      <span>Auto 4W</span>
                    </label>
                  </div>

                  {/* Row 3: Full-Width Editable Size */}
                  <div className="flex items-center gap-2">
                    <label
                      className="text-[11.5px] font-semibold w-[54px] shrink-0"
                      style={{ color: palette.textSecondary }}
                    >
                      Size:
                    </label>
                    <EditableComboBox
                      value={printSize}
                      options={allPrintSizeOptions}
                      onChange={setPrintSize}
                      palette={palette}
                      className="flex-1"
                    />
                  </div>

                  {/* Row 4: Full-Width Editable Order Type */}
                  <div className="flex items-center gap-2">
                    <label
                      className="text-[11.5px] font-semibold w-[54px] shrink-0"
                      style={{ color: palette.textSecondary }}
                    >
                      Type:
                    </label>
                    <EditableComboBox
                      value={orderType}
                      options={ORDER_TYPES}
                      onChange={setOrderType}
                      palette={palette}
                      placeholder="Manual Order"
                      className="flex-1"
                    />
                  </div>
                </div>

                {/* FULL-HEIGHT BIG PRINT BUTTON */}
                <button
                  type="button"
                  onClick={handleExecutePrint}
                  title="Dispatch Checked Photos To Printer (Ctrl+P)"
                  className="min-h-[76px] sm:min-h-full rounded-[8px] text-white cursor-pointer transition-opacity hover:opacity-95 active:scale-[0.99] flex flex-col items-center justify-center gap-1"
                  style={{ backgroundColor: palette.accentTeal }}
                >
                  <Printer size={22} />
                  <span className="text-[18px] font-bold tracking-[0.06em] leading-none">
                    PRINT
                  </span>
                  <span className="text-[10px] font-mono opacity-80">Ctrl + P</span>
                </button>
              </div>
            </LabCard>

            {/* CARD 3: USB TRANSFER & CANVAS ORDER STUDIO */}
            <LabCard title="USB TRANSFER & CANVAS ORDER STUDIO" palette={palette} className="shrink-0">
              {/* Top Half: USB & Downloads Transfer */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                <label
                  className="text-[11.5px] font-semibold"
                  style={{ color: palette.textSecondary }}
                >
                  USB:
                </label>
                <input
                  type="text"
                  value={usbDrive}
                  onChange={(e) => setUsbDrive(e.target.value.toUpperCase())}
                  onBlur={() => {
                    if (usbDrive.trim()) {
                      setConfig((prev) => ({ ...prev, UsbDrive: usbDrive.trim() }));
                    }
                  }}
                  maxLength={2}
                  className="w-[44px] h-[30px] px-1.5 rounded-[7px] border text-[12.5px] font-mono font-bold text-center outline-none"
                  style={{
                    backgroundColor: palette.secondaryBackground,
                    borderColor: palette.cardBorderColor,
                    color: palette.textPrimary,
                  }}
                />

                <label
                  className="text-[11.5px] font-semibold ml-0.5 shrink-0"
                  style={{ color: palette.textSecondary }}
                >
                  Cabin:
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={cabinNumber}
                  onKeyDown={handleCabinKeyDown}
                  onChange={(e) => handleCabinInputChange(e.target.value)}
                  placeholder="ex. 1234"
                  className="w-[84px] h-[30px] px-2 rounded-[7px] border text-[12.5px] font-medium outline-none focus:ring-1 focus:ring-[#1884F7] shrink-0"
                  style={{
                    backgroundColor: palette.secondaryBackground,
                    borderColor: palette.cardBorderColor,
                    color: palette.textPrimary,
                  }}
                />

                <div className="flex-1 min-w-[170px] grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyToUsb}
                    className="h-[31px] px-2 rounded-[8px] text-[12px] font-semibold text-white cursor-pointer hover:opacity-95 whitespace-nowrap inline-flex items-center justify-center gap-1.5"
                    style={{ backgroundColor: palette.accentBlue }}
                  >
                    <Usb size={13} />
                    <span>Copy To USB</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyToDownloads}
                    className="h-[31px] px-2 rounded-[8px] text-[12px] font-semibold text-white cursor-pointer hover:opacity-95 whitespace-nowrap inline-flex items-center justify-center gap-1.5"
                    style={{ backgroundColor: palette.accentBlue }}
                  >
                    <Download size={13} />
                    <span>Copy To DL</span>
                  </button>
                </div>
              </div>

              {/* Subtle Divider */}
              <div
                className="my-2 h-[1px] w-full"
                style={{ backgroundColor: palette.cardBorderColor }}
              />

              {/* Bottom Half: Canvas Order Studio */}
              <div data-christmas-target="post-canvas-card" className="flex flex-col gap-1.5">
                {/* Left-Aligned Inline NEXT CANVAS NO. Readout */}
                <div className="flex items-center gap-2.5 py-0.5">
                  <span
                    className="text-[11px] font-bold uppercase tracking-[0.06em]"
                    style={{ color: palette.textSecondary }}
                  >
                    NEXT CANVAS NO.
                  </span>
                  <span
                    className="px-2.5 py-0.5 rounded-[6px] border text-[16px] leading-tight font-extrabold font-mono tabular-nums tracking-[0.06em]"
                    style={{
                      backgroundColor: 'rgba(15, 157, 138, 0.14)',
                      borderColor: 'rgba(21, 184, 162, 0.42)',
                      color: palette.canvasHeaderText,
                    }}
                  >
                    {String(nextCanvasNumber).padStart(3, '0')}
                  </span>
                </div>

                {/* Repositioned Inputs + Full-Height Post Canvas Order Button */}
                <div
                  className={
                    isDesktopHost
                      ? 'grid grid-cols-[minmax(0,1fr)_148px] gap-2.5 items-stretch'
                      : 'grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_148px] gap-2.5 items-stretch'
                  }
                >
                  <div className="flex flex-col gap-1.5 min-w-0">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <label
                          className="text-[11.5px] font-semibold w-[44px] shrink-0"
                          style={{ color: palette.textSecondary }}
                        >
                          Cabin:
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          value={cabinNumber}
                          onKeyDown={handleCabinKeyDown}
                          onChange={(e) => handleCabinInputChange(e.target.value)}
                          placeholder="ex. 1234"
                          className="w-full min-w-0 h-[30px] px-2 rounded-[7px] border text-[12.5px] font-medium outline-none focus:ring-1 focus:ring-[#1884F7]"
                          style={{
                            backgroundColor: palette.secondaryBackground,
                            borderColor: palette.cardBorderColor,
                            color: palette.textPrimary,
                          }}
                        />
                      </div>

                      <div className="flex items-center gap-1.5 min-w-0">
                        <label
                          className="text-[11.5px] font-semibold shrink-0"
                          style={{ color: palette.textSecondary }}
                        >
                          Size:
                        </label>
                        <EditableComboBox
                          value={canvasSize}
                          options={CANVAS_SIZES}
                          onChange={setCanvasSize}
                          palette={palette}
                          placeholder="16x20"
                          className="flex-1"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 min-w-0">
                      <label
                        className="text-[11.5px] font-semibold w-[44px] shrink-0"
                        style={{ color: palette.textSecondary }}
                      >
                        Seller:
                      </label>
                      <input
                        type="text"
                        value={seller}
                        onChange={(e) => setSeller(e.target.value)}
                        placeholder="Seller ID / Name (default FREE)"
                        className="flex-1 min-w-0 h-[30px] px-2 rounded-[7px] border text-[12.5px] font-medium outline-none focus:ring-1 focus:ring-[#1884F7]"
                        style={{
                          backgroundColor: palette.secondaryBackground,
                          borderColor: palette.cardBorderColor,
                          color: palette.textPrimary,
                        }}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    data-christmas-target="post-canvas-btn"
                    onClick={handlePostCanvasOrder}
                    className="min-h-[58px] sm:min-h-full rounded-[8px] text-[12px] font-bold text-white cursor-pointer hover:opacity-95 whitespace-nowrap px-3 flex flex-col items-center justify-center gap-1"
                    style={{ backgroundColor: palette.accentTeal }}
                  >
                    <ImageIcon size={17} />
                    <span>Post Canvas Order</span>
                  </button>
                </div>
              </div>
            </LabCard>
          </div>

          {/* RIGHT COLUMN — 4 STACKED CARDS */}
          <div className="flex flex-col gap-2.5 min-w-0 min-h-0">
            {/* R1: LIVE PREVIEW */}
            <LabCard
              title="LIVE PREVIEW"
              rightBadge={
                <span
                  className="text-[10px] font-mono"
                  style={{ color: palette.textSecondary }}
                >
                  {previewLabel || 'Idle Viewfinder'}
                </span>
              }
              palette={palette}
              className="shrink-0"
            >
              <div className="w-full h-[182px] rounded-[8px] bg-[#121316] flex items-center justify-center overflow-hidden relative">
                {previewUrl && !previewLoadFailed ? (
                  <img
                    src={previewUrl}
                    alt={previewLabel || 'Live Photo Preview'}
                    decoding="async"
                    onError={() => setPreviewLoadFailed(true)}
                    className="w-full h-full object-contain"
                  />
                ) : previewUrl && previewLoadFailed ? (
                  <span className="text-[11.5px] text-slate-400 px-3 text-center">
                    No preview image available
                  </span>
                ) : (
                  <IdleLogoCanvas
                    paused={
                      showSplash ||
                      !!prompt ||
                      historyOpen ||
                      settingsOpen ||
                      helpOpen ||
                      mediaSizesOpen ||
                      templatesOpen ||
                      importModalOpen ||
                      !!viewerOrder ||
                      !!borderQueue ||
                      bananaGameOpen ||
                      feedJaromeOpen ||
                      christmasCameoOpen
                    }
                  />
                )}
              </div>
            </LabCard>

            {/* R2: LIVE FOLDER MONITOR (BIGGER, BOLD, HIGH-VISIBILITY ORDER CABIN READOUT) */}
            <LabCard
              title="LIVE FOLDER MONITOR"
              rightBadge={
                <span
                  className="text-[10px] font-mono font-semibold"
                  style={{ color: palette.statusGreen }}
                >
                  ActiveVoyage.txt Synced
                </span>
              }
              palette={palette}
              className="shrink-0"
            >
              <div
                className={`min-h-[30px] flex items-center justify-center text-[15.5px] font-bold tracking-[0.01em] transition-opacity ${
                  isFlashingOrder ? 'animate-pulse' : ''
                }`}
                style={{
                  color: lastOrderText.startsWith('Waiting')
                    ? palette.textSecondary
                    : palette.statusGreen,
                }}
              >
                {lastOrderText}
              </div>
            </LabCard>

            {/* R3: CABIN ORDERS */}
            <LabCard title={cabinOrdersTitle} palette={palette} className="flex-1 min-h-0">
              <div
                className="flex-1 min-h-[116px] overflow-y-auto rounded-[8px] border lab-scroll select-none p-1"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                }}
              >
                {cabinOrders.length === 0 ? (
                  <div
                    className="h-full flex items-center justify-center text-center px-3 text-[11.5px]"
                    style={{ color: palette.textSecondary }}
                  >
                    Enter a cabin (ex. 1234) and click &ldquo;Check Orders&rdquo;.
                  </div>
                ) : (
                  cabinOrders.map((order) => (
                    <CabinOrderRow
                      key={order.OrderId}
                      order={order}
                      isSelected={selectedCabinOrderId === order.OrderId}
                      accentBlue={palette.accentBlue}
                      textPrimary={palette.textPrimary}
                      textAccentHeader={palette.textAccentHeader}
                      onSelect={handleSelectCabinOrderRow}
                      onOpenViewer={handleOpenCabinOrderViewer}
                    />
                  ))
                )}
              </div>
            </LabCard>

            {/* R4: HUBAPP CANVAS ORDERS */}
            <LabCard
              title={`HUBAPP CANVAS ORDERS (${hubCanvasOrders.length})`}
              palette={palette}
              className="flex-1 min-h-0"
            >
              <div
                className="flex-1 min-h-[124px] overflow-y-auto rounded-[5px] border lab-scroll select-none"
                style={{
                  backgroundColor: palette.secondaryBackground,
                  borderColor: palette.cardBorderColor,
                }}
              >
                {hubCanvasOrders.length === 0 ? (
                  <div
                    className="h-full flex items-center justify-center text-center px-3 text-[11.5px]"
                    style={{ color: palette.textSecondary }}
                  >
                    All HubApp canvas orders processed.
                  </div>
                ) : (
                  hubCanvasOrders.map((item) => (
                    <HubCanvasOrderRow
                      key={item.id}
                      item={item}
                      isSelected={selectedHubId === item.id}
                      accentBlue={palette.accentBlue}
                      cardBorderColor={palette.cardBorderColor}
                      textPrimary={palette.textPrimary}
                      textSecondary={palette.textSecondary}
                      textAccentHeader={palette.textAccentHeader}
                      onSelect={handleSelectHubCanvasRow}
                      onDoubleClickPost={handlePostHubCanvasItem}
                    />
                  ))
                )}
              </div>
            </LabCard>
          </div>
        </main>

        {/* 3. UNIFIED BOTTOM STATUS BAR */}
        <footer
          className="h-[30px] px-3.5 flex items-center justify-between gap-3 border-t text-[11.5px] font-bold select-none shrink-0"
          style={{
            backgroundColor: palette.navBarBg,
            borderColor: palette.cardBorderColor,
          }}
        >
          <div className="truncate tabular-nums" style={{ color: palette.textPrimary }}>
            ● {statusMessage}
          </div>
          <div className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
            {!isOnline && (
              <span style={{ color: '#F59E0B' }}>● Offline Mode</span>
            )}
            <span
              className="text-[10.5px] font-medium opacity-75"
              style={{ color: palette.textSecondary }}
            >
              Created by Gil
            </span>
            <span
              className="h-[12px] w-[1px] opacity-60"
              style={{ backgroundColor: palette.cardBorderColor }}
              aria-hidden="true"
            />
            <span
              style={{
                color: config.HybridShip ? palette.statusGreen : palette.textSecondary,
              }}
            >
              {config.HybridShip ? '● HybridShip ON' : '○ HybridShip OFF'}
            </span>
          </div>
        </footer>

        {/* Full-Window Blurred Overlay Mini-Games */}
        <BananaBroadsideModal
          open={bananaGameOpen}
          palette={palette}
          onClose={() => setBananaGameOpen(false)}
        />
        <FeedJaromeModal
          open={feedJaromeOpen}
          palette={palette}
          onClose={() => setFeedJaromeOpen(false)}
        />
        <ChristmasJaromeOverlay
          open={christmasCameoOpen}
          runKey={christmasCameoKey}
          onFinish={() => setChristmasCameoOpen(false)}
        />
      </div>

      {/* MODALS */}
      <HelpModal
        open={helpOpen}
        palette={palette}
        onClose={() => setHelpOpen(false)}
      />

      <OrderHistoryModal
        open={historyOpen}
        palette={palette}
        currentVoyage={config.CurrentVoyage}
        records={currentVoyageRecords}
        canvasRecords={currentVoyageCanvasRecords}
        nextCanvasNumber={nextCanvasNumber}
        onClose={() => setHistoryOpen(false)}
        onSaveVoyage={handleSaveVoyage}
        onLoadPhotos={handleLoadHistoryPhotos}
        onViewOrderPhotos={handleViewHistoryOrderPhotos}
        onInstantReprint={handleInstantReprint}
        onClearHistory={handleClearVoyageHistory}
        onLoadCanvasPhoto={handleLoadCanvasHistoryPhoto}
        onViewCanvasPhoto={handleViewCanvasHistoryPhoto}
        onRepostCanvas={handleRepostCanvasHistory}
        onClearCanvasHistory={handleClearCanvasHistory}
        onAlert={showAlert}
        onConfirm={showConfirm}
      />

      <SettingsModal
        open={settingsOpen}
        palette={palette}
        config={config}
        onClose={() => setSettingsOpen(false)}
        onSaveConfig={(updated, syncAllPcs) => {
          const prevPrintshop = (config.PrintshopFolder || '').trim().replace(/[\\/]+$/, '').toLowerCase();
          const nextPrintshop = (updated.PrintshopFolder || '').trim().replace(/[\\/]+$/, '').toLowerCase();
          const prevHubCanvas = (config.HubAppCanvasFolder || '').trim().replace(/[\\/]+$/, '').toLowerCase();
          const nextHubCanvas = (updated.HubAppCanvasFolder || '').trim().replace(/[\\/]+$/, '').toLowerCase();
          const canvasFolderChanged =
            prevPrintshop !== nextPrintshop || prevHubCanvas !== nextHubCanvas;

          if (canvasFolderChanged) {
            // Immediately clear any stale counter to 001 before live folder content scan reconciles it
            setNextCanvasNumber(1);
          }

          if (isNativeDesktop) {
            skipNextNativeSaveRef.current = true;
            setConfig(updated);
            invokeNative<NativeSaveConfigResponse>('saveConfig', {
              config: updated,
              syncAllPcs,
            })
              .then((res) => {
                if (typeof res?.nextCanvasNumber === 'number' && res.nextCanvasNumber > 0) {
                  setNextCanvasNumber(res.nextCanvasNumber);
                }
                if (Array.isArray(res?.hubCanvasOrders)) {
                  setHubCanvasOrders(res.hubCanvasOrders);
                }
                if (typeof res?.lastOrderText === 'string' && res.lastOrderText) {
                  setLastOrderText(res.lastOrderText);
                }
              })
              .catch(() => {});
          } else {
            setConfig(updated);
            if (prevHubCanvas !== nextHubCanvas) {
              setHubCanvasOrders(getSeededHubCanvasOrders(updated.HubAppCanvasFolder));
            }
          }
          if (syncAllPcs) {
            setStatusMessage('Synced all folder paths across all PCs.');
          }
        }}
        onOpenMediaSizes={() => setMediaSizesOpen(true)}
        onOpenTemplates={() => setTemplatesOpen(true)}
        onConfirm={showConfirm}
        onAlert={showAlert}
      />

      <MediaSizeManagerModal
        open={mediaSizesOpen}
        palette={palette}
        config={config}
        onClose={() => setMediaSizesOpen(false)}
        onUpdateConfig={(updated) => setConfig(updated)}
        onAlert={showAlert}
        onConfirm={showConfirm}
      />

      <TemplateManagerModal
        open={templatesOpen}
        palette={palette}
        config={config}
        onClose={() => setTemplatesOpen(false)}
        onUpdateConfig={(updated) => setConfig(updated)}
        onAlert={showAlert}
      />

      <ImportListModal
        open={importModalOpen}
        palette={palette}
        onClose={() => setImportModalOpen(false)}
        onImportRawText={handleImportRawList}
      />

      {viewerOrder && (
        <OrderPhotoViewerModal
          key={`${viewerOrder.OrderId}_${viewerOrder.Cabin}_${viewerOrder.FilePaths[0] || ''}`}
          order={viewerOrder}
          palette={palette}
          resolvePreviewUrl={resolvePreviewUrlForPath}
          onClose={() => setViewerOrder(null)}
          onImportSelected={handleImportPhotosFromOrder}
          onAlert={showAlert}
        />
      )}

      <BorderAdjustModal
        open={!!borderQueue && !!activeBorderPhoto}
        palette={palette}
        photoFileName={activeBorderPhoto?.FileName || ''}
        photoUrl={
          activeBorderPhoto?.PreviewUrl ||
          (activeBorderPhoto ? resolvePreviewUrlForPath(activeBorderPhoto.FullPath) || '' : '')
        }
        borderUrl={borderQueue?.borderUrl || ''}
        borderPath={borderQueue?.borderPath}
        layoutMode={borderQueue?.layoutMode || 'single'}
        customSlots={borderQueue?.customSlots}
        paperSize={borderQueue?.ticketPrintSize}
        currentStepIndex={borderQueue?.index || 0}
        totalSteps={borderQueue?.items.length || 1}
        onApply={handleBorderApply}
        onBrowseBorder={
          isNativeDesktop && borderQueue
            ? async () => {
                try {
                  const picked = await invokeNative<NativeResolveBorderResponse>(
                    'resolveBorderFile',
                    {
                      expectedPath: borderQueue.borderPath || '',
                      borderLabel: borderQueue.printSize,
                      forceBrowse: true,
                    }
                  );
                  if (picked && picked.found && picked.previewUrl) {
                    setBorderQueue((prev) =>
                      prev
                        ? {
                            ...prev,
                            borderUrl: picked.previewUrl!,
                            borderPath: picked.path || prev.borderPath,
                          }
                        : prev
                    );
                  }
                } catch {
                  // user cancelled or unavailable
                }
              }
            : undefined
        }
        onCancel={() => {
          setBorderQueue(null);
          setStatusMessage('Print job cancelled during border adjustment.');
        }}
      />

      <PromptDialog
        prompt={prompt}
        palette={palette}
        onClose={() => setPrompt(null)}
      />
    </div>
  );
}
