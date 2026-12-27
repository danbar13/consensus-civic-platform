import React, { useState, useRef, useEffect } from 'react';
import type { Topic } from '../types';
import { getTopicLifecycle, sortTopicsByLifecycle, formatCitizenTopicTitle } from '../topicLifecycle';
import { 
  Compass, 
  BarChart3, 
  Vote, 
  ChevronDown, 
  Code2, 
  Scale, 
  Building2, 
  GraduationCap, 
  Briefcase,
  Moon,
  Sun,
  ExternalLink,
  Clock,
  LogOut,
  ShieldCheck,
  MoreHorizontal,
  ArrowRightLeft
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
  onOpenEmbed,
  onAdminLogout,
  isEmbed = false,
  darkMode,
  onToggleDarkMode,
  showReturnToPitch = false
}) => {
  const [topicDropdownOpen, setTopicDropdownOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const adminMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (adminMenuRef.current && !adminMenuRef.current.contains(e.target as Node)) {
        setAdminMenuOpen(false);
      }
    };
    if (adminMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [adminMenuOpen]);

  // =========================================================================
  // EMBEDDED WIDGET HEADER (Slim & clean for article embeds)
  // =========================================================================
  if (isEmbed) {
    return (
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-4 py-2 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <a href="https://www.yomyom.net/" target="_blank" rel="noreferrer" className="block shrink-0">
            <img 
              src={darkMode ? "/images/yomyom-logo-white.png" : "/images/yomyom-logo.png"} 
              alt="יום יום באילת" 
              className="h-6 w-auto object-contain"
              onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
            />
          </a>
          <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 shrink-0">
                המצפן האילתי
              </span>
              {currentTopic?.closes_at && (() => {
                const isPast = new Date(currentTopic.closes_at).getTime() < Date.now();
                const d = new Date(currentTopic.closes_at);
                const shortDate = `${d.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit' })}`;
                return (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold flex items-center gap-1 shrink-0 ${
                    isPast 
                      ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/80 dark:text-rose-300' 
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}>
                    <Clock className="w-2.5 h-2.5" />
                    <span>{isPast ? 'נסגר' : `עד ${shortDate}`}</span>
                  </span>
                );
              })()}
            </div>
            <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate mt-0.5" title={formatCitizenTopicTitle(currentTopic?.title)}>
              {formatCitizenTopicTitle(currentTopic?.title)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 text-xs shrink-0">
          {showReturnToPitch && (
            <a
              href="/pitch.html"
              target="_top"
              className="px-2 py-1 rounded-lg text-amber-600 dark:text-amber-400 hover:underline font-bold"
            >
              לנחיתה ↩
            </a>
          )}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
            <button
              onClick={() => onSelectTab('vote')}
              className={`px-2.5 py-1 rounded-md font-bold transition cursor-pointer ${
                activeTab === 'vote' ? 'bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-300 shadow-2xs' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              הצבעה
            </button>
            <button
              onClick={() => onSelectTab('dashboard')}
              className={`px-2.5 py-1 rounded-md font-bold transition cursor-pointer ${
                activeTab === 'dashboard' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-300 shadow-2xs' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              תוצאות
            </button>
          </div>
          <button
            onClick={onToggleDarkMode}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition cursor-pointer"
            title={darkMode ? 'מצב בהיר' : 'מצב כהה'}
            aria-label={darkMode ? 'מעבר למצב בהיר' : 'מעבר למצב כהה'}
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>
    );
  }

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'municipal':
        return <Compass className="w-4 h-4 text-sky-400" />;
      case 'mediation':
        return <Scale className="w-4 h-4 text-emerald-400" />;
      case 'committee':
        return <GraduationCap className="w-4 h-4 text-purple-400" />;
      case 'consulting':
        return <Briefcase className="w-4 h-4 text-amber-400" />;
      default:
        return <Building2 className="w-4 h-4 text-slate-400" />;
    }
  };

  const openCitizenInNewTab = () => {
    const url = `${window.location.origin}/?topic=${encodeURIComponent(currentTopic?.id || '')}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <header className="bg-slate-900/95 dark:bg-slate-950/95 backdrop-blur-md text-white shadow-md sticky top-0 z-40 border-b border-slate-800/90 transition-colors duration-200">
      <div className="max-w-6xl mx-auto px-3 sm:px-6">
        {activeTab !== 'admin' ? (
          /* ========================================================= */
          /* CITIZEN VIEW: Ultra-slim 1-row desktop / compact 2-row mobile */
          /* ========================================================= */
          <div className="py-2 sm:py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            {/* Row 1: Compact Brand + Dark Mode */}
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                <a 
                  href="https://www.yomyom.net/" 
                  target="_blank" 
                  rel="noreferrer"
                  className="shrink-0 opacity-90 hover:opacity-100 transition"
                  title="ערב ערב באילת | יום יום באילת"
                >
                  <img 
                    src="/images/yomyom-logo-white.png" 
                    alt="יום יום באילת" 
                    className="h-6 sm:h-7 w-auto object-contain"
                    onError={(e) => {
                      const img = e.target as HTMLImageElement;
                      if (img.src.includes('/images/')) {
                        img.src = 'https://www.yomyom.net/images/yomyom-logo-white.png';
                      }
                    }}
                  />
                </a>

                <div className="h-5 w-px bg-slate-700/80 shrink-0" />

                <button
                  type="button"
                  onClick={() => onSelectTab('vote')}
                  className="flex items-center gap-2 min-w-0 cursor-pointer group"
                >
                  <img 
                    src="/favicon.svg" 
                    alt="המצפן האילתי" 
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg border border-amber-400/40 shrink-0 object-contain p-0.5 bg-slate-950"
                  />
                  <span className="text-sm sm:text-base font-black tracking-tight text-white truncate group-hover:text-amber-300 transition">
                    המצפן האילתי
                  </span>
                </button>
              </div>

              {/* Mobile-only Dark Mode toggle */}
              <div className="flex items-center gap-1.5 sm:hidden shrink-0">
                {showReturnToPitch && (
                  <a
                    href="/pitch.html"
                    className="px-2 py-1 rounded-lg text-[11px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30"
                  >
                    לנחיתה ↩
                  </a>
                )}
                <button
                  onClick={onToggleDarkMode}
                  className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition cursor-pointer active:scale-95"
                  aria-label={darkMode ? 'מעבר למצב בהיר' : 'מעבר למצב כהה'}
                  title={darkMode ? 'מצב בהיר' : 'מצב כהה'}
                >
                  {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-sky-300" />}
                </button>
              </div>
            </div>

            {/* Center/Left: Segmented Switcher (Vote / Results) */}
            <nav className="flex items-center gap-2 w-full sm:w-auto">
              <div className="flex items-center bg-slate-800/90 p-1 rounded-xl border border-slate-700/70 w-full sm:w-auto">
                <button
                  onClick={() => onSelectTab('vote')}
                  className={`flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer active:scale-95 ${
                    activeTab === 'vote'
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Vote className="w-3.5 h-3.5 shrink-0" />
                  <span>הצבעה</span>
                </button>

                <button
                  onClick={() => onSelectTab('dashboard')}
                  className={`flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer active:scale-95 ${
                    activeTab === 'dashboard'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                  <span>תוצאות</span>
                </button>
              </div>

              {/* Desktop-only Return to Pitch & Dark Mode */}
              <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                {showReturnToPitch && (
                  <a
                    href="/pitch.html"
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-amber-300 border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 transition"
                    title="חזרה לדף הנחיתה"
                  >
                    <Briefcase className="w-3.5 h-3.5 text-amber-400" />
                    <span>לנחיתה ↩</span>
                  </a>
                )}
                <button
                  onClick={onToggleDarkMode}
                  className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700/70 transition cursor-pointer active:scale-95"
                  aria-label={darkMode ? 'מעבר למצב בהיר' : 'מעבר למצב כהה'}
                  title={darkMode ? 'מצב בהיר' : 'מצב כהה'}
                >
                  {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-sky-300" />}
                </button>
              </div>
            </nav>
          </div>
        ) : (
          /* ========================================================= */
          /* ADMIN / EDITOR VIEW: Single unified topic bar + clean actions */
          /* ========================================================= */
          <div className="py-2 sm:py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            {/* Top row on mobile (Brand + Preview + Overflow menu) */}
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <a 
                  href="https://www.yomyom.net/" 
                  target="_blank" 
                  rel="noreferrer"
                  className="shrink-0 opacity-90 hover:opacity-100 transition"
                  title="ערב ערב באילת"
                >
                  <img 
                    src="/images/yomyom-logo-white.png" 
                    alt="יום יום באילת" 
                    className="h-6 w-auto object-contain"
                  />
                </a>
                <div className="h-5 w-px bg-slate-700/80 shrink-0" />
                <div className="flex items-center gap-1.5">
                  <span className="text-sm sm:text-base font-black text-white">המצפן</span>
                  <span className="text-[10px] bg-amber-400 text-slate-950 font-black px-1.5 py-0.5 rounded-md flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" />
                    <span>עורך</span>
                  </span>
                </div>
              </div>

              {/* Mobile actions */}
              <div className="flex sm:hidden items-center gap-1.5">
                <button
                  type="button"
                  onClick={openCitizenInNewTab}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white transition cursor-pointer active:scale-95"
                  title="פתח תצוגת תושב בלשונית חדשה"
                >
                  <span>תצוגת תושב</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
                <div className="relative" ref={adminMenuRef}>
                  <button
                    type="button"
                    onClick={() => setAdminMenuOpen(!adminMenuOpen)}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
                    aria-label="פעולות נוספות"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                  {adminMenuOpen && (
                    <div className="absolute left-0 mt-2 w-56 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl z-50 overflow-hidden divide-y divide-slate-800 text-right animate-in fade-in duration-150">
                      <button
                        type="button"
                        onClick={() => { setAdminMenuOpen(false); onOpenEmbed(); }}
                        className="w-full px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <Code2 className="w-4 h-4 text-blue-400" />
                        <span>קוד הטמעה באתר</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setAdminMenuOpen(false); onToggleDarkMode(); }}
                        className="w-full px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-sky-300" />}
                        <span>{darkMode ? 'תצוגה בהירה' : 'תצוגה כהה'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setAdminMenuOpen(false); onSelectTab('vote'); }}
                        className="w-full px-3.5 py-2.5 text-xs font-bold text-slate-300 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                      >
                        <ArrowRightLeft className="w-4 h-4 text-slate-400" />
                        <span>עבור לשאלון בחלון זה</span>
                      </button>
                      {onAdminLogout && (
                        <button
                          type="button"
                          onClick={() => { setAdminMenuOpen(false); onAdminLogout(); }}
                          className="w-full px-3.5 py-2.5 text-xs font-bold text-rose-400 hover:bg-rose-950/50 flex items-center gap-2.5 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" />
                          <span>התנתק משולחן העורכים</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Unified Single Topic Switcher */}
            <div className="relative flex-1 max-w-xl">
              <button
                type="button"
                onClick={() => setTopicDropdownOpen(!topicDropdownOpen)}
                className="w-full flex items-center justify-between gap-2 px-3 py-1.5 sm:py-2 rounded-xl bg-slate-800/90 hover:bg-slate-800 border border-slate-700/80 text-right text-xs sm:text-sm text-slate-100 transition cursor-pointer"
                title="החלף זירה פעילה בניהול"
              >
                <div className="flex items-center gap-2 min-w-0">
                  {currentTopic && (() => {
                    const currentLc = getTopicLifecycle(currentTopic);
                    return <span className={`w-2 h-2 rounded-full shrink-0 ${currentLc.dotClass}`} title={currentLc.label} />;
                  })()}
                  <span className="font-bold truncate">
                    {currentTopic?.title || 'בחר זירת דיון'}
                  </span>
                  {currentTopic && (() => {
                    const currentLc = getTopicLifecycle(currentTopic);
                    return (
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold border shrink-0 hidden md:inline-flex items-center gap-1 ${currentLc.headerBadgeClass}`}>
                        {currentLc.label}
                      </span>
                    );
                  })()}
                </div>
                <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${topicDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {topicDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setTopicDropdownOpen(false)} />
                  <div className="absolute right-0 left-0 mt-1.5 w-full sm:w-[420px] max-w-[calc(100vw-1.5rem)] bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl z-40 overflow-hidden divide-y divide-slate-800 animate-in fade-in duration-150">
                    <div className="px-3.5 py-2 bg-slate-950/90 text-[11px] font-bold text-slate-400 flex items-center justify-between">
                      <span>החלפת זירה בניהול</span>
                      <span className="text-amber-400">{topics.length} זירות</span>
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                      {sortTopicsByLifecycle(topics).map(t => {
                        const isSelected = currentTopic?.id === t.id;
                        const lc = getTopicLifecycle(t);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              onSelectTopic(t.id);
                              setTopicDropdownOpen(false);
                            }}
                            className={`w-full text-right p-3 hover:bg-slate-800/80 transition flex items-start gap-2.5 cursor-pointer ${
                              isSelected ? 'bg-slate-800/90 border-r-3 border-amber-400' : ''
                            }`}
                          >
                            <div className="mt-0.5 p-1.5 rounded-lg bg-slate-800 shrink-0">
                              {getCategoryIcon(t.category)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                                <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold border flex items-center gap-1 ${lc.headerBadgeClass}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${lc.dotClass}`} />
                                  <span>{lc.label}</span>
                                </span>
                                {t.topic_type === 'special' && (
                                  <span className="text-[10px] px-1.5 py-0.5 rounded font-bold bg-purple-500/20 text-purple-300">
                                    ⚡ בזק
                                  </span>
                                )}
                              </div>
                              <div className="text-xs sm:text-sm font-bold text-white line-clamp-1">{t.title}</div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {t.stats?.totalVotes || 0} הצבעות • {t.stats?.statementsCount || 0} היגדים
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

            {/* Desktop Admin Actions */}
            <div className="hidden sm:flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={openCitizenInNewTab}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 active:scale-95 text-white shadow-xs transition cursor-pointer"
                title="פתח את שאלון התושב בלשונית חדשה (נשאר מחובר לעורך)"
              >
                <span>תצוגת תושב</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onOpenEmbed}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/80 transition cursor-pointer"
                title="קוד הטמעה באתר"
                aria-label="קוד הטמעה באתר"
              >
                <Code2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleDarkMode}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/80 transition cursor-pointer"
                title={darkMode ? 'תצוגה בהירה' : 'תצוגה כהה'}
                aria-label={darkMode ? 'תצוגה בהירה' : 'תצוגה כהה'}
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-sky-300" />}
              </button>

              <div className="relative" ref={adminMenuRef}>
                <button
                  type="button"
                  onClick={() => setAdminMenuOpen(!adminMenuOpen)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/80 transition cursor-pointer"
                  title="אפשרויות נוספות"
                  aria-label="אפשרויות נוספות"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
                {adminMenuOpen && (
                  <div className="absolute left-0 mt-2 w-56 bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl z-50 overflow-hidden divide-y divide-slate-800 text-right animate-in fade-in duration-150">
                    <button
                      type="button"
                      onClick={() => { setAdminMenuOpen(false); onSelectTab('vote'); }}
                      className="w-full px-3.5 py-2.5 text-xs font-bold text-slate-200 hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                    >
                      <ArrowRightLeft className="w-4 h-4 text-slate-400" />
                      <span>עבור לשאלון בחלון זה</span>
                    </button>
                    {onAdminLogout && (
                      <button
                        type="button"
                        onClick={() => { setAdminMenuOpen(false); onAdminLogout(); }}
                        className="w-full px-3.5 py-2.5 text-xs font-bold text-rose-400 hover:bg-rose-950/50 flex items-center gap-2.5 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>התנתק משולחן העורכים</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
