import Pomodoro from '../Pomodoro';
import { useData } from '@/store/data';
import { useProjects } from '@/store/projects';
import { useUI } from '@/store/ui';
import { t } from '@/i18n';
import { FocusHistory } from '@/components/ui/FocusHistory';

export default function PomodoroPanel() {
  const id = useData((s) => s.pomodoro.projectId);
  const project = useProjects((s) => s.items.find((p) => p.id === id));
  return (
    <div className="px-6 pb-6">
      {project && (
        <button
          className="mb-3 w-full truncate text-left text-sm text-accent"
          onClick={() => useUI.getState().openModal({ type: 'projects', projectId: id })}
        >
          {t('project.title')} · {project.name}
        </button>
      )}
      <div className="h-48 rounded-[22px] bg-gradient-to-br from-indigo-500 to-sky-600">
        <Pomodoro id="timer" size="2x2" rows={2} cols={2} />
      </div>
      <FocusHistory />
    </div>
  );
}
