import React, { useState } from 'react';
import type { TopicAnalytics, Topic } from '../types';
import { formatCitizenTopicTitle } from '../topicLifecycle';
import { 
  Users, 
  Vote, 
  GitMerge, 
  TrendingUp, 
  Sparkles, 
  AlertTriangle, 
  BarChart2,
  ListFilter
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend, 
  CartesianGrid 
} from 'recharts';

interface ConsensusDashboardProps {
  analytics: TopicAnalytics;
  onRefresh: () => void;
  onNavigateToVote: () => void;
  onNavigateToReport?: () => void;
  onSelectTopic?: (topicId: string) => void;
  activeTopic?: Topic | null;
}

export const ConsensusDashboard: React.FC<ConsensusDashboardProps> = ({
  analytics,
  onNavigateToReport
}) => {
  const [viewTab, setViewTab] = useState<'summary' | 'compare' | 'all'>('summary');
  const [filterMode, setFilterMode] = useState<'all' | 'iron' | 'community' | 'bridging' | 'divisive'>('all');

  const { topic, meta, statements, topBridging, topDivisive } = analytics;
  const groups = topic.groups || [];

  const filteredStatements = statements.filter(st => {
    if (filterMode === 'iron' && !st.is_seed) return false;
    if (filterMode === 'community' && st.is_seed) return false;
    if (filterMode === 'bridging' && !st.isBridging) return false;
    if (filterMode === 'divisive' && !st.isDivisive) return false;
    return true;
  });

  const chartData = statements.slice(0, 8).map((st, idx) => {
    const item: Record<string, any> = {
      name: `#${idx + 1}`,
      fullText: st.text,
      overall: st.votesSummary?.overallSupportPercent || 0
    };
    if (st.groupBreakdown) {
      for (const g of groups) {
        item[g.label] = st.groupBreakdown[g.id]?.supportPercent || 0;
      }
    }
    return item;
  });

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 sm:space-y-6 text-right">
      
      {/* 0. COMPACT TOPIC TITLE HEADER */}
      <div className="bg-slate-900 dark:bg-slate-900 text-white rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5 border border-slate-800 flex flex-col gap-0.5">
        <span className="text-[11px] font-bold text-amber-400">תוצאות המשאל</span>
        <h1 className="text-base sm:text-xl font-black leading-snug">{formatCitizenTopicTitle(topic.title)}</h1>
      </div>

      {/* 1. COMPACT KPI ROW */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">משתתפים</div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              {meta.totalParticipants}
            </div>
          </div>
          <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 shrink-0">
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">הצבעות</div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              {meta.totalVotesCast}
            </div>
          </div>
          <div className="p-2 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 shrink-0">
            <Vote className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">הצהרות גשר</div>
            <div className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
              {meta.bridgingStatementsCount}
            </div>
          </div>
          <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 shrink-0">
            <GitMerge className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400">מדד קונצנזוס</div>
            <div className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400 mt-0.5">
              {meta.consensusIndex}%
            </div>
          </div>
          <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* 2. INTERNAL VIEW SWITCHER (Uniform single-line tabs on mobile & desktop) */}
      <div className="grid grid-cols-3 bg-slate-200/70 dark:bg-slate-900 p-1 rounded-2xl border border-slate-200 dark:border-slate-800 gap-1">
        <button
          type="button"
          onClick={() => setViewTab('summary')}
          className={`py-2 px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
            viewTab === 'summary'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          <span>תקציר</span>
        </button>

        <button
          type="button"
          onClick={() => setViewTab('compare')}
          className={`py-2 px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
            viewTab === 'compare'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <BarChart2 className="w-3.5 h-3.5 text-blue-500 shrink-0" />
          <span className="sm:hidden">השוואה</span>
          <span className="hidden sm:inline">השוואת כובעים</span>
        </button>

        <button
          type="button"
          onClick={() => setViewTab('all')}
          className={`py-2 px-2 sm:px-3 rounded-xl text-xs sm:text-sm font-bold transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
            viewTab === 'all'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <ListFilter className="w-3.5 h-3.5 text-purple-500 shrink-0" />
          <span className="sm:hidden">היגדים ({statements.length})</span>
          <span className="hidden sm:inline">כל ההיגדים ({statements.length})</span>
        </button>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: SUMMARY (Top Bridging + Top Divisive)                      */}
      {/* ================================================================= */}
      {viewTab === 'summary' && (
        <div className="space-y-6">
          {/* Bridging Statements */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span>הסכמה רחבה חוצת-מגזרים</span>
              </h2>
              <span className="text-[11px] font-semibold text-slate-400">מעל 60% בכל כובע</span>
            </div>

            {topBridging.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                טרם הצטברו מספיק הצבעות לזיהוי הצהרות גשר.
              </div>
            ) : (
              <div className="space-y-3">
                {topBridging.slice(0, 3).map((st, idx) => (
                  <div 
                    key={st.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-emerald-200 dark:border-emerald-900/60 shadow-2xs space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 font-black">
                        גשר #{idx + 1}
                      </span>
                      <span className="font-black text-emerald-600 dark:text-emerald-400">
                        {st.votesSummary?.overallSupportPercent}% תמיכה
                      </span>
                    </div>

                    <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-snug">
                      "{st.text}"
                    </p>

                    <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {groups.map(g => {
                        const supportPct = st.groupBreakdown?.[g.id]?.supportPercent || 0;
                        return (
                          <div key={g.id} className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] sm:text-xs">
                              <span className="flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: g.color }} />
                                <span>{g.label}</span>
                              </span>
                              <span className="font-bold text-slate-900 dark:text-white">{supportPct}%</span>
                            </div>
                            <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                              <div 
                                className="h-full rounded-full transition-all duration-500"
                                style={{ width: `${supportPct}%`, backgroundColor: g.color }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Divisive Statements */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />
                <span>מוקדי מחלוקת בין הקבוצות</span>
              </h2>
              <span className="text-[11px] font-semibold text-slate-400">פערי עמדות חדים</span>
            </div>

            {topDivisive.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-400">
                לא נמצאו פערים חדים בין הקבוצות בשלב זה.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {topDivisive.slice(0, 2).map((st, idx) => (
                  <div 
                    key={st.id}
                    className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-amber-200 dark:border-amber-900/60 shadow-2xs space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 font-bold">
                        מחלוקת #{idx + 1}
                      </span>
                      <span className="font-black text-rose-600 dark:text-rose-400">
                        קיטוב {st.divisiveScore}%
                      </span>
                    </div>

                    <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      "{st.text}"
                    </p>

                    <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      {groups.map(g => {
                        const pct = st.groupBreakdown?.[g.id]?.supportPercent || 0;
                        return (
                          <div key={g.id} className="flex items-center justify-between gap-2 text-xs">
                            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
                              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: g.color }} />
                              <span className="truncate">{g.label}</span>
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <div className="w-20 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: g.color }} />
                              </div>
                              <span className="font-bold text-slate-900 dark:text-white w-8 text-left">{pct}%</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: GROUP COMPARISON (Desktop Chart + Mobile Friendly Cards)   */}
      {/* ================================================================= */}
      {viewTab === 'compare' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-6 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              שיעור תמיכה לפי כובע ({Math.min(8, statements.length)} היגדים מובילים)
            </h3>
            <div className="flex items-center gap-3 flex-wrap text-xs">
              {groups.map(g => (
                <span key={g.id} className="flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: g.color }} />
                  <span>{g.label}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Desktop Recharts BarChart */}
          <div className="hidden sm:block h-72 w-full pt-2" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.2} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#94a3b8' }} unit="%" width={42} />
                <Tooltip 
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-900 text-white p-3 rounded-xl shadow-xl text-xs max-w-xs space-y-1.5 border border-slate-700 text-right" dir="rtl">
                          <div className="font-bold text-amber-300">היגד {label}</div>
                          <div className="text-slate-200 leading-snug line-clamp-3">"{data.fullText}"</div>
                          <div className="pt-1.5 border-t border-slate-800 space-y-1">
                            {payload.map((entry: any, i: number) => (
                              <div key={i} className="flex justify-between gap-4">
                                <span style={{ color: entry.color }}>{entry.name}:</span>
                                <span className="font-bold">{entry.value}%</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
                {groups.map(g => (
                  <Bar key={g.id} dataKey={g.label} fill={g.color} radius={[4, 4, 0, 0]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Mobile Touch-Friendly Comparison Cards */}
          <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {statements.slice(0, 8).map((st, idx) => (
              <div key={st.id} className="py-3 space-y-2">
                <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                  <span className="text-slate-400 ml-1">#{idx + 1}</span>
                  {st.text}
                </p>
                <div className="space-y-1.5">
                  {groups.map(g => {
                    const pct = st.groupBreakdown?.[g.id]?.supportPercent || 0;
                    return (
                      <div key={g.id} className="flex items-center gap-2 text-[11px]">
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: g.color }} />
                        <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: g.color }} />
                        </div>
                        <span className="font-bold text-slate-700 dark:text-slate-200 w-8 text-left">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: ALL STATEMENTS WITH CLEAN FILTER CHIPS                     */}
      {/* ================================================================= */}
      {viewTab === 'all' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 space-y-4">
          {/* Filter Chips */}
          <div className="flex items-center flex-wrap gap-1.5 text-xs font-bold">
            {[
              { key: 'all', label: `הכל (${statements.length})` },
              { key: 'iron', label: `ליבה (${statements.filter(s => Boolean(s.is_seed)).length})` },
              { key: 'community', label: `קהילה (${statements.filter(s => !s.is_seed).length})` },
              { key: 'bridging', label: `גשר (${statements.filter(s => s.isBridging).length})` },
              { key: 'divisive', label: `מחלוקת (${statements.filter(s => s.isDivisive).length})` }
            ].map(tab => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilterMode(tab.key as any)}
                className={`shrink-0 px-3 py-1.5 rounded-full border transition cursor-pointer ${
                  filterMode === tab.key
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white'
                    : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredStatements.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">אין היגדים בסינון זה.</div>
            ) : (
              filteredStatements.map(st => (
                <div key={st.id} className="py-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug flex-1">
                      {st.text}
                    </p>
                    <span className="text-xs font-black text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-lg shrink-0">
                      {st.votesSummary?.overallSupportPercent}%
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className={`px-2 py-0.5 rounded font-bold ${
                        st.is_seed
                          ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                          : 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                      }`}>
                        {st.is_seed ? 'ליבה' : 'קהילה'}
                      </span>
                      {st.isBridging && (
                        <span className="px-2 py-0.5 rounded font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                          גשר
                        </span>
                      )}
                      {st.isDivisive && (
                        <span className="px-2 py-0.5 rounded font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                          מחלוקת
                        </span>
                      )}
                    </div>
                    <span className="text-slate-400 font-medium">{st.votesSummary?.total || 0} קולות</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px]">
                    {groups.map(g => {
                      const gPct = st.groupBreakdown?.[g.id]?.supportPercent || 0;
                      return (
                        <div key={g.id} className="bg-slate-50 dark:bg-slate-800/50 px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 truncate">
                            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: g.color }} />
                            <span className="truncate">{g.label}</span>
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white shrink-0">{gPct}%</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Optional Press Draft Shortcut Banner */}
      {onNavigateToReport && (
        <div className="bg-slate-900 border border-purple-500/30 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-white">
          <div className="text-center sm:text-right">
            <div className="text-sm font-black">מוכנים להפיק כתבה ואינפוגרפיקה לעיתון?</div>
            <div className="text-xs text-slate-400 mt-0.5">טיוטת כתבה ותרשימים מוכנים לדפוס בלחיצת כפתור.</div>
          </div>
          <button
            type="button"
            onClick={onNavigateToReport}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>להפקת כתבה ←</span>
          </button>
        </div>
      )}
    </div>
  );
};
