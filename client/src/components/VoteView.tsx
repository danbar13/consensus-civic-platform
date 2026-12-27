import React, { useState, useEffect, useRef } from 'react';
import type { Topic, Statement } from '../types';
import { submitVote, submitStatement } from '../api';
import { getDeviceFingerprint, getSavedUserVotes } from '../session';
import { 
  ThumbsUp, 
  ThumbsDown, 
  SkipForward, 
  CheckCircle2, 
  Sparkles, 
  Send, 
  MessageSquarePlus, 
  ShieldAlert,
  ArrowLeft,
  ArrowRight,
  Clock,
  Lock,
  BarChart3,
  ListChecks,
  History,
  Undo2,
  X
} from 'lucide-react';

interface VoteViewProps {
  topic: Topic;
  topics?: Topic[];
  statements: Statement[];
  userVotes: Record<number, { vote: number; group_id: string }>;
  currentGroup: string;
  sessionId: string;
  onChangeGroup: (groupId: string) => void;
  onVoteCast: (statementId: number, voteVal: number, microInsight?: any) => void;
  onStatementAdded: (statement: Statement) => void;
  onNavigateToDashboard: () => void;
  onSelectTopic?: (topicId: string) => void;
  onReturnToPitch?: () => void;
}

export const VoteView: React.FC<VoteViewProps> = ({
  topic,
  topics = [],
  statements,
  userVotes,
  currentGroup,
  sessionId,
  onChangeGroup,
  onVoteCast,
  onStatementAdded,
  onNavigateToDashboard,
  onSelectTopic,
  onReturnToPitch
}) => {
  const [microInsight, setMicroInsight] = useState<{ text: string; percent: number } | null>(null);
  const microInsightTimerRef = useRef<any>(null);
  const [selectedStatementId, setSelectedStatementId] = useState<number | null>(null);
  const [lastVotedStatementId, setLastVotedStatementId] = useState<number | null>(null);
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'votes' | 'suggest' | 'history'>('none');
  const [subtitleExpanded, setSubtitleExpanded] = useState(false);
  const [showHatLockHint, setShowHatLockHint] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState<'hero' | 'hat' | 'vote'>(() =>
    Object.keys(userVotes).length > 0 ? 'vote' : 'hero'
  );

  // New statement submission state
  const [newText, setNewText] = useState('');
  const [isEvaluatingAI, setIsEvaluatingAI] = useState(false);
  const [viewingCommunityTier, setViewingCommunityTier] = useState(false);
  const [moderationFeedback, setModerationFeedback] = useState<{
    passed: boolean;
    isRant?: boolean;
    isDuplicate?: boolean;
    similarStatement?: string | null;
    matchedStatement?: Statement | null;
    needsConfirmation?: boolean;
    reason?: string;
    suggestion?: string;
  } | null>(null);
  const [submitSuccessMsg, setSubmitSuccessMsg] = useState<string | null>(null);

  // Reset transient UI state when switching topic
  useEffect(() => {
    setSelectedStatementId(null);
    setLastVotedStatementId(null);
    setViewingCommunityTier(false);
    setActiveDrawer('none');
    setSubtitleExpanded(false);
    setShowHatLockHint(false);
    setModerationFeedback(null);
    setSubmitSuccessMsg(null);
    setOnboardingStep('hero');
  }, [topic.id]);

  // Tier 1 (Exactly 8 Iron Core statements) vs Tier 2 (Up to 7 Community Dynamic statements)
  const approvedStatements = statements.filter(s => s.status === 'approved');
  const seedStatements = approvedStatements.filter(s => s.is_seed || s.is_anchor).slice(0, 8);
  const allCommunityStatements = approvedStatements.filter(s => !seedStatements.some(seed => seed.id === s.id));
  const communityStatements = allCommunityStatements.slice(0, 7);

  const unvotedSeed = seedStatements.filter(s => userVotes[s.id] === undefined);
  const unvotedCommunity = communityStatements.filter(s => userVotes[s.id] === undefined);

  const isSeedComplete = seedStatements.length > 0 && unvotedSeed.length === 0;
  const isCompletedVoter = isSeedComplete && (!viewingCommunityTier || unvotedCommunity.length === 0) && selectedStatementId === null;

  const formatShortTopicTitle = (fullTitle: string) => {
    if (fullTitle.includes(':')) {
      const parts = fullTitle.split(':');
      const prefix = parts[0].trim();
      const rest = parts.slice(1).join(':').trim();
      const shortRest = rest.split(/[,—–]/)[0].trim();
      return `${prefix}: ${shortRest}`;
    }
    return fullTitle.split(/[,—–]/)[0].trim();
  };

  const shortTopicTitle = formatShortTopicTitle(topic.title);

  // Determine current statement to display
  let currentStatement: Statement | null = null;
  let isCurrentTierSeed = true;

  if (selectedStatementId !== null) {
    const selectedSt = approvedStatements.find(s => s.id === selectedStatementId);
    if (selectedSt) {
      currentStatement = selectedSt;
      isCurrentTierSeed = Boolean(selectedSt.is_seed || selectedSt.is_anchor);
    }
  }

  if (!currentStatement) {
    if (!isSeedComplete) {
      currentStatement = unvotedSeed[0] || null;
      isCurrentTierSeed = true;
    } else if (viewingCommunityTier && unvotedCommunity.length > 0) {
      currentStatement = unvotedCommunity[0] || null;
      isCurrentTierSeed = false;
    } else {
      currentStatement = null;
    }
  }

  const seedTotal = seedStatements.length || 8;
  const seedVotedCount = seedStatements.filter(s => userVotes[s.id] !== undefined).length;
  const seedProgressPercent = seedTotal > 0 ? Math.round((seedVotedCount / seedTotal) * 100) : 0;

  const communityTotal = communityStatements.length;
  const communityVotedCount = communityStatements.filter(s => userVotes[s.id] !== undefined).length;
  const communityProgressPercent = communityTotal > 0 ? Math.round((communityVotedCount / communityTotal) * 100) : 100;
  const totalVotedCount = seedVotedCount + communityVotedCount;

  const isClosed = Boolean(topic.closes_at && new Date(topic.closes_at).getTime() < Date.now());
  const isSubmissionsClosed = Boolean(
    isClosed || (topic.submissions_close_at && new Date(topic.submissions_close_at).getTime() < Date.now())
  );
  const isGroupLocked = totalVotedCount > 0;
  const hasMultipleGroups = Boolean(topic.groups && topic.groups.length > 1);
  const effectiveStep: 'hero' | 'hat' | 'vote' =
    totalVotedCount > 0
      ? 'vote'
      : onboardingStep === 'hat' && !hasMultipleGroups
        ? 'vote'
        : onboardingStep;

  const getClosingDetails = (closesAt?: string | null) => {
    if (!closesAt) return null;
    const d = new Date(closesAt);
    if (isNaN(d.getTime())) return null;
    const isPast = d.getTime() < Date.now();
    const dateStr = d.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit' });
    const fullDateStr = d.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const timeStr = d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
    return { isPast, short: `${dateStr} ${timeStr}`, formatted: `${fullDateStr}, ${timeStr}` };
  };

  const closingInfo = getClosingDetails(topic.closes_at);
  const submissionsClosingInfo = getClosingDetails(topic.submissions_close_at);

  // Instant Optimistic UI vote registration (0ms lag) + Anti-Spam device fingerprint
  const handleVote = (statementId: number, voteVal: number) => {
    if (isClosed) return;

    setLastVotedStatementId(statementId);

    if (selectedStatementId === statementId) {
      setSelectedStatementId(null);
    }

    onVoteCast(statementId, voteVal);

    submitVote({
      topic_id: topic.id,
      statement_id: statementId,
      session_id: sessionId,
      group_id: currentGroup,
      vote: voteVal,
      device_fingerprint: getDeviceFingerprint()
    })
      .then(res => {
        if (res?.microInsight) {
          if (microInsightTimerRef.current) {
            clearTimeout(microInsightTimerRef.current);
          }
          setMicroInsight({
            text: res.microInsight.text,
            percent: res.microInsight.supportPercent
          });
          microInsightTimerRef.current = setTimeout(() => {
            setMicroInsight(null);
          }, 2200);
        }
      })
      .catch(err => {
        console.error('Error submitting vote in background:', err);
      });
  };

  // Keyboard shortcuts for desktop voting
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (effectiveStep !== 'vote') return;
      if (activeDrawer !== 'none') return;
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;
      if (!currentStatement || isClosed) return;

      if (e.key === 'ArrowRight' || e.key === '1') {
        e.preventDefault();
        handleVote(currentStatement.id, 1);
      } else if (e.key === 'ArrowLeft' || e.key === '2') {
        e.preventDefault();
        handleVote(currentStatement.id, -1);
      } else if (e.key === 'ArrowDown' || e.key === ' ' || e.key === '3') {
        e.preventDefault();
        handleVote(currentStatement.id, 0);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentStatement, currentGroup, isClosed, activeDrawer, effectiveStep]);

  // AI Funnel for submitting a new statement (dedup + reframing + defamation guardrail)
  const handleAddStatementSubmit = async (
    textToSubmit?: string, 
    isConfirmedReframing = false,
    isOverrideDuplicate = false
  ) => {
    const targetText = (textToSubmit || newText).trim();
    if (!targetText) return;

    setIsEvaluatingAI(true);
    setModerationFeedback(null);
    setSubmitSuccessMsg(null);

    try {
      const res = await submitStatement(topic.id, {
        text: targetText,
        author_group: currentGroup,
        session_id: sessionId,
        device_fingerprint: getDeviceFingerprint(),
        user_confirmed_reframing: isConfirmedReframing,
        override_duplicate: isOverrideDuplicate
      });

      // Deduplication check
      if (!isOverrideDuplicate && (res.isDuplicate || res.moderation?.isDuplicate)) {
        setModerationFeedback({
          ...res.moderation,
          isDuplicate: true,
          matchedStatement: res.matchedStatement || null
        });
        setIsEvaluatingAI(false);
        return;
      }

      // Smart reframing confirmation
      if (res.needsConfirmation || (res.moderation?.isRant && res.moderation?.suggestion && !isConfirmedReframing)) {
        setModerationFeedback({
          ...res.moderation,
          needsConfirmation: true
        });
        setIsEvaluatingAI(false);
        return;
      }

      // Direct block (noise / defamation)
      if (!res.moderation?.passed && !isConfirmedReframing && !isOverrideDuplicate) {
        setModerationFeedback(res.moderation);
        setIsEvaluatingAI(false);
        return;
      }

      if (res.statement) {
        onStatementAdded(res.statement);
        if (res.statement.status === 'approved') {
          handleVote(res.statement.id, 1);
        }
        setNewText('');
        setModerationFeedback(null);

        const statusMsg = isOverrideDuplicate
          ? 'הצעתך נשלחה לבחינת העורך.'
          : res.statement.status === 'approved'
          ? 'רעיונך אושר ונוסף להצבעת התושבים!'
          : res.statement.status === 'scheduled_auto'
          ? 'הצעתך אושרה ותפורסם אוטומטית בעוד 3 שעות.'
          : 'הצעתך עברה בדיקת AI והועברה לאישור מהיר של העורך. תודה!';

        setSubmitSuccessMsg(statusMsg);
      }

      setTimeout(() => setSubmitSuccessMsg(null), 5000);
    } catch (err: any) {
      console.error('Error submitting statement:', err);
      setModerationFeedback({
        passed: false,
        reason: err?.message || 'שגיאה בשליחה. נסו שוב.'
      });
    } finally {
      setIsEvaluatingAI(false);
    }
  };

  const activeGroupObj = topic.groups.find(g => g.id === currentGroup) || topic.groups[0];

  // Live topics for compact parallel arena switcher
  const nowMs = Date.now();
  const isTopicLive = (t: Topic) => {
    if (t.closes_at && new Date(t.closes_at).getTime() <= nowMs) return false;
    if (t.starts_at && new Date(t.starts_at).getTime() > nowMs) return false;
    if (!t.starts_at && !t.closes_at) return false;
    return true;
  };

  const liveTopics = (topics || []).filter(isTopicLive);
  const hasMultipleLiveTopics = liveTopics.length > 1;

  // Historical closed topics where the current citizen actually voted
  const historicalVotedTopics = (topics || []).filter(t => {
    if (t.id === topic.id) return false;
    const isPastClosed = Boolean(t.closes_at && new Date(t.closes_at).getTime() <= nowMs);
    if (!isPastClosed) return false;
    const saved = getSavedUserVotes(t.id);
    return Boolean(saved && Object.keys(saved).length > 0);
  });

  // =========================================================================
  // SHARED REUSABLE SUB-RENDERERS
  // =========================================================================
  const renderSuggestionForm = (compact = false) => (
    <div className={compact ? 'space-y-3' : 'bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 space-y-3'}>
      {!compact && (
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 shrink-0">
            <MessageSquarePlus className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-slate-900 dark:text-white">יש לך הצעה שלא הופיעה?</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">עד 140 תווים • עוברת סינון כפילויות ושפה עניינית</p>
          </div>
        </div>
      )}

      {isSubmissionsClosed ? (
        <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs flex items-start gap-2">
          <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">שלב הוספת ההצעות נסגר</div>
            <div className="text-[11px] opacity-85 mt-0.5">
              {submissionsClosingInfo?.formatted
                ? `נסגר ב-${submissionsClosingInfo.formatted}. ההצבעה על ההיגדים הקיימים נמשכת.`
                : 'חלון 48 השעות להצעות חדשות הסתיים. ניתן להמשיך להצביע.'}
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="relative">
            <textarea
              value={newText}
              onChange={e => {
                if (e.target.value.length <= 140) {
                  setNewText(e.target.value);
                  setModerationFeedback(null);
                }
              }}
              placeholder="כתוב/י הצעת פתרון קצרה ועניינית..."
              rows={3}
              className="w-full p-3 pb-7 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:border-purple-500 focus:ring-2 focus:ring-purple-200 dark:focus:ring-purple-950/50 outline-none text-sm leading-relaxed resize-none transition"
            />
            <div className="absolute bottom-2 left-3 text-[11px] font-semibold text-slate-400">
              <span className={newText.length > 120 ? 'text-amber-600 dark:text-amber-400 font-bold' : ''}>
                {newText.length}
              </span>/140
            </div>
          </div>

          {/* AI Moderation & Deduplication Feedback */}
          {moderationFeedback && (
            <div className="space-y-2">
              {/* 1. Duplicate */}
              {moderationFeedback.isDuplicate && (
                <div className="p-3.5 rounded-xl border bg-purple-50 dark:bg-purple-950/40 border-purple-300 dark:border-purple-700 text-purple-950 dark:text-purple-100 space-y-2.5">
                  <div className="text-xs font-black flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                    <span>הצעה דומה כבר קיימת — חזק/י אותה בהצבעה:</span>
                  </div>

                  {(moderationFeedback.matchedStatement || moderationFeedback.similarStatement) && (
                    <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-purple-200 dark:border-purple-800 space-y-2.5">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        "{moderationFeedback.matchedStatement?.text || moderationFeedback.similarStatement}"
                      </div>
                      {moderationFeedback.matchedStatement && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              handleVote(moderationFeedback.matchedStatement!.id, 1);
                              setModerationFeedback(null);
                              setNewText('');
                              setSubmitSuccessMsg('הצבעתך בעד ההיגד הקיים נקלטה ✓');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                            <span>מסכים</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleVote(moderationFeedback.matchedStatement!.id, -1);
                              setModerationFeedback(null);
                              setNewText('');
                              setSubmitSuccessMsg('הצבעתך נקלטה ✓');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                            <span>לא מסכים</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleVote(moderationFeedback.matchedStatement!.id, 0);
                              setModerationFeedback(null);
                              setNewText('');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
                          >
                            דילוג
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] opacity-80">חושב/ת שההצעה שלך שונה?</span>
                    <button
                      type="button"
                      onClick={() => handleAddStatementSubmit(newText, false, true)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer"
                    >
                      שלח בכל זאת לעורך ➔
                    </button>
                  </div>
                </div>
              )}

              {/* 2. Smart Reframing */}
              {moderationFeedback.suggestion && !moderationFeedback.isDuplicate && (
                <div className="p-3.5 rounded-xl border bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700 text-amber-950 dark:text-amber-100 space-y-2.5">
                  <div className="text-xs font-black flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>הצעה לניסוח ענייני ומגשר:</span>
                  </div>
                  {moderationFeedback.reason && (
                    <p className="text-[11px] opacity-85 leading-relaxed">{moderationFeedback.reason}</p>
                  )}
                  <div className="bg-white dark:bg-slate-900 p-3 rounded-lg border border-amber-200 dark:border-amber-800 space-y-2.5">
                    <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      "{moderationFeedback.suggestion}"
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddStatementSubmit(moderationFeedback.suggestion, true)}
                        disabled={isEvaluatingAI}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>אשר ושלח ניסוח זה</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setNewText(moderationFeedback.suggestion || '');
                          setModerationFeedback(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold text-xs cursor-pointer"
                      >
                        ערוך בעצמי
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. Direct Block */}
              {!moderationFeedback.passed && !moderationFeedback.suggestion && !moderationFeedback.isDuplicate && (
                <div className="p-3 rounded-xl border bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700 text-rose-900 dark:text-rose-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-xs">
                    <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span>לא ניתן לפרסם ניסוח זה</span>
                  </div>
                  <p className="text-[11px] opacity-90 leading-relaxed">
                    {moderationFeedback.reason || 'שפה פוגענית או שמות פרטיים אינם מותרים. נסח/י באופן ענייני.'}
                  </p>
                </div>
              )}
            </div>
          )}

          {submitSuccessMsg && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{submitSuccessMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              כובע: <strong className="text-slate-700 dark:text-slate-200">{activeGroupObj?.label}</strong>
            </span>
            <button
              type="button"
              onClick={() => handleAddStatementSubmit()}
              disabled={isEvaluatingAI || newText.trim().length < 5}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-45 text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {isEvaluatingAI ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>בודק...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>שלח הצעה</span>
                </>
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );

  const renderVotesList = () => {
    const displayStatements = [...approvedStatements].sort((a, b) => {
      const aIsSeed = Boolean(a.is_seed || a.is_anchor);
      const bIsSeed = Boolean(b.is_seed || b.is_anchor);
      if (aIsSeed && !bIsSeed) return -1;
      if (!aIsSeed && bIsSeed) return 1;
      return a.id - b.id;
    });

    if (displayStatements.length === 0) {
      return <div className="py-8 text-center text-xs text-slate-400">אין עדיין היגדים מאושרים בזירה זו.</div>;
    }

    return (
      <div className="space-y-2 touch-manipulation">
        {displayStatements.map((st, idx) => {
          const voteRecord = userVotes[st.id];
          const hasVoted = voteRecord !== undefined;
          const currentVote = hasVoted ? voteRecord.vote : undefined;
          const isSeed = st.is_seed || st.is_anchor;

          return (
            <div 
              key={st.id}
              onClick={() => {
                setSelectedStatementId(st.id);
                setActiveDrawer('none');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`p-3 rounded-xl border transition cursor-pointer space-y-2.5 ${
                !hasVoted
                  ? 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                  : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug flex-1">
                  <span className="text-slate-400 font-bold ml-1.5">{idx + 1}.</span>
                  {st.text}
                </p>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                  isSeed
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                }`}>
                  {isSeed ? 'ליבה' : 'קהילה'}
                </span>
              </div>

              <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                <button
                  type="button"
                  disabled={isClosed}
                  onClick={() => handleVote(st.id, 1)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer active:scale-95 ${
                    currentVote === 1
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-700'
                  }`}
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span>מסכים</span>
                </button>
                <button
                  type="button"
                  disabled={isClosed}
                  onClick={() => handleVote(st.id, -1)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer active:scale-95 ${
                    currentVote === -1
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-700'
                  }`}
                >
                  <ThumbsDown className="w-3.5 h-3.5" />
                  <span>לא מסכים</span>
                </button>
                <button
                  type="button"
                  disabled={isClosed}
                  onClick={() => handleVote(st.id, 0)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition cursor-pointer active:scale-95 ${
                    currentVote === 0
                      ? 'bg-slate-700 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <span>דילוג</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderHistoryList = () => (
    <div className="space-y-2.5">
      {historicalVotedTopics.map(t => {
        const savedVotes = getSavedUserVotes(t.id);
        const votedCount = savedVotes ? Object.keys(savedVotes).length : 0;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setActiveDrawer('none');
              if (onSelectTopic) onSelectTopic(t.id);
            }}
            className="w-full p-3.5 rounded-xl border text-right bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 hover:border-blue-400 transition cursor-pointer space-y-1.5"
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-slate-500 dark:text-slate-400">🔒 משאל שהסתיים</span>
              <span className="font-bold text-blue-600 dark:text-blue-400">לתוצאות ↗</span>
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">{t.title}</div>
            <div className="text-[11px] text-slate-500">הצבעת על {votedCount} היגדים • {t.stats?.totalVotes || 0} הצבעות</div>
          </button>
        );
      })}
    </div>
  );

  // Clean Responsive Drawer (Bottom Sheet on mobile / centered dialog on desktop)
  const renderDrawer = () => {
    if (activeDrawer === 'none') return null;

    const titles: Record<string, string> = {
      votes: `ההצבעות שלי (${totalVotedCount}/${approvedStatements.length})`,
      suggest: 'הצעת רעיון חדש למשאל',
      history: `זירות קודמות שהשתתפת בהן (${historicalVotedTopics.length})`
    };

    return (
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150" onClick={() => setActiveDrawer('none')}>
        <div
          className="bg-white dark:bg-slate-900 w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border-t sm:border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[85vh] flex flex-col overflow-hidden text-right"
          onClick={e => e.stopPropagation()}
        >
          {/* Mobile drag handle */}
          <div className="flex justify-center pt-2.5 sm:hidden">
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
          </div>

          <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              {titles[activeDrawer]}
            </h3>
            <button
              type="button"
              onClick={() => setActiveDrawer('none')}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="סגור"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-5 overflow-y-auto flex-1">
            {activeDrawer === 'votes' && renderVotesList()}
            {activeDrawer === 'suggest' && renderSuggestionForm(true)}
            {activeDrawer === 'history' && renderHistoryList()}
          </div>
        </div>
      </div>
    );
  };

  // Micro-insight Floating Toast (0px layout shift)
  const renderToast = () => microInsight ? (
    <div 
      role="status"
      aria-live="polite"
      className="fixed bottom-14 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 py-2 bg-slate-900/95 text-white backdrop-blur-md border border-emerald-500/40 rounded-full shadow-2xl text-xs font-bold flex items-center gap-2 max-w-[92vw] animate-in fade-in slide-in-from-bottom-3 duration-150"
    >
      <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
      <span className="truncate">{microInsight.text}</span>
    </div>
  ) : null;

  // Compact Parallel Live Arena Switcher Pill Bar
  const renderLiveArenaSwitcher = () => {
    if (viewingCommunityTier || !hasMultipleLiveTopics || !onSelectTopic) return null;
    return (
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {liveTopics.map(t => {
          const isCurrent = t.id === topic.id;
          const isSpecial = t.topic_type === 'special';
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectTopic(t.id)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                isCurrent
                  ? isSpecial
                    ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                    : 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
              }`}
            >
              <span>{isSpecial ? '⚡ בזק:' : '📅 שבועי:'}</span>
              <span className="max-w-[160px] sm:max-w-[220px] truncate">{formatShortTopicTitle(t.title)}</span>
            </button>
          );
        })}
      </div>
    );
  };

  // =========================================================================
  // 1. CLOSED / ARCHIVE ARENA STATE (Clean Read-Only Summary)
  // =========================================================================
  if (isClosed) {
    const votedStatementsList = approvedStatements.filter(s => userVotes[s.id] !== undefined);
    const unvotedApprovedList = approvedStatements.filter(s => userVotes[s.id] === undefined);

    return (
      <div className="max-w-3xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 text-right">
        {onReturnToPitch && (
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-xs">
            <span className="font-bold text-amber-950 dark:text-amber-200">תצוגת ווידג'ט חי</span>
            <a href="/pitch.html" className="flex items-center gap-1 font-bold text-amber-800 dark:text-amber-300 hover:underline">
              <ArrowRight className="w-3.5 h-3.5" />
              <span>לדף הנחיתה</span>
            </a>
          </div>
        )}

        <div className="bg-slate-900 dark:bg-slate-900 border border-slate-800 rounded-2xl p-5 sm:p-6 text-white space-y-3.5 shadow-md">
          <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
            <span className="px-2.5 py-0.5 rounded-full font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center gap-1">
              <Lock className="w-3 h-3" />
              <span>המשאל נסגר {closingInfo?.short ? `(${closingInfo.short})` : ''}</span>
            </span>
            <span className="text-slate-400 font-medium">{topic.stats?.totalVotes || 0} הצבעות</span>
          </div>

          <div>
            <h1 className="text-lg sm:text-2xl font-black leading-snug">{topic.title}</h1>
            {topic.subtitle && (
              <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">{topic.subtitle}</p>
            )}
          </div>

          <button
            type="button"
            onClick={onNavigateToDashboard}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white font-black text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <BarChart3 className="w-4 h-4" />
            <span>למפת התוצאות הסופית</span>
          </button>
        </div>

        {/* Citizen's Recorded Votes */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-black text-slate-900 dark:text-white">
              הצבעותיך במשאל ({votedStatementsList.length})
            </h2>
            {votedStatementsList.length > 0 && activeGroupObj && (
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: activeGroupObj.color }} />
                <span>{activeGroupObj.label}</span>
              </span>
            )}
          </div>

          {votedStatementsList.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              לא הצבעת במשאל זה לפני סגירתו. התוצאות זמינות במפת התוצאות.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {votedStatementsList.map(st => {
                const voteVal = userVotes[st.id]?.vote;
                return (
                  <div key={st.id} className="py-3 flex items-start justify-between gap-3">
                    <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 leading-relaxed flex-1">
                      {st.text}
                    </p>
                    <div className="shrink-0">
                      {voteVal === 1 && (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center gap-1">
                          <ThumbsUp className="w-3 h-3" />
                          <span>מסכים</span>
                        </span>
                      )}
                      {voteVal === -1 && (
                        <span className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-bold text-xs flex items-center gap-1">
                          <ThumbsDown className="w-3 h-3" />
                          <span>מתנגד</span>
                        </span>
                      )}
                      {voteVal === 0 && (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 font-bold text-xs">
                          דילוג
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {unvotedApprovedList.length > 0 && (
            <details className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <summary className="text-xs font-bold text-slate-400 cursor-pointer hover:text-slate-600 dark:hover:text-slate-300">
                היגדים נוספים שלא הצבעת עליהם ({unvotedApprovedList.length})
              </summary>
              <div className="mt-2 space-y-1.5">
                {unvotedApprovedList.map(st => (
                  <div key={st.id} className="text-xs text-slate-500 dark:text-slate-400 py-1">
                    • {st.text}
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>

        {historicalVotedTopics.length > 0 && (
          <button
            type="button"
            onClick={() => setActiveDrawer('history')}
            className="w-full py-2.5 px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <History className="w-4 h-4 text-amber-500" />
            <span>זירות היסטוריות נוספות שהצבעת בהן ({historicalVotedTopics.length})</span>
          </button>
        )}

        {renderDrawer()}
      </div>
    );
  }

  // =========================================================================
  // 2. COMPLETED VOTER STATE (Thank You / Completion Screen)
  // =========================================================================
  if (isCompletedVoter) {
    const shareUrl = typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}${topic?.id ? `?topic=${encodeURIComponent(topic.id)}` : ''}`
      : 'https://www.yomyom.net/';
    const whatsappMessage = `הרגע הצבעתי ב"מצפן האילתי" – המקום של תושבי אילת להשפיע על הסוגיות הכי בוערות בעיר. לוקח פחות מדקה והתוצאות מתפרסמות ביום חמישי ב"יום יום באילת" וב"ערב ערב באילת". כנסו להצביע גם: ${shareUrl}`;
    const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(whatsappMessage)}`;

    return (
      <div className="max-w-2xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 text-right">
        {renderToast()}
        {renderLiveArenaSwitcher()}

        {/* Clean Celebration Card with Prominent Topic Title */}
        <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 border border-blue-500/30 rounded-3xl p-5 sm:p-7 text-white shadow-lg space-y-5">
          <div className="space-y-1.5 pb-3.5 border-b border-white/10">
            <div className="flex items-center justify-between gap-2 text-[11px] flex-wrap">
              <span className="px-2 py-0.5 rounded-md font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30">
                {topic.topic_type === 'special' ? '⚡ משאל בזק' : 'נושא המשאל'}
              </span>
              {activeGroupObj && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 text-slate-100 font-bold">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: activeGroupObj.color }} />
                  <span>כובע: {activeGroupObj.label}</span>
                  <Lock className="w-2.5 h-2.5 text-slate-300" />
                </span>
              )}
            </div>
            <div className="text-sm sm:text-base font-bold text-slate-200 leading-snug">
              {topic.title}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-300" />
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white leading-tight">
                תודה! הקול שלך נספר
              </h1>
            </div>

            <div className="space-y-2 text-sm sm:text-base text-slate-200 leading-relaxed">
              <p>
                ההצבעה שלך נקלטה בהצלחה ותצטרף לנתונים שירכיבו את התמונה המלאה של אילת.
              </p>
              <p>
                <strong className="font-bold text-white">מתי רואים תוצאות?</strong> ביום חמישי הקרוב באתר{' '}
                <strong className="font-bold text-white">"יום יום באילת"</strong> ובמהדורה המודפסת של{' '}
                <strong className="font-bold text-white">"ערב ערב באילת"</strong>.
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3.5 px-5 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] active:scale-[0.98] text-slate-950 font-black text-sm sm:text-base shadow-md transition flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <svg className="w-5 h-5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.14 1.59 5.95L0 24l6.33-1.66a11.87 11.87 0 0 0 5.73 1.46h.01c6.55 0 11.89-5.34 11.89-11.9 0-3.18-1.24-6.17-3.44-8.42ZM12.07 21.8h-.01a9.88 9.88 0 0 1-5.04-1.38l-.36-.21-3.76.99 1-3.66-.24-.38a9.85 9.85 0 0 1-1.51-5.26c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.82 9.82 0 0 1 2.9 7c0 5.45-4.44 9.89-9.88 9.89Zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
              </svg>
              <span>שתפו עם חברים מאילת</span>
            </a>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onNavigateToDashboard}
                className="flex-1 py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 active:scale-[0.98] text-white font-bold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <BarChart3 className="w-4 h-4 shrink-0 text-emerald-300" />
                <span>למפת התוצאות</span>
              </button>

              {unvotedCommunity.length > 0 && (
                <button
                  type="button"
                  onClick={() => setViewingCommunityTier(true)}
                  className="flex-1 py-3 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 active:scale-[0.98] text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>דרג/י {unvotedCommunity.length} רעיונות תושבים</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Suggestion Box directly visible once core voting is done */}
        {renderSuggestionForm(false)}

        {/* Compact Quick Links Row */}
        <div className="flex items-center justify-center gap-2 flex-wrap pt-1">
          <button
            type="button"
            onClick={() => setActiveDrawer('votes')}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition flex items-center gap-1.5 cursor-pointer"
          >
            <ListChecks className="w-4 h-4 text-blue-500" />
            <span>ההצבעות שלי ({totalVotedCount}/{approvedStatements.length})</span>
          </button>

          {historicalVotedTopics.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveDrawer('history')}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition flex items-center gap-1.5 cursor-pointer"
            >
              <History className="w-4 h-4 text-amber-500" />
              <span>זירות קודמות ({historicalVotedTopics.length})</span>
            </button>
          )}
        </div>

        {renderDrawer()}
      </div>
    );
  }

  // =========================================================================
  // 2B. HERO / LANDING SCREEN (First-Time Voter Entry)
  // =========================================================================
  if (effectiveStep === 'hero') {
    return (
      <div className="w-full max-w-2xl mx-auto px-3 sm:px-4 py-4 sm:py-8 space-y-4 text-right">
        {renderLiveArenaSwitcher()}

        <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 border border-blue-500/30 rounded-3xl p-6 sm:p-9 text-white shadow-xl space-y-6">
          {/* Active Topic Context Pill */}
          <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
            <span className={`px-2.5 py-1 rounded-full font-black ${
              topic.topic_type === 'special'
                ? 'bg-purple-400 text-slate-950'
                : 'bg-amber-400 text-slate-950'
            }`}>
              {topic.topic_type === 'special' ? '⚡ משאל בזק' : 'המשאל השבועי'}
            </span>
            {closingInfo && (
              <span className="text-slate-300 font-medium flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-300" />
                <span>פתוח עד {closingInfo.short}</span>
              </span>
            )}
          </div>

          {/* Hero Titles */}
          <div className="space-y-2">
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white leading-tight">
              המצפן האילתי
            </h1>
            <p className="text-lg sm:text-2xl font-bold text-amber-300 leading-snug">
              המקום של תושבות ותושבי אילת להשפיע
            </p>
          </div>

          {/* Body Copy (Two short readable paragraphs) */}
          <div className="space-y-3 text-sm sm:text-base text-slate-200 leading-relaxed">
            <p>
              כאן משמיעים את הקול שלכם בסוגיות הכי בוערות בעיר. בוחרים את "הכובע" שמתאים לכם, עונים על כמה שאלות קצרות – וזהו.
            </p>
            <p>
              תוצאות הסקר יפורסמו ביום חמישי הקרוב באתר{' '}
              <strong className="font-bold text-white">"יום יום באילת"</strong> ובמהדורה המודפסת של{' '}
              <strong className="font-bold text-white">"ערב ערב באילת"</strong>.
            </p>
          </div>

          {/* Current Poll Topic Preview */}
          <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3 space-y-1">
            <div className="text-[11px] font-bold text-slate-400">על הפרק עכשיו:</div>
            <div className="text-sm sm:text-base font-bold text-white leading-snug">
              {topic.title}
            </div>
          </div>

          {/* Primary CTA + Muted Micro-Copy */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setOnboardingStep(hasMultipleGroups ? 'hat' : 'vote');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="w-full py-4 px-6 rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-[0.98] text-white font-black text-base sm:text-lg shadow-lg shadow-blue-900/40 transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>להשמעת הקול שלי</span>
              <ArrowLeft className="w-5 h-5 shrink-0" />
            </button>
            <p className="text-center text-xs sm:text-sm text-slate-400 font-medium">
              לוקח פחות מדקה · אנונימי לחלוטין
            </p>
          </div>
        </div>

        {historicalVotedTopics.length > 0 && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setActiveDrawer('history')}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 text-xs font-bold text-slate-600 dark:text-slate-300 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
            >
              <History className="w-4 h-4 text-amber-500 shrink-0" />
              <span>זירות קודמות ({historicalVotedTopics.length})</span>
            </button>
          </div>
        )}

        {renderDrawer()}
      </div>
    );
  }

  // =========================================================================
  // 2C. PERSONA / ROLE SELECTION SCREEN (Hat Selection)
  // =========================================================================
  if (effectiveStep === 'hat' && hasMultipleGroups) {
    return (
      <div className="w-full max-w-2xl mx-auto px-3 sm:px-4 py-4 sm:py-6 space-y-4 text-right">
        {renderLiveArenaSwitcher()}

        {/* Compact Topic Context Header */}
        <div className="bg-gradient-to-l from-slate-900 via-blue-950 to-slate-900 text-white rounded-2xl px-4 py-3 sm:px-5 sm:py-4 shadow-sm border border-blue-800/40 space-y-1">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className={`px-2 py-0.5 rounded-md font-black ${
              topic.topic_type === 'special'
                ? 'bg-purple-400 text-slate-950'
                : 'bg-amber-400 text-slate-950'
            }`}>
              {topic.topic_type === 'special' ? '⚡ משאל בזק' : 'נושא המשאל'}
            </span>
            <button
              type="button"
              onClick={() => setOnboardingStep('hero')}
              className="text-slate-300 hover:text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>חזרה</span>
            </button>
          </div>
          <div className="text-sm sm:text-base font-black text-white leading-snug">
            {topic.title}
          </div>
        </div>

        {/* Persona Selection Card */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-7 border border-slate-200 dark:border-slate-800 shadow-md space-y-5">
          <div className="space-y-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white leading-snug">
              באיזה "כובע" תרצו להשיב היום?
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              בחרו את הקבוצה או התפקיד שהכי מאפיינים אתכם בקשר לסוגיות של אילת. זה יעזור לנו להבין טוב יותר את הצרכים של כל חלק בקהילה.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            {topic.groups.map(g => {
              const isSelected = g.id === currentGroup;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    onChangeGroup(g.id);
                    setOnboardingStep('vote');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`w-full min-h-[56px] px-4 py-3.5 rounded-2xl border-2 text-right transition flex items-center justify-between gap-3 cursor-pointer active:scale-[0.98] ${
                    isSelected
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-slate-900 dark:text-white shadow-sm'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 text-slate-800 dark:text-slate-100 hover:border-blue-400 hover:bg-blue-50/40 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0 ring-2 ring-white dark:ring-slate-900 shadow-xs"
                      style={{ backgroundColor: g.color }}
                    />
                    <span className="text-sm sm:text-base font-bold leading-snug">
                      {g.label}
                    </span>
                  </div>
                  <ArrowLeft className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              );
            })}
          </div>

          <p className="text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium pt-1">
            אפשר לבחור אפשרות אחת · התשובה נשארת אנונימית
          </p>
        </div>

        {renderDrawer()}
      </div>
    );
  }

  // =========================================================================
  // 3. ACTIVE VOTING STATE (Mobile-First, Above the Fold, Single Focus)
  // =========================================================================
  const currentProgressPercent = !isSeedComplete ? seedProgressPercent : communityProgressPercent;
  const currentStepLabel = isCurrentTierSeed
    ? `היגד ${Math.min(seedVotedCount + (selectedStatementId ? 0 : 1), seedTotal)} מתוך ${seedTotal}`
    : `רעיון תושבים ${Math.min(communityVotedCount + (selectedStatementId ? 0 : 1), communityTotal)} מתוך ${communityTotal}`;

  return (
    <div className="w-full max-w-2xl mx-auto px-3 sm:px-4 py-3 sm:py-5 space-y-3 sm:space-y-4 text-right">
      {renderToast()}

      {/* Compact Parallel Arena Switcher (only if multiple live topics) */}
      {renderLiveArenaSwitcher()}

      {/* Community Tier Slim Top Bar */}
      {viewingCommunityTier && unvotedCommunity.length > 0 && (
        <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-xs">
          <span className="font-bold text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
            <span>שלב רשות: רעיונות של תושבים</span>
          </span>
          <button
            type="button"
            onClick={() => setViewingCommunityTier(false)}
            className="font-bold text-purple-700 dark:text-purple-300 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>חזרה לסיכום</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* PROMINENT COMPACT TOPIC HEADER (Always visible in active & community voting) */}
      <div className="bg-gradient-to-l from-slate-900 via-blue-950 to-slate-900 text-white rounded-2xl px-4 py-3 sm:px-5 sm:py-4 shadow-sm border border-blue-800/40 space-y-1.5">
        <div className="flex items-center justify-between gap-2 flex-wrap text-[11px]">
          <span className={`px-2 py-0.5 rounded-md font-black ${
            topic.topic_type === 'special'
              ? 'bg-purple-400 text-slate-950'
              : 'bg-amber-400 text-slate-950'
          }`}>
            {topic.topic_type === 'special' ? '⚡ משאל בזק' : 'נושא המשאל'}
          </span>
          {closingInfo && (
            <span className="text-slate-300 font-medium flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-300" />
              <span>עד {closingInfo.short}</span>
            </span>
          )}
        </div>

        <h1 className="text-base sm:text-xl font-black text-white leading-snug tracking-tight">
          {topic.title}
        </h1>

        {topic.subtitle && (
          <button
            type="button"
            onClick={() => setSubtitleExpanded(prev => !prev)}
            className="w-full text-right cursor-pointer"
          >
            <p className={`text-xs text-slate-300 leading-relaxed ${
              subtitleExpanded ? '' : 'line-clamp-1'
            }`}>
              {topic.subtitle}
            </p>
          </button>
        )}
      </div>

      {/* CLEAR HAT INDICATOR (Only shown when topic has 2+ groups; never show a 1-option selector!) */}
      {!viewingCommunityTier && hasMultipleGroups && activeGroupObj && (
        !isGroupLocked ? (
          <div className="bg-white dark:bg-slate-900 rounded-xl px-3.5 py-2.5 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-slate-500 dark:text-slate-400 font-semibold shrink-0">הכובע שלך:</span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-600 text-white font-bold truncate">
                <span className="w-2 h-2 rounded-full shrink-0 ring-1 ring-white/70" style={{ backgroundColor: activeGroupObj.color }} />
                <span className="truncate">{activeGroupObj.label}</span>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setOnboardingStep('hat')}
              className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer shrink-0"
            >
              החלפת כובע
            </button>
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-xl px-3.5 py-2 border border-slate-200 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-slate-500 dark:text-slate-400 font-semibold shrink-0">כובע ההצבעה שלך:</span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-600 text-white font-bold truncate">
                  <span className="w-2 h-2 rounded-full shrink-0 ring-1 ring-white/70" style={{ backgroundColor: activeGroupObj.color }} />
                  <span className="truncate">{activeGroupObj.label}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowHatLockHint(prev => !prev)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0"
              >
                <Lock className="w-3 h-3" />
                <span>נעול</span>
              </button>
            </div>
            {showHatLockHint && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800 leading-relaxed">
                כובע ההצבעה ננעל מרגע שמתחילים להצביע (הצבעת כבר על {totalVotedCount} היגדים), כדי לשמור על אמינות הפילוח בין הקבוצות.
              </p>
            )}
          </div>
        )
      )}

      {/* FOCUSED VOTING CARD (Integrated progress bar + statement + 3 big buttons) */}
      {currentStatement && (
        <div 
          key={currentStatement.id}
          className={`bg-white dark:bg-slate-900 rounded-3xl shadow-md border overflow-hidden transition-all touch-manipulation ${
            isCurrentTierSeed
              ? 'border-slate-200 dark:border-slate-800'
              : 'border-purple-300 dark:border-purple-800'
          }`}
        >
          {/* Integrated Slim Progress Bar at the top edge of the card */}
          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800">
            <div 
              className={`h-full transition-all duration-300 ease-out ${
                isCurrentTierSeed
                  ? 'bg-gradient-to-l from-blue-500 to-indigo-600'
                  : 'bg-gradient-to-l from-purple-500 to-emerald-500'
              }`}
              style={{ width: `${Math.max(4, currentProgressPercent)}%` }}
            />
          </div>

          <div className="p-4 sm:p-7 space-y-4 sm:space-y-6">
            {/* Single Clean Card Top Meta Row */}
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                {selectedStatementId !== null ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-bold text-[11px]">
                    שינוי הצבעה
                  </span>
                ) : (
                  <span className={`font-black text-xs px-2.5 py-0.5 rounded-full ${
                    isCurrentTierSeed
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      : 'bg-purple-100 dark:bg-purple-950/70 text-purple-800 dark:text-purple-300'
                  }`}>
                    {currentStepLabel}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {selectedStatementId !== null ? (
                  <button
                    type="button"
                    onClick={() => setSelectedStatementId(null)}
                    className="text-xs font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>חזרה לרצף</span>
                  </button>
                ) : lastVotedStatementId !== null && totalVotedCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => setSelectedStatementId(lastVotedStatementId)}
                    className="text-xs font-bold text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1 transition cursor-pointer"
                    title="חזור להיגד הקודם לשינוי הצבעה"
                  >
                    <Undo2 className="w-3.5 h-3.5" />
                    <span>חזור</span>
                  </button>
                ) : null}

                {!isCurrentTierSeed && (
                  <button
                    type="button"
                    onClick={onNavigateToDashboard}
                    className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    לסיום ותוצאות ←
                  </button>
                )}
              </div>
            </div>

            {/* Statement Text — Clean, Centered, High Readability */}
            <div className="min-h-[120px] sm:min-h-[150px] flex items-center justify-center text-center px-1 sm:px-4">
              <p className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-slate-50 leading-relaxed select-none">
                "{currentStatement.text}"
              </p>
            </div>

            {/* 3 Clean Thumb-Friendly Vote Buttons */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-2">
              <button
                type="button"
                onClick={() => handleVote(currentStatement!.id, 1)}
                className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 py-3.5 sm:py-4 px-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs sm:text-base shadow-sm shadow-emerald-700/20 transition cursor-pointer select-none touch-manipulation"
              >
                <ThumbsUp className="w-5 h-5 shrink-0" />
                <span>מסכים</span>
              </button>

              <button
                type="button"
                onClick={() => handleVote(currentStatement!.id, -1)}
                className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 py-3.5 sm:py-4 px-2 rounded-2xl bg-rose-600 hover:bg-rose-500 active:scale-95 text-white font-bold text-xs sm:text-base shadow-sm shadow-rose-700/20 transition cursor-pointer select-none touch-manipulation"
              >
                <ThumbsDown className="w-5 h-5 shrink-0" />
                <span>לא מסכים</span>
              </button>

              <button
                type="button"
                onClick={() => handleVote(currentStatement!.id, 0)}
                className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 py-3.5 sm:py-4 px-2 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-95 text-slate-700 dark:text-slate-200 font-bold text-xs sm:text-base transition cursor-pointer select-none touch-manipulation"
              >
                <SkipForward className="w-5 h-5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span>דילוג</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Desktop Keyboard Hint */}
      <div className="hidden lg:flex items-center justify-center gap-4 text-[11px] text-slate-400">
        <span>קיצורי מקלדת:</span>
        <span>→ מסכים</span>
        <span>•</span>
        <span>← לא מסכים</span>
        <span>•</span>
        <span>רווח דילוג</span>
      </div>

      {/* COMPACT SECONDARY ACTIONS ROW (Opens Clean Drawers instead of cluttering the screen) */}
      <div className="flex items-center justify-center gap-2 flex-wrap pt-1 pb-10 sm:pb-2">
        <button
          type="button"
          onClick={() => setActiveDrawer('votes')}
          className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
        >
          <ListChecks className="w-4 h-4 text-blue-500 shrink-0" />
          <span>כל ההיגדים ({totalVotedCount}/{approvedStatements.length})</span>
          {unvotedCommunity.length > 0 && isSeedComplete && (
            <span className="w-2 h-2 rounded-full bg-purple-500" />
          )}
        </button>

        {!isSubmissionsClosed && (
          <button
            type="button"
            onClick={() => setActiveDrawer('suggest')}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-900/70 hover:bg-purple-50 dark:hover:bg-purple-950/40 text-xs font-bold text-purple-700 dark:text-purple-300 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <MessageSquarePlus className="w-4 h-4 shrink-0" />
            <span>הצע רעיון משלך</span>
          </button>
        )}

        {historicalVotedTopics.length > 0 && (
          <button
            type="button"
            onClick={() => setActiveDrawer('history')}
            className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 text-xs font-bold text-slate-600 dark:text-slate-300 transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <History className="w-4 h-4 text-amber-500 shrink-0" />
            <span>זירות קודמות ({historicalVotedTopics.length})</span>
          </button>
        )}
      </div>

      {renderDrawer()}
    </div>
  );
};
