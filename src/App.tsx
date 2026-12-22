import { useEffect, useState } from 'react';
import {
  ConcreteTopicId,
  GeometryProblem,
  GradeBand,
  HistoryEntry,
  TopicId,
  Unit,
} from './types/geometry';
import { generateProblem } from './engine/geometryGenerator';
import { PracticeView } from './components/PracticeView';
import { WorksheetView } from './components/WorksheetView';
import { FormulaReferenceView } from './components/FormulaReferenceView';
import { HistoryView } from './components/HistoryView';
import { TextToSvgView } from './components/TextToSvgView';

type TabId = 'text-to-svg' | 'practice' | 'worksheets' | 'formulas' | 'history';

const STORAGE_HISTORY_KEY = 'euclid_desk_history_v1';
const STORAGE_STATS_KEY = 'euclid_desk_stats_v1';

interface SessionStats {
  attempted: number;
  correct: number;
  streak: number;
}

function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadStats(): SessionStats {
  try {
    const raw = localStorage.getItem(STORAGE_STATS_KEY);
    if (!raw) return { attempted: 0, correct: 0, streak: 0 };
    const parsed = JSON.parse(raw);
    return {
      attempted: Number(parsed?.attempted) || 0,
      correct: Number(parsed?.correct) || 0,
      streak: Number(parsed?.streak) || 0,
    };
  } catch {
    return { attempted: 0, correct: 0, streak: 0 };
  }
}

const NAV_ITEMS: { id: TabId; label: string }[] = [
  { id: 'text-to-svg', label: 'Text to SVG' },
  { id: 'practice', label: 'Practice' },
  { id: 'worksheets', label: 'Worksheets' },
  { id: 'formulas', label: 'Formulas' },
  { id: 'history', label: 'History' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('text-to-svg');
  const [topic, setTopic] = useState<TopicId>('mixed');
  const [gradeBand, setGradeBand] = useState<GradeBand>('3-4');
  const [unit, setUnit] = useState<Unit>('cm');

  const [currentProblem, setCurrentProblem] = useState<GeometryProblem>(() =>
    generateProblem('mixed', '3-4', 'cm')
  );
  const [history, setHistory] = useState<HistoryEntry[]>(loadHistory);
  const [stats, setStats] = useState<SessionStats>(loadStats);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(history.slice(0, 60)));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_STATS_KEY, JSON.stringify(stats));
    } catch {
      // Ignore storage quota errors
    }
  }, [stats]);

  const handleGenerateNext = (
    nextTopic: TopicId = topic,
    nextGrade: GradeBand = gradeBand,
    nextUnit: Unit = unit
  ) => {
    setCurrentProblem(generateProblem(nextTopic, nextGrade, nextUnit));
  };

  const handleChangeTopic = (nextTopic: TopicId) => {
    setTopic(nextTopic);
    handleGenerateNext(nextTopic, gradeBand, unit);
  };

  const handleChangeGradeBand = (nextGrade: GradeBand) => {
    setGradeBand(nextGrade);
    handleGenerateNext(topic, nextGrade, unit);
  };

  const handleChangeUnit = (nextUnit: Unit) => {
    setUnit(nextUnit);
    handleGenerateNext(topic, gradeBand, nextUnit);
  };

  const handleTopAction = () => {
    setActiveTab('practice');
    handleGenerateNext();
  };

  const handlePracticeTopic = (targetTopic: ConcreteTopicId) => {
    setTopic(targetTopic);
    setActiveTab('practice');
    handleGenerateNext(targetTopic, gradeBand, unit);
  };

  const handleRecordAttempt = (
    problem: GeometryProblem,
    userAnswer: string,
    isCorrect: boolean,
    hintsUsed: number
  ) => {
    const entry: HistoryEntry = {
      id: `hist_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      problem,
      userAnswer,
      isCorrect,
      hintsUsed,
    };
    setHistory((prev) => [entry, ...prev].slice(0, 60));
    setStats((prev) => ({
      attempted: prev.attempted + 1,
      correct: prev.correct + (isCorrect ? 1 : 0),
      streak: isCorrect ? prev.streak + 1 : 0,
    }));
  };

  const handleLoadFromHistory = (entry: HistoryEntry) => {
    setCurrentProblem(entry.problem);
    setActiveTab('practice');
  };

  const handleResetStats = () => {
    setStats({ attempted: 0, correct: 0, streak: 0 });
  };

  const handleClearHistory = () => {
    setHistory([]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('text-to-svg')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Euclid Desk
          </button>

          {/* Zone 2: 5 Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'border-blue-700 text-slate-900'
                      : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleTopAction}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              New Problem
            </button>
          </div>
        </div>

        {/* Mobile Navigation Strip */}
        <nav
          aria-label="Mobile"
          className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center justify-between gap-2 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'text-to-svg' && <TextToSvgView />}

        {activeTab === 'practice' && (
          <PracticeView
            problem={currentProblem}
            topic={topic}
            gradeBand={gradeBand}
            unit={unit}
            onChangeTopic={handleChangeTopic}
            onChangeGradeBand={handleChangeGradeBand}
            onChangeUnit={handleChangeUnit}
            onNextProblem={() => handleGenerateNext()}
            onRecordAttempt={handleRecordAttempt}
            stats={stats}
            onResetStats={handleResetStats}
          />
        )}

        {activeTab === 'worksheets' && (
          <WorksheetView initialGradeBand={gradeBand} initialUnit={unit} />
        )}

        {activeTab === 'formulas' && (
          <FormulaReferenceView onPracticeTopic={handlePracticeTopic} />
        )}

        {activeTab === 'history' && (
          <HistoryView
            history={history}
            onLoadProblem={handleLoadFromHistory}
            onClearHistory={handleClearHistory}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="no-print border-t border-slate-200 bg-white mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Euclid Desk · Elementary Geometry Problem Generator (Grades 1–6)</span>
          <span>To-scale vector diagrams · Print-ready worksheets</span>
        </div>
      </footer>
    </div>
  );
}
