import React from 'react';
import {
  Home,
  Film,
  Music,
  Image as ImageIcon,
  FileText,
  Wrench,
  Archive,
  ShieldCheck,
  ListChecks,
  History,
  FolderTree,
  Settings,
  X,
} from 'lucide-react';
import { Language, NavSection } from '../types/byconverter';
import { getT } from '../i18n/translations';
import { ByConverterLogo } from './ByConverterLogo';

interface SidebarProps {
  activeSection: NavSection;
  onSelect: (section: NavSection) => void;
  language: Language;
  pendingQueueCount: number;
  showManagement: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelect,
  language,
  pendingQueueCount,
  showManagement,
  mobileOpen,
  onCloseMobile,
}) => {
  const t = getT(language);

  const groups: Array<{
    label: string;
    items: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }>;
  }> = [
    {
      label: t.groups.converters,
      items: [
        { id: 'home', label: t.nav.home, icon: Home },
        { id: 'video', label: t.nav.video, icon: Film },
        { id: 'audio', label: t.nav.audio, icon: Music },
        { id: 'image', label: t.nav.image, icon: ImageIcon },
        { id: 'pdf', label: t.nav.pdf, icon: FileText },
      ],
    },
    {
      label: t.groups.utilities,
      items: [
        { id: 'tools', label: t.nav.tools, icon: Wrench },
        { id: 'archive', label: t.nav.archive, icon: Archive },
        { id: 'repair', label: t.nav.repair, icon: ShieldCheck },
      ],
    },
    ...(showManagement
      ? [
          {
            label: t.groups.system,
            items: [
              { id: 'queue' as NavSection, label: t.nav.queue, icon: ListChecks },
              { id: 'history' as NavSection, label: t.nav.history, icon: History },
              { id: 'architecture' as NavSection, label: t.nav.architecture, icon: FolderTree },
              { id: 'settings' as NavSection, label: t.nav.settings, icon: Settings },
            ],
          },
        ]
      : []),
  ];

  const content = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white dark:border-[#1E2C45] dark:bg-[#0D1526]">
      <div className="flex h-16 shrink-0 items-center justify-between px-5 border-b border-slate-200/80 dark:border-[#1E2C45]">
        <button
          onClick={() => {
            onSelect('home');
            onCloseMobile();
          }}
          className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg"
          aria-label={t.appName}
        >
          <ByConverterLogo />
        </button>
        <button
          onClick={onCloseMobile}
          className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#182338]"
          aria-label="Kapat"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {groups.map((group) => (
          <div key={group.label}>
            <div className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-slate-500 dark:text-slate-400">
              {group.label}
            </div>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <li key={item.id}>
                    <button
                      onClick={() => {
                        onSelect(item.id);
                        onCloseMobile();
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-[13.5px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                        active
                          ? 'bg-[#2563EB]/10 text-[#2563EB] dark:bg-[#2563EB]/18 dark:text-[#38BDF8]'
                          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#182338] dark:hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="h-[17px] w-[17px] shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'queue' && pendingQueueCount > 0 && (
                        <span className="font-mono text-xs tabular-nums font-semibold text-[#2563EB] dark:text-[#22D3EE]">
                          {pendingQueueCount}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[252px] shrink-0 h-screen sticky top-0">{content}</aside>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50" onClick={onCloseMobile} />
          <div className="relative z-10 w-[264px] h-full">{content}</div>
        </div>
      )}
    </>
  );
};
