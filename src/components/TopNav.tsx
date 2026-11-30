import React from 'react';
import { Save } from 'lucide-react';

export type AppSection = 'subjects' | 'papers' | 'tutor' | 'daily';

interface TopNavProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
  onOpenSaveModal: () => void;
  saveStatusLabel: string;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeSection,
  onNavigate,
  onOpenSaveModal,
  saveStatusLabel,
}) => {
  const navItems: Array<{ id: AppSection; label: string }> = [
    { id: 'subjects', label: 'Subject Folders' },
    { id: 'papers', label: 'Past Papers' },
    { id: 'tutor', label: 'Chapter Tutor' },
    { id: 'daily', label: 'Daily 5' },
  ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('subjects')}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 hover:text-blue-800 transition-colors cursor-pointer"
        >
          PaperVault
        </button>

        {/* Zone 2: 4 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-blue-800 text-slate-950 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenSaveModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{saveStatusLabel}</span>
          </button>
        </div>
      </div>

      {/* Mobile navigation strip (compact, under sticky cap) */}
      <div className="md:hidden border-t border-slate-100 px-4 py-1.5 flex items-center justify-between gap-2 overflow-x-auto bg-white">
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                isActive ? 'bg-blue-50 text-blue-800 font-semibold' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
};
