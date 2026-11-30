import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertCircle,
  BookCheck,
  Flag,
  MessageSquarePlus,
  Send,
  Sparkles,
  StickyNote,
} from 'lucide-react';
import { getGradeBand, LEVELS } from '../data/curriculum';
import {
  ChapterItem,
  ChatMessage,
  GradeLevel,
  ProficiencyLevel,
  StudentProfile,
  SubjectFolder,
} from '../types';

interface ChapterTutorPanelProps {
  profile: StudentProfile;
  subject: SubjectFolder;
  grade: GradeLevel;
  level: ProficiencyLevel;
  initialChapterId?: string;
  onUpdateProfile: (updater: (prev: StudentProfile) => StudentProfile) => void;
}

export const ChapterTutorPanel: React.FC<ChapterTutorPanelProps> = ({
  profile,
  subject,
  grade,
  level,
  initialChapterId,
  onUpdateProfile,
}) => {
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    initialChapterId && subject.chapters.some((c) => c.id === initialChapterId)
      ? initialChapterId
      : subject.chapters[0]?.id || ''
  );
  const [customTopic, setCustomTopic] = useState('');
  const [inputMessage, setInputMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showNotes, setShowNotes] = useState(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialChapterId && subject.chapters.some((c) => c.id === initialChapterId)) {
      setSelectedChapterId(initialChapterId);
    } else if (!subject.chapters.some((c) => c.id === selectedChapterId)) {
      setSelectedChapterId(subject.chapters[0]?.id || '');
    }
  }, [subject.id, initialChapterId, subject.chapters, selectedChapterId]);

  const activeChapter: ChapterItem =
    subject.chapters.find((c) => c.id === selectedChapterId) ?? subject.chapters[0];

  const chatKey = `${subject.id}:${grade}:${level}:${activeChapter?.id || 'custom'}`;
  const messages: ChatMessage[] = profile.chapterChats[chatKey] || [];
  const noteKey = `${subject.id}:${activeChapter?.id || 'custom'}`;
  const chapterNote = profile.chapterNotes[noteKey] || '';

  const isFlagged = activeChapter ? profile.flaggedChapters.includes(activeChapter.id) : false;
  const isUnderstood = activeChapter ? profile.understoodChapters.includes(activeChapter.id) : false;

  const levelInfo = LEVELS.find((l) => l.id === level) ?? LEVELS[1];
  const recommendedBand = getGradeBand(grade);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isSending]);

  const sendToTutor = async (promptText: string) => {
    if (!promptText.trim() || isSending || !activeChapter) return;
    setError(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: promptText.trim(),
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];

    onUpdateProfile((prev) => ({
      ...prev,
      chapterChats: {
        ...prev.chapterChats,
        [chatKey]: nextHistory,
      },
    }));
    setInputMessage('');
    setIsSending(true);

    try {
      const res = await fetch('/api/tutor/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: profile.name,
          subjectName: subject.name,
          syllabusCode: grade >= 11 ? subject.aLevelCode : subject.igcseCode,
          grade,
          level,
          chapterNumber: activeChapter.number,
          chapterTitle: customTopic.trim()
            ? `${activeChapter.title} — Student question: ${customTopic.trim()}`
            : activeChapter.title,
          chapterSummary: activeChapter.summary,
          history: messages,
          userMessage: promptText.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not reach the AI Tutor.');
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toISOString(),
      };

      onUpdateProfile((prev) => ({
        ...prev,
        chapterChats: {
          ...prev.chapterChats,
          [chatKey]: [...nextHistory, assistantMsg],
        },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to get AI explanation.');
    } finally {
      setIsSending(false);
    }
  };

  const toggleFlagged = (chapterId: string) => {
    onUpdateProfile((prev) => {
      const exists = prev.flaggedChapters.includes(chapterId);
      return {
        ...prev,
        flaggedChapters: exists
          ? prev.flaggedChapters.filter((id) => id !== chapterId)
          : [...prev.flaggedChapters, chapterId],
        understoodChapters: exists
          ? prev.understoodChapters
          : prev.understoodChapters.filter((id) => id !== chapterId),
      };
    });
  };

  const toggleUnderstood = (chapterId: string) => {
    onUpdateProfile((prev) => {
      const exists = prev.understoodChapters.includes(chapterId);
      return {
        ...prev,
        understoodChapters: exists
          ? prev.understoodChapters.filter((id) => id !== chapterId)
          : [...prev.understoodChapters, chapterId],
        flaggedChapters: exists
          ? prev.flaggedChapters
          : prev.flaggedChapters.filter((id) => id !== chapterId),
      };
    });
  };

  const clearCurrentChat = () => {
    onUpdateProfile((prev) => {
      const next = { ...prev.chapterChats };
      delete next[chatKey];
      return { ...prev, chapterChats: next };
    });
  };

  const starterPrompts = [
    `I didn't understand ${activeChapter?.number}: ${activeChapter?.title} in my past paper. Please explain it in detail for Grade ${grade} (${levelInfo.shortLabel}).`,
    `Give me a worked Cambridge past-paper example question and mark scheme for ${activeChapter?.title}.`,
    `What are the most common mistakes students lose marks on in ${activeChapter?.title}?`,
    `Quiz me with 2 quick check questions on ${activeChapter?.title} and wait for my answer.`,
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Chapter Selector Rail */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900">
            Select Chapter You Struggled With
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Recommended track for Grade {grade}: {recommendedBand}
          </p>
        </div>

        <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
          {subject.chapters.map((ch) => {
            const selected = ch.id === activeChapter?.id;
            const chFlagged = profile.flaggedChapters.includes(ch.id);
            const chUnderstood = profile.understoodChapters.includes(ch.id);

            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setSelectedChapterId(ch.id)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  selected
                    ? 'bg-blue-50/70 border-blue-800 text-slate-950'
                    : 'bg-white border-slate-200 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium text-blue-800">
                    {ch.number}
                  </span>
                  {chUnderstood ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <BookCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Understood</span>
                    </span>
                  ) : chFlagged ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                      <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Needs Help</span>
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">{ch.gradeBand.split(' ')[0]}</span>
                  )}
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900">
                  {ch.title}
                </div>
                <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                  {ch.summary}
                </p>
              </button>
            );
          })}
        </div>

        {/* Custom Question / Specific Past Paper Sub-topic */}
        <div className="pt-3 border-t border-slate-200">
          <label htmlFor="custom-paper-topic" className="block text-xs font-medium text-slate-700 mb-1.5">
            Optional: Paste a specific past-paper question or sub-topic
          </label>
          <input
            id="custom-paper-topic"
            type="text"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            placeholder="e.g. Adding value 6-mark question (2023 P2)"
            className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
          />
        </div>
      </aside>

      {/* Right ChatGPT-Style AI Tutor Stage */}
      <section className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl flex flex-col min-h-[640px] max-h-[780px]">
        {/* Tutor Header */}
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-slate-500">
              {subject.name} · Grade {grade} · {levelInfo.shortLabel}
            </div>
            <h3 className="mt-0.5 font-display text-lg font-semibold text-slate-900">
              {activeChapter?.number}: {activeChapter?.title}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => activeChapter && toggleFlagged(activeChapter.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isFlagged
                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Flag className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isFlagged ? 'Flagged for Revision' : 'Mark Difficult'}</span>
            </button>

            <button
              type="button"
              onClick={() => activeChapter && toggleUnderstood(activeChapter.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isUnderstood
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <BookCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isUnderstood ? 'Understood' : 'Mark Understood'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowNotes((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                showNotes
                  ? 'bg-blue-50 border-blue-300 text-blue-800'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <StickyNote className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Notes</span>
            </button>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={clearCurrentChat}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Start a fresh chat for this chapter"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>New Chat</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Personal Study Notes */}
        {showNotes && (
          <div className="p-4 bg-slate-50 border-b border-slate-200">
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="chapter-notes" className="text-xs font-semibold text-slate-700">
                Personal Notes for {activeChapter?.number}: {activeChapter?.title} (Auto-saved)
              </label>
              <span className="text-xs text-slate-500">Saved automatically</span>
            </div>
            <textarea
              id="chapter-notes"
              rows={3}
              value={chapterNote}
              onChange={(e) => {
                const val = e.target.value;
                onUpdateProfile((prev) => ({
                  ...prev,
                  chapterNotes: {
                    ...prev.chapterNotes,
                    [noteKey]: val,
                  },
                }));
              }}
              placeholder="Write key formulas, definitions, or mistakes to remember..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
            />
          </div>
        )}

        {/* Chat Messages Feed */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col justify-center max-w-xl mx-auto py-6">
              <div className="flex items-center gap-2 text-blue-800 text-xs font-mono font-medium">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>AI Chapter Tutor Ready</span>
              </div>
              <h4 className="mt-2 font-display text-xl font-semibold text-slate-900">
                Need help with {activeChapter?.number}: {activeChapter?.title}?
              </h4>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                {activeChapter?.summary} Key terms: {activeChapter?.keyTerms.join(', ')}. Choose a prompt below or ask your own question just like ChatGPT.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-2.5">
                {starterPrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => sendToTutor(prompt)}
                    className="text-left p-3.5 text-sm text-slate-800 bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-blue-800/40 rounded-xl transition-colors cursor-pointer"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3.5 ${
                    msg.role === 'user'
                      ? 'bg-blue-800 text-white text-sm leading-relaxed'
                      : 'bg-slate-50 border border-slate-200 text-slate-900'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <div className="tutor-markdown">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {isSending && (
            <div className="flex justify-start">
              <div className="bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-sm text-slate-600">
                Writing a Grade {grade} ({levelInfo.shortLabel}) explanation for {activeChapter?.title}...
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="flex items-start gap-2 p-3.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Chat Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendToTutor(inputMessage);
          }}
          className="p-4 border-t border-slate-200 bg-white rounded-b-2xl flex items-end gap-3"
        >
          <textarea
            rows={2}
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendToTutor(inputMessage);
              }
            }}
            placeholder={`Ask anything about ${activeChapter?.title} (e.g. "Explain opportunity cost with an easier example")...`}
            className="flex-1 px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder:text-slate-400 resize-none focus:outline-none focus:ring-2 focus:ring-blue-800/20 focus:border-blue-800"
          />
          <button
            type="submit"
            disabled={isSending || !inputMessage.trim()}
            className="inline-flex items-center gap-2 px-4 py-3 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-50 rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Ask AI</span>
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </section>
    </div>
  );
};
