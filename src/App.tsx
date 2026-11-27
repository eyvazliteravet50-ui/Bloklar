import { useState, useEffect } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { AppTab } from './types/physics';
import { GameView } from './components/GameView';
import { SandboxView } from './components/SandboxView';
import { GuideView } from './components/GuideView';
import { soundFX } from './utils/sound';

const STORAGE_KEY = 'bloklab_progress_v1';

interface SavedProgress {
  completedIds: number[];
  score: number;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('game');
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState<SavedProgress>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedProgress;
        if (Array.isArray(parsed.completedIds) && typeof parsed.score === 'number') {
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return { completedIds: [], score: 0 };
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage errors
    }
  }, [progress]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundFX.muted = next;
    if (!next) soundFX.playClick();
  };

  const handleCompleteMission = (missionId: number, points: number) => {
    setProgress((prev) => {
      if (prev.completedIds.includes(missionId)) {
        return prev;
      }
      return {
        completedIds: [...prev.completedIds, missionId],
        score: prev.score + points,
      };
    });
  };

  const handleResetProgress = () => {
    soundFX.playClick();
    setProgress({ completedIds: [], score: 0 });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Navigation Bar: Strict 3-Zone Contract */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('game');
            }}
            className="text-xl font-display font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            BlokLab
          </a>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Əsas bölmələr">
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setActiveTab('game');
              }}
              className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'game'
                  ? 'border-sky-600 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Oyun Missiyaları
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setActiveTab('sandbox');
              }}
              className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'sandbox'
                  ? 'border-sky-600 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Təcrübə Laboratoriyası
            </button>
            <button
              type="button"
              onClick={() => {
                soundFX.playClick();
                setActiveTab('guide');
              }}
              className={`py-1 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'guide'
                  ? 'border-sky-600 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Qaydalar və Düsturlar
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleToggleMute}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              {muted ? 'Səs bağlı' : 'Səs açıq'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Compact Hero Header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 tracking-tight text-balance">
              Tərpənən və Tərpənməz Bloklar
            </h1>
            <p className="text-sm text-slate-600">
              Yükün çəkisi, qüvvə, hündürlük, sürət və təcil arasındakı əlaqələri hesabla və canlı simulyasiyada yoxla.
            </p>
          </div>

          {progress.completedIds.length > 0 && activeTab === 'game' && (
            <button
              type="button"
              onClick={handleResetProgress}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Tərəqqini sıfırla
            </button>
          )}
        </div>

        {/* Active View */}
        {activeTab === 'game' && (
          <GameView
            completedIds={progress.completedIds}
            score={progress.score}
            onCompleteMission={handleCompleteMission}
          />
        )}
        {activeTab === 'sandbox' && <SandboxView />}
        {activeTab === 'guide' && <GuideView />}
      </main>

      {/* Clean Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>BlokLab · Tərpənən və tərpənməz bloklar üzrə interaktiv fizika məşğələsi</span>
          <span className="font-mono">g = 10 m/s² qəbul edilmişdir</span>
        </div>
      </footer>
    </div>
  );
}
