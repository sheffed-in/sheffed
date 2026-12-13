import React, { useState } from 'react';
import { StallSettings } from '../../types/settings';
import { syncMenuToGitHub, downloadMenuJsonFallback, SyncResult } from '../../services/githubSync';
import { Button } from '../common/Button';
import { GitPullRequest, Download, CheckCircle, AlertCircle, RefreshCw, Key, ShieldCheck } from 'lucide-react';

interface GitHubSyncCardProps {
  settings: StallSettings;
  onUpdateSettings: (newSettings: StallSettings) => void;
  onShowToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const GitHubSyncCard: React.FC<GitHubSyncCardProps> = ({
  settings,
  onUpdateSettings,
  onShowToast,
}) => {
  const [owner, setOwner] = useState(settings.githubOwner || '');
  const [repo, setRepo] = useState(settings.githubRepo || '');
  const [branch, setBranch] = useState(settings.githubBranch || 'main');
  const [pat, setPat] = useState(settings.githubPat || '');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null);

  const handleSaveConfig = () => {
    const updated = {
      ...settings,
      githubOwner: owner.trim(),
      githubRepo: repo.trim(),
      githubBranch: branch.trim() || 'main',
      githubPat: pat.trim(),
    };
    onUpdateSettings(updated);
    onShowToast('success', 'GitHub Sync configuration saved on this device.');
  };

  const handleSync = async () => {
    // Auto-save first
    const currentSettings: StallSettings = {
      ...settings,
      githubOwner: owner.trim(),
      githubRepo: repo.trim(),
      githubBranch: branch.trim() || 'main',
      githubPat: pat.trim(),
    };
    onUpdateSettings(currentSettings);

    setIsSyncing(true);
    setSyncResult(null);

    const result = await syncMenuToGitHub(currentSettings);
    setIsSyncing(false);
    setSyncResult(result);

    if (result.success) {
      onShowToast('success', 'Live Menu synced to GitHub successfully!');
    } else {
      onShowToast('error', result.message);
    }
  };

  const handleDownload = async () => {
    await downloadMenuJsonFallback(settings);
    onShowToast('info', 'Downloaded menu.json to your device.');
  };

  return (
    <div className="bg-emerald-100/75 rounded-3xl border border-emerald-300/80 p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-emerald-300/60">
        <h4 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
          <GitPullRequest className="w-5 h-5 text-emerald-700" />
          <span>Live QR Menu Sync</span>
        </h4>

        {settings.lastSyncedAt && (
          <span className="text-[11px] font-semibold text-emerald-800 bg-white px-2.5 py-1 rounded-full border border-emerald-200">
            Last Synced: {new Date(settings.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        )}
      </div>

      {/* GitHub Repo Config Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">
            GitHub Username / Org
          </label>
          <input
            type="text"
            value={owner}
            onChange={e => setOwner(e.target.value)}
            placeholder="e.g. ramasp"
            className="w-full px-3 py-2 text-sm bg-white border border-emerald-200/90 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">
            Repository Name
          </label>
          <input
            type="text"
            value={repo}
            onChange={e => setRepo(e.target.value)}
            placeholder="e.g. salad-business"
            className="w-full px-3 py-2 text-sm bg-white border border-emerald-200/90 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-slate-700 block mb-1">
            Branch
          </label>
          <input
            type="text"
            value={branch}
            onChange={e => setBranch(e.target.value)}
            placeholder="main"
            className="w-full px-3 py-2 text-sm bg-white border border-emerald-200/90 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 outline-none"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-bold text-slate-700 block mb-1">
          Personal Access Token (PAT)
        </label>
        <div className="relative">
          <Key className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="password"
            value={pat}
            onChange={e => setPat(e.target.value)}
            placeholder="github_pat_..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-emerald-200/90 rounded-xl focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-mono outline-none"
          />
        </div>
        <p className="mt-1.5 text-[11px] text-emerald-950/75 flex items-center gap-1.5 font-medium">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
          <span>Stored only locally in this browser (IndexedDB), scoped to <code>Contents: Read & write</code>.</span>
        </p>
      </div>

      {/* Sync Status Banner */}
      {syncResult && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
            syncResult.success
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {syncResult.success ? (
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{syncResult.message}</span>
          </div>

          {syncResult.commitUrl && (
            <a
              href={syncResult.commitUrl}
              target="_blank"
              rel="noreferrer"
              className="underline font-bold text-emerald-800"
            >
              View Commit
            </a>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
        <Button variant="outline" size="sm" onClick={handleSaveConfig}>
          Save Repo Settings
        </Button>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleDownload}
            icon={<Download className="w-4 h-4" />}
          >
            Download menu.json
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={handleSync}
            disabled={isSyncing}
            icon={<RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />}
          >
            {isSyncing ? 'Pushing to GitHub...' : 'Sync Menu to Live Site'}
          </Button>
        </div>
      </div>
    </div>
  );
};
