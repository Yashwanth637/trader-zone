import React, { useState, useRef, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import logoImg from '../../assets/logo.png';
import {
  LayoutDashboard,
  Calendar,
  History,
  Sparkles,
  TrendingUp,
  FileText,
  PlayCircle,
  Share2,
  Tv,
  CandlestickChart,
  Clock,
  Sliders,
  ChevronDown,
  Layers,
  ChevronLeft,
  ChevronRight,
  Target,
  Flame,
  CalendarDays,
  LayoutGrid,
  Plus,
  LucideIcon
} from 'lucide-react';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
  onOpenAddTrade?: () => void;
}

interface SidebarNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: 'version' | 'live';
}

const MAIN_NAV_ITEMS: SidebarNavItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/terminal', label: 'Web Terminal', icon: Tv },
  { to: '/trading-chart', label: 'Trading Chart', icon: CandlestickChart },
  { to: '/trades', label: 'Trade History', icon: History },
  { to: '/journal', label: 'Journal', icon: Calendar },
  { to: '/ai-2', label: 'Trader Zone AI', icon: Sparkles, badge: 'version' },
  { to: '/hot-topics', label: 'Hot Topics', icon: Flame },
  { to: '/calendar', label: 'Event Calendar', icon: CalendarDays, badge: 'live' },
  { to: '/heatmap', label: 'Market Heatmap', icon: LayoutGrid, badge: 'live' },
  { to: '/progress-tracker', label: '100 Trades Challenge', icon: Target },
  { to: '/market-hours', label: 'Market Hours', icon: Clock },
  { to: '/broker-hub', label: 'Broker Hub', icon: Layers },
  { to: '/settings', label: 'Settings', icon: Sliders }
];

const ANALYTICS_NAV_ITEMS: SidebarNavItem[] = [
  { to: '/analytics', label: 'Performance', icon: TrendingUp },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/day-view', label: 'Day View', icon: Calendar },
  { to: '/strategies', label: 'Strategies', icon: Layers },
  { to: '/replay', label: 'Trade Replay', icon: PlayCircle },
  { to: '/share-cards', label: 'Share Cards', icon: Share2 }
];

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onMobileClose,
  onOpenAddTrade
}) => {
  const { user } = useAuth();
  const [analyticsOpen, setAnalyticsOpen] = useState(true);

  const desktopSidebarRef = useRef<HTMLElement>(null);
  const mobileSidebarRef = useRef<HTMLDivElement>(null);
  const desktopScrollRef = useRef<HTMLDivElement>(null);
  const mobileScrollRef = useRef<HTMLDivElement>(null);

  // Independent Scrolling Isolation:
  // When hovering on the sidebar, wheel events only scroll the sidebar
  // and are strictly prevented from bubbling or chaining to the main page / document.
  useEffect(() => {
    const bindWheelIsolation = (
      wrapper: HTMLElement | null,
      scroller: HTMLDivElement | null
    ) => {
      if (!wrapper || !scroller) return () => {};

      const handleWheel = (e: WheelEvent) => {
        const { deltaY } = e;
        if (deltaY === 0) return;

        const { scrollTop, scrollHeight, clientHeight } = scroller;
        const maxScrollTop = scrollHeight - clientHeight;
        const canScrollUp = scrollTop > 0;
        const canScrollDown = scrollTop < maxScrollTop - 1;

        // If hovering on sidebar header or footer (outside scroller)
        if (e.target && !scroller.contains(e.target as Node)) {
          if ((deltaY > 0 && canScrollDown) || (deltaY < 0 && canScrollUp)) {
            scroller.scrollTop += deltaY;
          }
          e.preventDefault();
          return;
        }

        // Prevent scroll chaining past top or bottom of sidebar
        if (deltaY < 0 && !canScrollUp) {
          e.preventDefault();
        } else if (deltaY > 0 && !canScrollDown) {
          e.preventDefault();
        }
      };

      wrapper.addEventListener('wheel', handleWheel, { passive: false });
      return () => {
        wrapper.removeEventListener('wheel', handleWheel);
      };
    };

    const cleanupDesktop = bindWheelIsolation(desktopSidebarRef.current, desktopScrollRef.current);
    const cleanupMobile = bindWheelIsolation(mobileSidebarRef.current, mobileScrollRef.current);

    return () => {
      cleanupDesktop();
      cleanupMobile();
    };
  }, [mobileOpen, collapsed]);

  const navClass = (isActive: boolean, isCollapsed: boolean) =>
    `sidebar-nav-item ${isActive ? 'active' : ''} ${isCollapsed ? 'justify-center !px-0 !w-10 !h-10 mx-auto' : ''}`;

  const renderBadge = (badge?: 'version' | 'live') => {
    if (badge === 'version') {
      return <span className="sidebar-badge sidebar-badge-version">2.0</span>;
    }
    if (badge === 'live') {
      return (
        <span className="sidebar-badge sidebar-badge-live">
          <span className="sidebar-badge-dot" />
          LIVE
        </span>
      );
    }
    return null;
  };

  const renderSidebar = (scrollerRef: React.RefObject<HTMLDivElement>, isMobileDrawer = false) => {
    const isCollapsed = collapsed && !isMobileDrawer;

    return (
      <div className="flex flex-col h-full sidebar-container">
        {/* Brand Header */}
        <div className="flex items-center justify-between h-16 px-4 shrink-0">
          {!isCollapsed ? (
            <NavLink to="/dashboard" onClick={onMobileClose} className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-xl overflow-hidden border border-[var(--sidebar-border)] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform bg-[var(--sidebar-bg)] shrink-0">
                <img src={logoImg} alt="Trader Zone Logo" className="w-full h-full object-cover" />
              </div>
              <div className="flex items-baseline text-[16px] tracking-tight uppercase">
                <span className="font-black text-[var(--text-hover)]">Trader</span>
                <span className="font-normal text-[var(--text-inactive)] ml-1">Zone</span>
              </div>
            </NavLink>
          ) : (
            <NavLink to="/dashboard" onClick={onMobileClose} className="mx-auto" title="Trader Zone">
              <div className="w-9 h-9 rounded-xl overflow-hidden border border-[var(--sidebar-border)] flex items-center justify-center shadow-sm hover:scale-105 transition-transform bg-[var(--sidebar-bg)] shrink-0">
                <img src={logoImg} alt="Trader Zone Logo" className="w-full h-full object-cover" />
              </div>
            </NavLink>
          )}
        </div>

        {/* Signature FundedFirm Double-Shell CTA Pill (+ Add Trade) */}
        {onOpenAddTrade && (
          <div className={`px-3.5 pb-3 shrink-0 ${isCollapsed ? 'flex justify-center' : ''}`}>
            {!isCollapsed ? (
              <button
                type="button"
                onClick={() => {
                  onOpenAddTrade();
                  onMobileClose();
                }}
                className="sidebar-cta-pill"
              >
                <span className="sidebar-cta-pill-inner">
                  <Plus className="w-4 h-4" strokeWidth={2.4} />
                  <span>Add Trade</span>
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAddTrade}
                title="Add Trade"
                className="sidebar-cta-pill !w-10 !h-10"
              >
                <span className="sidebar-cta-pill-inner !px-0">
                  <Plus className="w-4 h-4" strokeWidth={2.4} />
                </span>
              </button>
            )}
          </div>
        )}

        {/* Navigation Links - Isolated Scroll Area */}
        <div
          ref={scrollerRef}
          className="flex-1 sidebar-scroll-area px-3 py-1.5 space-y-1 overscroll-contain"
        >
          {/* MAIN Section */}
          {!isCollapsed && <div className="sidebar-section-label">MAIN</div>}

          <div className="space-y-1">
            {MAIN_NAV_ITEMS.map(({ to, label, icon: Icon, badge }) => (
              <NavLink
                key={to}
                to={to}
                onClick={onMobileClose}
                className={({ isActive }) => navClass(isActive, isCollapsed)}
                title={isCollapsed ? label : undefined}
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span className="sidebar-active-sparkles" aria-hidden="true" />}
                    <Icon className="shrink-0" strokeWidth={1.65} />
                    {!isCollapsed && (
                      badge ? (
                        <div className="flex items-center justify-between w-full min-w-0">
                          <span className="truncate">{label}</span>
                          {renderBadge(badge)}
                        </div>
                      ) : (
                        <span className="truncate">{label}</span>
                      )
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </div>

          <div className="pt-3">
            {/* ANALYTICS Collapsible Section */}
            {!isCollapsed && (
              <button
                type="button"
                onClick={() => setAnalyticsOpen(!analyticsOpen)}
                className={`w-full flex items-center justify-between sidebar-section-label sidebar-analytics-toggle cursor-pointer hover:text-[var(--text-hover)] transition-colors ${
                  analyticsOpen ? 'expanded' : ''
                }`}
              >
                <span>ANALYTICS</span>
                <ChevronDown className="sidebar-chevron" strokeWidth={1.8} />
              </button>
            )}

            <div className={`sidebar-submenu ${isCollapsed || analyticsOpen ? 'open' : ''}`}>
              <div className="sidebar-submenu-inner py-1 space-y-1">
                {ANALYTICS_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={onMobileClose}
                    className={({ isActive }) =>
                      `${isActive ? 'active' : ''} ${isCollapsed ? 'justify-center !px-0 !w-10 !h-10 mx-auto' : ''}`
                    }
                    title={isCollapsed ? label : undefined}
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <span className="sidebar-active-sparkles" aria-hidden="true" />}
                        <Icon className="shrink-0" strokeWidth={1.65} />
                        {!isCollapsed && <span className="truncate">{label}</span>}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Footer User Info */}
        {!isCollapsed && (
          <div className="sidebar-footer mt-auto px-3 py-2.5 border-t border-[var(--sidebar-border)] shrink-0">
            <NavLink
              to={user ? '/settings' : '/login'}
              onClick={onMobileClose}
              className="p-2 rounded-xl hover:bg-[var(--item-hover-bg)] transition-colors block group"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[var(--badge-version-bg)] border border-[var(--badge-version-border)] flex items-center justify-center text-[var(--badge-version-text)] font-bold text-xs shadow-sm shrink-0">
                  {user?.name ? user.name.slice(0, 2).toUpperCase() : 'TZ'}
                </div>
                <div className="overflow-hidden">
                  <div className="text-[12.5px] font-semibold text-[var(--text-hover)] truncate">
                    {user ? user.name : 'Guest Trader'}
                  </div>
                  <div className="text-[10.5px] text-[var(--text-sub-item)] truncate">
                    {user ? user.email : 'Click to Sign In / Sync'}
                  </div>
                </div>
              </div>
            </NavLink>
          </div>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        ref={desktopSidebarRef}
        className={`hidden md:block fixed top-0 left-0 h-screen z-[45] transition-all duration-300 overflow-visible ${
          collapsed ? 'w-16' : 'w-[252px]'
        }`}
        style={{ width: collapsed ? '4rem' : 'var(--sidebar-width, 252px)' }}
      >
        {renderSidebar(desktopScrollRef, false)}

        {/* Reference-Style Floating Edge Collapse Toggle Pill */}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="sidebar-collapse-btn hidden md:flex items-center justify-center w-6 h-6 rounded-md absolute top-5 -right-3 z-40 transition-colors cursor-pointer"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onMobileClose}
          />
          <div
            ref={mobileSidebarRef}
            className="relative w-[252px] h-full sidebar-container shadow-2xl z-10 animate-in slide-in-from-left duration-200 overflow-hidden"
          >
            {renderSidebar(mobileScrollRef, true)}
          </div>
        </div>
      )}
    </>
  );
};
