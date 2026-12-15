const root = document.documentElement;
const language = document.querySelector('#language');
try {
  if (localStorage.getItem('language') === 'zh-CN') root.lang = 'zh-CN';
} catch {}
language.hidden = false;
language.onclick = () => {
  root.lang = root.lang === 'en' ? 'zh-CN' : 'en';
  try { localStorage.setItem('language', root.lang); } catch {}
};

if (document.body.classList.contains('home')) {
  const tabs = document.querySelectorAll('nav a[href^="/#"]');
  function trackSection() {
    let current = tabs[0];
    for (const tab of tabs) {
      if (document.querySelector(tab.hash).getBoundingClientRect().top < 140) current = tab;
    }
    if (innerHeight + scrollY >= root.scrollHeight - 2) current = tabs[tabs.length - 1];
    for (const tab of tabs) {
      if (tab === current) tab.setAttribute('aria-current', 'location');
      else tab.removeAttribute('aria-current');
    }
  }
  trackSection();
  addEventListener('scroll', trackSection, { passive:true });
  addEventListener('resize', trackSection);
  const filters = document.querySelector('.filters');
  filters.hidden = false;
  filters.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const topic = button.dataset.filter;
    for (const filter of filters.children) filter.setAttribute('aria-pressed', filter === button);
    for (const paper of document.querySelectorAll('.paper')) {
      paper.hidden = topic !== 'all' && topic !== paper.dataset.topic;
    }
    trackSection();
  });

  // Prefer a supplied citation when it differs from the linked arXiv version.
  const dialog = document.querySelector('dialog');
  const bib = dialog.querySelector('pre');
  const status = dialog.querySelector('[role="status"]');
  for (const button of document.querySelectorAll('.cite')) {
    button.hidden = false;
    button.onclick = () => {
      const paper = button.closest('.paper');
      const link = paper.querySelector('h3 a');
      const authors = paper.querySelector('.authors').textContent.split(', ');
      const id = link.href.split('/').pop();
      const title = link.textContent.replace('²', '$^2$');
      const key = authors[0].split(' ').pop().toLowerCase() + id.replace('.', '');
      bib.textContent = paper.querySelector('template.bibtex')?.content.textContent ?? `@misc{${key},
  title = {{${title}}},
  author = {${authors.join(' and ')}},
  year = {20${id.slice(0, 2)}},
  eprint = {${id}},
  archivePrefix = {arXiv},
  url = {${link.href}}
}`;
      status.textContent = '';
      dialog.showModal();
    };
  }
  dialog.querySelector('.close').onclick = () => dialog.close();
  dialog.querySelector('.copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(bib.textContent);
      status.textContent = root.lang === 'en' ? 'Copied' : '已复制';
    } catch {
      getSelection().selectAllChildren(bib);
      status.textContent = root.lang === 'en' ? 'Text selected. Please copy manually.' : '已选中，请手动复制。';
    }
  };
}

const search = document.querySelector('.search input');
if (search) {
  search.parentElement.hidden = false;
  function setPlaceholder() {
    search.placeholder = root.lang === 'en' ? 'Search posts' : '搜索文章';
  }
  setPlaceholder();
  language.addEventListener('click', setPlaceholder);
  const years = document.querySelectorAll('.year');
  const entries = document.querySelectorAll('.entry');
  const text = new Map();
  function filterBlog() {
    const query = search.value.trim().toLowerCase();
    for (const entry of entries) {
      const contents = [entry.innerText, entry.dataset.topics, entry.querySelector('time').dateTime, text.get(entry.pathname)];
      entry.hidden = !contents.join(' ').toLowerCase().includes(query);
    }
    for (const year of years) year.hidden = !year.querySelector('.entry:not([hidden])');
    document.querySelector('#no-results').hidden = !!document.querySelector('.entry:not([hidden])');
  }
  search.addEventListener('input', filterBlog);
  // Search titles and topics immediately, then add full text from the existing search index.
  search.addEventListener('focus', async () => {
    try {
      const response = await fetch('/local-search.xml');
      const xml = new DOMParser().parseFromString(await response.text(), 'application/xml');
      for (const record of xml.querySelectorAll('entry')) {
        const key = record.querySelector('url').textContent;
        const content = record.querySelector('content').textContent;
        text.set(key, content.replace(/<[^>]+>/g, ' ').toLowerCase());
      }
      filterBlog();
    } catch { /* The static list is still searchable offline. */ }
  }, {once:true});
  addEventListener('pageshow', filterBlog);
}

const toc = document.querySelector('.contents');
if (toc) {
  if (matchMedia('(max-width:920px)').matches) toc.open = false;
  const links = [...toc.querySelectorAll('a')];
  const headings = links.map(link => document.getElementById(link.getAttribute('href').slice(1)));
  let previous;
  function updateOutline() {
    if (!toc.open) return;
    const index = headings.findLastIndex(h => h && h.getBoundingClientRect().top <= 125);
    const active = links[index];
    if (previous === active) return;
    previous?.removeAttribute('aria-current');
    active?.setAttribute('aria-current', 'location');
    previous = active;
  }
  updateOutline();
  addEventListener('scroll', updateOutline, {passive:true});
  toc.addEventListener('toggle', updateOutline);
}
