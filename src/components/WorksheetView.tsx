import React, { useState } from 'react';
import { Check, Printer, RefreshCw, Shuffle } from 'lucide-react';
import {
  CONCRETE_TOPICS,
  ConcreteTopicId,
  GRADE_LABELS,
  GeometryProblem,
  GradeBand,
  TOPIC_LABELS,
  Unit,
} from '../types/geometry';
import { generateProblem, generateWorksheet } from '../engine/geometryGenerator';
import { GeometryCanvas } from './GeometryCanvas';

interface WorksheetViewProps {
  initialGradeBand: GradeBand;
  initialUnit: Unit;
}

const COUNTS = [4, 6, 8, 12] as const;
const GRADE_BANDS: GradeBand[] = ['1-2', '3-4', '5-6'];
const UNITS: Unit[] = ['cm', 'in', 'm', 'ft'];

export const WorksheetView: React.FC<WorksheetViewProps> = ({
  initialGradeBand,
  initialUnit,
}) => {
  const [selectedTopics, setSelectedTopics] = useState<ConcreteTopicId[]>([
    'perimeter',
    'area',
    'angles',
    'shapes',
  ]);
  const [gradeBand, setGradeBand] = useState<GradeBand>(initialGradeBand);
  const [unit, setUnit] = useState<Unit>(initialUnit);
  const [count, setCount] = useState<number>(6);
  const [title, setTitle] = useState<string>('Elementary Geometry Practice Sheet');
  const [includeAnswerKey, setIncludeAnswerKey] = useState<boolean>(true);
  const [showChoicesOnSheet, setShowChoicesOnSheet] = useState<boolean>(false);

  const [problems, setProblems] = useState<GeometryProblem[]>(() =>
    generateWorksheet(['perimeter', 'area', 'angles', 'shapes'], initialGradeBand, initialUnit, 6)
  );

  const regenerateAll = (
    nextTopics = selectedTopics,
    nextGrade = gradeBand,
    nextUnit = unit,
    nextCount = count
  ) => {
    setProblems(generateWorksheet(nextTopics, nextGrade, nextUnit, nextCount));
  };

  const toggleTopic = (t: ConcreteTopicId) => {
    const exists = selectedTopics.includes(t);
    const next = exists
      ? selectedTopics.length > 1
        ? selectedTopics.filter((item) => item !== t)
        : selectedTopics
      : [...selectedTopics, t];
    setSelectedTopics(next);
    regenerateAll(next, gradeBand, unit, count);
  };

  const swapSingleProblem = (index: number) => {
    setProblems((prev) => {
      const target = prev[index];
      const replacement = generateProblem(target.topic, gradeBand, unit);
      return prev.map((p, i) => (i === index ? replacement : p));
    });
  };

  return (
    <div className="space-y-8">
      {/* Configuration Toolbar (Hidden when printing) */}
      <section className="no-print bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">Printable Worksheet Builder</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              Customize topics, grade band, and question count, then print or save as PDF.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => regenerateAll()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Regenerate Set</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-2 border-t border-slate-100">
          {/* Topics Multi-select */}
          <div className="md:col-span-6 space-y-2">
            <label className="block text-xs font-medium text-slate-500">Included Topics</label>
            <div className="flex flex-wrap gap-2">
              {CONCRETE_TOPICS.map((t) => {
                const active = selectedTopics.includes(t);
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => toggleTopic(t)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    <span>{TOPIC_LABELS[t]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grade Level */}
          <div className="md:col-span-3 space-y-2">
            <label className="block text-xs font-medium text-slate-500">Grade Band</label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
              {GRADE_BANDS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setGradeBand(g);
                    regenerateAll(selectedTopics, g, unit, count);
                  }}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    gradeBand === g ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Problem Count */}
          <div className="md:col-span-3 space-y-2">
            <label className="block text-xs font-medium text-slate-500">Questions</label>
            <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
              {COUNTS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCount(c);
                    regenerateAll(selectedTopics, gradeBand, unit, c);
                  }}
                  className={`py-1.5 text-xs font-mono font-medium rounded-md transition-colors ${
                    count === c ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Title, Units & Options */}
          <div className="md:col-span-6 space-y-2">
            <label htmlFor="worksheet-title" className="block text-xs font-medium text-slate-500">
              Worksheet Title
            </label>
            <input
              id="worksheet-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
            />
          </div>

          <div className="md:col-span-2 space-y-2">
            <label className="block text-xs font-medium text-slate-500">Units</label>
            <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
              {UNITS.map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    setUnit(u);
                    regenerateAll(selectedTopics, gradeBand, u, count);
                  }}
                  className={`py-1 text-xs font-mono font-medium rounded-md ${
                    unit === u ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-4 flex flex-wrap items-end gap-4 pb-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAnswerKey}
                onChange={(e) => setIncludeAnswerKey(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Include Answer Key</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showChoicesOnSheet}
                onChange={(e) => setShowChoicesOnSheet(e.target.checked)}
                className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              <span>Multiple-Choice Options</span>
            </label>
          </div>
        </div>
      </section>

      {/* Printable Worksheet Paper */}
      <article className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 print:border-0 print:p-0 print:rounded-none">
        {/* Student Header */}
        <header className="pb-6 mb-8 border-b-2 border-slate-900 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <h2 className="text-2xl font-display font-bold text-slate-900">{title}</h2>
            <p className="text-xs text-slate-500 mt-1">
              {GRADE_LABELS[gradeBand]} · {problems.length} Problems · Units: {unit}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-700">
            <div>
              Name: <span className="inline-block w-40 border-b border-slate-400" />
            </div>
            <div>
              Date: <span className="inline-block w-24 border-b border-slate-400" />
            </div>
          </div>
        </header>

        {/* Problems 2-Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {problems.map((p, idx) => (
            <div
              key={p.id}
              className="print-avoid-break border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs text-slate-500">
                    <span className="font-mono font-semibold text-slate-900 mr-2">
                      {idx + 1}.
                    </span>
                    <span>{TOPIC_LABELS[p.topic]}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{p.subtopic}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => swapSingleProblem(idx)}
                    title="Swap this problem"
                    className="no-print inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-blue-700 transition-colors"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>Swap</span>
                  </button>
                </div>

                <div className="bg-slate-50/40 rounded-md py-2">
                  <GeometryCanvas diagram={p.diagram} showGrid={false} compact />
                </div>

                <p className="text-sm text-slate-900 leading-relaxed">{p.prompt}</p>
              </div>

              {showChoicesOnSheet || p.answerKind === 'choice' ? (
                <div className="grid grid-cols-2 gap-2 pt-2 text-xs font-mono text-slate-700">
                  {p.choices.map((c, ci) => (
                    <div key={c} className="flex items-center gap-2">
                      <span className="inline-flex items-center justify-center w-5 h-5 rounded-full border border-slate-400 text-[11px]">
                        {String.fromCharCode(65 + ci)}
                      </span>
                      <span>
                        {c}
                        {p.answerUnit && p.answerKind === 'number' ? ` ${p.answerUnit}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="pt-4 mt-2 border-t border-dashed border-slate-200 flex items-center justify-between text-xs text-slate-600">
                  <span>Show work above</span>
                  <div>
                    Answer:{' '}
                    <span className="inline-block w-24 border-b border-slate-500 ml-1" />
                    {p.answerUnit ? <span className="font-mono ml-1">{p.answerUnit}</span> : null}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Printable Answer Key */}
        {includeAnswerKey && (
          <section className="print-break-before mt-12 pt-8 border-t-2 border-slate-200">
            <div className="mb-5">
              <h3 className="text-lg font-display font-bold text-slate-900">
                Teacher Answer Key — {title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {GRADE_LABELS[gradeBand]} · Step-by-step reference solutions
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {problems.map((p, idx) => (
                <div
                  key={`key-${p.id}`}
                  className="print-avoid-break p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {idx + 1}. {p.subtopic}
                    </span>
                    <span className="font-mono font-semibold text-blue-800 tabular-nums">
                      {p.correctAnswer}
                      {p.answerUnit && p.answerKind === 'number' ? ` ${p.answerUnit}` : ''}
                    </span>
                  </div>
                  <div className="font-mono text-slate-500">{p.formula}</div>
                  <div className="text-slate-700">{p.solutionSteps[p.solutionSteps.length - 1]}</div>
                </div>
              ))}
            </div>
          </section>
        )}
      </article>
    </div>
  );
};
