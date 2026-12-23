import React from 'react';
import { Info } from 'lucide-react';

interface DesktopBoundaryNoticeProps {
  title: string;
  description: string;
}

export const DesktopBoundaryNotice: React.FC<DesktopBoundaryNoticeProps> = ({
  title,
  description,
}) => {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3 text-sm dark:border-[#23324D] dark:bg-[#131C2E]/80">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB] dark:text-[#22D3EE]" />
      <div className="space-y-0.5">
        <div className="font-medium text-slate-900 dark:text-slate-100">{title}</div>
        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">{description}</p>
      </div>
    </div>
  );
};
