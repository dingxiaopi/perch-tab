import { useEffect, useRef } from 'react';
import { scheduledScene } from '@/lib/scenes';
import { useSettings } from '@/store/settings';
import { useDesktop } from '@/store/desktop';
import { useUI } from '@/store/ui';

export function SceneSchedule() {
  const rules = useSettings((s) => s.sceneRules);
  const busy = useUI(
    (s) =>
      !!(
        s.dragId ||
        s.editing ||
        s.menu ||
        s.modal ||
        s.folderId ||
        s.marquee ||
        s.searchFocused ||
        s.standby
      ),
  );
  const last = useRef('');
  useEffect(() => {
    if (!rules.length) {
      last.current = '';
      return;
    }
    if (busy) return;
    let timer: ReturnType<typeof setTimeout>;
    function check() {
      clearTimeout(timer);
      if (document.hidden) return;
      const now = new Date();
      timer = setTimeout(check, 60010 - (Date.now() % 60000));
      if (document.activeElement?.matches('input,textarea,select,[contenteditable="true"]')) return;
      const desk = useDesktop.getState();
      const rule = scheduledScene(now, rules, desk.groups);
      if (!rule) return;
      const key = JSON.stringify([now.toDateString(), rule.time, rule.groupId]);
      if (key === last.current) return;
      last.current = key;
      if (desk.activeGroupId !== rule.groupId) desk.setActiveGroup(rule.groupId);
    }
    check();
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [rules, busy]);
  return null;
}
