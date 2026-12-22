import { projectTodos, type Project } from '@/lib/projects';
import { useData, type Todo } from '@/store/data';
import { useProjects } from '@/store/projects';
import { defineConfig } from '../define';
import { readWidgetConfig, useWidgetConfig } from '../useWidgetConfig';
import { t } from './messages';

export interface ProjectConfig {
  /** 固定显示的项目；没有时跟随最近的项目 */
  projectId?: string;
}

/** 项目只存在本机，所以这里也不同步 */
export const projectConfig = defineConfig<ProjectConfig>({
  kind: 'project',
  scope: 'instance',
  initial: () => ({}),
  read: (raw) => {
    const projectId = (raw as ProjectConfig | null)?.projectId;
    return typeof projectId === 'string' && projectId ? { projectId } : {};
  },
});

/** 固定的项目删掉后退回最近的项目：正在专注的优先，其次是最近改动的 */
export const pickProject = (items: Project[], pinned?: string, focusing?: string) =>
  items.find((p) => p.id === pinned) ?? items.find((p) => p.id === focusing) ?? items[0];

/** 点开卡片时打开的项目 */
export const cardProject = (id: string) =>
  pickProject(
    useProjects.getState().items,
    readWidgetConfig(projectConfig, id).projectId,
    useData.getState().pomodoro.projectId,
  )?.id;

const sampleProject = (): Project => ({
  id: 'sample',
  name: t('sample'),
  next: t('sampleNext'),
  links: ['com', 'org', 'net'].map((x) => ({ url: `https://example.${x}/`, title: x })),
  updatedAt: 0,
});
const sampleTodos = (): Todo[] =>
  [t('sampleTodo1'), t('sampleTodo2'), '', '', ''].map((text, i) => ({
    id: String(i),
    text,
    done: i > 1,
    createdAt: 0,
  }));

export function useProjectCard(id: string, preview?: boolean) {
  const [config, set] = useWidgetConfig(projectConfig, id);
  const items = useProjects((s) => s.items);
  const focusing = useData((s) => s.pomodoro.projectId);
  const all = useData((s) => s.todos);
  const project = preview ? sampleProject() : pickProject(items, config.projectId, focusing);
  const todos = preview ? sampleTodos() : project ? projectTodos(project, all) : [];
  return {
    project,
    todos,
    items,
    pinned: project && project.id === config.projectId ? config.projectId : undefined,
    pin: (projectId?: string) => set({ projectId }),
  };
}

export const completeTodo = (id: string) => useData.getState().toggleTodo(id);
