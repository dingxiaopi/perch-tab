import { ArrowUpRight, Play } from 'lucide-react';
import { t } from '@/i18n';
import { timeLeft } from '@/lib/focus';
import { useNow } from '@/lib/hooks';
import { useData } from '@/store/data';
import { useProjects } from '@/store/projects';
import { useUI } from '@/store/ui';

/** 只展示项目名。下一步、网址和待办留在面板内。 */
export function ResumeProject() {
  const timer = useData((s) => s.pomodoro);
  const project = useProjects((s) => s.items.find((p) => p.id === timer.projectId) ?? s.items[0]);
  if (!project) return null;
  return (
    <button
      className="glass mt-3 flex h-8 max-w-full shrink-0 items-center gap-2 rounded-full bg-black/15 px-3 text-[13px] text-white hover:bg-black/25"
      onClick={() => useUI.getState().openModal({ type: 'projects', projectId: project.id })}
    >
      <Play size={11} fill="currentColor" className="shrink-0 text-[#ffda82]" />
      <span className="shrink-0">
        {timer.projectId === project.id && timer.endAt !== null ? (
          <Remaining end={timer.endAt} />
        ) : (
          t('project.title')
        )}
      </span>
      <span className="max-w-[16rem] truncate text-white/85">
        {project.name.trim() || t('project.untitled')}
      </span>
      <ArrowUpRight className="shrink-0" size={13} />
    </button>
  );
}
export function Remaining({ end }: { end: number }) {
  const now = useNow();
  return <span className="tabular-nums">{timeLeft(end - now.getTime())}</span>;
}
