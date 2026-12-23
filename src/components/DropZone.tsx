import React, { useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';

interface DropZoneProps {
  title: string;
  subtitle: string;
  buttonLabel: string;
  accept?: string;
  multiple?: boolean;
  compact?: boolean;
  onFilesSelected: (files: File[]) => void;
}

export const DropZone: React.FC<DropZoneProps> = ({
  title,
  subtitle,
  buttonLabel,
  accept,
  multiple = true,
  compact = false,
  onFilesSelected,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    onFilesSelected(Array.from(list));
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`group relative flex w-full cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
        compact ? 'px-6 py-8' : 'px-8 py-14'
      } ${
        isDragging
          ? 'border-[#2563EB] bg-[#2563EB]/8 dark:border-[#06B6D4] dark:bg-[#06B6D4]/10'
          : 'border-slate-300 bg-white hover:border-[#2563EB]/70 hover:bg-slate-50/70 dark:border-[#283856] dark:bg-[#131C2E] dark:hover:border-[#06B6D4]/60 dark:hover:bg-[#182338]'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      <div
        className={`mb-4 flex items-center justify-center rounded-2xl transition-transform group-hover:-translate-y-0.5 ${
          compact ? 'h-12 w-12' : 'h-14 w-14'
        } ${
          isDragging
            ? 'bg-[#2563EB] text-white dark:bg-[#06B6D4] dark:text-[#080D19]'
            : 'bg-[#2563EB]/10 text-[#2563EB] dark:bg-[#06B6D4]/12 dark:text-[#22D3EE]'
        }`}
      >
        <UploadCloud className={compact ? 'h-6 w-6' : 'h-7 w-7'} strokeWidth={1.8} />
      </div>
      <h3 className={`font-display font-semibold text-slate-900 dark:text-white ${compact ? 'text-base' : 'text-lg'}`}>
        {title}
      </h3>
      <p className="mt-1.5 max-w-xl text-sm text-slate-600 dark:text-slate-400">{subtitle}</p>
      <span className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1D4ED8] whitespace-nowrap">
        {buttonLabel}
      </span>
    </div>
  );
};
