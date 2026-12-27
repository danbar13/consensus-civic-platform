import React, { useState, useEffect, useRef } from 'react';
import type { Topic, Statement, AIStats, TopicAnalytics } from '../types';
import { getTopicLifecycle, sortTopicsByLifecycle } from '../topicLifecycle';
import { getCachedStatements, setCachedStatements } from '../defaultData';
import { getOrCreateSessionId, getDeviceFingerprint } from '../session';
import { AIReportView } from './AIReportView';
import { ConsensusDashboard } from './ConsensusDashboard';
import { CreateTopicWizardModal } from './admin/CreateTopicWizardModal';
import { ManageTopicModal } from './admin/ManageTopicModal';
import { 
  fetchStatements, 
  updateStatement, 
  deleteStatement, 
  batchApproveStatements,
  updateTopic,
  deleteTopic,
  verifyAdminPassword,
  changeAdminPassword,
  resetMyVotes,
  fetchAIStats,
  getAdminToken
} from '../api';
import { 
  ShieldCheck, 
  CheckCircle, 
  XCircle, 
  Edit3, 
  Trash2, 
  PlusCircle, 
  Code2, 
  Copy, 
  Check, 
  Save, 
  X,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Lock,
  Unlock,
  Layers,
  Clock,
  CalendarClock,
  Activity,
  DollarSign,
  Zap,
  RefreshCw,
  KeyRound,
  BarChart3,
  Info,
  Search,
  Radio,
  FileText,
  MoreHorizontal,
  ExternalLink,
  ChevronDown,
  Wrench,
  Eye,
  EyeOff
} from 'lucide-react';

interface AdminViewProps {
  currentTopic: Topic;
  topics: Topic[];
  analytics?: TopicAnalytics | null;
  darkMode?: boolean;
  onTopicCreated: (newTopic: Topic) => void;
  onTopicUpdated: (updatedTopic: Topic) => void;
  onTopicDeleted: (deletedId: string) => void;
  onStatementsChanged: () => void;
  onResetMyVotes?: () => void;
  onSelectTopic: (topicId: string) => void;
  onReturnToPitch?: () => void;
  onNavigateToVote?: () => void;
  onNavigateToReport?: () => void;
  triggerNewTopicModal?: boolean;
  onResetTriggerNewTopic?: () => void;
}

export const AdminView: React.FC<AdminViewProps> = ({
  currentTopic,
  topics,
  analytics,
  darkMode = false,
  onTopicCreated,
  onTopicUpdated,
  onTopicDeleted,
  onStatementsChanged,
  onResetMyVotes,
  onSelectTopic,
  onReturnToPitch,
  onNavigateToVote,
  triggerNewTopicModal,
  onResetTriggerNewTopic
}) => {
  // 4 Unified Top-Level Editorial Tabs
  const [adminTab, setAdminTab] = useState<'moderation' | 'topics' | 'insights' | 'tools'>('moderation');
  const [insightsSubTab, setInsightsSubTab] = useState<'results' | 'report'>('results');
  const [toolsSubTab, setToolsSubTab] = useState<'embed' | 'observability' | 'security'>('embed');

  // Statements & Moderation State
  const [allStatements, setAllStatements] = useState<Statement[]>(() => getCachedStatements(currentTopic.id) || []);
  const [statusFilter, setStatusFilter] = useState<'approved' | 'rejected' | 'queue'>(() => {
    const cached = getCachedStatements(currentTopic.id) || [];
    const hasPending = cached.some(s => s.status === 'pending' || s.status === 'pending_approval' || s.status === 'scheduled_auto');
    return hasPending ? 'queue' : 'approved';
  });
  const [hatFilter, setHatFilter] = useState<string>('all');
  const [selectedQueueIds, setSelectedQueueIds] = useState<number[]>([]);
  const [batchApproving, setBatchApproving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [modePopoverOpen, setModePopoverOpen] = useState(false);
  const modePopoverRef = useRef<HTMLDivElement>(null);

  // Topics & Modals State
  const [showNewTopicModal, setShowNewTopicModal] = useState(false);
  const [managingTopic, setManagingTopic] = useState<Topic | null>(null);
  const [topicFilter, setTopicFilter] = useState<'all' | 'active' | 'scheduled' | 'draft' | 'closed'>('all');
  const [topicSearchQuery, setTopicSearchQuery] = useState('');
  const [openTopicMenuId, setOpenTopicMenuId] = useState<string | null>(null);

  // Edit Topic Modal State
  const [showEditTopicModal, setShowEditTopicModal] = useState(false);
  const [editingTopicId, setEditingTopicId] = useState('');
  const [editingTopicVotes, setEditingTopicVotes] = useState(0);
  const [editTopicTitle, setEditTopicTitle] = useState('');
  const [editTopicSubtitle, setEditTopicSubtitle] = useState('');
  const [editTopicOrg, setEditTopicOrg] = useState('');
  const [editTopicType, setEditTopicType] = useState<'weekly' | 'special'>('weekly');
  const [editTopicCategory, setEditTopicCategory] = useState<'municipal' | 'mediation' | 'committee' | 'consulting'>('municipal');
  const [editTopicModerationMode, setEditTopicModerationMode] = useState<'batch_approval' | 'auto_publish' | 'instant_publish'>('batch_approval');
  const [editTopicSubmissionsCloseAt, setEditTopicSubmissionsCloseAt] = useState<string>('');
  const [editTopicClosesAt, setEditTopicClosesAt] = useState<string>('');
  const [editTopicGroups, setEditTopicGroups] = useState<{ id: string; label: string; color: string }[]>([]);
  const [updatingTopic, setUpdatingTopic] = useState(false);
  const [editErrorMessage, setEditErrorMessage] = useState<string | null>(null);

  // Tools State (Embed & AI Observability)
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [adminEmbedTheme, setAdminEmbedTheme] = useState<'auto' | 'dark' | 'light'>('auto');
  const [aiStats, setAiStats] = useState<AIStats | null>(null);
  const [loadingAiStats, setLoadingAiStats] = useState(false);

  // Global Feedback & Results Timestamp
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [resultsLastFetched, setResultsLastFetched] = useState<Date>(() => new Date());

  // Authentication Gate
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(() => Boolean(getAdminToken()));
  const [adminPasswordInput, setAdminPasswordInput] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  // Change Password Form State
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [confirmPassInput, setConfirmPassInput] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordChangeError, setPasswordChangeError] = useState<string | null>(null);
  const [resettingMyVotes, setResettingMyVotes] = useState(false);

  const handleResetMyTestVotes = async () => {
    setResettingMyVotes(true);
    try {
      const sid = getOrCreateSessionId();
      const fp = getDeviceFingerprint();
      await resetMyVotes({
        session_id: sid,
        device_fingerprint: fp
      });
      if (onResetMyVotes) {
        onResetMyVotes();
      }
      showToast('ההצבעות שלך אופסו! ניתן לחזור לתצוגת התושב ולהצביע מחדש מהתחלה.');
    } catch (err: any) {
      // Even if server reset fails, still reset local session so demo works immediately
      if (onResetMyVotes) {
        onResetMyVotes();
      }
      showToast('סשן ההצבעה המקומי אופס! ניתן להצביע מחדש לצרכי בדיקה והדגמה.');
      console.error('Reset my votes error:', err);
    } finally {
      setResettingMyVotes(false);
    }
  };

  useEffect(() => {
    if (analytics) setResultsLastFetched(new Date());
  }, [analytics]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (modePopoverRef.current && !modePopoverRef.current.contains(e.target as Node)) {
        setModePopoverOpen(false);
      }
    };
    if (modePopoverOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [modePopoverOpen]);

  useEffect(() => {
    const handleAuthRevoked = () => {
      setIsAdminAuthenticated(false);
      setAuthError('פג תוקף החיבור. הזן סיסמת עורך מחדש.');
    };
    window.addEventListener('admin_auth_revoked', handleAuthRevoked);
    return () => window.removeEventListener('admin_auth_revoked', handleAuthRevoked);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [isAdminAuthenticated]);

  useEffect(() => {
    if (triggerNewTopicModal) {
      setAdminTab('topics');
      setShowNewTopicModal(true);
      if (onResetTriggerNewTopic) onResetTriggerNewTopic();
    }
  }, [triggerNewTopicModal]);

  const showToast = (msg: string, duration = 3500) => {
    setActionSuccess(msg);
    setTimeout(() => setActionSuccess(null), duration);
  };

  const loadAiStats = async () => {
    setLoadingAiStats(true);
    try {
      const stats = await fetchAIStats();
      setAiStats(stats);
    } catch (err) {
      console.error('Error loading AI stats:', err);
    } finally {
      setLoadingAiStats(false);
    }
  };

  useEffect(() => {
    if (isAdminAuthenticated) loadAiStats();
  }, [isAdminAuthenticated]);

  const loadStatements = async () => {
    try {
      const cached = getCachedStatements(currentTopic.id);
      if (cached && cached.length > 0) setAllStatements(cached);
      const all = await fetchStatements(currentTopic.id);
      setAllStatements(all);
      setCachedStatements(currentTopic.id, all);
    } catch (err) {
      console.error('Error fetching statements:', err);
    }
  };

  useEffect(() => {
    setHatFilter('all');
    setSelectedQueueIds([]);
    loadStatements();
    if (adminTab === 'moderation' && isAdminAuthenticated) {
      const interval = setInterval(loadStatements, 8000);
      return () => clearInterval(interval);
    }
  }, [currentTopic.id, adminTab, isAdminAuthenticated]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsAuthenticating(true);
    try {
      const res = await verifyAdminPassword(adminPasswordInput);
      if (res.success) {
        setIsAdminAuthenticated(true);
        setAdminPasswordInput('');
        setShowLoginPassword(false);
      } else {
        setAuthError(res.error || 'סיסמה שגויה. נסה שוב.');
      }
    } catch (err: any) {
      setAuthError(err.message || 'שגיאה באימות הסיסמה.');
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordChangeError(null);
    if (!currentPassInput || !newPassInput || !confirmPassInput) {
      setPasswordChangeError('נא למלא את כל שדות הסיסמה.');
      return;
    }
    if (newPassInput.trim().length < 6) {
      setPasswordChangeError('הסיסמה החדשה חייבת להכיל לפחות 6 תווים.');
      return;
    }
    if (newPassInput !== confirmPassInput) {
      setPasswordChangeError('אימות הסיסמה החדשה אינו תואם.');
      return;
    }
    setChangingPassword(true);
    try {
      const res = await changeAdminPassword(currentPassInput, newPassInput.trim());
      if (res.success) {
        setCurrentPassInput('');
        setNewPassInput('');
        setConfirmPassInput('');
        setShowCurrentPass(false);
        setShowNewPass(false);
        setShowConfirmPass(false);
        showToast(res.message || 'סיסמת העורך עודכנה בהצלחה!');
      } else {
        setPasswordChangeError(res.error || 'שגיאה בעדכון הסיסמה.');
      }
    } catch (err: any) {
      setPasswordChangeError(err.message || 'שגיאה בעדכון הסיסמה.');
    } finally {
      setChangingPassword(false);
    }
  };

  // =========================================================================
  // MODERATION HANDLERS
  // =========================================================================
  const handleStatusChange = async (id: number, newStatus: 'approved' | 'rejected' | 'pending') => {
    try {
      await updateStatement(id, { status: newStatus });
      setSelectedQueueIds(prev => prev.filter(x => x !== id));
      loadStatements();
      onStatementsChanged();
    } catch (err) {
      console.error('Error updating statement status:', err);
    }
  };

  const handleBatchApprove = async () => {
    if (selectedQueueIds.length === 0) return;
    setBatchApproving(true);
    try {
      await batchApproveStatements(selectedQueueIds);
      showToast(`אושרו ${selectedQueueIds.length} היגדים ונפתחו להצבעה.`);
      setSelectedQueueIds([]);
      loadStatements();
      onStatementsChanged();
    } catch (err: any) {
      alert(err?.message || 'שגיאה באישור קבוצתי');
    } finally {
      setBatchApproving(false);
    }
  };

  const handleSaveEdit = async (id: number) => {
    if (!editText.trim()) return;
    try {
      await updateStatement(id, { text: editText.trim() });
      setEditingId(null);
      loadStatements();
      onStatementsChanged();
    } catch (err) {
      console.error('Error saving statement:', err);
    }
  };

  const handleDeleteStatement = async (id: number) => {
    if (!window.confirm('למחוק היגד זה לצמיתות? כל ההצבעות עליו יימחקו.')) return;
    try {
      await deleteStatement(id);
      loadStatements();
      onStatementsChanged();
    } catch (err) {
      console.error('Error deleting statement:', err);
    }
  };

  const handleUpdateModerationMode = async (mode: 'batch_approval' | 'auto_publish' | 'instant_publish') => {
    setModePopoverOpen(false);
    try {
      const updated = await updateTopic(currentTopic.id, { moderation_mode: mode });
      onTopicUpdated(updated);
      const labels = {
        batch_approval: 'אישור עורך בבאץ׳',
        auto_publish: 'טייס אוטומטי (3 שעות)',
        instant_publish: 'פרסום מיידי (AI)'
      };
      showToast(`מצב הפרסום עודכן ל: ${labels[mode]}`);
    } catch (err: any) {
      alert(err?.message || 'שגיאה בעדכון מצב סינון');
    }
  };

  // =========================================================================
  // TOPIC LIFECYCLE & EDIT HANDLERS
  // =========================================================================
  const handleOpenEditModal = (t: Topic) => {
    setEditingTopicId(t.id);
    setEditingTopicVotes(t.stats?.totalVotes || 0);
    setEditTopicTitle(t.title);
    setEditTopicSubtitle(t.subtitle || '');
    setEditTopicOrg(t.organization);
    setEditTopicType(t.topic_type || 'weekly');
    setEditTopicCategory(t.category);
    setEditTopicGroups(t.groups || []);
    setEditTopicModerationMode(t.moderation_mode || 'batch_approval');
    if (t.submissions_close_at) {
      const d = new Date(t.submissions_close_at);
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      setEditTopicSubmissionsCloseAt(d.toISOString().slice(0, 16));
    } else setEditTopicSubmissionsCloseAt('');
    if (t.closes_at) {
      const d = new Date(t.closes_at);
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      setEditTopicClosesAt(d.toISOString().slice(0, 16));
    } else setEditTopicClosesAt('');
    setEditErrorMessage(null);
    setShowEditTopicModal(true);
  };

  const handleUpdateTopicSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditErrorMessage(null);
    const targetId = editingTopicId || currentTopic.id;
    if (!editTopicTitle.trim() || !editTopicOrg.trim()) {
      setEditErrorMessage('נא למלא כותרת ושם ארגון.');
      return;
    }
    setUpdatingTopic(true);
    try {
      const updated = await updateTopic(targetId, {
        title: editTopicTitle.trim(),
        subtitle: editTopicSubtitle.trim(),
        organization: editTopicOrg.trim(),
        category: editTopicCategory,
        groups: editTopicGroups,
        topic_type: editTopicType,
        moderation_mode: editTopicModerationMode,
        submissions_close_at: editTopicSubmissionsCloseAt ? new Date(editTopicSubmissionsCloseAt).toISOString() : null,
        closes_at: editTopicClosesAt ? new Date(editTopicClosesAt).toISOString() : null
      });
      setShowEditTopicModal(false);
      onTopicUpdated(updated);
      showToast('הגדרות הזירה עודכנו בהצלחה.');
    } catch (err: any) {
      setEditErrorMessage(err.message || 'שגיאה בעדכון הזירה');
    } finally {
      setUpdatingTopic(false);
    }
  };

  const handleDeleteTopic = async (topicId: string, topicTitle: string) => {
    if (topics.length <= 1) {
      alert('לא ניתן למחוק את הזירה היחידה במערכת.');
      return;
    }
    if (!window.confirm(`למחוק את הזירה "${topicTitle}" לצמיתות? כל ההיגדים וההצבעות יימחקו.`)) return;
    try {
      await deleteTopic(topicId);
      showToast(`הזירה "${topicTitle}" נמחקה.`);
      onTopicDeleted(topicId);
    } catch (err: any) {
      alert(err.message || 'שגיאה במחיקת הזירה');
    }
  };

  const handleLaunchNow = async (targetTopic: Topic, durationDays = 5) => {
    const isWeekly = targetTopic.topic_type === 'weekly' || !targetTopic.topic_type;
    if (isWeekly) {
      const activeWeekly = topics.find(
        other => other.id !== targetTopic.id && (other.topic_type === 'weekly' || !other.topic_type) && (!other.closes_at || new Date(other.closes_at).getTime() > Date.now())
      );
      if (activeWeekly) {
        if (!window.confirm(`קיימת זירה שבועית פעילה ("${activeWeekly.title}").\nלנעול אותה ולהעלות את "${targetTopic.title}" במקומה?`)) return;
        const nowIso = new Date().toISOString();
        onTopicUpdated({ ...activeWeekly, closes_at: nowIso, submissions_close_at: nowIso });
        updateTopic(activeWeekly.id, { closes_at: nowIso, submissions_close_at: nowIso }).catch(console.error);
      }
    }

    const now = new Date();
    const startsAt = now.toISOString();
    const submissionsClose = new Date(now.getTime() + 48 * 3600000).toISOString();
    const closesAt = new Date(now.getTime() + durationDays * 86400000).toISOString();

    onTopicUpdated({ ...targetTopic, starts_at: startsAt, submissions_close_at: submissionsClose, closes_at: closesAt });
    setManagingTopic(null);
    showToast(`הזירה עלתה לאוויר! פתוחה ל-${durationDays} ימים (48 ש׳ להצעות).`);

    updateTopic(targetTopic.id, { starts_at: startsAt, submissions_close_at: submissionsClose, closes_at: closesAt })
      .then(onTopicUpdated)
      .catch(err => {
        alert(err.message || 'שגיאה בהעלאה לאוויר');
        onTopicUpdated(targetTopic);
      });
  };

  const handleApplySchedule = async (targetTopic: Topic, launchAt: string, durationDays: number) => {
    const launchDate = new Date(launchAt);
    if (!launchAt || isNaN(launchDate.getTime())) {
      alert('נא לבחור תאריך ושעה תקינים.');
      return;
    }
    const startsAt = launchDate.toISOString();
    const submissionsClose = new Date(launchDate.getTime() + 48 * 3600000).toISOString();
    const closesAt = new Date(launchDate.getTime() + durationDays * 86400000).toISOString();

    onTopicUpdated({ ...targetTopic, starts_at: startsAt, submissions_close_at: submissionsClose, closes_at: closesAt });
    setManagingTopic(null);
    showToast('התזמון נשמר בהצלחה.');

    updateTopic(targetTopic.id, { starts_at: startsAt, submissions_close_at: submissionsClose, closes_at: closesAt })
      .then(onTopicUpdated)
      .catch(err => {
        alert(err.message || 'שגיאה בשמירת התזמון');
        onTopicUpdated(targetTopic);
      });
  };

  const handleKeepAsDraft = async (targetTopic: Topic) => {
    onTopicUpdated({ ...targetTopic, starts_at: null, submissions_close_at: null, closes_at: null });
    setManagingTopic(null);
    showToast('הזירה הועברה לטיוטה ללא תאריך.');
    updateTopic(targetTopic.id, { starts_at: null, submissions_close_at: null, closes_at: null })
      .then(onTopicUpdated)
      .catch(err => {
        alert(err.message || 'שגיאה בהעברה לטיוטה');
        onTopicUpdated(targetTopic);
      });
  };

  const handleUnpublishClose = async (targetTopic: Topic) => {
    if (!window.confirm(`לנעול ולהוריד מהאוויר את "${targetTopic.title}"?\nההצבעות יינעלו מיידית.`)) return;
    const nowIso = new Date().toISOString();
    onTopicUpdated({ ...targetTopic, closes_at: nowIso, submissions_close_at: nowIso });
    setManagingTopic(null);
    showToast('המשאל ננעל וירד מהאוויר.');
    updateTopic(targetTopic.id, { closes_at: nowIso, submissions_close_at: nowIso })
      .then(onTopicUpdated)
      .catch(err => {
        alert(err.message || 'שגיאה בסגירת המשאל');
        onTopicUpdated(targetTopic);
      });
  };

  const handleToggleTopicType = async (t: Topic) => {
    const newType = t.topic_type === 'special' ? 'weekly' : 'special';
    if (newType === 'weekly') {
      const activeWeekly = topics.find(
        other => other.id !== t.id && (other.topic_type === 'weekly' || !other.topic_type) && (!other.closes_at || new Date(other.closes_at).getTime() > Date.now())
      );
      if (activeWeekly) {
        if (!window.confirm(`קיימת זירה שבועית פעילה ("${activeWeekly.title}").\nלנעול אותה ולהפוך את "${t.title}" לשבועית במקומה?`)) return;
        const nowIso = new Date().toISOString();
        onTopicUpdated({ ...activeWeekly, closes_at: nowIso, submissions_close_at: nowIso });
        updateTopic(activeWeekly.id, { closes_at: nowIso, submissions_close_at: nowIso }).catch(console.error);
      }
    }
    const optimistic: Topic = { ...t, topic_type: newType };
    onTopicUpdated(optimistic);
    if (managingTopic?.id === t.id) setManagingTopic(optimistic);
    showToast(newType === 'special' ? 'הזירה הועברה לזירת בזק ⚡' : 'הזירה הועברה לזירה שבועית 📅');
    updateTopic(t.id, { topic_type: newType })
      .then(updated => {
        onTopicUpdated(updated);
        if (managingTopic?.id === t.id) setManagingTopic(updated);
      })
      .catch(err => {
        alert(err.message || 'שגיאה בשינוי סוג הזירה');
        onTopicUpdated(t);
      });
  };

  const getPresetDateTime = (days: number) => {
    const d = new Date(Date.now() + days * 86400000);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };

  // =========================================================================
  // PASSWORD LOCK SCREEN
  // =========================================================================
  if (!isAdminAuthenticated) {
    return (
      <div className="max-w-sm mx-auto px-4 py-8 sm:py-16">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-lg border border-slate-200 dark:border-slate-800 space-y-5 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <Lock className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white">כניסה לשולחן העורכים</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              הזן סיסמת עורך לניהול זירות, היגדים ודוחות
            </p>
          </div>
          <form onSubmit={handleAdminLogin} className="space-y-3.5 text-right">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                סיסמת עורך
              </label>
              <div className="relative">
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  value={adminPasswordInput}
                  onChange={e => setAdminPasswordInput(e.target.value)}
                  placeholder="הזן סיסמה..."
                  className="w-full pr-4 pl-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white text-sm focus:outline-hidden focus:ring-2 focus:ring-amber-400"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(prev => !prev)}
                  className="absolute left-2.5 top-2 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label={showLoginPassword ? 'הסתר סיסמה' : 'הצג סיסמה'}
                  title={showLoginPassword ? 'הסתר סיסמה' : 'הצג סיסמה'}
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            {authError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}
            <button
              type="submit"
              disabled={isAuthenticating || !adminPasswordInput.trim()}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-sm shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <Unlock className="w-4 h-4" />
              <span>{isAuthenticating ? 'מאמת...' : 'כניסה'}</span>
            </button>
          </form>
          {onReturnToPitch && (
            <button onClick={onReturnToPitch} className="text-xs font-bold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer">
              חזרה לדף הנחיתה
            </button>
          )}
        </div>
      </div>
    );
  }

  // Derived collections for current topic
  const pendingQueue = allStatements.filter(s => s.status === 'pending_approval' || s.status === 'pending' || s.status === 'scheduled_auto');
  const approvedList = allStatements.filter(s => s.status === 'approved');
  const rejectedList = allStatements.filter(s => s.status === 'rejected');
  const statusList = statusFilter === 'approved' ? approvedList : statusFilter === 'rejected' ? rejectedList : pendingQueue;
  const topicGroups = currentTopic.groups || (typeof (currentTopic as any).groups_json === 'string' ? JSON.parse((currentTopic as any).groups_json || '[]') : []) || [];
  const displayedStatements = hatFilter === 'all' ? statusList : statusList.filter(s => s.author_group === hatFilter);

  const currentModMode = currentTopic.moderation_mode || 'batch_approval';
  const modeShortLabel = currentModMode === 'auto_publish' ? 'טייס אוטומטי (3 ש׳)' : currentModMode === 'instant_publish' ? 'פרסום מיידי (AI)' : 'אישור בבאץ׳';

  // Embed calculation
  const embedThemeQuery = adminEmbedTheme === 'auto' ? '' : `&theme=${adminEmbedTheme}`;
  const embedUrl = `${window.location.origin}/?topic=${currentTopic.id}&embed=true${embedThemeQuery}`;
  const embedBorder = adminEmbedTheme === 'dark' ? '#334155' : '#e2e8f0';
  const embedCode = `<iframe src="${embedUrl}" width="100%" height="720" frameborder="0" style="border: 1px solid ${embedBorder}; border-radius: 16px; overflow: hidden;" allow="clipboard-write"></iframe>`;

  const currentTopicLive = topics.find(t => t.id === currentTopic.id) || currentTopic;
  const currentLc = getTopicLifecycle(currentTopicLive);
  const closedTopics = topics.filter(t => getTopicLifecycle(t).status === 'closed');
  const activeWeeklyTopic = topics.find(t => { const lc = getTopicLifecycle(t); return lc.status === 'active' && lc.isWeekly; }) || topics.find(t => getTopicLifecycle(t).status === 'active');

  const filteredTopics = sortTopicsByLifecycle(topics).filter(t => {
    const lc = getTopicLifecycle(t);
    if (topicFilter !== 'all' && lc.status !== topicFilter) return false;
    if (topicSearchQuery.trim()) {
      const q = topicSearchQuery.toLowerCase();
      if (!t.title?.toLowerCase().includes(q) && !t.organization?.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-4 py-4 sm:py-5 space-y-4 text-right">
      
      {/* ================================================================= */}
      {/* 4 CLEAN PRIMARY EDITORIAL TABS + QUICK ACTIONS                    */}
      {/* ================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
        <div className="grid grid-cols-4 sm:flex items-center gap-1 sm:gap-1.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setAdminTab('moderation')}
            className={`flex items-center justify-center gap-1.5 px-2 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              adminTab === 'moderation'
                ? 'bg-amber-500 text-slate-950 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0 hidden sm:inline" />
            <span>היגדים</span>
            {pendingQueue.length > 0 && (
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                adminTab === 'moderation' ? 'bg-slate-950 text-amber-400' : 'bg-amber-500 text-slate-950'
              }`}>
                {pendingQueue.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setAdminTab('topics')}
            className={`flex items-center justify-center gap-1.5 px-2 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              adminTab === 'topics'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0 hidden sm:inline" />
            <span>זירות</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminTab('insights')}
            className={`flex items-center justify-center gap-1.5 px-2 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              adminTab === 'insights'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <BarChart3 className="w-4 h-4 shrink-0 hidden sm:inline" />
            <span className="sm:hidden">תוצאות</span>
            <span className="hidden sm:inline">תוצאות וכתבה</span>
          </button>

          <button
            type="button"
            onClick={() => setAdminTab('tools')}
            className={`flex items-center justify-center gap-1.5 px-2 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer ${
              adminTab === 'tools'
                ? 'bg-slate-800 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Wrench className="w-4 h-4 shrink-0 hidden sm:inline" />
            <span className="sm:hidden">כלים</span>
            <span className="hidden sm:inline">כלים ו-AI</span>
          </button>
        </div>

        {/* Always-accessible Quick Actions: Password Change, Reset My Votes, New Topic */}
        <div className="flex items-center gap-1.5 flex-wrap justify-end shrink-0">
          <button
            type="button"
            onClick={handleResetMyTestVotes}
            disabled={resettingMyVotes}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs transition cursor-pointer shrink-0 disabled:opacity-50"
            title="איפוס ההצבעות שלך לצרכי בדיקה והדגמה"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-blue-500 ${resettingMyVotes ? 'animate-spin' : ''}`} />
            <span>{resettingMyVotes ? 'מאפס...' : 'איפוס ההצבעות שלי'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAdminTab('tools');
              setToolsSubTab('security');
            }}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl font-bold text-xs transition cursor-pointer shrink-0 ${
              adminTab === 'tools' && toolsSubTab === 'security'
                ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-400/50'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
            }`}
            title="החלפת סיסמת עורך"
          >
            <KeyRound className="w-3.5 h-3.5 text-amber-500" />
            <span>החלפת סיסמה</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNewTopicModal(true)}
            className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-xs transition cursor-pointer shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>זירה חדשה</span>
          </button>
        </div>
      </div>

      {/* GLOBAL SUCCESS TOAST */}
      {actionSuccess && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-between gap-2 animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
          {onNavigateToVote && actionSuccess.includes('אופס') && (
            <button
              type="button"
              onClick={onNavigateToVote}
              className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black shrink-0 cursor-pointer"
            >
              מעבר להצבעה ➔
            </button>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 1: MODERATION & STATEMENTS                                    */}
      {/* ================================================================= */}
      {adminTab === 'moderation' && (
        <div className="space-y-3.5">
          {/* Top Slim Controls Row: Status Filter + Compact Publishing Mode Popover */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => setStatusFilter('approved')}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  statusFilter === 'approved' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span>מאושרים</span>
                <span className="text-[10px] px-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">{approvedList.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('queue')}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  statusFilter === 'queue' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span>ממתינים</span>
                <span className="text-[10px] px-1.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">{pendingQueue.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('rejected')}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  statusFilter === 'rejected' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <span>נדחו</span>
                <span className="text-[10px] px-1.5 rounded-full bg-slate-200 dark:bg-slate-600 text-slate-600 dark:text-slate-200">{rejectedList.length}</span>
              </button>
            </div>

            {/* Compact Publishing Mode Dropdown + Refresh */}
            <div className="flex items-center justify-between sm:justify-end gap-2">
              <div className="relative" ref={modePopoverRef}>
                <button
                  type="button"
                  onClick={() => setModePopoverOpen(!modePopoverOpen)}
                  className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700"
                >
                  <span className="text-slate-400 font-medium">פרסום:</span>
                  <span className="text-amber-600 dark:text-amber-400">{modeShortLabel}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {modePopoverOpen && (
                  <div className="absolute left-0 sm:left-0 mt-1.5 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl z-30 p-2 space-y-1 text-right">
                    {[
                      { id: 'batch_approval', title: 'אישור עורך בבאץ׳ (ברירת מחדל)', desc: 'הצעות ממתינות בתור לאישור גורף בקליק.' },
                      { id: 'auto_publish', title: 'טייס אוטומטי מבוקר (3 שעות)', desc: 'מתפרסם אוטומטית אחרי 3 ש׳ אלא אם הוטל וטו.' },
                      { id: 'instant_publish', title: 'פרסום מיידי לאחר סינון AI', desc: 'עלייה מיידית לאוויר עם אפשרות מחיקה בכל עת.' }
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleUpdateModerationMode(opt.id as any)}
                        className={`w-full p-2.5 rounded-xl text-right transition cursor-pointer ${
                          currentModMode === opt.id
                            ? 'bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-black text-slate-900 dark:text-white">
                          <span>{opt.title}</span>
                          {currentModMode === opt.id && <CheckCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={loadStatements}
                className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-slate-700 cursor-pointer"
                title="רענן היגדים"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Slim 1-line Pending Queue Alert (only when viewing approved/rejected and queue has items) */}
          {statusFilter !== 'queue' && pendingQueue.length > 0 && (
            <div className="px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-amber-600 shrink-0" />
                <span>יש {pendingQueue.length} הצעות תושבים חדשות הממתינות לאישור</span>
              </span>
              <button
                type="button"
                onClick={() => setStatusFilter('queue')}
                className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black cursor-pointer shrink-0"
              >
                עבור לתור ➔
              </button>
            </div>
          )}

          {/* Unified Hat Filter Chips (wraps cleanly on mobile without clipping) */}
          {topicGroups.length > 0 && (
            <div className="flex items-center flex-wrap gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => setHatFilter('all')}
                className={`px-3 py-1.5 rounded-full font-bold transition cursor-pointer border ${
                  hatFilter === 'all'
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
              >
                כל הכובעים ({statusList.length})
              </button>
              {topicGroups.map((grp: any) => {
                const count = statusList.filter(s => s.author_group === grp.id).length;
                const isActive = hatFilter === grp.id;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setHatFilter(grp.id)}
                    className={`px-3 py-1.5 rounded-full font-bold transition flex items-center gap-1.5 cursor-pointer max-w-full border ${
                      isActive ? 'ring-2 ring-blue-500' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      backgroundColor: `${grp.color}12`,
                      borderColor: `${grp.color}40`,
                      color: grp.color
                    }}
                  >
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: grp.color }} />
                    <span className="truncate">{grp.label} ({count})</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Batch Approve Bar (only when in Queue tab and items exist) */}
          {statusFilter === 'queue' && pendingQueue.length > 0 && (
            <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedQueueIds.length === pendingQueue.length && pendingQueue.length > 0}
                  onChange={() => {
                    if (selectedQueueIds.length === pendingQueue.length) setSelectedQueueIds([]);
                    else setSelectedQueueIds(pendingQueue.map(s => s.id));
                  }}
                  className="w-4 h-4 rounded text-amber-600 cursor-pointer"
                />
                <span>בחר הכל ({pendingQueue.length})</span>
              </label>

              <button
                type="button"
                onClick={handleBatchApprove}
                disabled={batchApproving || selectedQueueIds.length === 0}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>אשר נבחרים ({selectedQueueIds.length})</span>
              </button>
            </div>
          )}

          {/* Statements List */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {displayedStatements.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                אין היגדים להצגה בסינון זה.
              </div>
            ) : (
              displayedStatements.map(st => {
                const grp = topicGroups.find((g: any) => g.id === st.author_group);
                const isQueueItem = statusFilter === 'queue';
                const autoDate = st.auto_publish_at ? new Date(st.auto_publish_at) : null;
                const minsLeft = autoDate ? Math.max(0, Math.round((autoDate.getTime() - Date.now()) / 60000)) : null;

                return (
                  <div key={st.id} className="p-3.5 sm:p-4 space-y-2.5">
                    {editingId === st.id ? (
                      <div className="space-y-2">
                        <textarea
                          value={editText}
                          onChange={e => setEditText(e.target.value)}
                          rows={2}
                          className="w-full p-2.5 rounded-xl border border-blue-400 bg-slate-50 dark:bg-slate-950 text-sm outline-none"
                        />
                        <div className="flex items-center gap-2">
                          <button onClick={() => handleSaveEdit(st.id)} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold flex items-center gap-1 cursor-pointer">
                            <Save className="w-3.5 h-3.5" /><span>שמור</span>
                          </button>
                          <button onClick={() => setEditingId(null)} className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold cursor-pointer">
                            ביטול
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-3">
                        {isQueueItem && (
                          <input
                            type="checkbox"
                            checked={selectedQueueIds.includes(st.id)}
                            onChange={() => setSelectedQueueIds(prev => prev.includes(st.id) ? prev.filter(x => x !== st.id) : [...prev, st.id])}
                            className="mt-1 w-4 h-4 rounded text-amber-600 shrink-0 cursor-pointer"
                          />
                        )}
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                            "{st.text}"
                          </p>
                          <div className="flex items-center gap-2 flex-wrap text-[11px] text-slate-500">
                            <span className="font-mono text-slate-400">#{st.id}</span>
                            <span className={`px-1.5 py-0.2 rounded font-bold ${
                              st.is_seed ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300' : 'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                            }`}>
                              {st.is_seed ? 'ליבה' : 'הצעת תושב'}
                            </span>
                            {grp && (
                              <span className="flex items-center gap-1 font-bold" style={{ color: grp.color }}>
                                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: grp.color }} />
                                <span>{grp.label}</span>
                              </span>
                            )}
                            {st.status === 'scheduled_auto' && minsLeft !== null && (
                              <span className="text-purple-600 dark:text-purple-400 font-bold">
                                ⏱️ פרסום אוטומטי בעוד {Math.floor(minsLeft / 60)}ש׳ {minsLeft % 60}ד׳
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Clean Inline Action Bar */}
                    {editingId !== st.id && (
                      <div className="flex items-center justify-end gap-1.5 pt-1">
                        {st.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(st.id, 'approved')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                            <span>אשר</span>
                          </button>
                        )}
                        {st.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => handleStatusChange(st.id, 'rejected')}
                            className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{st.status === 'scheduled_auto' ? 'וטו' : 'דחה'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => { setEditingId(st.id); setEditText(st.text); }}
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                          title="ערוך"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteStatement(st.id)}
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="מחק לצמיתות"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: TOPICS & SCHEDULING                                        */}
      {/* ================================================================= */}
      {adminTab === 'topics' && (
        <div className="space-y-4">
          {/* Top Bar: Mobile New Button + Search + Filter Chips */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center flex-wrap gap-1.5 text-xs font-bold">
              {[
                { key: 'all', label: `הכל (${topics.length})` },
                { key: 'active', label: `באוויר (${topics.filter(t => getTopicLifecycle(t).status === 'active').length})` },
                { key: 'scheduled', label: `מתוזמנות (${topics.filter(t => getTopicLifecycle(t).status === 'scheduled').length})` },
                { key: 'draft', label: `טיוטות (${topics.filter(t => getTopicLifecycle(t).status === 'draft').length})` },
                { key: 'closed', label: `סגורות (${topics.filter(t => getTopicLifecycle(t).status === 'closed').length})` }
              ].map(f => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setTopicFilter(f.key as any)}
                  className={`shrink-0 px-3 py-1.5 rounded-full border transition cursor-pointer ${
                    topicFilter === f.key
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-56">
                <input
                  type="text"
                  value={topicSearchQuery}
                  onChange={e => setTopicSearchQuery(e.target.value)}
                  placeholder="חיפוש זירה..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs outline-none focus:ring-2 focus:ring-amber-400"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>

              <button
                type="button"
                onClick={() => setShowNewTopicModal(true)}
                className="sm:hidden px-3 py-2 rounded-xl bg-amber-500 text-slate-950 font-black text-xs flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>חדשה</span>
              </button>
            </div>
          </div>

          {/* Mobile Cards (md:hidden) */}
          <div className="md:hidden space-y-2.5">
            {filteredTopics.map(t => {
              const lc = getTopicLifecycle(t);
              const isCurrent = t.id === currentTopic.id;
              return (
                <div
                  key={t.id}
                  className={`p-4 rounded-2xl border bg-white dark:bg-slate-900 space-y-3 ${
                    isCurrent ? 'border-amber-400 ring-1 ring-amber-400/30' : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold border ${lc.badgeClass}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${lc.dotClass}`} />
                      {lc.label}
                    </span>
                    <span className="text-slate-400 font-bold">
                      {t.topic_type === 'special' ? '⚡ בזק' : '📅 שבועית'} • {t.stats?.totalVotes || 0} הצבעות
                    </span>
                  </div>

                  <div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white leading-snug">{t.title}</h4>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {lc.status === 'active' && lc.closesAtFormatted ? `נסגר ב-${lc.closesAtFormatted}` :
                       lc.status === 'scheduled' && lc.startsAtFormatted ? `עולה ב-${lc.startsAtFormatted}` :
                       lc.status === 'closed' && lc.closesAtFormatted ? `נסגר ב-${lc.closesAtFormatted}` : 'ללא תזמון'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setManagingTopic(t)}
                      className="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CalendarClock className="w-3.5 h-3.5" />
                      <span>תזמון וסטטוס</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { onSelectTopic(t.id); setAdminTab('moderation'); }}
                      className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      היגדים
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(t)}
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                      title="ערוך"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTopic(t.id, t.title)}
                      disabled={topics.length <= 1}
                      className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 disabled:opacity-30 cursor-pointer"
                      title="מחק"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Clean 4-Column Table (hidden md:block) */}
          <div className="hidden md:block bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-visible">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-950/80 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500">
                  <th className="py-3 px-4">זירה</th>
                  <th className="py-3 px-3">סטטוס ומועד</th>
                  <th className="py-3 px-3 text-center">פעילות</th>
                  <th className="py-3 px-4 text-left">פעולות</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredTopics.map(t => {
                  const lc = getTopicLifecycle(t);
                  const isCurrent = t.id === currentTopic.id;
                  const relevantDate =
                    lc.status === 'active' ? (lc.closesAtFormatted ? `נסגר ${lc.closesAtFormatted}` : 'ללא הגבלה') :
                    lc.status === 'scheduled' ? (lc.startsAtFormatted ? `עולה ${lc.startsAtFormatted}` : '') :
                    lc.status === 'closed' ? (lc.closesAtFormatted ? `נסגר ${lc.closesAtFormatted}` : '') :
                    'ללא תאריך';

                  return (
                    <tr
                      key={t.id}
                      className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition ${isCurrent ? 'bg-amber-50/30 dark:bg-amber-950/15' : ''}`}
                    >
                      <td className="py-3.5 px-4 max-w-md">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          {isCurrent && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-black bg-amber-400 text-slate-950">במיקוד</span>
                          )}
                          <span className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                            t.topic_type === 'special' ? 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300' : 'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                          }`}>
                            {t.topic_type === 'special' ? '⚡ בזק' : 'שבועית'}
                          </span>
                          <span className="text-[11px] text-slate-400 truncate">{t.organization}</span>
                        </div>
                        <div className="font-black text-sm text-slate-900 dark:text-white leading-snug line-clamp-1">{t.title}</div>
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold border ${lc.badgeClass}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${lc.dotClass}`} />
                          {lc.label}
                        </span>
                        <div className="text-[11px] text-slate-400 mt-1">{relevantDate}</div>
                      </td>

                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <div className="font-black text-slate-900 dark:text-white">{t.stats?.totalVotes || 0} הצבעות</div>
                        <div className="text-[11px] text-slate-400">{t.stats?.statementsCount || 0} היגדים</div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap text-left">
                        <div className="flex items-center justify-end gap-1.5 relative">
                          <button
                            type="button"
                            onClick={() => setManagingTopic(t)}
                            className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                          >
                            <CalendarClock className="w-3.5 h-3.5" />
                            <span>תזמון וסטטוס</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setOpenTopicMenuId(openTopicMenuId === t.id ? null : t.id)}
                            className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                            title="פעולות נוספות"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {openTopicMenuId === t.id && (
                            <>
                              <div className="fixed inset-0 z-20" onClick={() => setOpenTopicMenuId(null)} />
                              <div className="absolute left-0 top-9 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl z-30 py-1.5 text-right divide-y divide-slate-100 dark:divide-slate-800">
                                <div>
                                  {!isCurrent && (
                                    <button
                                      type="button"
                                      onClick={() => { onSelectTopic(t.id); setOpenTopicMenuId(null); }}
                                      className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                    >
                                      <CheckCircle className="w-3.5 h-3.5 text-amber-500" /><span>בחר לעבודה בלוח</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => { onSelectTopic(t.id); setAdminTab('moderation'); setOpenTopicMenuId(null); }}
                                    className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                  >
                                    <ShieldCheck className="w-3.5 h-3.5 text-blue-500" /><span>נהל היגדים</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => { handleOpenEditModal(t); setOpenTopicMenuId(null); }}
                                    className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5 text-slate-400" /><span>ערוך פרטים</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      window.open(`${window.location.origin}/?topic=${encodeURIComponent(t.id)}`, '_blank', 'noopener,noreferrer');
                                      setOpenTopicMenuId(null);
                                    }}
                                    className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5 text-indigo-500" /><span>תצוגת תושב ↗</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => { handleToggleTopicType(t); setOpenTopicMenuId(null); }}
                                    className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5 text-purple-500" /><span>{t.topic_type === 'special' ? 'העבר לשבועית' : 'העבר לבזק'}</span>
                                  </button>
                                </div>
                                <div>
                                  <button
                                    type="button"
                                    disabled={topics.length <= 1}
                                    onClick={() => { setOpenTopicMenuId(null); handleDeleteTopic(t.id, t.title); }}
                                    className="w-full px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-30 flex items-center gap-2 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" /><span>מחק זירה</span>
                                  </button>
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: INSIGHTS & PRESS REPORT (Merged clean flow)                */}
      {/* ================================================================= */}
      {adminTab === 'insights' && (
        <div className="space-y-4">
          {/* Sub-Toggle + Slim Live Status Strip */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setInsightsSubTab('results')}
                className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  insightsSubTab === 'results' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5 text-emerald-500" />
                <span>מפת תוצאות</span>
              </button>
              <button
                type="button"
                onClick={() => setInsightsSubTab('report')}
                className={`flex-1 sm:flex-none px-4 py-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  insightsSubTab === 'report' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-purple-500" />
                <span>כתבה ואינפוגרפיקה</span>
              </button>
            </div>

            <div className="flex items-center justify-between sm:justify-end gap-2 text-xs">
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold border ${currentLc.badgeClass}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${currentLc.dotClass}`} />
                <span>{currentLc.label}</span>
              </span>
              <span className="text-[11px] text-slate-400">
                עודכן {resultsLastFetched.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}
              </span>
              <button
                type="button"
                onClick={() => { setResultsLastFetched(new Date()); onStatementsChanged(); }}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                title="רענן נתונים"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {insightsSubTab === 'results' ? (
            <div className="space-y-3">
              {currentLc.status === 'closed' && activeWeeklyTopic && activeWeeklyTopic.id !== currentTopicLive.id && (
                <div className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-300 font-semibold">צופה בתוצאות ארכיון נעול</span>
                  <button
                    type="button"
                    onClick={() => onSelectTopic(activeWeeklyTopic.id)}
                    className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Radio className="w-3.5 h-3.5" />
                    <span>עבור לזירה הפעילה ➔</span>
                  </button>
                </div>
              )}

              {analytics ? (
                <ConsensusDashboard
                  analytics={analytics}
                  onRefresh={onStatementsChanged}
                  onNavigateToVote={() => window.open(`${window.location.origin}/?topic=${encodeURIComponent(currentTopic.id)}`, '_blank', 'noopener,noreferrer')}
                  onNavigateToReport={() => setInsightsSubTab('report')}
                />
              ) : (
                <div className="p-10 text-center text-xs text-slate-400">טוען נתונים...</div>
              )}
            </div>
          ) : currentLc.status === 'closed' ? (
            analytics ? (
              <AIReportView topic={currentTopicLive} analytics={analytics} darkMode={darkMode} />
            ) : (
              <div className="p-10 text-center text-xs text-slate-400">טוען נתוני דוח...</div>
            )
          ) : (
            /* Clean Editorial Lock Gate (Only closed topics can generate print reports) */
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-amber-300 dark:border-amber-800 text-center max-w-xl mx-auto space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  הפקת כתבה ואינפוגרפיקה מותנית בנעילת הזירה
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  כל עוד הזירה פתוחה להצבעות הנתונים ממשיכים להשתנות. נעל את הזירה כדי להפיק חומרים לדפוס, או עבור לזירה סגורה בארכיון.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleUnpublishClose(currentTopicLive)}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>נעל זירה זו כעת</span>
                </button>
                {closedTopics.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onSelectTopic(closedTopics[0].id)}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>לזירה סגורה בארכיון ➔</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInsightsSubTab('results')}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer"
                >
                  למפת התוצאות החיה
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: SYSTEM TOOLS (Embed + AI Cost & Logs)                      */}
      {/* ================================================================= */}
      {adminTab === 'tools' && (
        <div className="space-y-4">
          <div className="flex items-center bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 w-full sm:w-fit overflow-x-auto scrollbar-none">
            <button
              type="button"
              onClick={() => setToolsSubTab('embed')}
              className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                toolsSubTab === 'embed' ? 'bg-slate-900 dark:bg-slate-700 text-white' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>קוד הטמעה</span>
            </button>
            <button
              type="button"
              onClick={() => setToolsSubTab('observability')}
              className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                toolsSubTab === 'observability' ? 'bg-slate-900 dark:bg-slate-700 text-white' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>עלויות AI</span>
            </button>
            <button
              type="button"
              onClick={() => setToolsSubTab('security')}
              className={`flex-1 sm:flex-none px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                toolsSubTab === 'security' ? 'bg-slate-900 dark:bg-slate-700 text-white' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>שינוי סיסמה</span>
            </button>
          </div>

          {toolsSubTab === 'security' ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 max-w-md space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">שינוי סיסמת עורך</h3>
                  <p className="text-xs text-slate-500">הסיסמה נשמרת מוצפנת ונכנסת לתוקף מיידית.</p>
                </div>
              </div>

              <form onSubmit={handleChangePasswordSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">סיסמה נוכחית</label>
                  <div className="relative">
                    <input
                      type={showCurrentPass ? 'text' : 'password'}
                      value={currentPassInput}
                      onChange={e => setCurrentPassInput(e.target.value)}
                      placeholder="הזן סיסמה נוכחית..."
                      className="w-full pr-3.5 pl-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPass(prev => !prev)}
                      className="absolute left-2.5 top-2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      aria-label={showCurrentPass ? 'הסתר סיסמה' : 'הצג סיסמה'}
                    >
                      {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">סיסמה חדשה (לפחות 6 תווים)</label>
                  <div className="relative">
                    <input
                      type={showNewPass ? 'text' : 'password'}
                      value={newPassInput}
                      onChange={e => setNewPassInput(e.target.value)}
                      placeholder="הזן סיסמה חדשה..."
                      className="w-full pr-3.5 pl-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass(prev => !prev)}
                      className="absolute left-2.5 top-2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      aria-label={showNewPass ? 'הסתר סיסמה' : 'הצג סיסמה'}
                    >
                      {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">אימות סיסמה חדשה</label>
                  <div className="relative">
                    <input
                      type={showConfirmPass ? 'text' : 'password'}
                      value={confirmPassInput}
                      onChange={e => setConfirmPassInput(e.target.value)}
                      placeholder="הקלד שוב את הסיסמה החדשה..."
                      className="w-full pr-3.5 pl-10 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm outline-none focus:ring-2 focus:ring-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPass(prev => !prev)}
                      className="absolute left-2.5 top-2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      aria-label={showConfirmPass ? 'הסתר סיסמה' : 'הצג סיסמה'}
                    >
                      {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {passwordChangeError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{passwordChangeError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={changingPassword}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-xs shadow-xs transition cursor-pointer"
                >
                  {changingPassword ? 'מעדכן סיסמה...' : 'עדכן סיסמת עורך'}
                </button>
              </form>
            </div>
          ) : toolsSubTab === 'embed' ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white">הטמעה בכתבה (iFrame)</h3>
                  <p className="text-xs text-slate-500 mt-0.5">הדבק את הקוד בכתבת yomyom.net עבור "{currentTopic.title}"</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(embedCode);
                    setCopiedEmbed(true);
                    setTimeout(() => setCopiedEmbed(false), 2500);
                  }}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedEmbed ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedEmbed ? 'הועתק!' : 'העתק קוד'}</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-bold">
                <span className="text-slate-500 ml-1">עיצוב:</span>
                {(['auto', 'dark', 'light'] as const).map(th => (
                  <button
                    key={th}
                    type="button"
                    onClick={() => setAdminEmbedTheme(th)}
                    className={`px-3 py-1 rounded-lg border cursor-pointer ${
                      adminEmbedTheme === th
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {th === 'auto' ? 'אוטומטי' : th === 'dark' ? '🌙 כהה' : '☀️ בהיר'}
                  </button>
                ))}
              </div>

              <div className="p-3 bg-slate-950 text-amber-300 font-mono text-xs rounded-xl overflow-x-auto text-left border border-slate-800" dir="ltr">
                {embedCode}
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-black text-slate-900 dark:text-white">שימוש ועלויות Gemini AI</h3>
                <button
                  type="button"
                  onClick={loadAiStats}
                  disabled={loadingAiStats}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingAiStats ? 'animate-spin' : ''}`} />
                  <span>רענן</span>
                </button>
              </div>

              {aiStats ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between"><span>קריאות AI</span><Zap className="w-3.5 h-3.5 text-amber-500" /></div>
                      <div className="text-xl font-black mt-1">{aiStats.totalCalls}</div>
                      <div className="text-[11px] text-emerald-600 font-bold">{aiStats.successRatePercent}% הצלחה</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between"><span>עלות משוערת</span><DollarSign className="w-3.5 h-3.5 text-emerald-500" /></div>
                      <div className="text-xl font-black text-emerald-600 mt-1">{aiStats.cost.usdFormatted}</div>
                      <div className="text-[11px] text-slate-400">כ-{aiStats.cost.ilsFormatted}</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between"><span>טוקנים</span><Sparkles className="w-3.5 h-3.5 text-blue-500" /></div>
                      <div className="text-xl font-black mt-1">{aiStats.tokens.total.toLocaleString()}</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] font-bold text-slate-500 flex items-center justify-between"><span>זמן ממוצע</span><Clock className="w-3.5 h-3.5 text-purple-500" /></div>
                      <div className="text-xl font-black mt-1">{(aiStats.avgDurationMs / 1000).toFixed(1)}s</div>
                    </div>
                  </div>

                  {aiStats.recentLogs.length > 0 && (
                    <>
                      {/* Mobile Cards */}
                      <div className="sm:hidden space-y-2">
                        {aiStats.recentLogs.slice(0, 10).map(log => (
                          <div key={log.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-slate-900 dark:text-white truncate">{log.action}</div>
                              <div className="text-[11px] text-slate-400 font-mono">
                                {new Date(log.created_at).toLocaleTimeString('he-IL')} • {log.duration_ms}ms • ${log.estimated_cost_usd.toFixed(5)}
                              </div>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                              log.success ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                            }`}>
                              {log.success ? 'הצליח' : 'נכשל'}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Desktop Table */}
                      <div className="hidden sm:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                        <table className="w-full text-right text-xs">
                          <thead className="bg-slate-50 dark:bg-slate-950/80 text-slate-500 font-bold border-b border-slate-200 dark:border-slate-800">
                            <tr>
                              <th className="p-2.5">שעה</th>
                              <th className="p-2.5">פעולה</th>
                              <th className="p-2.5">מודל</th>
                              <th className="p-2.5">משך</th>
                              <th className="p-2.5">עלות ($)</th>
                              <th className="p-2.5">סטטוס</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {aiStats.recentLogs.slice(0, 10).map(log => (
                              <tr key={log.id}>
                                <td className="p-2.5 font-mono text-[11px]">{new Date(log.created_at).toLocaleTimeString('he-IL')}</td>
                                <td className="p-2.5 font-bold">{log.action}</td>
                                <td className="p-2.5 font-mono text-[11px] text-slate-400">{log.model}</td>
                                <td className="p-2.5 font-mono">{log.duration_ms}ms</td>
                                <td className="p-2.5 font-mono text-emerald-600">${log.estimated_cost_usd.toFixed(5)}</td>
                                <td className="p-2.5">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${log.success ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                                    {log.success ? 'הצליח' : 'נכשל'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="py-8 text-center text-xs text-slate-400">טוען נתונים...</div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* MODALS: 3-STEP WIZARD + LIFECYCLE MANAGER + EDIT TOPIC            */}
      {/* ================================================================= */}
      <CreateTopicWizardModal
        isOpen={showNewTopicModal}
        topics={topics}
        onClose={() => setShowNewTopicModal(false)}
        onCreated={onTopicCreated}
      />

      <ManageTopicModal
        topic={managingTopic}
        isProcessing={false}
        onClose={() => setManagingTopic(null)}
        onLaunchNow={handleLaunchNow}
        onApplySchedule={handleApplySchedule}
        onKeepAsDraft={handleKeepAsDraft}
        onUnpublishClose={handleUnpublishClose}
        onToggleType={handleToggleTopicType}
      />

      {showEditTopicModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 z-50 animate-in fade-in" onClick={() => setShowEditTopicModal(false)}>
          <div
            className="bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4 text-right"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">עריכת הגדרות זירה</h3>
              <button type="button" onClick={() => setShowEditTopicModal(false)} className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {editingTopicVotes > 0 && (
              <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-200 text-xs flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" />
                <span>נרשמו {editingTopicVotes} הצבעות — כותרת וארגון נעולים, אך סוג זירה, כובעים, מועדים ומדיניות פתוחים לעדכון.</span>
              </div>
            )}

            {editErrorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-700 text-xs font-bold">{editErrorMessage}</div>
            )}

            <form onSubmit={handleUpdateTopicSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">כותרת *</label>
                <input
                  type="text"
                  required
                  disabled={editingTopicVotes > 0}
                  value={editTopicTitle}
                  onChange={e => setEditTopicTitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 disabled:opacity-60 text-sm outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">כותרת משנה</label>
                <input
                  type="text"
                  disabled={editingTopicVotes > 0}
                  value={editTopicSubtitle}
                  onChange={e => setEditTopicSubtitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 disabled:opacity-60 text-sm outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">סוג זירה</label>
                  <select
                    value={editTopicType}
                    onChange={e => setEditTopicType(e.target.value as any)}
                    className="w-full p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold"
                  >
                    <option value="weekly">📅 שבועית</option>
                    <option value="special">⚡ בזק</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">ארגון *</label>
                  <input
                    type="text"
                    required
                    disabled={editingTopicVotes > 0}
                    value={editTopicOrg}
                    onChange={e => setEditTopicOrg(e.target.value)}
                    className="w-full p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 disabled:opacity-60 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">קטגוריה</label>
                  <select
                    disabled={editingTopicVotes > 0}
                    value={editTopicCategory}
                    onChange={e => setEditTopicCategory(e.target.value as any)}
                    className="w-full p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 disabled:opacity-60 text-xs"
                  >
                    <option value="municipal">עירוני</option>
                    <option value="mediation">גישור</option>
                    <option value="committee">ועדות</option>
                    <option value="consulting">ייעוץ</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">כובעי הצבעה</label>
                <div className="space-y-1.5">
                  {editTopicGroups.map((g, idx) => (
                    <div key={g.id} className="flex items-center gap-2">
                      <input
                        type="color"
                        value={g.color}
                        onChange={e => {
                          const updated = [...editTopicGroups];
                          updated[idx].color = e.target.value;
                          setEditTopicGroups(updated);
                        }}
                        className="w-7 h-7 rounded cursor-pointer border-0"
                      />
                      <input
                        type="text"
                        value={g.label}
                        onChange={e => {
                          const updated = [...editTopicGroups];
                          updated[idx].label = e.target.value;
                          setEditTopicGroups(updated);
                        }}
                        className="flex-1 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">מדיניות פרסום</label>
                  <select
                    value={editTopicModerationMode}
                    onChange={e => setEditTopicModerationMode(e.target.value as any)}
                    className="w-full p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold"
                  >
                    <option value="batch_approval">אישור בבאץ׳</option>
                    <option value="auto_publish">טייס אוטומטי (3 ש׳)</option>
                    <option value="instant_publish">פרסום מיידי (AI)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">נעילת הצעות (48 ש׳)</label>
                  <input
                    type="datetime-local"
                    value={editTopicSubmissionsCloseAt}
                    onChange={e => setEditTopicSubmissionsCloseAt(e.target.value)}
                    className="w-full p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">מועד סגירת המשאל</label>
                  <div className="flex gap-2 text-[11px] font-bold text-blue-600 dark:text-blue-400">
                    <button type="button" onClick={() => setEditTopicClosesAt(getPresetDateTime(7))} className="cursor-pointer hover:underline">+שבוע</button>
                    {editTopicClosesAt && <button type="button" onClick={() => setEditTopicClosesAt('')} className="text-rose-500 cursor-pointer hover:underline">נקה</button>}
                  </div>
                </div>
                <input
                  type="datetime-local"
                  value={editTopicClosesAt}
                  onChange={e => setEditTopicClosesAt(e.target.value)}
                  className="w-full p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setShowEditTopicModal(false)} className="px-4 py-2 rounded-xl text-xs font-bold text-slate-500 cursor-pointer">
                  ביטול
                </button>
                <button type="submit" disabled={updatingTopic} className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black cursor-pointer">
                  {updatingTopic ? 'שומר...' : 'שמור שינויים'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
