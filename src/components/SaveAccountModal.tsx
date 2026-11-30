import React, { useRef, useState } from 'react';
import { Check, Download, LogOut, Save, Upload, X } from 'lucide-react';
import { StudentProfile } from '../types';

interface SaveAccountModalProps {
  profile: StudentProfile;
  isOpen: boolean;
  onClose: () => void;
  onSaveNow: () => Promise<boolean>;
  onImportProfile: (imported: StudentProfile) => void;
  onSwitchStudent: () => void;
}

export const SaveAccountModal: React.FC<SaveAccountModalProps> = ({
  profile,
  isOpen,
  onClose,
  onSaveNow,
  onImportProfile,
  onSwitchStudent,
}) => {
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleManualSave = async () => {
    setSaving(true);
    const ok = await onSaveNow();
    setSaving(false);
    setSavedNotice(ok ? 'Saved to browser and server.' : 'Saved locally in your browser.');
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `papervault-${profile.email.replace(/[^a-z0-9]/gi, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '')) as StudentProfile;
        if (!parsed.email || !parsed.name) {
          throw new Error('Invalid backup file format.');
        }
        onImportProfile(parsed);
        setSavedNotice('Study backup restored successfully.');
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Could not read backup file.');
      }
    };
    reader.readAsText(file);
  };

  const lastSavedFormatted = new Date(profile.lastSavedAt).toLocaleString();

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-modal-title"
        className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 space-y-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="save-modal-title" className="font-display text-xl font-bold text-slate-900">
              Student Profile & Saved Data
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Your progress is saved automatically on every action and when you close this page.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Profile Summary */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Student Name</span>
            <span className="font-semibold text-slate-900">{profile.name}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Email</span>
            <span className="font-mono text-xs text-slate-800">{profile.email}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Last Auto-Save</span>
            <span className="font-mono text-xs text-slate-700 tabular-nums">{lastSavedFormatted}</span>
          </div>
        </div>

        {savedNotice && (
          <div className="flex items-center gap-2 p-3 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl">
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{savedNotice}</span>
          </div>
        )}

        {importError && (
          <div className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl">
            {importError}
          </div>
        )}

        {/* Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleManualSave}
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-800 hover:bg-blue-900 disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'Saving...' : 'Save Now'}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Download Backup</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Restore Backup</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleFileImport}
            className="hidden"
          />

          <button
            type="button"
            onClick={onSwitchStudent}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Switch Student</span>
          </button>
        </div>
      </div>
    </div>
  );
};
