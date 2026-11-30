export type SubjectId =
  | 'bst'
  | 'economics'
  | 'accounts'
  | 'spanish'
  | 'maths'
  | 'english'
  | 'ict';

export type GradeLevel = 6 | 7 | 8 | 9 | 10 | 11 | 12;

export type ProficiencyLevel = 'bad' | 'intermediate' | 'good';

export type ExamSeries = 'Feb / March' | 'May / June' | 'Oct / Nov';

export interface ChapterItem {
  id: string;
  number: string;
  title: string;
  summary: string;
  keyTerms: string[];
  gradeBand: 'Lower Secondary (6-8)' | 'IGCSE / O Level (9-10)' | 'AS & A Level (11-12)';
}

export interface PaperVariant {
  code: string;
  name: string;
  format: string;
  duration: string;
}

export interface SubjectFolder {
  id: SubjectId;
  name: string;
  shortName: string;
  igcseCode: string;
  aLevelCode: string;
  lowerSecondaryTrack: string;
  papaCambridgeQuery: string;
  papaCambridgeUrl: string;
  description: string;
  accentColor: string;
  paperVariants: PaperVariant[];
  chapters: ChapterItem[];
}

export interface SubjectPreference {
  grade: GradeLevel;
  level: ProficiencyLevel;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  sources?: Array<{ title: string; uri: string }>;
}

export interface DailyQuestion {
  id: string;
  number: number;
  subjectId: SubjectId;
  subjectName: string;
  chapterTitle: string;
  paperReference: string;
  type: 'mcq' | 'structured';
  marks: number;
  questionText: string;
  options?: string[];
  correctAnswer: string;
  markScheme: string;
  hint: string;
}

export interface DailyAttempt {
  questionId: string;
  userAnswer: string;
  isSubmitted: boolean;
  isCorrect?: boolean;
  marksAwarded?: number;
  aiFeedback?: string;
}

export interface DailyChallengeRecord {
  dateKey: string;
  subjectId: SubjectId | 'mixed';
  grade: GradeLevel;
  level: ProficiencyLevel;
  questions: DailyQuestion[];
  attempts: Record<string, DailyAttempt>;
  generatedAt: string;
}

export interface PaperLookupCache {
  key: string;
  summaryMarkdown: string;
  sources: Array<{ title: string; uri: string }>;
  fetchedAt: string;
}

export interface StudentProfile {
  name: string;
  email: string;
  joinedAt: string;
  lastSavedAt: string;
  defaultGrade: GradeLevel;
  defaultLevel: ProficiencyLevel;
  subjectPreferences: Partial<Record<SubjectId, SubjectPreference>>;
  flaggedChapters: string[]; // chapter IDs the student didn't understand
  understoodChapters: string[]; // chapter IDs mastered
  chapterNotes: Record<string, string>;
  chapterChats: Record<string, ChatMessage[]>; // keyed by `${subjectId}:${grade}:${level}:${chapterId}`
  dailyChallenges: Record<string, DailyChallengeRecord>; // keyed by `${dateKey}:${subjectId}:${grade}:${level}`
  paperInsightsCache: Record<string, PaperLookupCache>;
  streakDays: number;
  lastActiveDate: string;
}
