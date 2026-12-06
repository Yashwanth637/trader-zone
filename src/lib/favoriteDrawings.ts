import { useEffect, useState } from 'react';
import { captureToolSvg, resolveToolKeyFromElement } from './drawingToolsCatalog';

const FAVORITES_STORAGE_KEY = 'traderzone_favorite_drawings';
const SHOW_FAVORITES_BAR_KEY = 'traderzone_show_favorites_bar';

const DEFAULT_FAVORITES: string[] = [
  'segment',
  'horizontalStraightLine',
  'fibonacciLine',
  'rect',
  'longPosition',
  'shortPosition'
];

type Listener = () => void;

const listeners = new Set<Listener>();

function loadInitialFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((x) => typeof x === 'string');
      }
    }
  } catch (_) {}
  return [...DEFAULT_FAVORITES];
}

function loadInitialShowBar(): boolean {
  try {
    const raw = localStorage.getItem(SHOW_FAVORITES_BAR_KEY);
    if (raw !== null) {
      return raw === 'true';
    }
  } catch (_) {}
  return false;
}

let favoriteDrawingsState: string[] = loadInitialFavorites();
let showFavoritesBarState: boolean = loadInitialShowBar();

function notifyListeners(): void {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch (_) {}
  });
}

export function getFavoriteDrawings(): string[] {
  return favoriteDrawingsState;
}

export function getShowFavoritesBar(): boolean {
  return showFavoritesBarState;
}

export function isFavoriteDrawing(toolKey: string): boolean {
  return favoriteDrawingsState.includes(toolKey);
}

export function toggleFavoriteDrawing(toolKey: string): void {
  if (!toolKey) return;
  if (favoriteDrawingsState.includes(toolKey)) {
    favoriteDrawingsState = favoriteDrawingsState.filter((k) => k !== toolKey);
  } else {
    favoriteDrawingsState = [...favoriteDrawingsState, toolKey];
  }
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoriteDrawingsState));
  } catch (_) {}
  notifyListeners();
}

export function setFavoriteDrawingsOrder(next: string[]): void {
  favoriteDrawingsState = [...next];
  try {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoriteDrawingsState));
  } catch (_) {}
  notifyListeners();
}

export function toggleShowFavoritesBar(force?: boolean): void {
  showFavoritesBarState = typeof force === 'boolean' ? force : !showFavoritesBarState;
  try {
    localStorage.setItem(SHOW_FAVORITES_BAR_KEY, String(showFavoritesBarState));
  } catch (_) {}
  notifyListeners();
}

export function subscribeFavorites(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useFavoriteDrawings() {
  const [favorites, setFavorites] = useState<string[]>(() => getFavoriteDrawings());
  const [showFavoritesBar, setShowFavoritesBar] = useState<boolean>(() => getShowFavoritesBar());

  useEffect(() => {
    const sync = () => {
      setFavorites(getFavoriteDrawings());
      setShowFavoritesBar(getShowFavoritesBar());
    };
    sync();
    return subscribeFavorites(sync);
  }, []);

  return {
    favorites,
    showFavoritesBar,
    toggleFavorite: toggleFavoriteDrawing,
    toggleShowBar: toggleShowFavoritesBar,
    isFavorite: (key: string) => favorites.includes(key)
  };
}

function createStarSvgMarkup(filled: boolean, size = 14): string {
  if (filled) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="#f59e0b" stroke="#f59e0b" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;
  }
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;
}

/**
 * Enhances a mounted `.klinecharts-pro-drawing-bar` DOM element with:
 * 1) Interactive Star (☆ / ★) buttons on every drawing tool menu item
 * 2) A Star toggle button at the bottom of the left drawing sidebar
 * 3) Live SVG icon scraping for pixel-exact icons in the floating bar
 */
export function attachDrawingBarFavorites(containerEl: HTMLElement): () => void {
  let observer: MutationObserver | null = null;
  let barEl: HTMLElement | null = null;
  let bottomWrapper: HTMLElement | null = null;
  let bottomStarBtn: HTMLElement | null = null;
  let isSyncingDom = false;

  const updateStarButtonsVisuals = () => {
    if (!barEl) return;
    const menuBtns = barEl.querySelectorAll<HTMLButtonElement>('.tv-menu-star-btn');
    menuBtns.forEach((btn) => {
      const key = btn.getAttribute('data-tool-key') || '';
      const active = isFavoriteDrawing(key);
      const stateStr = String(active);
      if (btn.getAttribute('data-star-active') !== stateStr) {
        btn.setAttribute('data-star-active', stateStr);
        btn.classList.toggle('is-favorited', active);
        btn.setAttribute('title', active ? 'Remove from favorites' : 'Add to favorites');
        btn.innerHTML = createStarSvgMarkup(active, 13);
      }
    });

    if (bottomStarBtn) {
      const show = getShowFavoritesBar();
      const showStr = String(show);
      if (bottomStarBtn.getAttribute('data-star-active') !== showStr) {
        bottomStarBtn.setAttribute('data-star-active', showStr);
        bottomStarBtn.classList.toggle('is-active', show);
        bottomStarBtn.setAttribute(
          'title',
          show ? 'Hide Favorite Drawing Tools' : 'Show Favorite Drawing Tools'
        );
        bottomStarBtn.innerHTML = createStarSvgMarkup(show, 17);
      }
    }
  };

  const enhanceMenuLists = () => {
    if (!barEl) return;
    const listItems = barEl.querySelectorAll<HTMLLIElement>('.list li');
    listItems.forEach((li) => {
      const toolKey = resolveToolKeyFromElement(li);
      if (!toolKey) return;

      const svgEl = li.querySelector('svg');
      if (svgEl) captureToolSvg(toolKey, svgEl);

      if (li.querySelector('.tv-menu-star-btn')) return;

      li.classList.add('tv-drawing-menu-li');
      const starBtn = document.createElement('button');
      starBtn.type = 'button';
      starBtn.className = 'tv-menu-star-btn';
      starBtn.setAttribute('data-tool-key', toolKey);

      const active = isFavoriteDrawing(toolKey);
      starBtn.setAttribute('data-star-active', String(active));
      starBtn.classList.toggle('is-favorited', active);
      starBtn.setAttribute('title', active ? 'Remove from favorites' : 'Add to favorites');
      starBtn.innerHTML = createStarSvgMarkup(active, 13);

      // Prevent blur on parent .item from closing the popover when clicking star
      starBtn.addEventListener('mousedown', (e) => {
        e.preventDefault();
        e.stopPropagation();
      });
      starBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavoriteDrawing(toolKey);
      });

      li.appendChild(starBtn);
    });
  };

  const ensureBottomStarButton = () => {
    if (!barEl) return;
    if (barEl.querySelector('.tv-sidebar-star-wrapper')) return;

    bottomWrapper = document.createElement('div');
    bottomWrapper.className = 'tv-sidebar-star-wrapper';

    const split = document.createElement('span');
    split.className = 'split-line';
    split.style.marginTop = '0';
    split.style.marginBottom = '6px';

    bottomStarBtn = document.createElement('div');
    bottomStarBtn.className = 'item tv-sidebar-star-btn';
    bottomStarBtn.setAttribute('role', 'button');
    bottomStarBtn.setAttribute('tabindex', '0');

    bottomStarBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      toggleShowFavoritesBar();
    });

    const initialShow = getShowFavoritesBar();
    bottomStarBtn.setAttribute('data-star-active', String(initialShow));
    bottomStarBtn.innerHTML = createStarSvgMarkup(initialShow, 17);
    bottomStarBtn.classList.toggle('is-active', initialShow);
    bottomStarBtn.setAttribute(
      'title',
      initialShow ? 'Hide Favorite Drawing Tools' : 'Show Favorite Drawing Tools'
    );

    bottomWrapper.appendChild(split);
    bottomWrapper.appendChild(bottomStarBtn);
    barEl.appendChild(bottomWrapper);
  };

  const syncDomSafely = () => {
    if (isSyncingDom || !barEl) return;
    isSyncingDom = true;
    observer?.disconnect();
    try {
      ensureBottomStarButton();
      enhanceMenuLists();
      updateStarButtonsVisuals();
    } finally {
      observer?.observe(barEl, { childList: true, subtree: true });
      isSyncingDom = false;
    }
  };

  const initIfReady = () => {
    const found = containerEl.querySelector<HTMLElement>('.klinecharts-pro-drawing-bar');
    if (!found) return false;
    barEl = found;

    observer = new MutationObserver(() => {
      syncDomSafely();
    });

    syncDomSafely();
    return true;
  };

  let retryTimer: ReturnType<typeof setInterval> | null = null;
  if (!initIfReady()) {
    retryTimer = setInterval(() => {
      if (initIfReady() && retryTimer) {
        clearInterval(retryTimer);
        retryTimer = null;
      }
    }, 80);
  }

  const unsub = subscribeFavorites(() => {
    updateStarButtonsVisuals();
  });

  return () => {
    unsub();
    if (retryTimer) clearInterval(retryTimer);
    if (observer) observer.disconnect();
    if (bottomWrapper && bottomWrapper.parentElement) {
      bottomWrapper.parentElement.removeChild(bottomWrapper);
    }
  };
}
