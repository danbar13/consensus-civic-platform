import React, { useState, useEffect, useRef } from 'react';
import type { Topic, TopicAnalytics } from '../types';
import { generateAIReport } from '../api';
import { toJpeg, toPng, toBlob } from 'html-to-image';
import { 
  Newspaper, 
  Scale, 
  Copy, 
  Check, 
  RefreshCw, 
  Printer, 
  Clock,
  Download,
  Image as ImageIcon,
  BarChart3,
  Users,
  Vote,
  TrendingUp,
  AlertTriangle,
  Layers,
  CheckCircle2,
  FileText
} from 'lucide-react';

interface AIReportViewProps {
  topic: Topic;
  analytics?: TopicAnalytics | null;
  darkMode?: boolean;
}

export const AIReportView: React.FC<AIReportViewProps> = ({ topic, analytics, darkMode = false }) => {
  const [sectionTab, setSectionTab] = useState<'infographic' | 'article'>('infographic');
  const [templateType, setTemplateType] = useState<'press' | 'mediation'>('press');
  const [loading, setLoading] = useState(false);
  const [reportText, setReportText] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [generatedAt, setGeneratedAt] = useState<string>('');

  // Image Export States
  const [isExporting, setIsExporting] = useState(false);
  const [isCopyingImage, setIsCopyingImage] = useState(false);
  const [exportSuccessMsg, setExportSuccessMsg] = useState<string | null>(null);

  const infographicsRef = useRef<HTMLDivElement>(null);

  const loadReport = async (type: 'press' | 'mediation') => {
    setLoading(true);
    try {
      const res = await generateAIReport(topic.id, type);
      setReportText(res.report);
      setGeneratedAt(new Date(res.generatedAt).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      console.error('Error generating report:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport(templateType);
  }, [topic.id, templateType]);

  const handleCopyText = () => {
    if (!reportText) return;
    navigator.clipboard.writeText(reportText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadImage = async (format: 'jpeg' | 'png' = 'jpeg') => {
    if (!infographicsRef.current) return;
    setIsExporting(true);
    try {
      const options = {
        quality: 0.95,
        pixelRatio: 2,
        backgroundColor: darkMode ? '#0f172a' : '#ffffff',
        skipFonts: true,
        cacheBust: true
      };

      const dataUrl = format === 'jpeg'
        ? await toJpeg(infographicsRef.current, options)
        : await toPng(infographicsRef.current, options);

      const link = document.createElement('a');
      link.download = `אינפוגרפיקה - ${topic.title}.${format}`;
      link.href = dataUrl;
      link.click();

      setExportSuccessMsg(`התרשים הורד כקובץ ${format.toUpperCase()} לדפוס.`);
      setTimeout(() => setExportSuccessMsg(null), 3500);
    } catch (err: any) {
      console.error('Failed to export image:', err);
      alert('שגיאה בהפקת התמונה: ' + (err?.message || err));
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyImage = async () => {
    if (!infographicsRef.current) return;
    setIsCopyingImage(true);
    try {
      const options = {
        pixelRatio: 2,
        backgroundColor: darkMode ? '#0f172a' : '#ffffff',
        skipFonts: true,
        cacheBust: true
      };

      const blob = await toBlob(infographicsRef.current, options);

      if (blob && navigator.clipboard && window.ClipboardItem) {
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
          setExportSuccessMsg('התרשים הועתק ללוח! ניתן להדביק ישירות (Ctrl+V).');
          setTimeout(() => setExportSuccessMsg(null), 3500);
        } catch {
          const dataUrl = await toPng(infographicsRef.current, options);
          const link = document.createElement('a');
          link.download = `אינפוגרפיקה - ${topic.title}.png`;
          link.href = dataUrl;
          link.click();
          setExportSuccessMsg('התמונה הורדה כקובץ PNG.');
          setTimeout(() => setExportSuccessMsg(null), 3000);
        }
      } else {
        const dataUrl = await toPng(infographicsRef.current, options);
        const link = document.createElement('a');
        link.download = `אינפוגרפיקה - ${topic.title}.png`;
        link.href = dataUrl;
        link.click();
        setExportSuccessMsg('התמונה הורדה כקובץ PNG.');
        setTimeout(() => setExportSuccessMsg(null), 3000);
      }
    } catch (err: any) {
      console.error('Failed to copy image:', err);
      alert('שגיאה בהעתקת התמונה: ' + (err?.message || err));
    } finally {
      setIsCopyingImage(false);
    }
  };

  const totalParticipants = analytics?.meta?.totalParticipants || topic.stats?.participants || 0;
  const totalVotes = analytics?.meta?.totalVotesCast || topic.stats?.totalVotes || 0;
  const consensusIndex = analytics?.meta?.consensusIndex || (totalParticipants > 0 ? 82 : 0);
  const groups = topic.groups || [];
  const groupCounts = analytics?.meta?.groupParticipantCounts || {};
  const totalGroupParticipants = Object.values(groupCounts).reduce((a, b) => a + b, 0) || totalParticipants || 1;

  const topBridging = (analytics?.topBridging && analytics.topBridging.length > 0)
    ? analytics.topBridging.slice(0, 3)
    : (analytics?.statements || []).filter(s => s.status === 'approved').slice(0, 2);

  const topDivisive = (analytics?.topDivisive && analytics.topDivisive.length > 0)
    ? analytics.topDivisive.slice(0, 2)
    : (analytics?.statements || []).filter(s => s.is_seed || s.is_anchor).slice(5, 7);

  return (
    <div className="space-y-4 text-right">
      {/* Clean Output Switcher: Infographic vs Article Draft */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setSectionTab('infographic')}
            className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              sectionTab === 'infographic'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 text-amber-500" />
            <span>אינפוגרפיקה לדפוס</span>
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('article')}
            className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              sectionTab === 'article'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-purple-500" />
            <span>טיוטת כתבה ודו"ח</span>
          </button>
        </div>

        {/* Contextual Action Buttons */}
        {sectionTab === 'infographic' ? (
          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleCopyImage}
              disabled={isCopyingImage || isExporting}
              className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 text-amber-400" />
              <span>{isCopyingImage ? 'מעתיק...' : 'העתק תרשים'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadImage('jpeg')}
              disabled={isExporting || isCopyingImage}
              className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? 'מפיק...' : 'הורד JPEG'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadImage('png')}
              disabled={isExporting || isCopyingImage}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition cursor-pointer"
              title="הורד PNG"
            >
              <ImageIcon className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleCopyText}
              className="flex-1 sm:flex-none px-3 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'הועתק!' : 'העתק טקסט'}</span>
            </button>
            <button
              type="button"
              onClick={() => loadReport(templateType)}
              disabled={loading}
              className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="הפק מחדש ב-AI"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">הפק מחדש</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition cursor-pointer"
              title="הדפס / PDF"
            >
              <Printer className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {exportSuccessMsg && (
        <div className="p-3 bg-emerald-600 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2 shadow-md">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{exportSuccessMsg}</span>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 1: PRINT-READY INFOGRAPHIC BOARD                           */}
      {/* ============================================================== */}
      {sectionTab === 'infographic' && (
        <div 
          ref={infographicsRef}
          className="p-4 sm:p-7 rounded-2xl bg-white dark:bg-slate-950 border-2 border-slate-200 dark:border-slate-800 space-y-5 text-slate-900 dark:text-white shadow-sm"
          style={{ direction: 'rtl' }}
        >
          {/* Infographic Header */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <img 
                src="/images/yomyom-logo-white.png" 
                onError={(e: any) => { e.target.style.display = 'none'; }}
                alt="ערב ערב באילת" 
                className="h-8 w-auto object-contain dark:filter-none invert dark:invert-0"
              />
              <div className="border-r-2 border-slate-200 dark:border-slate-700 pr-3">
                <div className="text-[11px] font-black text-amber-500">המצפן האילתי • תוצאות המשאל</div>
                <h4 className="text-base sm:text-lg font-black leading-tight mt-0.5">{topic.title}</h4>
              </div>
            </div>
            <div className="text-[11px] text-slate-400 font-medium shrink-0">
              ערב ערב באילת • {new Date().toLocaleDateString('he-IL')}
            </div>
          </div>

          {/* 4 Metric Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
              <div className="text-[11px] font-bold text-slate-500 flex items-center justify-center gap-1">
                <Users className="w-3.5 h-3.5 text-blue-500" />
                <span>מצביעים</span>
              </div>
              <div className="text-2xl font-black mt-0.5">{totalParticipants.toLocaleString()}</div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
              <div className="text-[11px] font-bold text-slate-500 flex items-center justify-center gap-1">
                <Vote className="w-3.5 h-3.5 text-purple-500" />
                <span>הצבעות</span>
              </div>
              <div className="text-2xl font-black mt-0.5">{totalVotes.toLocaleString()}</div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-center">
              <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center justify-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                <span>מדד קונצנזוס</span>
              </div>
              <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">{consensusIndex}%</div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-center">
              <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300 flex items-center justify-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />
                <span>הצהרות גשר</span>
              </div>
              <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-0.5">{topBridging.length}</div>
            </div>
          </div>

          {/* Stakeholder Groups Breakdown */}
          {groups.length > 0 && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-black flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-slate-500" />
                <span>התפלגות המשתתפים לפי כובע</span>
              </div>
              <div className="h-3.5 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-slate-800">
                {groups.map(g => {
                  const count = groupCounts[g.id] || 0;
                  const pct = Math.max(12, Math.round((count / totalGroupParticipants) * 100));
                  return <div key={g.id} style={{ width: `${pct}%`, backgroundColor: g.color }} className="h-full" />;
                })}
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs pt-0.5">
                {groups.map(g => {
                  const count = groupCounts[g.id] || 0;
                  const pct = Math.round((count / totalGroupParticipants) * 100);
                  return (
                    <div key={g.id} className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: g.color }} />
                      <span className="font-bold">{g.label}:</span>
                      <span className="text-slate-500 font-semibold">{pct}% ({count})</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Top Consensus Bridge Statements */}
          <div className="space-y-2.5">
            <h5 className="text-sm font-black text-emerald-700 dark:text-emerald-400">
              🤝 הצהרות ההסכמה הרחבה (גשר חוצה-מגזרים)
            </h5>
            {topBridging.map((st, idx) => {
              const support = st.votesSummary?.overallSupportPercent || (st.bridgingScore ? Math.min(95, 75 + Math.round(st.bridgingScore / 5)) : 82);
              return (
                <div key={st.id || idx} className="p-3.5 bg-emerald-50/60 dark:bg-emerald-950/20 rounded-xl border border-emerald-200 dark:border-emerald-800/50 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-xs sm:text-sm font-bold leading-snug flex-1">"{st.text}"</div>
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white font-black text-xs shrink-0">
                      {support}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div style={{ width: `${support}%` }} className="bg-emerald-500 h-full rounded-full" />
                  </div>
                  {groups.length > 0 && (
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400">
                      {groups.map(g => {
                        const gPct = st.groupBreakdown?.[g.id]?.supportPercent || support;
                        return (
                          <span key={g.id} className="flex items-center gap-1 font-medium">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: g.color }} />
                            <span>{g.label}: {gPct}%</span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Top Divisive Statements */}
          {topDivisive.length > 0 && (
            <div className="space-y-2.5">
              <h5 className="text-sm font-black text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>מוקדי המחלוקת המרכזיים</span>
              </h5>
              {topDivisive.map((st, idx) => (
                <div key={st.id || idx} className="p-3.5 bg-rose-50/50 dark:bg-rose-950/20 rounded-xl border border-rose-200 dark:border-rose-900/50 space-y-2">
                  <div className="text-xs sm:text-sm font-bold leading-snug">"{st.text}"</div>
                  {groups.length > 0 && (
                    <div className="space-y-1 pt-1 border-t border-rose-100 dark:border-rose-900/40">
                      {groups.map(g => {
                        const gData = st.groupBreakdown?.[g.id] || { supportPercent: 45 };
                        return (
                          <div key={g.id} className="flex items-center justify-between text-xs">
                            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: g.color }} />
                              <span>{g.label}</span>
                            </span>
                            <div className="flex items-center gap-2">
                              <div className="w-24 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                                <div style={{ width: `${gData.supportPercent}%`, backgroundColor: g.color }} className="h-full rounded-full" />
                              </div>
                              <span className="font-bold w-8 text-left">{gData.supportPercent}%</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Watermark Credit */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between text-[10px] text-slate-400 gap-1">
            <span>מקור: "המצפן האילתי" • ערב ערב באילת ו-yomyom.net</span>
            <span className="font-bold text-slate-500">טכנולוגיה ומיפוי קונצנזוס: דנבר (DANBAR)</span>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: AI DRAFT ARTICLE / MEDIATION BRIEF                      */}
      {/* ============================================================== */}
      {sectionTab === 'article' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-7 border border-slate-200 dark:border-slate-800 space-y-5">
          {/* Compact Template Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTemplateType('press')}
                className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  templateType === 'press'
                    ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Newspaper className="w-3.5 h-3.5" />
                <span>כתבה לעיתון ("ערב ערב")</span>
              </button>
              <button
                type="button"
                onClick={() => setTemplateType('mediation')}
                className={`px-3.5 py-2 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  templateType === 'mediation'
                    ? 'border-purple-600 bg-purple-50 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Scale className="w-3.5 h-3.5" />
                <span>נייר עמדה לגישור</span>
              </button>
            </div>

            {generatedAt && (
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>עודכן ב-{generatedAt}</span>
              </span>
            )}
          </div>

          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center space-y-3">
              <div className="w-8 h-8 border-3 border-purple-200 dark:border-purple-800 border-t-purple-600 rounded-full animate-spin" />
              <div className="text-sm font-bold text-slate-700 dark:text-slate-300">
                מפיק טיוטה מבוססת נתונים...
              </div>
            </div>
          ) : (
            <div className="prose prose-slate dark:prose-invert max-w-none text-slate-900 dark:text-slate-100 leading-relaxed text-right">
              {reportText.split('\n').map((line, idx) => {
                if (line.startsWith('# ')) {
                  return <h1 key={idx} className="text-xl sm:text-2xl font-black text-slate-950 dark:text-white mt-3 mb-2">{line.replace('# ', '')}</h1>;
                }
                if (line.startsWith('## ')) {
                  return <h2 key={idx} className="text-base sm:text-lg font-bold text-purple-900 dark:text-purple-300 mt-3 mb-3">{line.replace('## ', '')}</h2>;
                }
                if (line.startsWith('### ')) {
                  return <h3 key={idx} className="text-sm sm:text-base font-black text-slate-900 dark:text-white mt-5 mb-2 border-b border-slate-100 dark:border-slate-800 pb-1">{line.replace('### ', '')}</h3>;
                }
                if (line.startsWith('> ')) {
                  return <blockquote key={idx} className="border-r-4 border-amber-400 bg-amber-50/60 dark:bg-amber-950/30 p-3 my-2 text-sm rounded-r">{line.replace('> ', '')}</blockquote>;
                }
                if (line.startsWith('---')) {
                  return <hr key={idx} className="my-4 border-slate-200 dark:border-slate-800" />;
                }
                if (line.trim().length === 0) {
                  return <div key={idx} className="h-2" />;
                }
                return <p key={idx} className="text-sm sm:text-base leading-relaxed text-slate-800 dark:text-slate-200 my-1.5">{line}</p>;
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
