import React from 'react';
import { Menu, Moon, Sun, Globe, ListChecks, Zap } from 'lucide-react';
import { Language, NavSection, ThemeMode } from '../types/byconverter';
import { getT } from '../i18n/translations';

interface TopBarProps {
  activeSection: NavSection;
  language: Language;
  theme: ThemeMode;
  pendingQueueCount: number;
  showManagement: boolean;
  onToggleTheme: () => void;
  onToggleLanguage: () => void;
  onOpenQueue: () => void;
  onQuickInstall: () => void;
  onOpenMobileMenu: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  language,
  theme,
  pendingQueueCount,
  showManagement,
  onToggleTheme,
  onToggleLanguage,
  onOpenQueue,
  onQuickInstall,
  onOpenMobileMenu,
}) => {
  const t = getT(language);
  const title = t.nav[activeSection];

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 sm:px-6 backdrop-blur-md dark:border-[#1E2C45] dark:bg-[#0B1120]/90">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-[#182338]"
          aria-label="Menü"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {t.appName}
          </span>
          <span className="hidden sm:inline text-slate-400 dark:text-slate-600">/</span>
          <h1 className="font-display text-[15px] font-semibold text-slate-900 dark:text-white truncate">
            {title}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={onToggleLanguage}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-[#243450] dark:bg-[#131C2E] dark:text-slate-200 dark:hover:bg-[#1C2A44]"
          title={t.topbar.switchLang}
        >
          <Globe className="h-3.5 w-3.5" />
          <span>{language === 'tr' ? 'TR / EN' : 'EN / TR'}</span>
        </button>
        <button
          onClick={onToggleTheme}
          className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-700 hover:bg-slate-100 shrink-0 dark:border-[#243450] dark:bg-[#131C2E] dark:text-slate-200 dark:hover:bg-[#1C2A44]"
          title={theme === 'dark' ? t.topbar.lightTheme : t.topbar.darkTheme}
          aria-label={theme === 'dark' ? t.topbar.lightTheme : t.topbar.darkTheme}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        {showManagement ? (
          <button
            onClick={onOpenQueue}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] whitespace-nowrap shrink-0"
          >
            <ListChecks className="h-3.5 w-3.5" />
            <span>{t.topbar.queueLabel}</span>
            {pendingQueueCount > 0 && (
              <span className="font-mono tabular-nums text-white/90">({pendingQueueCount})</span>
            )}
          </button>
        ) : (
          <button
            onClick={onQuickInstall}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] whitespace-nowrap shrink-0"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>{language === 'tr' ? "Windows'a Kur" : 'Install App'}</span>
          </button>
        )}
      </div>
    </header>
  );
};
