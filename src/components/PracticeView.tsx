import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  Grid2x2,
  HelpCircle,
  Lightbulb,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  CONCRETE_TOPICS,
  GRADE_LABELS,
  GeometryProblem,
  GradeBand,
  TOPIC_LABELS,
  TopicId,
  Unit,
} from '../types/geometry';
import { checkAnswer } from '../engine/geometryGenerator';
import { GeometryCanvas } from './GeometryCanvas';

interface PracticeViewProps {
  problem: GeometryProblem;
  topic: TopicId;
  gradeBand: GradeBand;
  unit: Unit;
  onChangeTopic: (topic: TopicId) => void;
  onChangeGradeBand: (grade: GradeBand) => void;
  onChangeUnit: (unit: Unit) => void;
  onNextProblem: () => void;
  onRecordAttempt: (problem: GeometryProblem, userAnswer: string, isCorrect: boolean, hintsUsed: number) => void;
  stats: {
    attempted: number;
    correct: number;
    streak: number;
  };
  onResetStats: () => void;
}

const UNITS: Unit[] = ['cm', 'in', 'm', 'ft'];
const GRADE_BANDS: GradeBand[] = ['1-2', '3-4', '5-6'];

export const PracticeView: React.FC<PracticeViewProps> = ({
  problem,
  topic,
  gradeBand,
  unit,
  onChangeTopic,
  onChangeGradeBand,
  onChangeUnit,
  onNextProblem,
  onRecordAttempt,
  stats,
  onResetStats,
}) => {
  const [inputMode, setInputMode] = useState<'free' | 'choice'>('free');
  const [answerText, setAnswerText] = useState('');
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [submission, setSubmission] = useState<'idle' | 'correct' | 'incorrect'>('idle');
  const [hasRecordedCurrent, setHasRecordedCurrent] = useState(false);

  const [showGrid, setShowGrid] = useState(true);
  const [showUnitOverlay, setShowUnitOverlay] = useState(false);
  const [visualGuideOn, setVisualGuideOn] = useState(false);

  const [hintsRevealed, setHintsRevealed] = useState(0); // 0, 1, or 2
  const [showSolution, setShowSolution] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  // Reset per-problem UI state whenever problem.id changes
  useEffect(() => {
    setAnswerText('');
    setSelectedChoice(null);
    setSubmission('idle');
    setHasRecordedCurrent(false);
    setHintsRevealed(0);
    setShowSolution(false);
    setVisualGuideOn(false);
    setShowUnitOverlay(false);
    if (problem.answerKind === 'number' && inputMode === 'free') {
      inputRef.current?.focus();
    }
  }, [problem.id, problem.answerKind, inputMode]);

  const effectiveChoiceMode = problem.answerKind === 'choice' || inputMode === 'choice';
  const supportsUnitOverlay =
    problem.diagram.kind === 'rectangle' || problem.diagram.kind === 'prism';
  const visualHintLevel = showSolution ? 2 : visualGuideOn || hintsRevealed > 0 ? 1 : 0;

  const submitAnswer = (value: string) => {
    if (!value.trim()) return;
    const isCorrect = checkAnswer(problem, value);
    setSubmission(isCorrect ? 'correct' : 'incorrect');
    if (isCorrect) {
      setShowSolution(true);
    }
    if (!hasRecordedCurrent) {
      onRecordAttempt(problem, value.trim(), isCorrect, hintsRevealed);
      setHasRecordedCurrent(true);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (submission === 'correct') {
      onNextProblem();
      return;
    }
    submitAnswer(answerText);
  };

  const handleChoiceClick = (choice: string) => {
    if (submission === 'correct') return;
    setSelectedChoice(choice);
    submitAnswer(choice);
  };

  const handleRevealHint = () => {
    if (hintsRevealed < problem.hints.length) {
      setHintsRevealed((prev) => prev + 1);
      setVisualGuideOn(true);
    }
  };

  const accuracy =
    stats.attempted > 0 ? Math.round((stats.correct / stats.attempted) * 100) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* LEFT ZONE: Interactive Geometry Stage & Problem Workspace */}
      <section className="lg:col-span-7 xl:col-span-8 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {/* Stage Top Utility Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-100">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
              <span className="text-slate-900 font-semibold">{TOPIC_LABELS[problem.topic]}</span>
              <span aria-hidden="true">·</span>
              <span>{problem.subtopic}</span>
              <span aria-hidden="true">·</span>
              <span>{GRADE_LABELS[problem.gradeBand]}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowGrid((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  showGrid
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                <Grid2x2 className="w-3.5 h-3.5" />
                <span>Grid</span>
              </button>

              {supportsUnitOverlay && (
                <button
                  type="button"
                  onClick={() => setShowUnitOverlay((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    showUnitOverlay
                      ? 'bg-blue-700 text-white border-blue-700'
                      : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  <span>Unit Squares</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setVisualGuideOn((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                  visualHintLevel > 0
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Visual Aid</span>
              </button>
            </div>
          </div>

          {/* Interactive SVG Diagram Canvas */}
          <div className="bg-slate-50/50 px-4 py-5 flex items-center justify-center border-b border-slate-100">
            <GeometryCanvas
              diagram={problem.diagram}
              showGrid={showGrid}
              showUnitOverlay={showUnitOverlay}
              visualHintLevel={visualHintLevel}
            />
          </div>

          {/* Prompt & Answer Input Area */}
          <div className="p-6 space-y-5">
            <p className="text-lg font-medium text-slate-900 leading-relaxed">
              {problem.prompt}
            </p>

            {effectiveChoiceMode ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {problem.choices.map((choice) => {
                  const isSelected = selectedChoice === choice;
                  const isCorrectChoice = choice === problem.correctAnswer;
                  let btnStyle =
                    'bg-white border-slate-200 text-slate-800 hover:border-blue-500 hover:bg-blue-50/40';

                  if (submission === 'correct' && isCorrectChoice) {
                    btnStyle = 'bg-emerald-50 border-emerald-600 text-emerald-900 font-semibold';
                  } else if (submission === 'incorrect' && isSelected) {
                    btnStyle = 'bg-rose-50 border-rose-500 text-rose-900';
                  } else if (isSelected) {
                    btnStyle = 'bg-blue-50 border-blue-600 text-blue-900';
                  }

                  return (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => handleChoiceClick(choice)}
                      className={`px-4 py-3 text-sm font-medium rounded-lg border transition-colors text-center tabular-nums min-h-[46px] ${btnStyle}`}
                    >
                      {choice}
                      {problem.answerUnit && problem.answerKind === 'number'
                        ? ` ${problem.answerUnit}`
                        : ''}
                    </button>
                  );
                })}
              </div>
            ) : (
              <form onSubmit={handleFormSubmit} className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <input
                    ref={inputRef}
                    type="text"
                    inputMode="decimal"
                    value={answerText}
                    onChange={(e) => {
                      setAnswerText(e.target.value);
                      if (submission === 'incorrect') setSubmission('idle');
                    }}
                    placeholder="Enter your answer..."
                    aria-label="Your numeric answer"
                    className="w-full h-12 pl-4 pr-16 text-base font-mono tabular-nums bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-colors"
                  />
                  {problem.answerUnit && (
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500 pointer-events-none">
                      {problem.answerUnit}
                    </span>
                  )}
                </div>

                {submission === 'correct' ? (
                  <button
                    type="button"
                    onClick={onNextProblem}
                    className="inline-flex items-center justify-center gap-2 h-12 px-6 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Next Problem</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!answerText.trim()}
                    className="inline-flex items-center justify-center gap-2 h-12 px-6 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>Check Answer</span>
                  </button>
                )}
              </form>
            )}

            {/* Dual-Coded Semantic Feedback Banner */}
            {submission === 'correct' && (
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-950">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  <div className="text-sm">
                    <span className="font-semibold">Correct! </span>
                    <span>
                      The answer is{' '}
                      <span className="font-mono font-semibold tabular-nums">
                        {problem.correctAnswer}
                        {problem.answerUnit && problem.answerKind === 'number'
                          ? ` ${problem.answerUnit}`
                          : ''}
                      </span>
                      .
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onNextProblem}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Next Problem</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {submission === 'incorrect' && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-950">
                <div className="flex items-center gap-3">
                  <XCircle className="w-5 h-5 text-rose-700 shrink-0" />
                  <p className="text-sm">
                    <span className="font-semibold">Not quite. </span>
                    Try checking the diagram measurements or reveal a step-by-step hint.
                  </p>
                </div>
                {hintsRevealed < problem.hints.length && (
                  <button
                    type="button"
                    onClick={handleRevealHint}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-900 bg-white border border-rose-300 hover:bg-rose-100 rounded-md transition-colors whitespace-nowrap shrink-0"
                  >
                    <Lightbulb className="w-3.5 h-3.5" />
                    <span>Show Hint</span>
                  </button>
                )}
              </div>
            )}

            {/* Progressive Disclosure: Hints & Worked Solution Controls */}
            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRevealHint}
                  disabled={hintsRevealed >= problem.hints.length}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-600" />
                  <span>
                    {hintsRevealed === 0
                      ? 'Show Hint 1'
                      : hintsRevealed === 1
                      ? 'Show Hint 2'
                      : 'All Hints Shown'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowSolution((v) => !v);
                    if (!showSolution) setVisualGuideOn(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5 text-blue-700" />
                  <span>{showSolution ? 'Hide Solution' : 'Worked Solution'}</span>
                </button>
              </div>

              <span className="text-xs font-mono text-slate-500">
                Formula: <strong className="text-slate-800 font-medium">{problem.formula}</strong>
              </span>
            </div>

            {/* Revealed Hints */}
            {hintsRevealed > 0 && (
              <div className="space-y-2.5 pt-2">
                {problem.hints.slice(0, hintsRevealed).map((hint, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50/70 border border-amber-200/80 text-sm text-slate-800"
                  >
                    <HelpCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold text-amber-900">Hint {idx + 1}: </span>
                      <span>{hint}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Worked Solution */}
            {showSolution && (
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">Step-by-Step Solution</h3>
                  <span className="text-xs font-mono font-semibold text-blue-800 tabular-nums">
                    Answer: {problem.correctAnswer}
                    {problem.answerUnit && problem.answerKind === 'number'
                      ? ` ${problem.answerUnit}`
                      : ''}
                  </span>
                </div>
                <ol className="space-y-1.5 text-sm text-slate-700 list-decimal list-inside">
                  {problem.solutionSteps.map((step, i) => (
                    <li key={i} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* RIGHT ZONE: Generator Controls & Session Stats */}
      <aside className="lg:col-span-5 xl:col-span-4 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">Problem Generator</h2>
            <button
              type="button"
              onClick={onNextProblem}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-900 transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Generate New</span>
            </button>
          </div>

          {/* Topic Selector */}
          <div className="space-y-2.5">
            <label className="block text-xs font-medium text-slate-500">Geometry Topic</label>
            <div className="grid grid-cols-2 gap-2">
              {(['mixed', ...CONCRETE_TOPICS] as TopicId[]).map((t) => {
                const active = topic === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => onChangeTopic(t)}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border text-left transition-colors whitespace-nowrap truncate ${
                      active
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {TOPIC_LABELS[t]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grade Level Segmented Control */}
          <div className="space-y-2.5">
            <label className="block text-xs font-medium text-slate-500">Grade Level</label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {GRADE_BANDS.map((g) => {
                const active = gradeBand === g;
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => onChangeGradeBand(g)}
                    className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {GRADE_LABELS[g]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Measurement Unit & Input Mode */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-500">Units</label>
              <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
                {UNITS.map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => onChangeUnit(u)}
                    className={`py-1.5 text-xs font-mono font-medium rounded-md transition-colors ${
                      unit === u
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-500">Response Mode</label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setInputMode('free')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    inputMode === 'free'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Type
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('choice')}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    inputMode === 'choice'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Choices
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Session Progress Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Session Progress</h2>
            {stats.attempted > 0 && (
              <button
                type="button"
                onClick={onResetStats}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 divide-x divide-slate-200 pt-1">
            <div className="pr-3">
              <div className="text-2xl font-display font-semibold text-slate-900 tabular-nums">
                {stats.attempted}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Attempted</div>
            </div>
            <div className="px-3">
              <div className="text-2xl font-display font-semibold text-slate-900 tabular-nums">
                {accuracy}%
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Accuracy</div>
            </div>
            <div className="pl-3">
              <div className="text-2xl font-display font-semibold text-blue-700 tabular-nums">
                {stats.streak}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Streak</div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
