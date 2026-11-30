import React, { useState } from 'react';
import { ArrowRight, BookOpenCheck, FolderKanban, Sparkles } from 'lucide-react';
import { GRADES, LEVELS } from '../data/curriculum';
import { GradeLevel, ProficiencyLevel, StudentProfile } from '../types';
import { createNewProfile, loadProfileFromServer } from '../utils/storage';

interface OnboardingViewProps {
  onComplete: (profile: StudentProfile, restored: boolean) => void;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({ onComplete }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [defaultGrade, setDefaultGrade] = useState<GradeLevel>(10);
  const [defaultLevel, setDefaultLevel] = useState<ProficiencyLevel>('intermediate');
  const [error, setError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [imgError, setImgError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setError('Please enter a valid email address so your progress can be saved.');
      return;
    }

    setIsChecking(true);
    try {
      const existing = await loadProfileFromServer(trimmedEmail);
      if (existing) {
        onComplete(
          {
            ...existing,
            name: trimmedName || existing.name,
          },
          true
        );
        return;
      }
      const fresh = createNewProfile(trimmedName, trimmedEmail, defaultGrade, defaultLevel);
      onComplete(fresh, false);
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-8">
      <div className="max-w-6xl mx-auto w-full bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left Form Column */}
        <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-between">
          <div>
            <div className="text-xs font-mono text-blue-800 font-medium tracking-wide">
              Cambridge Grades 6–12 · Past 6 Years Archive
            </div>
            <h1 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
              Organised past papers and an AI tutor built for your level.
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
              Enter your name and email to open your personal folders for BST, Economics, Accounts, Spanish, Maths, English Language, and ICT. Everything saves automatically whenever you study or close the page.
            </p>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              <div>
                <label htmlFor="student-name" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Your Full Name
                </label>
                <input
                  id="student-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                />
              </div>

              <div>
                <label htmlFor="student-email" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Email Address
                </label>
                <input
                  id="student-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. aarav@school.edu"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Used to save your progress and restore your study folders when you return.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label htmlFor="default-grade" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Starting Grade
                  </label>
                  <select
                    id="default-grade"
                    value={defaultGrade}
                    onChange={(e) => setDefaultGrade(Number(e.target.value) as GradeLevel)}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  >
                    {GRADES.map((g) => (
                      <option key={g.grade} value={g.grade}>
                        {g.label} ({g.stage})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="default-level" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Current Confidence
                  </label>
                  <select
                    id="default-level"
                    value={defaultLevel}
                    onChange={(e) => setDefaultLevel(e.target.value as ProficiencyLevel)}
                    className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                  >
                    {LEVELS.map((lv) => (
                      <option key={lv.id} value={lv.id}>
                        {lv.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {error && (
                <div role="alert" className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={isChecking}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <span>{isChecking ? 'Opening Your Study Space...' : 'Enter Study Workspace'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-3 gap-4 text-xs text-slate-600">
            <div className="flex items-start gap-2">
              <FolderKanban className="w-4 h-4 text-blue-800 shrink-0 mt-0.5" aria-hidden="true" />
              <span>7 Separate Subject Folders</span>
            </div>
            <div className="flex items-start gap-2">
              <BookOpenCheck className="w-4 h-4 text-blue-800 shrink-0 mt-0.5" aria-hidden="true" />
              <span>PapaCambridge 2020–2025</span>
            </div>
            <div className="flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-blue-800 shrink-0 mt-0.5" aria-hidden="true" />
              <span>Daily 5 Questions + AI Tutor</span>
            </div>
          </div>
        </div>

        {/* Right Editorial Image Column */}
        <div className="lg:col-span-6 relative min-h-[300px] lg:min-h-full bg-slate-900">
          {!imgError ? (
            <img
              src="/src/assets/images/cambridge_study_desk_1796050715338.jpg"
              alt="Cambridge past exam papers and study notebook on a sunlit wooden desk"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-900 via-blue-950 to-slate-800 flex items-center justify-center p-8">
              <div className="text-center text-slate-200">
                <p className="font-display text-2xl font-semibold">PaperVault Study Studio</p>
                <p className="mt-2 text-sm text-slate-400">Grades 6–12 Cambridge Past Papers & AI Tutor</p>
              </div>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/30 to-transparent flex flex-col justify-end p-8 text-white">
            <p className="font-mono text-xs text-blue-200">
              PapaCambridge Index · AI Chapter Tutor · Auto-Saved Progress
            </p>
            <p className="mt-2 font-display text-xl font-semibold leading-snug max-w-md">
              “Stuck on Chapter 1: Business Activity or Accounts Double Entry? Pick the chapter and get a clear explanation matched to your level.”
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
