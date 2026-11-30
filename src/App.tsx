import { useCallback, useEffect, useRef, useState } from 'react';
import { DailyFivePanel } from './components/DailyFivePanel';
import { FolderTab, FolderWorkspace } from './components/FolderWorkspace';
import { OnboardingView } from './components/OnboardingView';
import { SaveAccountModal } from './components/SaveAccountModal';
import { SubjectFoldersView } from './components/SubjectFoldersView';
import { AppSection, TopNav } from './components/TopNav';
import { StudentProfile, SubjectId } from './types';
import {
  clearLocalProfile,
  flushProfileOnUnload,
  loadLocalProfile,
  saveLocalProfile,
  saveProfileToServer,
} from './utils/storage';

export default function App() {
  const [profile, setProfile] = useState<StudentProfile | null>(() => loadLocalProfile());
  const [activeSection, setActiveSection] = useState<AppSection>('subjects');
  const [activeSubjectId, setActiveSubjectId] = useState<SubjectId>('bst');
  const [folderTab, setFolderTab] = useState<FolderTab>('papers');
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [saveLabel, setSaveLabel] = useState('Save Data');

  const latestProfileRef = useRef<StudentProfile | null>(profile);
  latestProfileRef.current = profile;

  const saveTimerRef = useRef<number | null>(null);

  const persistProfile = useCallback(async (next: StudentProfile) => {
    const savedLocal = saveLocalProfile(next);
    setSaveLabel('Saving...');
    const res = await saveProfileToServer(savedLocal);
    setSaveLabel(res.ok ? 'Saved' : 'Saved Locally');
    window.setTimeout(() => setSaveLabel('Save Data'), 2200);
    return res.ok;
  }, []);

  const handleUpdateProfile = useCallback(
    (updater: (prev: StudentProfile) => StudentProfile) => {
      setProfile((prev) => {
        if (!prev) return prev;
        const updated = saveLocalProfile(updater(prev));
        if (saveTimerRef.current) {
          window.clearTimeout(saveTimerRef.current);
        }
        saveTimerRef.current = window.setTimeout(() => {
          void persistProfile(updated);
        }, 900);
        return updated;
      });
    },
    [persistProfile]
  );

  // Auto-save automatically when the student closes or leaves the web page
  useEffect(() => {
    const handleUnload = () => {
      if (latestProfileRef.current) {
        flushProfileOnUnload(latestProfileRef.current);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && latestProfileRef.current) {
        flushProfileOnUnload(latestProfileRef.current);
      }
    };

    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  if (!profile) {
    return (
      <OnboardingView
        onComplete={(newOrRestoredProfile) => {
          const saved = saveLocalProfile(newOrRestoredProfile);
          setProfile(saved);
          void saveProfileToServer(saved);
        }}
      />
    );
  }

  const handleNavigate = (section: AppSection) => {
    setActiveSection(section);
    if (section === 'papers') {
      setFolderTab('papers');
    } else if (section === 'tutor') {
      setFolderTab('tutor');
    }
  };

  const handleOpenFolder = (subjectId: SubjectId) => {
    setActiveSubjectId(subjectId);
    setFolderTab('papers');
    setActiveSection('papers');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopNav
        activeSection={activeSection}
        onNavigate={handleNavigate}
        onOpenSaveModal={() => setIsSaveModalOpen(true)}
        saveStatusLabel={saveLabel}
      />

      <main className="flex-1">
        {activeSection === 'subjects' && (
          <SubjectFoldersView
            profile={profile}
            onOpenFolder={handleOpenFolder}
            onOpenDailyFive={() => setActiveSection('daily')}
          />
        )}

        {(activeSection === 'papers' || activeSection === 'tutor') && (
          <FolderWorkspace
            profile={profile}
            subjectId={activeSubjectId}
            activeTab={folderTab}
            onSelectSubject={(id) => setActiveSubjectId(id)}
            onBackToFolders={() => setActiveSection('subjects')}
            onChangeTab={(tab) => {
              setFolderTab(tab);
              if (tab === 'papers') setActiveSection('papers');
              if (tab === 'tutor') setActiveSection('tutor');
            }}
            onUpdateProfile={handleUpdateProfile}
          />
        )}

        {activeSection === 'daily' && (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
            <DailyFivePanel
              profile={profile}
              initialSubjectId={activeSubjectId}
              onUpdateProfile={handleUpdateProfile}
            />
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div>
            PaperVault Study Studio · Cambridge Past Papers (2020–2025) · Auto-save active for {profile.email}
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setIsSaveModalOpen(true)}
              className="text-slate-700 hover:text-blue-800 font-medium transition-colors cursor-pointer"
            >
              Manage Saved Data
            </button>
          </div>
        </div>
      </footer>

      <SaveAccountModal
        profile={profile}
        isOpen={isSaveModalOpen}
        onClose={() => setIsSaveModalOpen(false)}
        onSaveNow={() => persistProfile(profile)}
        onImportProfile={(imported) => {
          const saved = saveLocalProfile(imported);
          setProfile(saved);
          void persistProfile(saved);
        }}
        onSwitchStudent={() => {
          flushProfileOnUnload(profile);
          clearLocalProfile();
          setIsSaveModalOpen(false);
          setProfile(null);
        }}
      />
    </div>
  );
}
