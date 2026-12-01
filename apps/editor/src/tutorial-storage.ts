import { readSetting, writeSetting } from './storage';
import { write } from './storage/db';
import { initialTutorial, type TutorialState } from './tutorial-progress';

type StoredTutorial = Partial<TutorialState> & { projectId: string };
const key = 'tutorial';

export const readBrowserTutorial = () =>
  readSetting<{ value: StoredTutorial }>(key).then((entry) => entry?.value);

export const writeBrowserTutorial = (projectId: string, state: TutorialState) =>
  writeSetting(key, { ...state, projectId });

/** One browser preference; project IDs only identify the document used for the lesson. */
export async function loadBrowserTutorial(projectId: string): Promise<TutorialState> {
  let stored = await readBrowserTutorial();
  let firstVisit = false;
  if (!stored) {
    // Recheck under a write transaction so two first visits cannot both offer the lesson.
    await write(['settings'], (tx) => {
      const settings = tx.objectStore('settings');
      const current = settings.get(key);
      current.onsuccess = () => {
        if (current.result) {
          stored = current.result.value;
          return;
        }
        const legacy = settings.getAll(IDBKeyRange.bound('tutorial:', 'tutorial:\uffff'));
        legacy.onsuccess = () => {
          const entries = legacy.result as { id: string; value: Partial<TutorialState> }[];
          // A previous completion or dismissal must also suppress offers in other projects.
          const previous =
            entries.find(({ value }) => value.version === 2 && value.current === 5) ??
            entries.find(({ value }) => value.dismissed || value.enabled === false) ??
            entries.find(({ id }) => id === 'tutorial:' + projectId) ??
            entries[0];
          firstVisit = !previous;
          stored = {
            ...initialTutorial(previous?.value),
            ...(!previous ? { dismissed: true } : {}),
            projectId: previous ? previous.id.slice('tutorial:'.length) : projectId,
          };
          settings.put({ id: key, value: stored });
        };
      };
    });
  }
  if (firstVisit) return initialTutorial();
  const state = initialTutorial(stored);
  if (stored?.projectId === projectId) return state;
  return {
    ...state,
    enabled: false,
    dismissed: true,
    section: 0,
    tasks: state.tasks.map(({ complete, skipped }) => ({ complete, skipped })),
  };
}
