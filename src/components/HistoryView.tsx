import React from 'react';
import { ArrowUpRight, CheckCircle2, Trash2, XCircle } from 'lucide-react';
import { GRADE_LABELS, HistoryEntry, TOPIC_LABELS } from '../types/geometry';

interface HistoryViewProps {
  history: HistoryEntry[];
  onLoadProblem: (entry: HistoryEntry) => void;
  onClearHistory: () => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  onLoadProblem,
  onClearHistory,
}) => {
  const correctCount = history.filter((h) => h.isCorrect).length;
  const accuracy = history.length > 0 ? Math.round((correctCount / history.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-semibold text-slate-900">Practice History</h1>
          <p className="text-sm text-slate-500 mt-1">
            {history.length === 0
              ? 'Completed problems will appear here automatically so you can review them anytime.'
              : `${history.length} problems logged · ${correctCount} solved correctly · ${accuracy}% accuracy`}
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:text-rose-700 hover:border-rose-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <p className="text-base font-medium text-slate-900">No problems recorded yet</p>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Solve a geometry problem in the Practice Studio to start building your review log.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-4">Result</th>
                  <th className="py-3 px-4">Topic</th>
                  <th className="py-3 px-4">Question</th>
                  <th className="py-3 px-4">Your Answer</th>
                  <th className="py-3 px-4">Correct</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {history.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {entry.isCorrect ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Correct</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700">
                          <XCircle className="w-4 h-4" />
                          <span>Review</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-medium text-slate-900">
                        {TOPIC_LABELS[entry.problem.topic]}
                      </div>
                      <div className="text-xs text-slate-500">
                        {entry.problem.subtopic} · {GRADE_LABELS[entry.problem.gradeBand]}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 max-w-md">
                      <p className="text-slate-700 line-clamp-2">{entry.problem.prompt}</p>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                      {entry.userAnswer}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                      {entry.problem.correctAnswer}
                      {entry.problem.answerUnit && entry.problem.answerKind === 'number'
                        ? ` ${entry.problem.answerUnit}`
                        : ''}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onLoadProblem(entry)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 transition-colors"
                      >
                        <span>Review</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
