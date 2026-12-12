import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ChevronDown,
  ChevronUp,
  GripVertical,
  HelpCircle,
  Move,
  RotateCcw,
  X,
} from 'lucide-react';

export interface PanelPosition {
  x: number;
  y: number;
}

export interface PanelSize {
  w: number;
  h: number;
}

type ResizeDir = 'e' | 's' | 'se';

interface FloatingPanelProps {
  id: string;
  title: string;
  subtitle?: string;
  badge?: ReactNode;
  position: PanelPosition;
  widthClass?: string;
  maxBodyHeightClass?: string;
  zIndex: number;
  collapsed: boolean;
  onMove: (id: string, pos: PanelPosition) => void;
  onFocus: (id: string) => void;
  onClose: (id: string) => void;
  onToggleCollapse: (id: string) => void;
  onAnnounce: (msg: string) => void;
  /** Ukuran hasil resize pengguna; kosong = ukuran bawaan. */
  size?: PanelSize;
  /** Dipanggil saat panel diubah ukurannya; `null` = kembali ke ukuran bawaan. */
  onResize?: (id: string, size: PanelSize | null) => void;
  minWidth?: number;
  minHeight?: number;
  children: ReactNode;
}

/** Jarak aman dari tepi atas (tinggi HUD melayang). */
export const PANEL_TOP_SAFE_OFFSET = 76;
const EDGE_PADDING = 10;

const DOCK_LABEL = {
  tl: 'kiri atas',
  tr: 'kanan atas',
  bl: 'kiri bawah',
  br: 'kanan bawah',
} as const;

type DockCorner = keyof typeof DOCK_LABEL;

export function FloatingPanel({
  id,
  title,
  subtitle,
  badge,
  position,
  widthClass = 'w-[min(92vw,340px)]',
  maxBodyHeightClass = 'max-h-[min(42dvh,360px)]',
  zIndex,
  collapsed,
  onMove,
  onFocus,
  onClose,
  onToggleCollapse,
  onAnnounce,
  size,
  onResize,
  minWidth = 260,
  minHeight = 140,
  children,
}: FloatingPanelProps) {
  const panelRef = useRef<HTMLElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showMoveMenu, setShowMoveMenu] = useState(false);
  const [showDragHelp, setShowDragHelp] = useState(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const [resizeDir, setResizeDir] = useState<ResizeDir | null>(null);
  const resizeStart = useRef({ px: 0, py: 0, w: 0, h: 0 });

  // Batas ukuran: minimum tetap & tidak melewati tepi layar
  const clampSize = useCallback(
    (w: number, h: number): PanelSize => {
      const el = panelRef.current;
      const left = el?.getBoundingClientRect().left ?? position.x;
      const top = el?.getBoundingClientRect().top ?? position.y;
      const maxW = Math.max(minWidth, window.innerWidth - left - EDGE_PADDING);
      const maxH = Math.max(minHeight, window.innerHeight - top - EDGE_PADDING);
      return {
        w: Math.round(Math.max(minWidth, Math.min(w, maxW))),
        h: Math.round(Math.max(minHeight, Math.min(h, maxH))),
      };
    },
    [minHeight, minWidth, position.x, position.y],
  );

  const currentSize = (): PanelSize => {
    const el = panelRef.current;
    return { w: el?.offsetWidth ?? 340, h: el?.offsetHeight ?? 240 };
  };

  const handleResizeDown = (e: React.PointerEvent<HTMLElement>) => {
    const dir = e.currentTarget.dataset.dir as ResizeDir | undefined;
    if (e.button !== 0 || !onResize || !dir) return;
    e.preventDefault();
    e.stopPropagation();
    onFocus(id);
    const cur = currentSize();
    resizeStart.current = { px: e.clientX, py: e.clientY, w: cur.w, h: cur.h };
    setResizeDir(dir);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleResizeMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!resizeDir || !onResize || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const st = resizeStart.current;
    const dx = resizeDir === 's' ? 0 : e.clientX - st.px;
    const dy = resizeDir === 'e' ? 0 : e.clientY - st.py;
    onResize(id, clampSize(st.w + dx, st.h + dy));
  };

  const handleResizeUp = () => {
    if (resizeDir) {
      setResizeDir(null);
      const cur = currentSize();
      onAnnounce(`Ukuran panel ${title} diubah menjadi ${cur.w} × ${cur.h} piksel`);
    }
  };

  const handleResizeKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!onResize) return;
    const step = e.shiftKey ? 60 : 20;
    const deltas: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const d = deltas[e.key];
    if (!d) return;
    e.preventDefault();
    onFocus(id);
    const cur = size ?? currentSize();
    const next = clampSize(cur.w + d[0], cur.h + d[1]);
    onResize(id, next);
    onAnnounce(`Ukuran panel ${title} ${next.w} × ${next.h} piksel`);
  };

  const resetSize = () => {
    if (!onResize) return;
    onResize(id, null);
    setShowMoveMenu(false);
    onAnnounce(`Ukuran panel ${title} dikembalikan ke semula`);
  };

  const clampPosition = useCallback((x: number, y: number): PanelPosition => {
    const el = panelRef.current;
    const width = el?.offsetWidth ?? 340;
    const height = el?.offsetHeight ?? 200;
    const maxX = Math.max(EDGE_PADDING, window.innerWidth - width - EDGE_PADDING);
    const maxY = Math.max(
      PANEL_TOP_SAFE_OFFSET,
      window.innerHeight - height - EDGE_PADDING,
    );
    return {
      x: Math.round(Math.max(EDGE_PADDING, Math.min(x, maxX))),
      y: Math.round(Math.max(PANEL_TOP_SAFE_OFFSET, Math.min(y, maxY))),
    };
  }, []);

  // Jaga panel tetap terjangkau saat ukuran jendela berubah
  useEffect(() => {
    const handleResize = () => {
      const clamped = clampPosition(position.x, position.y);
      if (clamped.x !== position.x || clamped.y !== position.y) {
        onMove(id, clamped);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [clampPosition, id, onMove, position.x, position.y]);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    onFocus(id);
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragOffset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    onMove(
      id,
      clampPosition(e.clientX - dragOffset.current.x, e.clientY - dragOffset.current.y),
    );
  };

  const handlePointerUp = () => {
    if (isDragging) {
      setIsDragging(false);
      onAnnounce(`Panel ${title} dipindahkan`);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = e.shiftKey ? 45 : 15;
    const moves: Record<string, [number, number, string]> = {
      ArrowLeft: [-step, 0, 'ke kiri'],
      ArrowRight: [step, 0, 'ke kanan'],
      ArrowUp: [0, -step, 'ke atas'],
      ArrowDown: [0, step, 'ke bawah'],
    };
    const mv = moves[e.key];
    if (!mv) return;
    e.preventDefault();
    onFocus(id);
    onMove(id, clampPosition(position.x + mv[0], position.y + mv[1]));
    onAnnounce(`Panel ${title} digeser ${mv[2]}`);
  };

  const dockTo = (corner: DockCorner) => {
    const el = panelRef.current;
    const width = el?.offsetWidth ?? 340;
    const height = el?.offsetHeight ?? 280;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const top = PANEL_TOP_SAFE_OFFSET + 4;
    const target: PanelPosition =
      corner === 'tl'
        ? { x: 14, y: top }
        : corner === 'tr'
          ? { x: vw - width - 14, y: top }
          : corner === 'bl'
            ? { x: 14, y: vh - height - 64 }
            : { x: vw - width - 14, y: vh - height - 64 };
    onMove(id, clampPosition(target.x, target.y));
    onFocus(id);
    setShowMoveMenu(false);
    onAnnounce(`Panel ${title} ditambatkan di ${DOCK_LABEL[corner]}`);
  };

  const iconBtn =
    'rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white';

  return (
    <section
      ref={panelRef}
      aria-labelledby={`panel-title-${id}`}
      onPointerDown={() => onFocus(id)}
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        zIndex,
        width: size ? `${size.w}px` : undefined,
        height: size && !collapsed ? `${size.h}px` : undefined,
        maxWidth: 'calc(100vw - 20px)',
        maxHeight: `calc(100dvh - ${PANEL_TOP_SAFE_OFFSET + EDGE_PADDING}px)`,
      }}
      className={`pointer-events-auto fixed flex flex-col ${widthClass} rounded-2xl border border-slate-700/65 bg-slate-950/80 text-slate-100 shadow-2xl backdrop-blur-md transition-shadow ${
        isDragging || resizeDir ? 'shadow-cyan-950/50 ring-2 ring-cyan-400/70' : ''
      } ${resizeDir ? 'select-none' : ''}`}
    >
      {/* Kepala panel dengan pegangan seret */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800/80 px-3 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            type="button"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onLostPointerCapture={handlePointerUp}
            onKeyDown={handleKeyDown}
            aria-label={`Pegangan geser panel ${title}. Gunakan tombol panah untuk memindahkan.`}
            className={`drag-handle rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-cyan-300 ${
              isDragging ? 'dragging bg-slate-800 text-cyan-300' : ''
            }`}
          >
            <GripVertical className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2
                id={`panel-title-${id}`}
                className="truncate text-xs font-semibold tracking-wide text-white"
              >
                {title}
              </h2>
              {badge}
            </div>
            {subtitle && (
              <p className="truncate text-[10px] text-slate-400">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="relative flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              setShowMoveMenu((v) => !v);
              setShowDragHelp(false);
            }}
            aria-label={`Tambatkan panel ${title}`}
            aria-expanded={showMoveMenu}
            className={iconBtn}
          >
            <Move className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              setShowDragHelp((v) => !v);
              setShowMoveMenu(false);
            }}
            aria-label={`Bantuan memindahkan panel ${title}`}
            aria-expanded={showDragHelp}
            className={iconBtn}
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onToggleCollapse(id)}
            aria-label={collapsed ? `Buka panel ${title}` : `Lipat panel ${title}`}
            aria-expanded={!collapsed}
            className={iconBtn}
          >
            {collapsed ? (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose(id);
              onAnnounce(`Panel ${title} ditutup`);
            }}
            aria-label={`Tutup panel ${title}`}
            className="rounded-md p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {showMoveMenu && (
            <div
              role="menu"
              aria-label={`Tambatkan panel ${title}`}
              className="absolute right-0 top-8 z-50 w-40 rounded-xl border border-slate-700 bg-slate-950/95 p-1 text-xs shadow-xl"
            >
              {(Object.keys(DOCK_LABEL) as DockCorner[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  role="menuitem"
                  onClick={() => dockTo(c)}
                  className="w-full rounded-lg px-2.5 py-1.5 text-left capitalize text-slate-200 hover:bg-slate-800"
                >
                  Tambat {DOCK_LABEL[c]}
                </button>
              ))}
              {onResize && size && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={resetSize}
                  className="mt-0.5 flex w-full items-center gap-1.5 rounded-lg border-t border-slate-800 px-2.5 py-1.5 text-left text-slate-200 hover:bg-slate-800"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Ukuran semula
                </button>
              )}
            </div>
          )}

          {showDragHelp && (
            <div className="absolute right-0 top-8 z-50 w-56 rounded-xl border border-slate-700 bg-slate-950/95 p-2.5 text-[11px] text-slate-300 shadow-xl">
              Seret ikon pegangan dengan mouse, atau fokuskan lalu tekan tombol{' '}
              <kbd className="rounded bg-slate-800 px-1">Panah</kbd> (atau{' '}
              <kbd className="rounded bg-slate-800 px-1">Shift+Panah</kbd>), atau
              gunakan menu Tambat.
              {onResize && (
                <>
                  {' '}
                  Ubah ukuran dengan menyeret tepi kanan, tepi bawah, atau sudut kanan
                  bawah (klik dua kali sudut untuk ukuran semula).
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {!collapsed && (
        <div
          className={`space-y-2.5 overflow-y-auto overscroll-contain p-3 ${
            size ? 'min-h-0 flex-1' : maxBodyHeightClass
          }`}
        >
          {children}
        </div>
      )}

      {/* Pegangan ubah ukuran: tepi kanan, tepi bawah, sudut kanan bawah */}
      {onResize && !collapsed && (
        <>
          <div
            aria-hidden="true"
            data-dir="e"
            onPointerDown={handleResizeDown}
            onPointerMove={handleResizeMove}
            onPointerUp={handleResizeUp}
            onLostPointerCapture={handleResizeUp}
            className="absolute -right-1 top-10 bottom-4 w-2 cursor-ew-resize touch-none"
          />
          <div
            aria-hidden="true"
            data-dir="s"
            onPointerDown={handleResizeDown}
            onPointerMove={handleResizeMove}
            onPointerUp={handleResizeUp}
            onLostPointerCapture={handleResizeUp}
            className="absolute -bottom-1 left-4 right-4 h-2 cursor-ns-resize touch-none"
          />
          <button
            type="button"
            data-dir="se"
            onPointerDown={handleResizeDown}
            onPointerMove={handleResizeMove}
            onPointerUp={handleResizeUp}
            onLostPointerCapture={handleResizeUp}
            onKeyDown={handleResizeKeyDown}
            onDoubleClick={resetSize}
            aria-label={`Ubah ukuran panel ${title}. Gunakan tombol panah; klik dua kali untuk ukuran semula.`}
            title="Seret untuk mengubah ukuran • klik dua kali: ukuran semula"
            className={`absolute bottom-0.5 right-0.5 flex h-4 w-4 cursor-nwse-resize touch-none items-end justify-end rounded-br-xl p-0.5 text-slate-500 hover:text-cyan-300 focus-visible:text-cyan-300 ${
              resizeDir ? 'text-cyan-300' : ''
            }`}
          >
            <svg viewBox="0 0 10 10" className="h-2.5 w-2.5" aria-hidden="true">
              <path
                d="M9 1 L1 9 M9 5 L5 9"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </>
      )}
    </section>
  );
}
