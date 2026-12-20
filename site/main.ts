const menu = document.querySelector<HTMLButtonElement>('.menu')!;
const nav = document.querySelector('nav')!;
function setMenu(open: boolean) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
}
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
document.addEventListener('click', (event) => {
  if (!menu.contains(event.target as Node)) setMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-view]')) {
  const group = button.closest('[role=group]')!;
  button.addEventListener('click', () => {
    for (const choice of group.querySelectorAll<HTMLButtonElement>('[data-view]')) {
      const active = choice === button;
      choice.setAttribute('aria-pressed', String(active));
      document.getElementById(choice.dataset.view!)!.hidden = !active;
    }
  });
}

// 允许直接分享安装或隐私说明，关闭时保留访客原来的阅读位置。
function openGuide() {
  const target = document.getElementById(location.hash.slice(1));
  for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) {
    if (dialog !== target) dialog.close();
  }
  if (target instanceof HTMLDialogElement && target.id !== 'zoom') {
    target.showModal();
    target.scrollTop = 0;
  }
}
window.addEventListener('hashchange', openGuide);
openGuide();
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-open]')) {
  button.addEventListener('click', () => {
    if (nav.classList.contains('open') && nav.contains(button)) menu.focus();
    history.replaceState(null, '', '#' + button.dataset.open);
    openGuide();
  });
}
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('close', () => {
    if (location.hash === '#' + dialog.id)
      history.replaceState(null, '', location.pathname + location.search);
  });
  dialog.querySelector('.close')!.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close();
  });
}
const zoom = document.querySelector<HTMLDialogElement>('#zoom')!;
function showPreview() {
  const selected = document.querySelector<HTMLImageElement>('.screen img:not([hidden])')!;
  const image = zoom.querySelector('img')!;
  image.src = selected.src;
  image.alt = selected.alt;
  zoom.showModal();
  zoom.scrollLeft = (zoom.scrollWidth - zoom.clientWidth) / 2;
}
document.querySelector('.screen')!.addEventListener('click', showPreview);
document.querySelector('.expand')!.addEventListener('click', showPreview);
