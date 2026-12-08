import React, { useState, useEffect } from 'react';
import type { Topic } from '../../types';
import { getTopicLifecycle, formatTopicDateTime as formatDateTime } from '../../topicLifecycle';
import {
  X,
  Play,
  CalendarClock,
  Lock,
  FileText,
  RefreshCw,
  Calendar
} from 'lucide-react';

interface ManageTopicModalProps {
  topic: Topic | null;
  isProcessing: boolean;
  onClose: () => void;
  onLaunchNow: (topic: Topic, durationDays: number) => void;
  onApplySchedule: (topic: Topic, launchAt: string, durationDays: number) => void;
  onKeepAsDraft: (topic: Topic) => void;
  onUnpublishClose: (topic: Topic) => void;
  onToggleType: (topic: Topic) => void;
}

export const ManageTopicModal: React.FC<ManageTopicModalProps> = ({
  topic,
  isProcessing,
  onClose,
  onLaunchNow,
  onApplySchedule,
  onKeepAsDraft,
  onUnpublishClose,
  onToggleType
}) => {
  const [scheduleLaunchAt, setScheduleLaunchAt] = useState('');
  const [durationDays, setDurationDays] = useState(5);

  useEffect(() => {
    if (!topic) return;
    if (topic.starts_at && new Date(topic.starts_at).getTime() > Date.now()) {
      const d = new Date(topic.starts_at);
      d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
      setScheduleLaunchAt(d.toISOString().slice(0, 16));
    } else {
      const target = new Date(Date.now() + 24 * 60 * 60 * 1000);
      target.setHours(8, 0, 0, 0);
      target.setMinutes(target.getMinutes() - target.getTimezoneOffset());
      setScheduleLaunchAt(target.toISOString().slice(0, 16));
    }
    setDurationDays(5);
  }, [topic?.id]);

  if (!topic) return null;

  const lc = getTopicLifecycle(topic);
  const isActive = lc.status === 'active';
  const isClosed = lc.status === 'closed';

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 z-50 animate-in fade-in" onClick={onClose}>
      <div
        className="bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-5 text-right"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border ${lc.badgeClass}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${lc.dotClass}`} />
                {lc.label}
              </span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {topic.topic_type === 'special' ? '⚡ בזק' : '📅 שבועית'}
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white leading-snug">
              {topic.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Current Dates Strip (when not draft) */}
        {lc.status !== 'draft' && (
          <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-slate-400">עלייה</div>
              <div className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">{lc.startsAtFormatted || 'מיידי'}</div>
            </div>
            <div>
              <div className="text-slate-400">נעילת הצעות</div>
              <div className="font-bold text-amber-700 dark:text-amber-300 mt-0.5">{lc.submissionsCloseFormatted || 'פתוח'}</div>
            </div>
            <div>
              <div className="text-slate-400">סגירה</div>
              <div className="font-bold text-rose-700 dark:text-rose-300 mt-0.5">{lc.closesAtFormatted || 'פתוח'}</div>
            </div>
          </div>
        )}

        {/* Primary Action 1: Instant Launch (only when NOT already active) */}
        {!isActive && (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2.5">
            <div className="text-sm font-black text-emerald-950 dark:text-emerald-100">
              העלאה מיידית לאוויר
            </div>
            <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80">
              פותח עכשיו להצבעות • 48 שעות להצעות תושבים • נסגר אוטומטית בעוד 5 ימים.
            </p>
            <button
              type="button"
              onClick={() => onLaunchNow(topic, 5)}
              disabled={isProcessing}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>העלה לאוויר עכשיו</span>
            </button>
          </div>
        )}

        {/* Primary Action 2: Schedule / Reschedule */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
            <CalendarClock className="w-4 h-4 text-indigo-500" />
            <span>{isActive ? 'עדכון תזמון ומועד סגירה' : 'תזמון עלייה עתידית'}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="datetime-local"
              value={scheduleLaunchAt}
              onChange={e => setScheduleLaunchAt(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setDurationDays(5)}
                className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  durationDays === 5
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                5 ימים
              </button>
              <button
                type="button"
                onClick={() => setDurationDays(7)}
                className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  durationDays === 7
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                7 ימים
              </button>
            </div>
          </div>

          {scheduleLaunchAt && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>עלייה: <strong className="text-slate-800 dark:text-slate-200">{formatDateTime(scheduleLaunchAt, true)}</strong></span>
              <span>•</span>
              <span>סגירה: <strong className="text-rose-600 dark:text-rose-400">{formatDateTime(new Date(new Date(scheduleLaunchAt).getTime() + durationDays * 86400000).toISOString(), true)}</strong></span>
            </div>
          )}

          <button
            type="button"
            onClick={() => onApplySchedule(topic, scheduleLaunchAt, durationDays)}
            disabled={isProcessing || !scheduleLaunchAt}
            className="w-full py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>שמור תזמון</span>
          </button>
        </div>

        {/* Secondary Lifecycle Actions */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            onClick={() => onToggleType(topic)}
            className="flex-1 py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{topic.topic_type === 'special' ? 'העבר לשבועית' : 'העבר לבזק'}</span>
          </button>

          <button
            type="button"
            onClick={() => onKeepAsDraft(topic)}
            disabled={isProcessing}
            className="flex-1 py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>העבר לטיוטה</span>
          </button>

          {!isClosed && (
            <button
              type="button"
              onClick={() => onUnpublishClose(topic)}
              disabled={isProcessing}
              className="w-full py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>נעל והורד מהאוויר כעת</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
