import React, { useState } from 'react';

interface ByConverterLogoProps {
  compact?: boolean;
}

const APP_ICON_URL = './src/assets/images/byconverter_app_icon_1797949261412.jpg';

export const ByConverterLogo: React.FC<ByConverterLogoProps> = ({ compact = false }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="flex items-center gap-3 select-none">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#0B1120] ring-1 ring-slate-300/60 dark:ring-[#2A3E63]/80 shadow-sm shadow-[#2563EB]/20">
        {!imgFailed ? (
          <img
            src={APP_ICON_URL}
            alt="ByConverter"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full scale-[1.28] object-cover"
          />
        ) : (
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="text-[#22D3EE]"
          >
            <path
              d="M4.5 7.5H15.5L12.5 4.5"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M19.5 16.5H8.5L11.5 19.5"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
      {!compact && (
        <span className="font-display text-[17px] font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
          By<span className="text-[#2563EB] dark:text-[#22D3EE]">Converter</span>
        </span>
      )}
    </div>
  );
};
