import './styles/editor';
import { dialogFrame, el, button } from './ui';
import { mountControls, disposeControls } from './component-lifecycle';
import { inputField } from './ui-fields';
import { storageDialog } from './storage-dialog';
import { renderDocument } from './framework-adapter';
import { type DocumentController, type AFDocument } from '@alabuga/framework';
import { brandAssets } from '@alabuga/framework/brand';
import { createDocumentFromTemplate, documentTemplates } from './templates';
import { compositionPreview } from './composition-preview';
import { mountEditor } from './main';
import { downloadCopyLabel } from './editor-shell';
import * as storage from './storage';
import { download, projectFilename } from './export';
import { readProjectFile } from './project-file';
import { documentSurface } from './document-surface';
import { readViewState, writeViewState, deviceWidth } from './view-state';
const openAI: typeof import('./ai/panel').openAI = (...args) =>
  import('./ai/panel').then((m) => m.openAI(...args));
import { draftDocument } from '@alabuga/ai/contracts';
import { installRequestedProjects } from './install-projects';
import { recordTutorialPreview } from './tutorial';

const root = document.querySelector<HTMLElement>('#builder')!;
history.scrollRestoration = 'manual';
let route = '',
  dispose = () => {},
  leave: undefined | (() => Promise<boolean>),
  routing = false;
const go = (path: string) => {
  location.hash = path;
};
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
function notice(text: string, action?: () => void) {
  document.querySelector('.product-toast')?.remove();
  const n = el('div', 'af-alert af-alert--info af-alert--accessible product-toast');
  n.setAttribute('role', 'status');
  n.append(el('span', 'af-alert__text', text));
  if (action) n.append(button('Отменить', action, 'af-btn af-btn--secondary'));
  n.append(button('Закрыть', () => n.remove(), 'af-btn af-btn--ghost'));
  document.body.append(n);
}
function dialog(title: string, returnFocus?: () => HTMLElement | null | undefined) {
  return dialogFrame(title, 'product-dialog', returnFocus);
}
function projectActions(id: string) {
  return root
    .querySelector(`[data-project-id="${CSS.escape(id)}"]`)
    ?.closest('.project-card')
    ?.querySelector<HTMLElement>('.card-menu>summary');
}
function protect(fn: () => Promise<void>) {
  return () => {
    void fn().catch((e) => notice(errorText(e)));
  };
}
function pendingSurface(pending: boolean) {
  root.inert = pending;
  if (pending) root.setAttribute('aria-busy', 'true');
  else root.removeAttribute('aria-busy');
}
function releaseSurface() {
  const cleanup = dispose;
  dispose = () => {};
  cleanup();
  pendingSurface(false);
}
function shell(title: string, subtitle: string) {
  releaseSurface();
  root.className = 'product-shell';
  root.replaceChildren();
  const header = el('header', 'product-header'),
    brand = el('a', 'product-brand');
  brand.href = '#/projects';
  const logo = el('img');
  logo.src = brandAssets.logo;
  logo.alt = 'Алабуга';
  brand.append(logo, el('span', '', 'Constructor'));
  const actions = el('nav', 'product-actions');
  actions.setAttribute('aria-label', 'Главная навигация');
  const upload = el('input', 'af-input');
  upload.type = 'file';
  upload.accept = '.json,application/json';
  upload.hidden = true;
  upload.addEventListener(
    'change',
    protect(async () => {
      const doc = await readProjectFile(upload);
      if (!doc) return;
      const id = crypto.randomUUID();
      await storage.saveProject(id, doc);
      go('/edit/' + id);
    }),
  );
  const demoLink = el('a', 'af-btn af-btn--ghost', 'Посмотреть образцы');
  demoLink.href = '../demo/index.html#examples';
  const helpLink = el('a', 'af-btn af-btn--ghost', 'Помощь');
  helpLink.href = '../docs/ru/projects.html';
  helpLink.target = '_blank';
  helpLink.rel = 'noopener';
  actions.append(demoLink, button('Хранилище', storageDialog, 'af-btn af-btn--ghost'));
  actions.append(
    button('Импорт проекта', () => upload.click(), 'af-btn af-btn--secondary'),
    button('Корзина', () => go('/trash'), 'af-btn af-btn--ghost'),
    helpLink,
    upload,
  );
  header.append(brand, actions);
  const main = el('main', 'project-main'),
    intro = el('div', 'project-intro');
  intro.append(
    el('span', 'product-eyebrow', 'ALABUGA CONSTRUCTOR'),
    el('h1', '', title),
    el('p', '', subtitle),
  );
  main.append(intro);
  root.append(header, main);
  return main;
}
async function create(kind: AFDocument['kind']) {
  const { dialog: d, body } = dialog(kind === 'page' ? 'Создать сайт' : 'Создать презентацию'),
    form = el('form'),
    name = inputField(
      form,
      'Название проекта',
      kind === 'page' ? 'Новый сайт' : 'Новая презентация',
      () => {},
    );
  name.required = true;
  name.maxLength = 200;
  name.value = kind === 'page' ? 'Новый сайт' : 'Новая презентация';
  const methods = el('div', 'creation-methods'),
    visual = el('div', 'composition-thumbnail');
  const available = documentTemplates(kind).filter(
    (entry) => entry.key === 'blank' || entry.key === 'example',
  );
  let thumbnail: ReturnType<typeof compositionPreview> | undefined;
  visual.hidden = true;
  for (const [value, title, detail] of [
    ...available.map((entry) => [entry.key, entry.title, entry.description]),
    ['ai', 'С помощью ИИ', 'Сначала черновик, затем применение'],
  ]) {
    const l = el('label', 'af-check'),
      radio = el('input', 'af-radio');
    radio.type = 'radio';
    radio.name = 'method';
    radio.value = value;
    radio.checked = value === 'blank';
    const text = el('span');
    text.append(el('strong', '', title), el('span', 'af-help', detail));
    l.append(radio, text);
    methods.append(l);
  }
  methods.addEventListener('change', (event) => {
    thumbnail?.destroy();
    visual.replaceChildren();
    const method = (event.target as HTMLInputElement).value;
    visual.hidden = method === 'blank' || method === 'ai';
    if (visual.hidden) return;
    const doc = createDocumentFromTemplate(kind, `document/${kind}/${method}`);
    const section = doc.pages.find((page) => page.role !== 'header') ?? doc.pages[0];
    section.widgets.forEach((widget) => {
      if (widget.type === 'button') widget.action = { type: 'link', href: '#' };
    });
    thumbnail = compositionPreview(visual, {
      schemaVersion: doc.schemaVersion,
      kind,
      title: doc.title,
      pages: [section],
    });
  });
  d.addEventListener('close', () => thumbnail?.destroy(), { once: true });
  const message = el('p', 'product-error');
  message.setAttribute('role', 'alert');
  const submit = el('button', 'af-btn', 'Продолжить');
  submit.type = 'submit';
  form.id = 'create-form-' + crypto.randomUUID();
  submit.setAttribute('form', form.id);
  const actions = el('div', 'af-dialog__actions library-dialog-actions product-form-actions');
  actions.append(submit);
  form.append(methods, visual, message);
  body.append(form);
  d.append(actions);
  name.select();
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    void (async () => {
      const title = name.value.trim();
      if (!title) {
        name.focus();
        return;
      }
      submit.disabled = true;
      const method = new FormData(form).get('method');
      try {
        if (method === 'ai') {
          d.close();
          await openAI(
            { projectId: 'create-' + kind, anchorId: '', kind, newDocument: true },
            async (draft) => {
              const doc = draftDocument(draft);
              doc.title = title;
              const id = crypto.randomUUID();
              await storage.saveProject(id, doc, draft.id);
              go('/edit/' + id);
            },
          );
          return;
        }
        const doc = createDocumentFromTemplate(kind, `document/${kind}/${method}`);
        doc.title = title;
        const id = crypto.randomUUID();
        await storage.saveProject(id, doc);
        d.close();
        go('/edit/' + id);
      } catch (e) {
        message.textContent = errorText(e);
        notice(errorText(e));
      } finally {
        submit.disabled = false;
      }
    })();
  });
}

async function gallery(trash = false) {
  const main = shell(
      trash ? 'Корзина' : 'Ваши проекты',
      trash
        ? 'Восстанавливайте проекты или удаляйте их окончательно.'
        : 'Проекты сохраняются в этом браузере.',
    ),
    status = el('p', 'af-empty library-state', 'Загружаем проекты…');
  status.setAttribute('role', 'status');
  main.append(status);
  let stopped = false,
    epoch = 0;
  const controllers = new Map<string, DocumentController>(),
    pending = new Set<string>(),
    visible = new Set<string>(),
    hosts = new Map<string, HTMLElement>();
  let observer: IntersectionObserver | undefined;
  dispose = () => {
    stopped = true;
    observer?.disconnect();
    disposeControls(main);
    controllers.forEach((c) => c.destroy());
    controllers.clear();
  };
  const summaries = (await storage.listProjectSummaries()).filter((p) => !!p.deletedAt === trash);
  if (stopped) return;
  status.remove();
  if (!summaries.length) {
    const tools = el('div', 'library-tools project-quick-start');
    if (trash) {
      tools.append(button('← Все проекты', () => go('/projects'), 'af-btn af-btn--ghost'));
      main.append(tools, el('p', 'af-empty library-empty', 'Здесь нет удалённых проектов.'));
    } else {
      tools.setAttribute('role', 'group');
      tools.setAttribute('aria-label', 'Создать первый проект');
      tools.append(
        button('Создать сайт', () => void create('page'), 'af-btn af-btn--lg project-create'),
        button(
          'Создать презентацию',
          () => void create('presentation'),
          'af-btn af-btn--secondary af-btn--lg project-create',
        ),
      );
      main.append(tools);
    }
    return;
  }
  const tools = el('div', 'library-tools'),
    search = el('input', 'af-input af-input--lg'),
    sort = el('select', 'af-select af-select--lg');
  search.type = 'search';
  search.placeholder = 'Найти проект';
  search.setAttribute('aria-label', 'Поиск проектов');
  sort.setAttribute('aria-label', 'Сортировка проектов');
  for (const [value, title] of [
    ['updated', 'Сначала новые изменения'],
    ['title', 'По названию'],
  ]) {
    const o = el('option', '', title);
    o.value = value;
    sort.append(o);
  }
  tools.append(search, sort);
  main.append(tools);
  if (trash) main.append(button('← Все проекты', () => go('/projects'), 'af-btn af-btn--ghost'));
  const sections = el('div');
  main.append(sections);
  const pump = () => {
    if (stopped) return;
    for (const id of visible) {
      if (controllers.size + pending.size >= 8) break;
      if (controllers.has(id) || pending.has(id) || hosts.get(id)?.dataset.live === 'false')
        continue;
      pending.add(id);
      const generation = epoch;
      void storage
        .getProject(id)
        .then(async (p) => {
          const doc = await storage.hydrate(p.document);
          if (stopped || generation !== epoch || !visible.has(id)) return;
          const host = hosts.get(id);
          if (!host) return;
          const page =
            doc.kind === 'presentation'
              ? doc.pages[0]
              : doc.pages.find(
                  (p) =>
                    !['header', 'footer'].includes(p.role ?? p.composition ?? '') &&
                    p.widgets.length,
                ) || doc.pages[0];
          const isolated = structuredClone(page);
          isolated.widgets.forEach((w) => {
            if (w.type === 'button' && 'target' in w.action) w.action = { type: 'link', href: '#' };
          });
          host.replaceChildren();
          const controller = renderDocument(host, { ...doc, pages: [isolated] }, { editing: true });
          controllers.set(id, controller);
          host.dataset.live = 'true';
          host.parentElement!.dataset.ready = 'true';
          void Promise.race([
            Promise.all([
              document.fonts.ready,
              ...Array.from(host.querySelectorAll('img'), (img) => img.decode().catch(() => {})),
            ]),
            new Promise((resolve) => setTimeout(resolve, 2000)),
          ]).then(() => {
            if (stopped || generation !== epoch || controllers.get(id) !== controller) return;
            const snapshot = Array.from(host.childNodes, (n) => n.cloneNode(true));
            controller.destroy();
            host.append(...snapshot);
            host.dataset.live = 'false';
            controllers.delete(id);
            pump();
          });
        })
        .catch(() => {
          if (generation !== epoch) return;
          visible.delete(id);
          const host = hosts.get(id);
          if (host) host.textContent = 'Миниатюра недоступна';
        })
        .finally(() => {
          if (generation === epoch) {
            pending.delete(id);
            pump();
          }
        });
    }
  };
  observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const id = (e.target as HTMLElement).dataset.projectId!;
        if (e.isIntersecting) visible.add(id);
        else {
          visible.delete(id);
          controllers.get(id)?.destroy();
          controllers.delete(id);
          const host = hosts.get(id);
          if (host) {
            host.replaceChildren();
            delete host.dataset.live;
          }
        }
      }
      pump();
    },
    { rootMargin: '80px' },
  );
  function draw() {
    epoch++;
    pending.clear();
    observer!.disconnect();
    controllers.forEach((c) => c.destroy());
    controllers.clear();
    visible.clear();
    hosts.clear();
    sections.replaceChildren();
    for (const kind of ['page', 'presentation'] as const) {
      const all = summaries.filter((p) => p.kind === kind),
        items = all
          .filter((p) => p.title.toLocaleLowerCase().includes(search.value.toLocaleLowerCase()))
          .sort(
            sort.value === 'title'
              ? (a, b) => a.title.localeCompare(b.title, 'ru')
              : (a, b) => b.updated - a.updated,
          ),
        section = el('section', 'project-section'),
        heading = el('h2', '', kind === 'page' ? 'Сайты' : 'Презентации');
      heading.append(el('span', 'af-badge section-count', String(all.length)));
      const grid = el('div', 'project-grid');
      section.append(heading, grid);
      sections.append(section);
      if (!trash) {
        const add = button(
          '',
          () => void create(kind),
          'af-btn af-btn--secondary af-btn--lg project-create',
        );
        add.append(
          el('span', 'create-plus', '+'),
          el('strong', '', kind === 'page' ? 'Создать сайт' : 'Создать презентацию'),
          el('span', '', 'С нуля, из образца или с ИИ'),
        );
        grid.append(add);
      }
      for (const p of items) {
        const card = el('article', 'af-card af-card--inner project-card'),
          thumb = button('', () => go('/view/' + p.id), 'project-thumbnail');
        thumb.dataset.projectId = p.id;
        thumb.setAttribute('aria-label', 'Просмотреть ' + p.title);
        const inner = el('div', 'project-thumbnail-inner');
        inner.inert = true;
        inner.setAttribute('aria-hidden', 'true');
        thumb.append(inner);
        hosts.set(p.id, inner);
        const info = el('div', 'project-card-info'),
          title = el('h3', '', p.title),
          meta = el(
            'p',
            'project-meta',
            `${new Date(p.updated).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' })} · ${p.sectionCount} ${kind === 'page' ? 'секц.' : 'слайд.'}`,
          ),
          actions = el('div', 'project-card-actions');
        if (trash) {
          actions.append(
            button(
              'Восстановить',
              protect(async () => {
                await storage.restoreProject(p.id);
                await refresh();
              }),
              'af-btn af-btn--secondary',
            ),
            button(
              'Удалить навсегда',
              () => {
                const { dialog: d, body } = dialog('Удалить проект?');
                const warning = el('p', 'af-alert af-alert--danger af-alert--accessible'),
                  actions = el('div', 'af-dialog__actions library-dialog-actions');
                warning.append(
                  el(
                    'span',
                    'af-alert__text',
                    `«${p.title}», история версий и связанный черновик будут удалены без возможности восстановления.`,
                  ),
                );
                actions.append(
                  button('Отмена', () => d.close(), 'af-btn'),
                  button(
                    'Удалить навсегда',
                    protect(async () => {
                      await storage.deleteProject(p.id);
                      d.close();
                      await refresh();
                    }),
                    'af-btn af-btn--secondary',
                  ),
                );
                body.append(warning);
                d.append(actions);
              },
              'af-btn af-btn--ghost',
            ),
          );
        } else {
          const menu = el('details', 'card-menu'),
            summary = el('summary', 'af-btn af-btn--clear af-btn--icon', '⋯');
          summary.setAttribute('aria-label', 'Действия: ' + p.title);
          const items = el('div', 'af-card af-card--inner');
          items.append(
            button('Переименовать', () => {
              menu.open = false;
              const { dialog: d, body } = dialog('Переименовать проект', () =>
                  projectActions(p.id),
                ),
                f = el('form'),
                n = el('input', 'af-input'),
                b = el('button', 'af-btn', 'Сохранить'),
                err = el('p', 'product-error');
              n.value = p.title;
              n.required = true;
              n.maxLength = 200;
              n.setAttribute('aria-label', 'Название проекта');
              b.type = 'submit';
              f.id = 'rename-form-' + crypto.randomUUID();
              b.setAttribute('form', f.id);
              err.setAttribute('role', 'alert');
              const actions = el(
                'div',
                'af-dialog__actions library-dialog-actions product-form-actions',
              );
              actions.append(b);
              f.append(n, err);
              body.append(f);
              d.append(actions);
              n.select();
              f.addEventListener('submit', (e) => {
                e.preventDefault();
                void (async () => {
                  b.disabled = true;
                  err.textContent = '';
                  try {
                    await storage.renameProject(p.id, n.value, p.version ?? 0);
                    await refresh();
                    d.close();
                  } catch (e) {
                    err.textContent = errorText(e);
                  } finally {
                    b.disabled = false;
                  }
                })();
              });
            }),
            button(
              downloadCopyLabel,
              protect(async () => {
                const project = await storage.getProject(p.id);
                download(
                  projectFilename(p.title, 'json'),
                  JSON.stringify(await storage.portableProject(project.document)),
                  'application/json',
                );
                menu.open = false;
              }),
            ),
            button(
              'В корзину',
              protect(async () => {
                await storage.trashProject(p.id);
                await refresh();
                notice(
                  '«' + p.title + '» перемещён в корзину',
                  protect(async () => {
                    await storage.restoreProject(p.id);
                    document.querySelector('.product-toast')?.remove();
                    await refresh();
                  }),
                );
              }),
            ),
          );
          menu.append(summary, items);
          actions.append(
            button('Редактировать', () => go('/edit/' + p.id), 'af-btn af-btn--secondary'),
            menu,
          );
        }
        info.append(title, meta, actions);
        card.append(thumb, info);
        grid.append(card);
        observer!.observe(thumb);
      }
      if (!items.length)
        section.append(
          el(
            'p',
            'af-empty library-empty',
            search.value
              ? 'Ничего не найдено. Попробуйте другое название.'
              : trash
                ? 'Здесь нет удалённых проектов.'
                : 'Здесь появятся ваши проекты. Начните с карточки «+».',
          ),
        );
    }
  }
  search.addEventListener('input', draw);
  sort.addEventListener('change', draw);
  draw();
  mountControls(tools);
}

async function view(id: string, fromEditor: boolean) {
  const p = await storage.getProject(id),
    doc = await storage.hydrate(p.document),
    savedView = readViewState(id),
    state = {
      section: fromEditor ? (savedView?.section ?? 0) : 0,
      device: savedView?.device ?? 'desktop',
      scroll: fromEditor ? (savedView?.scroll ?? 0) : 0,
    };
  const main = shell(p.title, 'Просмотр проекта'),
    bar = el('div', 'preview-toolbar'),
    host = el('div', 'project-preview'),
    status = el('p');
  bar.append(
    button('← Проекты', () => go(p.deletedAt ? '/trash' : '/projects'), 'af-btn af-btn--ghost'),
  );
  if (!p.deletedAt)
    bar.append(
      button(
        'Редактировать',
        () => {
          const current = surface.controller?.getDocument(),
            active = surface.root?.querySelector<HTMLElement>('.af-slide--active');
          const section = current?.pages.findIndex((p) => p.id === active?.dataset.sectionId);
          writeViewState(id, {
            ...state,
            section: section !== undefined && section >= 0 ? section : state.section,
          });
          go('/edit/' + id);
        },
        'af-btn',
      ),
    );
  main.append(bar, status, host);
  const surface = documentSurface(host, doc, {
    width: deviceWidth(state.device),
    slide: state.section,
  });
  let stopped = false;
  dispose = () => {
    stopped = true;
    surface.destroy();
  };
  if (doc.kind === 'presentation')
    bar.append(
      button(
        'Показать сначала',
        () => {
          surface.controller?.goToSlide(0);
          state.section = 0;
          writeViewState(id, state);
        },
        'af-btn af-btn--secondary',
      ),
    );
  if (doc.kind === 'page')
    for (const [device, label] of [
      ['desktop', 'Компьютер'],
      ['tablet', 'Планшет'],
      ['mobile', 'Телефон'],
    ] as const) {
      const control = button(
        label,
        () => {
          state.device = device;
          writeViewState(id, state);
          void surface.setWidth(deviceWidth(device)).catch((e) => (status.textContent = String(e)));
          bar
            .querySelectorAll('[aria-pressed]')
            .forEach((n) => n.setAttribute('aria-pressed', String(n === control)));
        },
        'af-btn af-btn--secondary',
      );
      control.setAttribute('aria-pressed', String(state.device === device));
      bar.append(control);
    }
  status.setAttribute('role', 'status');
  status.textContent = 'Загружаем предпросмотр…';
  void surface.ready
    .then(async () => {
      if (!stopped) {
        await recordTutorialPreview(id).catch(() => {
          notice('Не удалось сохранить прогресс знакомства. Повторите предпросмотр.');
        });
        if (stopped) return;
        status.remove();
        if (doc.kind === 'page' && fromEditor && state.section > 0) {
          const section = surface.root?.querySelector<HTMLElement>(
            '[data-section-id="' +
              doc.pages[Math.min(state.section, doc.pages.length - 1)].id +
              '"]',
          );
          if (section)
            window.scrollTo(
              0,
              window.scrollY +
                surface.frame.getBoundingClientRect().top +
                section.getBoundingClientRect().top,
            );
        }
      }
    })
    .catch((e) => {
      if (!stopped) status.textContent = 'Не удалось открыть предпросмотр: ' + String(e);
    });
}
async function refresh() {
  leave = undefined;
  pendingSurface(true);
  try {
    await show(route);
  } finally {
    pendingSurface(false);
  }
}
async function show(path: string, previousRoute = '') {
  try {
    if (path.startsWith('/edit/')) {
      const id = decodeURIComponent(path.slice(6)),
        p = await storage.getProject(id);
      if (p.deletedAt) throw new Error('Проект в корзине. Восстановите его перед редактированием.');
      await storage.activateProject(id);
      const editor = await mountEditor(
        root,
        id,
        await storage.hydrate(p.document),
        go,
        (id) => {
          if (!routing && location.hash.slice(1) === route) {
            route = '/edit/' + id;
            history.replaceState(null, '', '#' + route);
          }
        },
        p.version ?? 0,
        releaseSurface,
        previousRoute === '/view/' + id ? readViewState(id) : undefined,
      );
      leave = editor.beforeLeave;
      dispose = editor.destroy;
    } else if (path.startsWith('/view/')) {
      const id = decodeURIComponent(path.slice(6));
      await view(id, previousRoute === '/edit/' + id);
    } else await gallery(path === '/trash');
  } catch (e) {
    const main = shell('Не удалось открыть проекты', errorText(e));
    main.append(
      button('Повторить', protect(refresh), 'af-btn'),
      button('В проекты', () => go('/projects'), 'af-btn af-btn--secondary'),
    );
  }
}
async function changeRoute() {
  if (routing) return;
  routing = true;
  const next = location.hash.slice(1) || '/projects';
  try {
    if (leave && !(await leave())) {
      history.replaceState(null, '', '#' + route);
      return;
    }
    pendingSurface(true);
    if (route && route !== next) document.querySelector('.product-toast')?.remove();
    leave = undefined;
    document.querySelectorAll<HTMLDialogElement>('dialog').forEach((d) => {
      d.close();
      d.remove();
    });
    const previousRoute = route;
    route = next;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    await show(next, previousRoute);
    // Mounting and focus cleanup can move the viewport after the first reset.
    // Only an explicit preview round trip restores a project's working position.
    const sameProject = next.slice(6) === previousRoute.slice(6);
    const previewRoundTrip =
      sameProject &&
      ((next.startsWith('/edit/') && previousRoute.startsWith('/view/')) ||
        (next.startsWith('/view/') && previousRoute.startsWith('/edit/')));
    if (!previewRoundTrip) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  } finally {
    pendingSurface(false);
    routing = false;
    if ((location.hash.slice(1) || '/projects') !== route) void changeRoute();
  }
}
window.addEventListener('hashchange', () => void changeRoute());
void storage
  .migrateLegacy()
  .then(() => installRequestedProjects())
  .catch((e) => notice('Не удалось загрузить сохранённые проекты: ' + errorText(e)))
  .finally(() => changeRoute());
