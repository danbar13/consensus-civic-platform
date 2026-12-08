import React, { useState, useEffect } from 'react';
import type { Topic } from '../../types';
import { createTopic, fetchSuggestedStatements, refineStatement } from '../../api';
import {
  PlusCircle,
  X,
  AlertCircle,
  AlertTriangle,
  CheckCircle,
  Sparkles,
  Edit3,
  Plus,
  Check,
  Trash2,
  ShieldCheck,
  Clock,
  CalendarClock,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

interface CreateTopicWizardModalProps {
  isOpen: boolean;
  topics: Topic[];
  onClose: () => void;
  onCreated: (newTopic: Topic) => void;
}

export const CreateTopicWizardModal: React.FC<CreateTopicWizardModalProps> = ({
  isOpen,
  topics,
  onClose,
  onCreated
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Details & Stakeholder Hats
  const [topicType, setTopicType] = useState<'weekly' | 'special'>('weekly');
  const [closePreviousWeekly, setClosePreviousWeekly] = useState(false);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [org, setOrg] = useState('ערב ערב באילת – המצפן העירוני');
  const [category, setCategory] = useState<'municipal' | 'mediation' | 'committee' | 'consulting'>('municipal');
  const [groups, setGroups] = useState([
    { id: 'group1', label: 'תושבי העיר', color: '#2563eb' },
    { id: 'group2', label: 'בעלי עסקים ומסחר', color: '#d97706' },
    { id: 'group3', label: 'מבקרים ותיירות', color: '#059669' }
  ]);

  // Step 2: Opening Statements & AI
  const [selectedStatements, setSelectedStatements] = useState<string[]>([]);
  const [suggestedStatements, setSuggestedStatements] = useState<string[]>([]);
  const [customStatementInput, setCustomStatementInput] = useState('');
  const [editorGuidance, setEditorGuidance] = useState('');
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [aiSuccessMessage, setAiSuccessMessage] = useState<string | null>(null);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const [refiningIndex, setRefiningIndex] = useState<number | null>(null);

  // Step 3: Policy & Schedule
  const [moderationMode, setModerationMode] = useState<'batch_approval' | 'auto_publish' | 'instant_publish'>('batch_approval');
  const [submissionsCloseAt, setSubmissionsCloseAt] = useState('');
  const [closesAt, setClosesAt] = useState('');

  // Form feedback
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setErrorMessage(null);
      setAiSuccessMessage(null);
      setEditingIndex(null);
      setRefiningIndex(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const activeWeekly = topics.find(
    t => (t.topic_type === 'weekly' || !t.topic_type) && (!t.closes_at || new Date(t.closes_at).getTime() > Date.now())
  );

  const getPresetDateTime = (days: number) => {
    const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };

  const get48hPreset = () => {
    const d = new Date();
    d.setHours(d.getHours() + 48);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };

  const validateStep1 = () => {
    if (!title.trim()) {
      setErrorMessage('נא להזין כותרת לזירת הדיון.');
      return false;
    }
    if (!org.trim()) {
      setErrorMessage('נא להזין שם ארגון.');
      return false;
    }
    if (topicType === 'weekly' && activeWeekly && !closePreviousWeekly) {
      setErrorMessage(`קיימת כבר זירה שבועית פעילה ("${activeWeekly.title}"). סמן סגירה של הקודמת או בחר "זירת בזק".`);
      return false;
    }
    setErrorMessage(null);
    return true;
  };

  const validateStep2 = () => {
    if (selectedStatements.length < 5) {
      setErrorMessage(`יש להגדיר לפחות 5 היגדי פתיחה (כרגע ${selectedStatements.length}).`);
      return false;
    }
    setErrorMessage(null);
    return true;
  };

  const handleGenerateAI = async () => {
    if (!title.trim()) {
      setErrorMessage('יש להזין כותרת בשלב 1 לפני יצירת היגדים ב-AI.');
      return;
    }
    setLoadingSuggestions(true);
    setErrorMessage(null);
    setAiSuccessMessage(null);
    try {
      const list = await fetchSuggestedStatements({
        title: title.trim(),
        subtitle: subtitle.trim(),
        category,
        organization: org.trim(),
        groups,
        guidance: editorGuidance.trim()
      });
      if (list && list.length > 0) {
        setSuggestedStatements(list);
        if (selectedStatements.length === 0) {
          setSelectedStatements(list);
          setAiSuccessMessage('נוסחו 8 היגדים מותאמים והוחלו לרשימה. ניתן לערוך או ללטש כל אחד.');
        } else {
          setAiSuccessMessage('נוסחו 8 היגדים חדשים במאגר המוצע למטה.');
        }
      } else {
        setErrorMessage('לא התקבלו היגדים מה-AI. נסו שוב או כתבו ידנית.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'שגיאה ביצירת היגדים ב-AI.');
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const handleRefine = async (idx: number) => {
    const text = selectedStatements[idx];
    if (!text) return;
    setRefiningIndex(idx);
    setErrorMessage(null);
    try {
      const refined = await refineStatement({
        statement: text,
        topicTitle: title.trim(),
        guidance: editorGuidance.trim()
      });
      if (refined && refined !== text) {
        const updated = [...selectedStatements];
        updated[idx] = refined;
        setSelectedStatements(updated);
        setAiSuccessMessage('ההיגד חודד בהצלחה ב-AI.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'שגיאה בחידוד ההיגד.');
    } finally {
      setRefiningIndex(null);
    }
  };

  const handleAddCustom = () => {
    const trimmed = customStatementInput.trim();
    if (!trimmed) return;
    const lines = trimmed.split('\n').map(l => l.trim()).filter(Boolean);
    const newItems = lines.filter(l => !selectedStatements.includes(l));
    if (newItems.length > 0) {
      setSelectedStatements(prev => [...prev, ...newItems]);
      setCustomStatementInput('');
      setErrorMessage(null);
    }
  };

  const handleSubmit = async () => {
    if (!validateStep1() || !validateStep2()) return;
    setCreating(true);
    setErrorMessage(null);
    try {
      const created = await createTopic({
        title: title.trim(),
        subtitle: subtitle.trim(),
        organization: org.trim(),
        category,
        groups,
        initialStatements: selectedStatements,
        topic_type: topicType,
        moderation_mode: moderationMode,
        submissions_close_at: submissionsCloseAt ? new Date(submissionsCloseAt).toISOString() : null,
        closes_at: closesAt ? new Date(closesAt).toISOString() : null,
        close_previous_weekly: closePreviousWeekly
      });
      // Reset fields
      setTitle('');
      setSubtitle('');
      setTopicType('weekly');
      setClosePreviousWeekly(false);
      setSelectedStatements([]);
      setSuggestedStatements([]);
      setEditorGuidance('');
      setSubmissionsCloseAt('');
      setClosesAt('');
      onCreated(created);
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'שגיאה ביצירת הזירה.');
    } finally {
      setCreating(false);
    }
  };

  const stepsMeta = [
    { num: 1 as const, label: 'פרטים וכובעים' },
    { num: 2 as const, label: `היגדים (${selectedStatements.length}/8)` },
    { num: 3 as const, label: 'מדיניות ותזמון' }
  ];

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 z-50 animate-in fade-in" onClick={onClose}>
      <div
        className="bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-right"
        onClick={e => e.stopPropagation()}
      >
        {/* Header + Stepper */}
        <div className="px-5 pt-4 pb-3 border-b border-slate-100 dark:border-slate-800 space-y-3 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-amber-500" />
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                פתיחת זירה חדשה
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 3-Step Indicator */}
          <div className="grid grid-cols-3 gap-1.5">
            {stepsMeta.map(s => {
              const isCurrent = step === s.num;
              const isDone = step > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    if (s.num < step) { setErrorMessage(null); setStep(s.num); }
                    else if (s.num === 2 && validateStep1()) setStep(2);
                    else if (s.num === 3 && validateStep1() && validateStep2()) setStep(3);
                  }}
                  className={`py-2 px-2 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer border ${
                    isCurrent
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 text-amber-900 dark:text-amber-200'
                      : isDone
                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-400'
                  }`}
                >
                  <span className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center shrink-0 ${
                    isCurrent ? 'bg-amber-500 text-slate-950' : isDone ? 'bg-emerald-500 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
                  }`}>
                    {isDone ? '✓' : s.num}
                  </span>
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto flex-1 space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-xs font-bold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* ================= STEP 1: DETAILS & HATS ================= */}
          {step === 1 && (
            <div className="space-y-4">
              {/* Topic Type */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => { setTopicType('weekly'); setErrorMessage(null); }}
                  className={`p-3 rounded-xl border text-right transition cursor-pointer ${
                    topicType === 'weekly'
                      ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-500 ring-1 ring-blue-400'
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-black text-slate-900 dark:text-white">
                    <span>📅 שבועית מרכזית</span>
                    {topicType === 'weekly' && <CheckCircle className="w-4 h-4 text-blue-600" />}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">אחת פעילה בכל עת</div>
                </button>

                <button
                  type="button"
                  onClick={() => { setTopicType('special'); setErrorMessage(null); }}
                  className={`p-3 rounded-xl border text-right transition cursor-pointer ${
                    topicType === 'special'
                      ? 'bg-purple-50 dark:bg-purple-950/50 border-purple-500 ring-1 ring-purple-400'
                      : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-black text-slate-900 dark:text-white">
                    <span>⚡ בזק (מקבילה)</span>
                    {topicType === 'special' && <CheckCircle className="w-4 h-4 text-purple-600" />}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">פועלת במקביל לשבועית</div>
                </button>
              </div>

              {topicType === 'weekly' && activeWeekly && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>זירה שבועית פעילה כעת: "{activeWeekly.title}"</span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-900 p-2 rounded-lg border border-amber-200 dark:border-amber-800">
                    <input
                      type="checkbox"
                      checked={closePreviousWeekly}
                      onChange={e => setClosePreviousWeekly(e.target.checked)}
                      className="rounded text-amber-600 w-4 h-4"
                    />
                    <span>נעל את הזירה הקודמת עם פתיחת זירה זו</span>
                  </label>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  כותרת הזירה *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="לדוגמה: הסדרת חניה במרכז העיר ובאזורי הבילוי"
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:border-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  כותרת משנה (אופציונלי)
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={e => setSubtitle(e.target.value)}
                  placeholder="משפט קצר המסביר את הדילמה המרכזית..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:border-amber-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">ארגון / מותג *</label>
                  <input
                    type="text"
                    value={org}
                    onChange={e => setOrg(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:border-amber-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">קטגוריה</label>
                  <select
                    value={category}
                    onChange={e => setCategory(e.target.value as any)}
                    className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:border-amber-500 outline-none"
                  >
                    <option value="municipal">עירוני ושיתוף ציבור</option>
                    <option value="mediation">גישור ויישוב סכסוכים</option>
                    <option value="committee">ועדות ציבוריות והנהלות</option>
                    <option value="consulting">ייעוץ ארגוני וניהולי</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  3 כובעי ההצבעה (קבוצות זיקה)
                </label>
                <div className="space-y-2">
                  {groups.map((g, idx) => (
                    <div key={g.id} className="flex items-center gap-2">
                      <input
                        type="color"
                        value={g.color}
                        onChange={e => {
                          const updated = [...groups];
                          updated[idx].color = e.target.value;
                          setGroups(updated);
                        }}
                        className="w-8 h-8 rounded-lg cursor-pointer border-0 p-0 shrink-0"
                      />
                      <input
                        type="text"
                        value={g.label}
                        onChange={e => {
                          const updated = [...groups];
                          updated[idx].label = e.target.value;
                          setGroups(updated);
                        }}
                        className="flex-1 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs font-semibold"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ================= STEP 2: STATEMENTS & AI ================= */}
          {step === 2 && (
            <div className="space-y-4">
              {/* Progress indicator */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-700 dark:text-slate-300">היגדי פתיחה (מינימום 5, יעד 8)</span>
                  <span className={selectedStatements.length >= 5 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}>
                    {selectedStatements.length} / 8
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all ${selectedStatements.length >= 8 ? 'bg-purple-500' : selectedStatements.length >= 5 ? 'bg-emerald-500' : 'bg-amber-500'}`}
                    style={{ width: `${Math.min(100, (selectedStatements.length / 8) * 100)}%` }}
                  />
                </div>
              </div>

              {/* AI Generator Box */}
              <div className="p-3.5 rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800/70 space-y-2.5">
                <div className="text-xs font-black text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  <span>מחולל 8 היגדים ב-AI לפי 3 הכובעים</span>
                </div>
                <textarea
                  value={editorGuidance}
                  onChange={e => setEditorGuidance(e.target.value)}
                  rows={2}
                  placeholder="דגשים לעורך (אופציונלי): למשל חניה חינם בערב, פריקה לסוחרים, אכיפה בסופ״ש..."
                  className="w-full p-2.5 rounded-xl border border-purple-200 dark:border-purple-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs outline-none resize-none"
                />
                <button
                  type="button"
                  onClick={handleGenerateAI}
                  disabled={loadingSuggestions}
                  className="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${loadingSuggestions ? 'animate-spin' : ''}`} />
                  <span>{loadingSuggestions ? 'מנסח 8 היגדים...' : 'צור 8 היגדים ב-AI'}</span>
                </button>
              </div>

              {aiSuccessMessage && (
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center justify-between gap-2">
                  <span>{aiSuccessMessage}</span>
                  <button type="button" onClick={() => setAiSuccessMessage(null)}><X className="w-3.5 h-3.5" /></button>
                </div>
              )}

              {/* Manual Add */}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customStatementInput}
                  onChange={e => setCustomStatementInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter') { e.preventDefault(); handleAddCustom(); }
                  }}
                  placeholder="או כתוב היגד ידנית ולחץ Enter..."
                  className="flex-1 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCustom}
                  disabled={!customStatementInput.trim()}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>הוסף</span>
                </button>
              </div>

              {/* Selected Statements */}
              {selectedStatements.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-400">
                    <span>היגדים שנבחרו ({selectedStatements.length})</span>
                    <button type="button" onClick={() => setSelectedStatements([])} className="text-rose-500 hover:underline text-[11px] cursor-pointer">
                      נקה הכל
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {selectedStatements.map((text, idx) => (
                      <div key={idx} className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                        {editingIndex === idx ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={editingText}
                              onChange={e => setEditingText(e.target.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  if (editingText.trim()) {
                                    const updated = [...selectedStatements];
                                    updated[idx] = editingText.trim();
                                    setSelectedStatements(updated);
                                  }
                                  setEditingIndex(null);
                                } else if (e.key === 'Escape') setEditingIndex(null);
                              }}
                              className="flex-1 p-1.5 rounded-lg border border-amber-400 bg-white dark:bg-slate-900 text-slate-900 dark:text-white outline-none"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (editingText.trim()) {
                                  const updated = [...selectedStatements];
                                  updated[idx] = editingText.trim();
                                  setSelectedStatements(updated);
                                }
                                setEditingIndex(null);
                              }}
                              className="p-1.5 rounded-lg bg-emerald-600 text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => setEditingIndex(null)} className="p-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-600 cursor-pointer">
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold text-amber-500 shrink-0">{idx + 1}.</span>
                            <span className="flex-1 text-slate-800 dark:text-slate-200 leading-snug">{text}</span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleRefine(idx)}
                                disabled={refiningIndex === idx}
                                className="p-1 rounded-lg text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/60 cursor-pointer"
                                title="לטש ב-AI"
                              >
                                <Sparkles className={`w-3.5 h-3.5 ${refiningIndex === idx ? 'animate-spin' : ''}`} />
                              </button>
                              <button
                                type="button"
                                onClick={() => { setEditingIndex(idx); setEditingText(text); }}
                                className="p-1 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                                title="ערוך"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedStatements(prev => prev.filter((_, i) => i !== idx))}
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                                title="הסר"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Suggested Bank (when additional suggestions generated) */}
              {suggestedStatements.some(s => !selectedStatements.includes(s)) && (
                <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs font-bold text-purple-700 dark:text-purple-300">
                    <span>הצעות AI נוספות</span>
                    <div className="flex gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setSelectedStatements([...suggestedStatements])}
                        className="hover:underline cursor-pointer"
                      >
                        החלף את הרשימה
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedStatements(prev => [...prev, ...suggestedStatements.filter(s => !prev.includes(s))])}
                        className="hover:underline cursor-pointer"
                      >
                        הוסף הכל
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1 max-h-36 overflow-y-auto">
                    {suggestedStatements.filter(s => !selectedStatements.includes(s)).map((s, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setSelectedStatements(prev => [...prev, s])}
                        className="w-full text-right p-2 rounded-lg bg-purple-50/40 dark:bg-purple-950/20 hover:bg-purple-100/60 dark:hover:bg-purple-950/50 border border-purple-200/60 dark:border-purple-900 text-xs text-slate-700 dark:text-slate-300 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <span className="truncate">{s}</span>
                        <Plus className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= STEP 3: POLICY & SCHEDULE ================= */}
          {step === 3 && (
            <div className="space-y-4">
              {/* Moderation Policy */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-amber-500" />
                  <span>מדיניות אישור הצעות תושבים</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: 'batch_approval', title: 'אישור עורך בבאץ׳', sub: 'מומלץ • אישור בקליק' },
                    { id: 'auto_publish', title: 'טייס אוטומטי', sub: 'פרסום אחרי 3 ש׳ ללא וטו' },
                    { id: 'instant_publish', title: 'פרסום מיידי (AI)', sub: 'עלייה מיידית אחרי סינון' }
                  ].map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setModerationMode(m.id as any)}
                      className={`p-3 rounded-xl border text-right transition cursor-pointer ${
                        moderationMode === m.id
                          ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-500 ring-1 ring-amber-400'
                          : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-75'
                      }`}
                    >
                      <div className="text-xs font-black text-slate-900 dark:text-white">{m.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{m.sub}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Submissions Window */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-amber-500" /> נעילת הצעות קהילה (אופציונלי)</span>
                  {submissionsCloseAt && (
                    <button type="button" onClick={() => setSubmissionsCloseAt('')} className="text-[11px] text-rose-500 cursor-pointer">נקה</button>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="datetime-local"
                    value={submissionsCloseAt}
                    onChange={e => setSubmissionsCloseAt(e.target.value)}
                    className="flex-1 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setSubmissionsCloseAt(get48hPreset())}
                    className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold cursor-pointer shrink-0"
                  >
                    +48 שעות
                  </button>
                </div>
              </div>

              {/* Closing Date */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5"><CalendarClock className="w-3.5 h-3.5 text-amber-500" /> מועד סגירת המשאל (ריק = שמור כטיוטה)</span>
                  {closesAt && (
                    <button type="button" onClick={() => setClosesAt('')} className="text-[11px] text-rose-500 cursor-pointer">נקה</button>
                  )}
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="datetime-local"
                    value={closesAt}
                    onChange={e => setClosesAt(e.target.value)}
                    className="flex-1 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <div className="flex gap-1.5 shrink-0">
                    {[
                      { days: 5, label: '5 ימים' },
                      { days: 7, label: 'שבוע' },
                      { days: 14, label: 'שבועיים' }
                    ].map(p => (
                      <button
                        key={p.days}
                        type="button"
                        onClick={() => setClosesAt(getPresetDateTime(p.days))}
                        className="flex-1 sm:flex-none px-2.5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold cursor-pointer"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Wizard Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-slate-50/70 dark:bg-slate-950/50">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => { setErrorMessage(null); setStep((step - 1) as 1 | 2); }}
              className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
              <span>הקודם</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
            >
              ביטול
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={() => {
                if (step === 1 && validateStep1()) setStep(2);
                else if (step === 2 && validateStep2()) setStep(3);
              }}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow-xs flex items-center gap-1 cursor-pointer"
            >
              <span>המשך</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={creating}
              className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black shadow-md flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{creating ? 'יוצר זירה...' : 'צור זירה'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
