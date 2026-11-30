import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  RefreshCw,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { GRADES, LEVELS, SUBJECT_FOLDERS } from '../data/curriculum';
import {
  DailyAttempt,
  DailyChallengeRecord,
  DailyQuestion,
  GradeLevel,
  ProficiencyLevel,
  StudentProfile,
  SubjectId,
} from '../types';
import { getTodayDateKey } from '../utils/storage';

interface DailyFivePanelProps {
  profile: StudentProfile;
  initialSubjectId?: SubjectId;
  onUpdateProfile: (updater: (prev: StudentProfile) => StudentProfile) => void;
}

export const DailyFivePanel: React.FC<DailyFivePanelProps> = ({
  profile,
  initialSubjectId,
  onUpdateProfile,
}) => {
  const defaultSub: SubjectId = initialSubjectId || 'bst';
  const defaultPref = profile.subjectPreferences[defaultSub];

  const [subjectId, setSubjectId] = useState<SubjectId>(defaultSub);
  const [grade, setGrade] = useState<GradeLevel>(defaultPref?.grade ?? profile.defaultGrade);
  const [level, setLevel] = useState<ProficiencyLevel>(defaultPref?.level ?? profile.defaultLevel);
  const [isGenerating, setIsGenerating] = useState(false);
  const [gradingQuestionId, setGradingQuestionId] = useState<string | null>(null);
  const [openHints, setOpenHints] = useState<Record<string, boolean>>({});
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const todayKey = getTodayDateKey();
  const challengeKey = `${todayKey}:${subjectId}:${grade}:${level}`;
  const currentChallenge: DailyChallengeRecord | undefined = profile.dailyChallenges[challengeKey];

  const activeSubject = SUBJECT_FOLDERS.find((s) => s.id === subjectId) ?? SUBJECT_FOLDERS[0];
  const levelInfo = LEVELS.find((l) => l.id === level) ?? LEVELS[1];

  const handleSubjectChange = (newSub: SubjectId) => {
    setSubjectId(newSub);
    const pref = profile.subjectPreferences[newSub];
    if (pref) {
      setGrade(pref.grade);
      setLevel(pref.level);
    }
  };

  const generateDailyFive = async () => {
    setError(null);
    setIsGenerating(true);
    try {
      const res = await fetch('/api/daily-questions/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: activeSubject.id,
          subjectName: activeSubject.name,
          syllabusCode: grade >= 11 ? activeSubject.aLevelCode : activeSubject.igcseCode,
          grade,
          level,
          chapters: activeSubject.chapters.map((c) => `${c.number}: ${c.title}`),
          dateKey: todayKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate today’s 5 questions.');
      }

      const record: DailyChallengeRecord = {
        dateKey: todayKey,
        subjectId: activeSubject.id,
        grade,
        level,
        questions: data.questions || [],
        attempts: {},
        generatedAt: new Date().toISOString(),
      };

      onUpdateProfile((prev) => ({
        ...prev,
        dailyChallenges: {
          ...prev.dailyChallenges,
          [challengeKey]: record,
        },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate daily questions.');
    } finally {
      setIsGenerating(false);
    }
  };

  const submitMcqAnswer = (question: DailyQuestion, chosenOption: string) => {
    if (!currentChallenge) return;
    const normalizedChosen = chosenOption.trim();
    const normalizedCorrect = question.correctAnswer.trim();
    const chosenLetter = normalizedChosen.slice(0, 1).toUpperCase();
    const correctLetter = normalizedCorrect.slice(0, 1).toUpperCase();
    const isCorrect =
      normalizedChosen.toLowerCase() === normalizedCorrect.toLowerCase() ||
      (chosenLetter === correctLetter && ['A', 'B', 'C', 'D'].includes(correctLetter));

    const attempt: DailyAttempt = {
      questionId: question.id,
      userAnswer: chosenOption,
      isSubmitted: true,
      isCorrect,
      marksAwarded: isCorrect ? question.marks : 0,
      aiFeedback: isCorrect
        ? 'Correct! Matches the Cambridge mark scheme.'
        : `Expected answer: ${question.correctAnswer}. ${question.markScheme}`,
    };

    onUpdateProfile((prev) => ({
      ...prev,
      dailyChallenges: {
        ...prev.dailyChallenges,
        [challengeKey]: {
          ...currentChallenge,
          attempts: {
            ...currentChallenge.attempts,
            [question.id]: attempt,
          },
        },
      },
    }));
  };

  const submitStructuredAnswer = async (question: DailyQuestion) => {
    if (!currentChallenge) return;
    const answerText = (draftAnswers[question.id] || '').trim();
    if (!answerText) return;

    setGradingQuestionId(question.id);
    setError(null);
    try {
      const res = await fetch('/api/daily-questions/grade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questionText: question.questionText,
          markScheme: question.markScheme,
          correctAnswer: question.correctAnswer,
          marks: question.marks,
          userAnswer: answerText,
          grade,
          level,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not grade answer.');
      }

      const attempt: DailyAttempt = {
        questionId: question.id,
        userAnswer: answerText,
        isSubmitted: true,
        isCorrect: data.isCorrect,
        marksAwarded: data.marksAwarded,
        aiFeedback: data.feedback,
      };

      onUpdateProfile((prev) => ({
        ...prev,
        dailyChallenges: {
          ...prev.dailyChallenges,
          [challengeKey]: {
            ...currentChallenge,
            attempts: {
              ...currentChallenge.attempts,
              [question.id]: attempt,
            },
          },
        },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to grade structured response.');
    } finally {
      setGradingQuestionId(null);
    }
  };

  const submittedCount = currentChallenge
    ? Object.values(currentChallenge.attempts).filter((a) => a.isSubmitted).length
    : 0;
  const totalMarksEarned = currentChallenge
    ? Object.values(currentChallenge.attempts).reduce((sum, a) => sum + (a.marksAwarded || 0), 0)
    : 0;
  const totalMarksPossible = currentChallenge
    ? currentChallenge.questions.reduce((sum, q) => sum + q.marks, 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* Control Header */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-blue-800">
              Daily Practice · {todayKey} · Calibrated to Your Level
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold text-slate-900">
              Daily 5 Past-Paper Questions
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Every day you receive 5 fresh Cambridge-style questions matched to your subject, Grade 6–12, and level ({levelInfo.shortLabel}).
            </p>
          </div>

          {currentChallenge && (
            <div className="flex items-center gap-4 shrink-0">
              <div className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="text-xs text-slate-500">Progress</div>
                <div className="font-mono text-base font-semibold text-slate-900 tabular-nums">
                  {submittedCount} / 5 done
                </div>
              </div>
              <div className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                <div className="text-xs text-slate-500">Score</div>
                <div className="font-mono text-base font-semibold text-blue-800 tabular-nums">
                  {totalMarksEarned} / {totalMarksPossible} marks
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Selectors */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
          <div>
            <label htmlFor="daily-subject" className="block text-xs font-medium text-slate-700 mb-1.5">
              Subject Folder
            </label>
            <select
              id="daily-subject"
              value={subjectId}
              onChange={(e) => handleSubjectChange(e.target.value as SubjectId)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
            >
              {SUBJECT_FOLDERS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.igcseCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="daily-grade" className="block text-xs font-medium text-slate-700 mb-1.5">
              Grade (6–12)
            </label>
            <select
              id="daily-grade"
              value={grade}
              onChange={(e) => setGrade(Number(e.target.value) as GradeLevel)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
            >
              {GRADES.map((g) => (
                <option key={g.grade} value={g.grade}>
                  {g.label} — {g.stage}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="daily-level" className="block text-xs font-medium text-slate-700 mb-1.5">
              Difficulty Level
            </label>
            <select
              id="daily-level"
              value={level}
              onChange={(e) => setLevel(e.target.value as ProficiencyLevel)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
            >
              {LEVELS.map((lv) => (
                <option key={lv.id} value={lv.id}>
                  {lv.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            All answers and marks are auto-saved to your profile for {todayKey}.
          </div>
          <button
            type="button"
            onClick={generateDailyFive}
            disabled={isGenerating}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {currentChallenge ? (
              <RefreshCw className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {isGenerating
                ? 'Generating 5 Questions...'
                : currentChallenge
                ? 'Regenerate Fresh 5 Questions'
                : `Generate Today's 5 Questions`}
            </span>
          </button>
        </div>

        {error && (
          <div role="alert" className="flex items-start gap-2 p-3.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Questions List */}
      {!currentChallenge ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-2xl mx-auto">
          <h3 className="font-display text-lg font-semibold text-slate-900">
            Ready for your 5 questions in {activeSubject.name}?
          </h3>
          <p className="mt-2 text-sm text-slate-600">
            Click “Generate Today’s 5 Questions” above to receive 3 Cambridge-style MCQs and 2 structured mark-scheme questions tailored to Grade {grade} ({levelInfo.shortLabel}).
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {currentChallenge.questions.map((q) => {
            const attempt = currentChallenge.attempts[q.id];
            const isHintOpen = Boolean(openHints[q.id]);

            return (
              <article key={q.id} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
                    <span className="font-semibold text-blue-800">Question {q.number} of 5</span>
                    <span aria-hidden="true">·</span>
                    <span>{q.chapterTitle}</span>
                    <span aria-hidden="true">·</span>
                    <span>{q.paperReference}</span>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                    {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
                  </span>
                </div>

                <p className="text-base font-medium text-slate-900 leading-relaxed whitespace-pre-wrap">
                  {q.questionText}
                </p>

                {/* Hint Toggle */}
                <div>
                  <button
                    type="button"
                    onClick={() => setOpenHints((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-blue-800 transition-colors cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isHintOpen ? 'Hide Hint' : 'Show Hint'}</span>
                  </button>
                  {isHintOpen && (
                    <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700">
                      {q.hint}
                    </div>
                  )}
                </div>

                {/* MCQ Options */}
                {q.type === 'mcq' && q.options && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {q.options.map((opt, idx) => {
                      const isSelected = attempt?.userAnswer === opt;
                      const isCorrectChoice = attempt?.isSubmitted && attempt.isCorrect && isSelected;
                      const isWrongChoice = attempt?.isSubmitted && !attempt.isCorrect && isSelected;

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={attempt?.isSubmitted}
                          onClick={() => submitMcqAnswer(q, opt)}
                          className={`text-left px-4 py-3 text-sm rounded-xl border transition-colors cursor-pointer disabled:cursor-default ${
                            isCorrectChoice
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-medium'
                              : isWrongChoice
                              ? 'bg-red-50 border-red-400 text-red-900'
                              : isSelected
                              ? 'bg-blue-50 border-blue-800 text-blue-900'
                              : 'bg-white border-slate-200 hover:border-blue-800/50 text-slate-800'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Structured Written Input */}
                {q.type === 'structured' && (
                  <div className="space-y-3 pt-1">
                    <textarea
                      rows={3}
                      disabled={attempt?.isSubmitted}
                      value={attempt?.isSubmitted ? attempt.userAnswer : draftAnswers[q.id] || ''}
                      onChange={(e) =>
                        setDraftAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder="Write your Cambridge exam answer here..."
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
                    />
                    {!attempt?.isSubmitted && (
                      <button
                        type="button"
                        disabled={gradingQuestionId === q.id || !(draftAnswers[q.id] || '').trim()}
                        onClick={() => submitStructuredAnswer(q)}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{gradingQuestionId === q.id ? 'Grading Answer...' : 'Submit for AI Marking'}</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Feedback & Official Mark Scheme */}
                {attempt?.isSubmitted && (
                  <div
                    className={`p-4 rounded-xl border text-sm space-y-2 ${
                      attempt.isCorrect
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                        : 'bg-amber-50/70 border-amber-200 text-slate-900'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        {attempt.isCorrect ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                            <span>Mark Awarded</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4 text-amber-700" aria-hidden="true" />
                            <span>Review Mark Scheme</span>
                          </>
                        )}
                      </span>
                      <span className="font-mono tabular-nums">
                        {attempt.marksAwarded ?? 0} / {q.marks} marks
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed">{attempt.aiFeedback}</p>
                    <div className="pt-2 border-t border-black/10 text-xs text-slate-700">
                      <span className="font-semibold">Model Answer / Mark Scheme: </span>
                      {q.correctAnswer} — {q.markScheme}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
