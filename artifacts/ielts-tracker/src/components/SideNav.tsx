import React, { useState } from 'react';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import type { LucideIcon } from 'lucide-react';

type NavItem<T extends string> = { id: T; label: string; icon: LucideIcon; badge?: number };

/* ─── SIDE NAV — shared by desktop sidebar and mobile drawer. A single
   indicator glides between items; items rise in with a stagger. ────────── */
export function SideNav<T extends string>({ tabs, activeTab, onTab, collapsed = false }: {
  tabs: NavItem<T>[]; activeTab: T; onTab: (t: T) => void; collapsed?: boolean;
}) {
  const inner = React.useRef<HTMLDivElement>(null);
  const refs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const [ind, setInd] = useState<{ top: number; height: number } | null>(null);
  const measure = React.useCallback(() => {
    const el = refs.current[activeTab as string];
    setInd(el ? { top: el.offsetTop, height: el.offsetHeight } : null);
  }, [activeTab]);
  React.useLayoutEffect(() => { measure(); }, [measure, collapsed, tabs.length]);
  React.useEffect(() => {
    const n = inner.current;
    if (!n || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(n);
    return () => ro.disconnect();
  }, [measure]);
  return (
    <div className={`sb-nav flex-1 overflow-y-auto px-3 ${collapsed ? 'sb-collapsed' : ''}`}>
      {!collapsed && <p className="sb-eyebrow">Menu</p>}
      <nav ref={inner} className="relative flex flex-col gap-1 pb-3" aria-label="Section navigation">
        {ind && <span aria-hidden="true" className="sb-ind" style={{ transform: `translateY(${ind.top}px)`, height: ind.height }} />}
        {tabs.map((tab, i) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          const button = (
            <button
              key={tab.id}
              ref={el => { refs.current[tab.id as string] = el; }}
              onClick={() => onTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`sb-item ${isActive ? 'on' : ''}`}
              style={{ animationDelay: `${80 + i * 45}ms` }}
            >
              <Icon className="sb-ico shrink-0" />
              {!collapsed && <span className="sb-label truncate">{tab.label}</span>}
              {!collapsed && (tab.badge ?? 0) > 0 && (
                tab.badge === 1
                  ? <span className="sb-dot" />
                  : <span className="sb-badge">{tab.badge}</span>
              )}
            </button>
          );
          if (!collapsed) return button;
          return (
            <Tooltip key={tab.id} delayDuration={200}>
              <TooltipTrigger asChild>{button}</TooltipTrigger>
              <TooltipContent side="right">{tab.label}{(tab.badge ?? 0) > 0 ? ` · ${tab.badge}` : ''}</TooltipContent>
            </Tooltip>
          );
        })}
      </nav>
    </div>
  );
}

