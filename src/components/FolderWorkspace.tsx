import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  ExternalLink,
  FileText,
  GraduationCap,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  GRADES,
  LEVELS,
  PAST_SIX_YEARS,
  SUBJECT_FOLDERS,
} from '../data/curriculum';
import {
  ExamSeries,
  GradeLevel,
  ProficiencyLevel,
  StudentProfile,
  SubjectId,
} from '../types';
import { ChapterTutorPanel } from './ChapterTutorPanel';
import { DailyFivePanel } from './DailyFivePanel';

export type FolderTab = 'papers' | 'tutor' | 'daily';

interface FolderWorkspaceProps {
  profile: StudentProfile;
  subjectId: SubjectId;
  activeTab: FolderTab;
  onSelectSubject: (id: SubjectId) => void;
  onBackToFolders: () => void;
  onChangeTab: (tab: FolderTab) => void;
  onUpdateProfile: (updater: (prev: StudentProfile) => StudentProfile) => void;
}

const EXAM_SERIES: ExamSeries[] = ['May / June', 'Oct / Nov', 'Feb / March'];

export const FolderWorkspace: React.FC<FolderWorkspaceProps> = ({
  profile,
  subjectId,
  activeTab,
  onSelectSubject,
  onBackToFolders,
  onChangeTab,
  onUpdateProfile,
}) => {
  const subject = SUBJECT_FOLDERS.find((s) => s.id === subjectId) ?? SUBJECT_FOLDERS[0];
  const savedPref = profile.subjectPreferences[subject.id];
  const grade: GradeLevel = savedPref?.grade ?? profile.defaultGrade;
  const level: ProficiencyLevel = savedPref?.level ?? profile.defaultLevel;

  const [selectedYear, setSelectedYear] = useState<number>(PAST_SIX_YEARS[0]);
  const [selectedSeries, setSelectedSeries] = useState<ExamSeries>('May / June');
  const [tutorChapterId, setTutorChapterId] = useState<string>(subject.chapters[0]?.id || '');
  const [isFetchingPaper, setIsFetchingPaper] = useState(false);
  const [paperError, setPaperError] = useState<string | null>(null);

  const paperCacheKey = `${subject.id}:${grade}:${level}:${selectedYear}:${selectedSeries}`;
  const cachedPaperInfo = profile.paperInsightsCache[paperCacheKey];

  const updateSubjectPreference = (nextGrade: GradeLevel, nextLevel: ProficiencyLevel) => {
    onUpdateProfile((prev) => ({
      ...prev,
      subjectPreferences: {
        ...prev.subjectPreferences,
        [subject.id]: {
          grade: nextGrade,
          level: nextLevel,
        },
      },
    }));
  };

  const fetchPapaCambridgePaperInfo = async () => {
    setPaperError(null);
    setIsFetchingPaper(true);
    try {
      const res = await fetch('/api/papacambridge/papers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectName: subject.name,
          syllabusCode: grade >= 11 ? subject.aLevelCode : subject.igcseCode,
          grade,
          level,
          year: selectedYear,
          series: selectedSeries,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch PapaCambridge paper details.');
      }

      onUpdateProfile((prev) => ({
        ...prev,
        paperInsightsCache: {
          ...prev.paperInsightsCache,
          [paperCacheKey]: {
            key: paperCacheKey,
            summaryMarkdown: data.markdown,
            sources: data.sources || [],
            fetchedAt: new Date().toISOString(),
          },
        },
      }));
    } catch (err) {
      setPaperError(err instanceof Error ? err.message : 'Unable to load PapaCambridge info.');
    } finally {
      setIsFetchingPaper(false);
    }
  };

  const openChapterInTutor = (chapterId: string) => {
    setTutorChapterId(chapterId);
    onChangeTab('tutor');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Top Breadcrumb & Quick Subject Folder Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToFolders}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors w-fit cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>All Subject Folders</span>
        </button>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {SUBJECT_FOLDERS.map((folder) => {
            const isActive = folder.id === subject.id;
            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => onSelectSubject(folder.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {folder.shortName}
              </button>
            );
          })}
        </div>
      </div>

      {/* Subject Folder Header + Mandatory Grade (6-12) & Level Selector */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-slate-500">
              Folder · IGCSE {subject.igcseCode} · A Level {subject.aLevelCode} · 2020–2025 Papers
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900">
              {subject.name}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
              {subject.description}
            </p>
          </div>

          <a
            href={subject.papaCambridgeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open PapaCambridge Archive</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>

        {/* Grade (6-12) & Level (Bad / Intermediate / Good) Controls */}
        <div className="pt-5 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Grade Selector */}
          <div className="lg:col-span-7">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 mb-2">
              <GraduationCap className="w-4 h-4 text-blue-800" aria-hidden="true" />
              <span>1. Select Your Grade (6–12)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {GRADES.map((g) => {
                const isSelected = g.grade === grade;
                return (
                  <button
                    key={g.grade}
                    type="button"
                    onClick={() => updateSubjectPreference(g.grade, level)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-blue-800 border-blue-800 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white hover:border-slate-300'
                    }`}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Proficiency Level Selector */}
          <div className="lg:col-span-5">
            <div className="text-xs font-semibold text-slate-800 mb-2">
              2. Select Your Current Level
            </div>
            <div className="grid grid-cols-3 gap-2">
              {LEVELS.map((lv) => {
                const isSelected = lv.id === level;
                return (
                  <button
                    key={lv.id}
                    type="button"
                    onClick={() => updateSubjectPreference(grade, lv.id)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border text-center transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white hover:border-slate-300'
                    }`}
                  >
                    {lv.id === 'bad' ? 'Bad' : lv.id === 'intermediate' ? 'Intermediate' : 'Good'}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              {LEVELS.find((l) => l.id === level)?.description}
            </p>
          </div>
        </div>

        {/* Workspace Sub-Navigation Tabs */}
        <div className="pt-2 flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit overflow-x-auto">
          <button
            type="button"
            onClick={() => onChangeTab('papers')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'papers'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Past 6 Years (PapaCambridge)
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('tutor')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'tutor'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Chapter AI Tutor
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('daily')}
            className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'daily'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daily 5 Questions
          </button>
        </div>
      </section>

      {/* Active Workspace Tab Content */}
      {activeTab === 'papers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: 6-Year Archive & Chapter Jump List */}
          <div className="lg:col-span-5 space-y-6">
            {/* Year & Series Picker */}
            <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  Past 6 Years Paper Vault
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Select a year and exam series to pull PapaCambridge paper information and sample questions.
                </p>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-700 mb-2">Exam Year (2020–2025)</div>
                <div className="grid grid-cols-3 gap-2">
                  {PAST_SIX_YEARS.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setSelectedYear(yr)}
                      className={`py-2 px-3 font-mono text-sm font-medium rounded-lg border transition-colors tabular-nums cursor-pointer ${
                        selectedYear === yr
                          ? 'bg-blue-800 border-blue-800 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                      }`}
                    >
                      {yr}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-700 mb-2">Exam Series</div>
                <div className="grid grid-cols-3 gap-2">
                  {EXAM_SERIES.map((series) => (
                    <button
                      key={series}
                      type="button"
                      onClick={() => setSelectedSeries(series)}
                      className={`py-2 px-2.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        selectedSeries === series
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                      }`}
                    >
                      {series}
                    </button>
                  ))}
                </div>
              </div>

              {/* Paper Variants Table */}
              <div className="pt-2 border-t border-slate-100">
                <div className="text-xs font-semibold text-slate-800 mb-2.5">
                  {subject.name} Paper Structure ({selectedYear} · {selectedSeries})
                </div>
                <div className="space-y-2">
                  {subject.paperVariants.map((variant) => (
                    <div
                      key={variant.code}
                      className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-semibold text-slate-900">
                          {variant.code} — {variant.name}
                        </div>
                        <div className="text-xs text-slate-500">{variant.format}</div>
                      </div>
                      <span className="font-mono text-xs text-slate-600 tabular-nums shrink-0">
                        {variant.duration}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={fetchPapaCambridgePaperInfo}
                disabled={isFetchingPaper}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isFetchingPaper
                    ? `Searching PapaCambridge ${selectedYear}...`
                    : `Fetch ${selectedYear} ${selectedSeries} PapaCambridge Info`}
                </span>
              </button>
            </section>

            {/* Quick Chapter Help Bridge */}
            <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-blue-800" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Didn’t understand a chapter in this paper?
                </h3>
              </div>
              <p className="text-xs text-slate-600">
                Select any chapter below to jump straight into a ChatGPT-style AI explanation tailored for Grade {grade}.
              </p>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {subject.chapters.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => openChapterInTutor(ch.id)}
                    className="w-full text-left px-3.5 py-2.5 bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-blue-800/40 rounded-xl flex items-center justify-between gap-2 transition-colors cursor-pointer"
                  >
                    <span className="text-xs font-medium text-slate-800">
                      <span className="font-mono text-blue-800 mr-1.5">{ch.number}</span>
                      {ch.title}
                    </span>
                    <span className="text-xs font-semibold text-blue-800 shrink-0">Explain</span>
                  </button>
                ))}
              </div>
            </section>
          </div>

          {/* Right: Live PapaCambridge Paper Brief & Grounded Sources */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 min-h-[540px]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <div className="text-xs font-mono text-slate-500">
                  PapaCambridge Paper Intelligence · Grade {grade}
                </div>
                <h2 className="mt-0.5 font-display text-xl font-semibold text-slate-900">
                  {subject.name} — {selectedYear} ({selectedSeries})
                </h2>
              </div>
              <a
                href={subject.papaCambridgeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Browse PDFs on PapaCambridge</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>

            {paperError && (
              <div role="alert" className="mt-5 flex items-start gap-2 p-3.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{paperError}</span>
              </div>
            )}

            {isFetchingPaper ? (
              <div className="py-16 text-center space-y-2">
                <Sparkles className="w-6 h-6 text-blue-800 mx-auto animate-pulse" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-800">
                  Gathering {selectedYear} {selectedSeries} past paper insights from PapaCambridge...
                </p>
                <p className="text-xs text-slate-500">
                  Calibrating sample questions and mark-scheme notes for Grade {grade} ({level}).
                </p>
              </div>
            ) : cachedPaperInfo ? (
              <div className="mt-5 space-y-6">
                <div className="tutor-markdown">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {cachedPaperInfo.summaryMarkdown}
                  </ReactMarkdown>
                </div>

                {cachedPaperInfo.sources.length > 0 && (
                  <div className="pt-4 border-t border-slate-200">
                    <div className="text-xs font-semibold text-slate-700 mb-2">
                      Referenced PapaCambridge & Cambridge Sources
                    </div>
                    <div className="flex flex-col gap-1.5">
                      {cachedPaperInfo.sources.slice(0, 6).map((src, idx) => (
                        <a
                          key={idx}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-xs text-blue-800 hover:underline truncate"
                        >
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{src.title}</span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-16 text-center max-w-md mx-auto space-y-3">
                <FileText className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
                <h3 className="font-display text-lg font-semibold text-slate-900">
                  Explore {selectedYear} {subject.shortName} Papers
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Click “Fetch {selectedYear} {selectedSeries} PapaCambridge Info” on the left to retrieve real paper codes, tested topics, sample past-paper questions, and verified PapaCambridge links.
                </p>
                <button
                  type="button"
                  onClick={fetchPapaCambridgePaperInfo}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 rounded-xl transition-colors cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Load {selectedYear} PapaCambridge Brief</span>
                </button>
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'tutor' && (
        <ChapterTutorPanel
          profile={profile}
          subject={subject}
          grade={grade}
          level={level}
          initialChapterId={tutorChapterId}
          onUpdateProfile={onUpdateProfile}
        />
      )}

      {activeTab === 'daily' && (
        <DailyFivePanel
          profile={profile}
          initialSubjectId={subject.id}
          onUpdateProfile={onUpdateProfile}
        />
      )}
    </div>
  );
};
