import { TimerFace } from '../Pomodoro';
import { useData } from '@/store/data';
import { useProjects } from '@/store/projects';
import { useUI } from '@/store/ui';
import { t } from '@/i18n';
import { FocusHistory } from '@/components/ui/FocusHistory';

export default function PomodoroPanel() {
  const id = useData((s) => s.pomodoro.projectId);
  const project = useProjects((s) => s.items.find((p) => p.id === id));
  return (
    <div className="scroll-thin min-h-0 overflow-y-auto overscroll-contain px-5 pb-5 max-sm:px-3">
      {project && (
        <button
          className="mb-3 w-full truncate text-left text-sm text-accent"
          onClick={() => useUI.getState().openModal({ type: 'projects', projectId: id })}
        >
          {t('project.title')} · {project.name}
        </button>
      )}
      <TimerFace detail />
      <FocusHistory />
    </div>
  );
}
