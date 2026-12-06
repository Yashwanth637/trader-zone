import React, { useEffect, useRef, useState } from 'react';
import { GripVertical, Star, X } from 'lucide-react';
import { getCapturedToolSvg, getToolMeta } from '../../lib/drawingToolsCatalog';
import { useFavoriteDrawings } from '../../lib/favoriteDrawings';

const POSITION_STORAGE_KEY = 'traderzone_favorites_bar_pos';

interface FavoriteDrawingsBarProps {
  theme: 'dark' | 'light';
  onSelectTool: (toolKey: string) => void;
  activeTool?: string | null;
}

interface BarPosition {
  x: number;
  y: number;
}

export const FavoriteDrawingsBar: React.FC<FavoriteDrawingsBarProps> = ({
  theme,
  onSelectTool,
  activeTool
}) => {
  const { favorites, showFavoritesBar, toggleFavorite, toggleShowBar } = useFavoriteDrawings();
  const barRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const [pos, setPos] = useState<BarPosition | null>(() => {
    try {
      const raw = localStorage.getItem(POSITION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          return parsed;
        }
      }
    } catch (_) {}
    return null;
  });

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current || !barRef.current) return;
      const parent = barRef.current.offsetParent as HTMLElement | null;
      const dx = e.clientX - draggingRef.current.startX;
      const dy = e.clientY - draggingRef.current.startY;
      let nextX = draggingRef.current.origX + dx;
      let nextY = draggingRef.current.origY + dy;

      if (parent) {
        const maxX = Math.max(56, parent.clientWidth - barRef.current.offsetWidth - 80);
        const maxY = Math.max(44, parent.clientHeight - barRef.current.offsetHeight - 34);
        nextX = Math.max(56, Math.min(nextX, maxX));
        nextY = Math.max(44, Math.min(nextY, maxY));
      }

      setPos({ x: nextX, y: nextY });
    };

    const handleMouseUp = () => {
      if (!draggingRef.current) return;
      draggingRef.current = null;
      setPos((current) => {
        if (current) {
          try {
            localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(current));
          } catch (_) {}
        }
        return current;
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const handleDragStart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!barRef.current) return;
    const rect = barRef.current.getBoundingClientRect();
    const parent = barRef.current.offsetParent as HTMLElement | null;
    const parentRect = parent?.getBoundingClientRect() ?? { left: 0, top: 0 };
    const currentX = pos?.x ?? rect.left - parentRect.left;
    const currentY = pos?.y ?? rect.top - parentRect.top;

    draggingRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: currentX,
      origY: currentY
    };
  };

  const isDark = theme === 'dark';

  const positionStyle: React.CSSProperties = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px` }
    : { left: '62px', bottom: '38px' };

  // Compact star toggle at bottom-left of chart when unselected
  if (!showFavoritesBar) {
    return (
      <div
        ref={barRef}
        className="absolute z-20 select-none"
        style={positionStyle}
      >
        <button
          type="button"
          onClick={() => toggleShowBar(true)}
          title="Show Favorite Drawing Tools"
          className={`flex items-center justify-center w-8 h-8 rounded-lg border shadow-md backdrop-blur-sm transition-all cursor-pointer ${
            isDark
              ? 'bg-[#1e222d]/90 border-white/10 text-slate-300 hover:text-amber-400 hover:border-amber-400/40'
              : 'bg-white/95 border-slate-200 text-slate-600 hover:text-amber-500 hover:border-amber-400/60'
          }`}
        >
          <Star className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div
      ref={barRef}
      style={positionStyle}
      className={`absolute z-20 flex items-center gap-0.5 px-1.5 py-1 rounded-lg border shadow-xl backdrop-blur-md select-none transition-colors ${
        isDark
          ? 'bg-[#1e222d]/95 border-[#2a2e39] text-slate-200'
          : 'bg-white/95 border-slate-200 text-slate-700'
      }`}
    >
      {/* Drag Handle */}
      <button
        type="button"
        onMouseDown={handleDragStart}
        title="Drag Favorite Toolbar"
        className={`flex items-center justify-center w-4 h-7 rounded cursor-grab active:cursor-grabbing ${
          isDark ? 'text-slate-500 hover:text-slate-300' : 'text-slate-400 hover:text-slate-600'
        }`}
      >
        <GripVertical className="w-3.5 h-3.5" />
      </button>

      {/* Active Star Toggle (click to hide favorites toolbar) */}
      <button
        type="button"
        onClick={() => toggleShowBar(false)}
        title="Unselect Star to Hide Favorites Toolbar"
        className={`flex items-center justify-center w-7 h-7 rounded transition-colors cursor-pointer ${
          isDark
            ? 'text-amber-400 bg-amber-400/10 hover:bg-amber-400/20'
            : 'text-amber-500 bg-amber-500/10 hover:bg-amber-500/20'
        }`}
      >
        <Star className="w-4 h-4 fill-current" />
      </button>

      <div className={`w-px h-4 mx-0.5 ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />

      {favorites.length === 0 ? (
        <span
          className={`px-2 text-[11px] whitespace-nowrap ${
            isDark ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          Click ☆ in drawing menus to pin favorites
        </span>
      ) : (
        <div className="flex items-center gap-0.5 flex-wrap max-w-[520px]">
          {favorites.map((toolKey) => {
            const meta = getToolMeta(toolKey);
            const capturedSvg = getCapturedToolSvg(toolKey);
            const isActive = activeTool === toolKey;

            return (
              <div key={toolKey} className="relative group/fav flex items-center">
                <button
                  type="button"
                  onClick={() => onSelectTool(toolKey)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    toggleFavorite(toolKey);
                  }}
                  title={`${meta.label} (Right-click to unfavorite)`}
                  className={`flex items-center justify-center w-7 h-7 rounded transition-all cursor-pointer ${
                    isActive
                      ? 'bg-blue-500/20 text-blue-500 ring-1 ring-blue-500/40'
                      : isDark
                      ? 'text-slate-200 hover:bg-white/10 hover:text-white'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                  }`}
                >
                  {capturedSvg ? (
                    <span
                      className="flex items-center justify-center w-[18px] h-[18px] [&_svg]:w-[18px] [&_svg]:h-[18px] [&_svg]:fill-current [&_svg]:stroke-current"
                      dangerouslySetInnerHTML={{ __html: capturedSvg }}
                    />
                  ) : (
                    <svg
                      viewBox="0 0 22 22"
                      className="w-[18px] h-[18px]"
                      dangerouslySetInnerHTML={{ __html: meta.svgPath }}
                    />
                  )}
                </button>

                {/* Quick Unstar pill on hover */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    toggleFavorite(toolKey);
                  }}
                  title={`Remove ${meta.label} from favorites`}
                  className={`hidden group-hover/fav:flex items-center justify-center absolute -top-1.5 -right-1 w-3.5 h-3.5 rounded-full shadow-sm border cursor-pointer ${
                    isDark
                      ? 'bg-[#2a2e39] border-white/15 text-slate-300 hover:bg-rose-500 hover:text-white'
                      : 'bg-white border-slate-300 text-slate-600 hover:bg-rose-500 hover:text-white'
                  }`}
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default FavoriteDrawingsBar;
