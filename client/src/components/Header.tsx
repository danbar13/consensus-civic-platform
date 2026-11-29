import React, { useState } from 'react';
import type { Topic } from '../types';
import { getTopicLifecycle, sortTopicsByLifecycle, getDefaultTopic } from '../topicLifecycle';
import { 
  Compass, 
  BarChart3, 
  Vote, 
  Sparkles, 
  Settings2, 
  ChevronDown, 
  PlusCircle, 
  Code2, 
  Scale, 
  Building2, 
  GraduationCap, 
  Briefcase,
  Moon,
  Sun,
  ExternalLink,
  Clock,
  Eye,
  LogOut,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';

interface HeaderProps {
  currentTopic: Topic | null;
  topics: Topic[];
  activeTab: 'vote' | 'dashboard' | 'report' | 'admin' | 'pitch';
  onSelectTab: (tab: 'vote' | 'dashboard' | 'report' | 'admin' | 'pitch') => void;
  onSelectTopic: (topicId: string) => void;
  onOpenNewTopic: () => void;
  onOpenEmbed: () => void;
  onAdminLogout?: () => void;
  isEmbed?: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  showReturnToPitch?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  currentTopic,
  topics,
  activeTab,
  onSelectTab,
  onSelectTopic,
  onOpenNewTopic,
  onOpenEmbed,
  onAdminLogout,
  isEmbed = false,
  darkMode,
  onToggleDarkMode,
  showReturnToPitch = false
}) => {
  const [topicDropdownOpen, setTopicDropdownOpen] = useState(false);
  const [showExitWarningModal, setShowExitWarningModal] = useState(false);

  // Check if topic is Eilat flagship
  const isEilatTopic = currentTopic?.id === 'eilat-parking' || currentTopic?.organization.includes('אילת');

  if (isEmbed) {
    return (
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-2.5 flex items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* YomYom Eilat logo in embed */}
          <a href="https://www.yomyom.net/" target="_blank" rel="noreferrer" className="block shrink-0">
            <img 
              src={darkMode ? "/images/yomyom-logo-white.png" : "/images/yomyom-logo.png"} 
              alt="יום יום באילת" 
              className="h-7 w-auto object-contain"
              onError={(e) => {
                // Fallback to text if image fails to load
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </a>
          <div className="h-6 w-px bg-slate-200 dark:bg-slate-700 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 uppercase tracking-tight">
                המצפן העירוני
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold truncate hidden sm:inline">
                ערב ערב באילת
              </span>
              {currentTopic?.closes_at && (() => {
                const isPast = new Date(currentTopic.closes_at).getTime() < Date.now();
                const d = new Date(currentTopic.closes_at);
                const shortDate = `${d.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit' })} ${d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}`;
                return (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded font-bold flex items-center gap-1 ${
                    isPast 
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300' 
                      : 'bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-300'
                  }`}>
                    <Clock className="w-2.5 h-2.5" />
                    <span>{isPast ? 'נסגר' : `עד ${shortDate}`}</span>
                  </span>
                );
              })()}
            </div>
            <div className="text-xs sm:text-sm md:text-base font-black text-slate-900 dark:text-white truncate" title={currentTopic?.title}>
              {currentTopic?.title}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          {showReturnToPitch && (
            <a
              href="/pitch.html"
              target="_top"
              className="px-2 py-1 rounded-md text-amber-500 dark:text-amber-400 hover:underline font-bold transition"
              title="חזרה לדף הנחיתה וההצעה למקבלי החלטות"
            >
              חזור לדף הנחיתה ↩
            </a>
          )}
          <button
            onClick={onToggleDarkMode}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition"
            title={darkMode ? 'מצב יום' : 'מצב לילה'}
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>
          <button
            onClick={() => onSelectTab('vote')}
            className={`px-2.5 py-1 rounded-md font-medium transition ${
              activeTab === 'vote' ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            הצבעה
          </button>
          <button
            onClick={() => onSelectTab('dashboard')}
            className={`px-2.5 py-1 rounded-md font-medium transition ${
              activeTab === 'dashboard' ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            מפת תוצאות
          </button>
        </div>
      </header>
    );
  }

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'municipal':
        return <Compass className="w-4 h-4 text-sky-500" />;
      case 'mediation':
        return <Scale className="w-4 h-4 text-emerald-500" />;
      case 'committee':
        return <GraduationCap className="w-4 h-4 text-purple-500" />;
      case 'consulting':
        return <Briefcase className="w-4 h-4 text-amber-500" />;
      default:
        return <Building2 className="w-4 h-4 text-slate-400" />;
    }
  };

  return (
    <header className="bg-slate-900 dark:bg-slate-950 text-white shadow-xl sticky top-0 z-40 border-b border-slate-800 dark:border-slate-800/80 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {activeTab !== 'admin' ? (
          /* ========================================================= */
          /* CITIZEN VIEW: Centered, larger logo & title, no extra row */
          /* ========================================================= */
          <div className="py-2.5 sm:py-4 flex flex-col items-center justify-center relative gap-2.5 sm:gap-3">
            {/* Quick Actions (Dark mode toggle) */}
            <div className="self-end sm:self-auto sm:absolute sm:left-0 sm:top-4 z-10">
              <button
                onClick={onToggleDarkMode}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer shadow-xs active:scale-95"
                title={darkMode ? 'מעבר לתצוגה בהירה' : 'מעבר לתצוגה כהה'}
              >
                {darkMode ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span className="hidden sm:inline">בהיר</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-sky-300" />
                    <span className="hidden sm:inline">כהה</span>
                  </>
                )}
              </button>
            </div>

            {/* Centered & Enlarged Branding: YomYom Logo & Compass App Name */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 text-center sm:text-right pt-0">
              {/* YomYom Official Logo */}
              <a 
                href="https://www.yomyom.net/" 
                target="_blank" 
                rel="noreferrer"
                className="flex items-center bg-slate-950/70 hover:bg-slate-950 px-2.5 sm:px-3 py-1.5 rounded-2xl border border-slate-800 transition group shrink-0"
                title="בחסות עיתון 'יום יום באילת / ערב ערב באילת' – לחץ לפתיחת האתר"
              >
                <img 
                  src="/images/yomyom-logo-white.png" 
                  alt="יום יום באילת | ערב ערב באילת" 
                  className="h-8 sm:h-11 w-auto object-contain transition-transform group-hover:scale-105"
                  onError={(e) => {
                    const img = e.target as HTMLImageElement;
                    if (img.src.includes('/images/')) {
                      img.src = 'https://www.yomyom.net/images/yomyom-logo-white.png';
                    }
                  }}
                />
              </a>

              <div className="h-8 w-px bg-slate-800 hidden sm:block shrink-0" />

              {/* Compass App Logo & Enlarged Title */}
              <div className="flex items-center gap-2 sm:gap-2.5">
                <img 
                  src="/favicon.svg" 
                  alt="המצפן האילתי" 
                  className="w-8 h-8 sm:w-11 sm:h-11 rounded-xl shadow-md border border-amber-400/50 shrink-0 object-contain p-0.5 bg-slate-900"
                />
                <div>
                  <div className="flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2">
                    <span className="text-lg sm:text-2xl font-black tracking-tight text-white leading-none">
                      המצפן האילתי
                    </span>
                    <span className="text-[10px] sm:text-xs bg-amber-400/20 text-amber-300 font-bold px-2 py-0.5 rounded-md border border-amber-400/30">
                      קונצנזוס ציבורי
                    </span>
                  </div>
                  <div className="text-[10px] sm:text-xs text-slate-400 font-medium flex items-center justify-center sm:justify-start gap-1.5 mt-1">
                    <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
                    <span>המצפן העירוני לעיתונות וקונצנזוס | ערב ערב באילת</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Navigation Switcher Tabs (Centered & Sleek) */}
            <nav className="flex items-center justify-center gap-2 pt-0.5 w-full sm:w-auto">
              <button
                onClick={() => onSelectTab('vote')}
                className={`flex-1 sm:flex-none justify-center flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer active:scale-95 ${
                  activeTab === 'vote'
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-900/50 ring-2 ring-blue-400/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800 bg-slate-900/80 border border-slate-800'
                }`}
              >
                <Vote className="w-4 h-4 shrink-0" />
                <span>הצבעה והשתתפות</span>
              </button>

              <button
                onClick={() => onSelectTab('dashboard')}
                className={`flex-1 sm:flex-none justify-center flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer active:scale-95 ${
                  activeTab === 'dashboard'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/50 ring-2 ring-emerald-400/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800 bg-slate-900/80 border border-slate-800'
                }`}
              >
                <BarChart3 className="w-4 h-4 shrink-0" />
                <span>מפת הקונצנזוס</span>
              </button>

              {showReturnToPitch && (
                <a
                  href="/pitch.html"
                  className="flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all border text-amber-300 border-amber-500/50 bg-amber-500/10 hover:bg-amber-500/25 hover:text-amber-200"
                  title="חזרה לדף הנחיתה וההצעה העסקית"
                >
                  <Briefcase className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="hidden xs:inline">חזור לדף הנחיתה ↩️</span>
                  <span className="xs:hidden">לנחיתה ↩️</span>
                </a>
              )}
            </nav>
          </div>
        ) : (
          /* ========================================================= */
          /* ADMIN / EDITORS VIEW: Full management bar & topic chooser */
          /* ========================================================= */
          <>
            <div className="flex items-center justify-between py-2.5 border-b border-slate-800 flex-wrap gap-2.5">
              {/* Logo & Platform Name */}
              <div className="flex items-center gap-2.5 sm:gap-3">
                <a 
                  href="https://www.yomyom.net/" 
                  target="_blank" 
                  rel="noreferrer"
                  className="flex items-center bg-slate-950/70 hover:bg-slate-950 px-2 py-1 sm:px-2.5 rounded-xl border border-slate-800 transition group shrink-0"
                  title="בחסות עיתון 'יום יום באילת / ערב ערב באילת'"
                >
                  <img 
                    src="/images/yomyom-logo-white.png" 
                    alt="יום יום באילת" 
                    className="h-7 sm:h-9 w-auto object-contain"
                  />
                </a>

                <div className="h-6 w-px bg-slate-800 hidden sm:block shrink-0" />

                <div className="flex items-center gap-2">
                  <img 
                    src="/favicon.svg" 
                    alt="המצפן האילתי" 
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg shadow-sm border border-amber-400/40 shrink-0 object-contain"
                  />
                  <div>
                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <span className="text-base sm:text-lg font-black tracking-tight text-white leading-none">המצפן האילתי</span>
                      <span className="text-[10px] sm:text-xs bg-amber-400 text-slate-950 font-black px-2 py-0.5 rounded-md flex items-center gap-1 shadow-xs">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>שולחן עורכים</span>
                      </span>
                    </div>
                    <div className="text-[11px] sm:text-xs text-slate-400 font-medium flex items-center gap-1.5 mt-0.5">
                      <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0"></span>
                      <span>מערכת ניהול ובקרת תוכן</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Admin Actions & Dark Mode */}
              <div className="flex items-center gap-2">
                <button
                  onClick={onToggleDarkMode}
                  className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
                  title={darkMode ? 'מעבר לתצוגה בהירה' : 'מעבר לתצוגה כהה'}
                >
                  {darkMode ? (
                    <>
                      <Sun className="w-3.5 h-3.5 text-amber-400" />
                      <span className="hidden sm:inline">בהיר</span>
                    </>
                  ) : (
                    <>
                      <Moon className="w-3.5 h-3.5 text-sky-300" />
                      <span className="hidden sm:inline">כהה</span>
                    </>
                  )}
                </button>

                <button
                  onClick={onOpenEmbed}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
                  title="קוד להטמעה בכתבה באתר"
                >
                  <Code2 className="w-3.5 h-3.5 text-slate-400" />
                  <span className="hidden sm:inline">הטמעה באתר</span>
                </button>

                {onAdminLogout && (
                  <button
                    onClick={onAdminLogout}
                    className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 transition cursor-pointer"
                    title="התנתק משולחן העורכים"
                  >
                    <LogOut className="w-3.5 h-3.5 text-rose-400" />
                    <span className="hidden sm:inline">התנתק</span>
                  </button>
                )}
              </div>
            </div>

            {/* Admin Topic Switcher Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-2 pb-2 gap-2.5">
              <div className="relative w-full sm:w-auto flex-1 flex items-center gap-2">
                <span className="text-xs text-slate-400 font-bold hidden sm:inline whitespace-nowrap">
                  זירה בניהול:
                </span>
                <button
                  onClick={() => setTopicDropdownOpen(!topicDropdownOpen)}
                  className="w-full sm:w-auto flex-1 flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-800 border border-slate-700 text-right text-xs sm:text-sm text-slate-100 transition shadow-inner cursor-pointer"
                  title="בחר זירה לעריכה ולניהול"
                >
                  <div className="flex items-center gap-2 truncate">
                    {currentTopic && getCategoryIcon(currentTopic.category)}
                    <span className="font-bold truncate max-w-[200px] sm:max-w-xs md:max-w-sm">
                      {currentTopic?.title || 'בחר זירת דיון'}
                    </span>
                    {currentTopic && (() => {
                      const currentLc = getTopicLifecycle(currentTopic);
                      return (
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border shrink-0 hidden sm:flex items-center gap-1 ${currentLc.headerBadgeClass}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${currentLc.dotClass}`} />
                          <span>{currentLc.label}</span>
                        </span>
                      );
                    })()}
                  </div>
                  <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${topicDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {topicDropdownOpen && (
                  <>
                    <div 
                      className="fixed inset-0 z-30" 
                      onClick={() => setTopicDropdownOpen(false)}
                    />
                    <div className="absolute right-0 left-0 sm:left-auto sm:right-0 mt-2 w-full sm:w-96 max-w-[calc(100vw-2rem)] mx-auto sm:mx-0 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl z-40 overflow-hidden divide-y divide-slate-800 animate-in fade-in slide-in-from-top-2 duration-150">
                      <div className="p-2.5 bg-slate-950/80 text-xs font-semibold text-slate-400 flex items-center justify-between">
                        <span>זירות דיון ומשאלים (לפי עדיפות):</span>
                        <span className="text-[11px] text-amber-400 font-bold">{topics.length} זירות</span>
                      </div>
                      <div className="max-h-80 overflow-y-auto">
                        {sortTopicsByLifecycle(topics).map(t => {
                          const isSelected = currentTopic?.id === t.id;
                          const lc = getTopicLifecycle(t);
                          return (
                            <button
                              key={t.id}
                              onClick={() => {
                                onSelectTopic(t.id);
                                setTopicDropdownOpen(false);
                              }}
                              className={`w-full text-right p-3 hover:bg-slate-800/80 transition flex items-start gap-3 cursor-pointer ${
                                isSelected ? 'bg-slate-800/90 border-r-4 border-amber-400' : ''
                              }`}
                            >
                              <div className="mt-0.5 p-1.5 rounded-lg bg-slate-800 shrink-0">
                                {getCategoryIcon(t.category)}
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                                  <span className="text-xs font-semibold text-amber-400/90">{t.organization}</span>
                                  
                                  {/* Topic Type Pill */}
                                  {t.topic_type === 'special' ? (
                                    <span className="text-[9px] px-1.5 py-0.2 rounded font-black bg-purple-500/25 text-purple-300 border border-purple-500/40">
                                      ⚡ שלא מן המניין
                                    </span>
                                  ) : (
                                    <span className="text-[9px] px-1.5 py-0.2 rounded font-black bg-blue-500/25 text-blue-300 border border-blue-500/40">
                                      📅 שבועית
                                    </span>
                                  )}

                                  {/* Topic Lifecycle Status Pill */}
                                  <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold border flex items-center gap-1 ${lc.headerBadgeClass}`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${lc.dotClass}`} />
                                    <span>{lc.label}</span>
                                  </span>
                                </div>
                                <div className="text-sm font-bold text-white line-clamp-2 leading-snug">{t.title}</div>
                                <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-3">
                                  <span>{t.stats?.participants || 0} משתתפים</span>
                                  <span>•</span>
                                  <span>{t.stats?.statementsCount || 0} היגדים</span>
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Switch to citizen preview */}
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    setShowExitWarningModal(true);
                  }}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-blue-600 hover:bg-blue-500 active:scale-95 text-white shadow-md shadow-blue-950/40 transition cursor-pointer"
                  title="מעבר לצפייה בשאלון כפי שהוא מוצג לתושב"
                >
                  <Eye className="w-4 h-4 shrink-0" />
                  <span>שאלון תושב 👁️</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* WARNING MODAL: EXITING ADMIN SCREEN TO CITIZEN QUESTIONNAIRE */}
      {showExitWarningModal && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-right transition-colors text-slate-900 dark:text-slate-100">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 flex items-center justify-center text-amber-600 dark:text-amber-400 mx-auto shadow-inner">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <div className="text-center">
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                אזהרת יציאה ממסך הניהול
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                לחיצה על כניסה לשאלון <strong className="text-amber-600 dark:text-amber-400">תוציא אותך לחלוטין ממסך האדמין</strong> ותעביר אותך לתצוגת האזרח וההצבעה החיה.
              </p>
              <div className="p-3 mt-3 bg-slate-50 dark:bg-slate-950/80 rounded-2xl border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 text-right space-y-1.5">
                <div className="flex items-start gap-1.5">
                  <span className="text-amber-500 font-bold">•</span>
                  <span>במסך האזרח <strong>לא יוצגו</strong> כלי ניהול, סינון תוכן או עריכת היגדים.</span>
                </div>
                <div className="flex items-start gap-1.5">
                  <span className="text-amber-500 font-bold">•</span>
                  <span>תוכל לחזור למסך הניהול בכל שלב דרך הקישור <strong>"כניסת עורכים ומנהלים 🔐"</strong> בתחתית העמוד (Footer).</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  window.open(`${window.location.origin}/?topic=${encodeURIComponent(currentTopic?.id || '')}`, '_blank');
                  setShowExitWarningModal(false);
                }}
                className="w-full py-3 px-4 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer border border-blue-200 dark:border-blue-800"
              >
                <span>מומלץ: פתח שאלון תושב בלשונית נפרדת (הישאר כאדמין) ↗</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowExitWarningModal(false);
                  onSelectTab('vote');
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 text-xs font-black shadow-sm transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>הבנתי, העבר אותי לשאלון האזרחי באותו חלון 👤</span>
              </button>

              <button
                type="button"
                onClick={() => setShowExitWarningModal(false)}
                className="w-full py-2 px-4 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition cursor-pointer"
              >
                <span>ביטול (הישאר במסך הניהול)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
