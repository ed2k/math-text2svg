import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Grid2x2,
  Play,
  Trash2,
} from 'lucide-react';
import { DiagramStylePreset, GeometrySvgScene } from '../types/svgScene';
import { ParsedGeometryResult, parseGeometryTextToSvg } from '../engine/textToSvgParser';
import { getQuestionBandLayout, serializeSceneToSvg } from '../utils/svgSerializer';
import { SceneSvgRenderer } from './SceneSvgRenderer';

interface SavedDiagram {
  id: string;
  description: string;
  scene: GeometrySvgScene;
  detectedType: string;
  createdAt: number;
}

const STORAGE_SAVED_KEY = 'euclid_desk_text_svg_local_v1';

const DEFAULT_DESCRIPTION =
  'A square ABCD has side length 10 cm. A circle is inscribed inside the square touching all four sides. Shade the corner region outside the circle and find its area.';

const EXAMPLE_PROMPTS: { label: string; text: string }[] = [
  {
    label: 'Square & Inscribed Circle',
    text: DEFAULT_DESCRIPTION,
  },
  {
    label: 'Square Midpoint & Diagonal',
    text: 'Point E is the midpoint of side CD in square ABCD and BE meets diagonal AC at F. The area of quadrilateral AFED is 45. What is the area of ABCD?',
  },
  {
    label: 'Triangle Altitude',
    text: 'In triangle ABC, base BC is 12 cm and the perpendicular altitude AD from vertex A to BC is 7 cm. Angle B is 55°. Find the area of triangle ABC.',
  },
  {
    label: 'Trapezoid Area',
    text: 'Draw an isosceles trapezoid ABCD with parallel top base AB = 6 cm, bottom base CD = 14 cm, and perpendicular height 5 cm.',
  },
  {
    label: 'Straight Line Angles',
    text: 'Points A, O, and B lie on a straight line. Ray OC makes a 64° angle with OB. Find the supplementary angle AOC labeled x°.',
  },
  {
    label: '3D Rectangular Prism',
    text: 'A rectangular prism measures 8 cm long, 5 cm wide, and 4 cm high. Find its volume.',
  },
  {
    label: 'Concentric Ring',
    text: 'Two concentric circles have an outer radius of 9 cm and an inner radius of 5 cm. Shade the ring between them.',
  },
  {
    label: '中文几何题',
    text: '已知长方形 ABCD 的长 AB = 12 cm，宽 BC = 6 cm，以 AB 为直径在长方形内部画一个半圆，求半圆以外的阴影部分面积。',
  },
];

function loadSavedDiagrams(): SavedDiagram[] {
  try {
    const raw = localStorage.getItem(STORAGE_SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const TextToSvgView: React.FC = () => {
  const [description, setDescription] = useState<string>(DEFAULT_DESCRIPTION);
  const [liveUpdate, setLiveUpdate] = useState<boolean>(true);
  const [committedText, setCommittedText] = useState<string>(DEFAULT_DESCRIPTION);

  const [stylePreset, setStylePreset] = useState<DiagramStylePreset>('blueprint');
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [outputTab, setOutputTab] = useState<'preview' | 'code'>('preview');

  const [copied, setCopied] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [saved, setSaved] = useState<SavedDiagram[]>(loadSavedDiagrams);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(saved.slice(0, 12)));
    } catch {
      // Ignore storage quota errors
    }
  }, [saved]);

  const activeText = liveUpdate ? description : committedText;

  const parsed: ParsedGeometryResult = useMemo(
    () => parseGeometryTextToSvg(activeText || DEFAULT_DESCRIPTION),
    [activeText]
  );

  const { scene, detectedType, extractedParams } = parsed;

  const svgMarkup = useMemo(
    () => serializeSceneToSvg(scene, { showGrid, style: stylePreset }),
    [scene, showGrid, stylePreset]
  );

  const handleGenerateAndSave = (promptOverride?: string) => {
    const text = (promptOverride ?? description).trim();
    if (!text) return;
    setCommittedText(text);
    const result = parseGeometryTextToSvg(text);
    setSaved((prev) => [
      {
        id: `svg_${Date.now().toString(36)}`,
        description: text,
        scene: result.scene,
        detectedType: result.detectedType,
        createdAt: Date.now(),
      },
      ...prev.filter((item) => item.description !== text).slice(0, 11),
    ]);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1400);
  };

  const handleCopySvg = async () => {
    try {
      await navigator.clipboard.writeText(svgMarkup);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setOutputTab('code');
    }
  };

  const handleDownloadSvg = () => {
    const slug = scene.title
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48);
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${slug || 'geometry-diagram'}.svg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleGenerateAndSave();
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Intro */}
      <div className="max-w-3xl">
        <h1 className="text-2xl sm:text-3xl font-display font-semibold text-slate-900 tracking-tight">
          Geometry Problem Text to SVG
        </h1>
        <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
          Type an elementary geometry problem in English or Chinese. Our local coordinate solver
          parses shapes, dimensions, and angles directly in your browser to render exact SVG output
          with zero external API calls.
        </p>
      </div>

      {/* Two-Zone Drafting Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT ZONE: Text Description Input & Controls */}
        <section className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="geometry-problem-input"
                  className="text-sm font-semibold text-slate-900"
                >
                  Problem Description
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={liveUpdate}
                    onChange={(e) => {
                      setLiveUpdate(e.target.checked);
                      if (!e.target.checked) setCommittedText(description);
                    }}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span>Live Preview</span>
                </label>
              </div>

              <textarea
                id="geometry-problem-input"
                rows={5}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Example: A right triangle ABC has legs 6 cm and 8 cm. Find the hypotenuse..."
                className="w-full p-3.5 text-sm leading-relaxed bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 resize-y transition-colors"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-slate-400">
                Runs 100% locally in browser
              </span>
              <button
                type="button"
                onClick={() => handleGenerateAndSave()}
                disabled={!description.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {liveUpdate ? (
                  <>
                    {savedNotice ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <BookmarkPlus className="w-4 h-4" />
                    )}
                    <span>{savedNotice ? 'Saved to Recent' : 'Save Diagram'}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Render SVG</span>
                  </>
                )}
              </button>
            </div>

            {/* Starter Examples */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="text-xs font-medium text-slate-500">Quick Examples</div>
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_PROMPTS.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => {
                      setDescription(ex.text);
                      setCommittedText(ex.text);
                    }}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Style Preset */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <label className="block text-xs font-medium text-slate-500">SVG Style Theme</label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'blueprint', label: 'Blueprint' },
                    { id: 'textbook', label: 'Textbook' },
                    { id: 'minimal', label: 'Minimal' },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setStylePreset(preset.id)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      stylePreset === preset.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Saved Diagrams */}
          {saved.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-900">Saved Diagrams</h2>
                <button
                  type="button"
                  onClick={() => setSaved([])}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-rose-700 transition-colors"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Clear</span>
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {saved.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setDescription(item.description);
                      setCommittedText(item.description);
                    }}
                    className="w-full py-2.5 text-left hover:bg-slate-50 transition-colors rounded px-2 -mx-2"
                  >
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {item.scene.title}
                    </div>
                    <div className="text-xs text-slate-500 truncate mt-0.5">
                      {item.description}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT ZONE: Live SVG Preview & Exportable SVG Source */}
        <section className="lg:col-span-7">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {/* Stage Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-100">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setOutputTab('preview')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    outputTab === 'preview'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>SVG Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOutputTab('code')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    outputTab === 'code'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  <span>SVG Code</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowGrid((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    showGrid
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                  }`}
                >
                  <Grid2x2 className="w-3.5 h-3.5" />
                  <span>Grid</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopySvg}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy SVG</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .svg</span>
                </button>
              </div>
            </div>

            {/* Canvas or Code Body */}
            {outputTab === 'preview' ? (
              <div className="bg-slate-50/50 p-5 flex items-center justify-center min-h-[380px] border-b border-slate-100">
                <SceneSvgRenderer
                  scene={scene}
                  showGrid={showGrid}
                  stylePreset={stylePreset}
                />
              </div>
            ) : (
              <div className="bg-slate-950 text-slate-100 p-5 overflow-auto max-h-[420px] min-h-[380px] border-b border-slate-800">
                <pre className="font-mono text-xs leading-relaxed whitespace-pre select-all">
                  <code>{svgMarkup}</code>
                </pre>
              </div>
            )}

            {/* Parsed Metadata Footer */}
            <div className="px-6 py-4 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">{scene.title}</h2>
                <div className="text-xs font-mono text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                  {scene.width}×{scene.height + getQuestionBandLayout(scene.question).bandHeight} ·{' '}
                  {scene.elements.length} primitives
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span className="font-medium text-slate-700">{detectedType}</span>
                {extractedParams.map((param) => (
                  <React.Fragment key={param}>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{param}</span>
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
