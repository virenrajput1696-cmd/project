import React from 'react';
import { ArrowRight, BookOpen, Calculator, Code2, Globe, Landmark, LineChart, Briefcase } from 'lucide-react';
import { LEVELS, PAST_SIX_YEARS, SUBJECT_FOLDERS } from '../data/curriculum';
import { StudentProfile, SubjectId } from '../types';
import { getTodayDateKey } from '../utils/storage';

interface SubjectFoldersViewProps {
  profile: StudentProfile;
  onOpenFolder: (subjectId: SubjectId) => void;
  onOpenDailyFive: () => void;
}

const SUBJECT_ICONS: Record<SubjectId, React.FC<{ className?: string }>> = {
  bst: Briefcase,
  economics: LineChart,
  accounts: Landmark,
  spanish: Globe,
  maths: Calculator,
  english: BookOpen,
  ict: Code2,
};

export const SubjectFoldersView: React.FC<SubjectFoldersViewProps> = ({
  profile,
  onOpenFolder,
  onOpenDailyFive,
}) => {
  const todayKey = getTodayDateKey();
  const todayAttemptsCount = Object.values(profile.dailyChallenges)
    .filter((c) => c.dateKey === todayKey)
    .reduce((sum, c) => sum + Object.values(c.attempts).filter((a) => a.isSubmitted).length, 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
      {/* Hero / Student Welcome Summary */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="max-w-2xl">
          <div className="text-xs font-mono text-slate-500">
            Student Archive · {profile.email} · {PAST_SIX_YEARS[PAST_SIX_YEARS.length - 1]}–{PAST_SIX_YEARS[0]} Papers
          </div>
          <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
            Welcome back, {profile.name}. Choose a subject folder to begin.
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Each subject has its own folder covering Grades 6–12 and the last 6 years of PapaCambridge papers. Click any folder to set your Grade and Level (Bad, Intermediate, or Good), explore chapters with the AI Tutor, or tackle today’s 5 questions.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 shrink-0">
          <div className="px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="text-xs text-slate-500">Today’s Daily 5</div>
            <div className="mt-0.5 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {Math.min(todayAttemptsCount, 5)} / 5 answered
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenDailyFive}
            className="inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Open Daily 5 Challenge</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* 7 Separate Subject Folders Grid */}
      <section aria-labelledby="folders-heading">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-5">
          <div>
            <h2 id="folders-heading" className="font-display text-xl font-semibold text-slate-900">
              Subject Folders (Grades 6–12)
            </h2>
            <p className="text-sm text-slate-600">
              Separate organised folders for all 7 subjects with PapaCambridge past paper tracking.
            </p>
          </div>
          <div className="text-xs font-mono text-slate-500 tabular-nums">
            7 Folders · 6 Years (2020–2025)
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {SUBJECT_FOLDERS.map((folder) => {
            const Icon = SUBJECT_ICONS[folder.id];
            const pref = profile.subjectPreferences[folder.id];
            const levelObj = pref ? LEVELS.find((l) => l.id === pref.level) : null;
            const flaggedCount = folder.chapters.filter((ch) => profile.flaggedChapters.includes(ch.id)).length;
            const understoodCount = folder.chapters.filter((ch) => profile.understoodChapters.includes(ch.id)).length;

            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => onOpenFolder(folder.id)}
                className="group text-left bg-white border border-slate-200 hover:border-blue-800/50 rounded-2xl p-6 transition-all duration-150 flex flex-col justify-between cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-800"
              >
                <div>
                  {/* Folder Top Tab Visual */}
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: folder.accentColor }}
                    >
                      <Icon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {folder.igcseCode} / {folder.aLevelCode}
                    </span>
                  </div>

                  {/* Title & Clean Unboxed Metadata */}
                  <h3 className="font-display text-lg font-semibold text-slate-900 group-hover:text-blue-800 transition-colors">
                    {folder.name}
                  </h3>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                    <span>{folder.chapters.length} Chapters</span>
                    <span aria-hidden="true">·</span>
                    <span>2020–2025 Papers</span>
                    {flaggedCount > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-700 font-medium">{flaggedCount} flagged</span>
                      </>
                    )}
                  </div>

                  <p className="mt-3 text-sm text-slate-600 leading-relaxed line-clamp-2">
                    {folder.description}
                  </p>
                </div>

                {/* Folder Footer Status */}
                <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                  {pref ? (
                    <span className="font-medium text-slate-700 tabular-nums">
                      Grade {pref.grade} · {levelObj?.shortLabel}
                      {understoodCount > 0 ? ` · ${understoodCount}/${folder.chapters.length} mastered` : ''}
                    </span>
                  ) : (
                    <span className="font-medium text-blue-800">
                      Click to select Grade & Level
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-900 group-hover:text-blue-800 transition-colors shrink-0">
                    <span>Open Folder</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
