(() => {
  const STORAGE_KEY = 'tategaki-notes-v1';
  const $ = (selector) => document.querySelector(selector);
  const ui = {
    noteList: $('#note-list'), emptyList: $('#empty-list'), noResults: $('#no-results'), noteCount: $('#note-count'),
    search: $('#search'), welcome: $('#welcome'), editor: $('#editor'), paper: $('.paper'), title: $('#title'),
    content: $('#content'), editorDate: $('#editor-date'), paperDate: $('#paper-date'), charCount: $('#char-count'),
    saveStatus: $('#save-status'), savedIndicator: $('#saved-indicator')
  };
  let notes = loadNotes();
  let activeId = null;
  let saveTimer;

  function loadNotes() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(stored) ? stored.filter((note) => note && typeof note.id === 'string') : [];
    } catch { return []; }
  }
  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
      ui.saveStatus.textContent = 'この端末に保存';
      ui.savedIndicator.innerHTML = '<span class="status-dot"></span>保存済み';
    } catch {
      ui.saveStatus.textContent = '保存できませんでした';
      ui.savedIndicator.textContent = '保存できません';
    }
  }
  function formatDate(value, includeTime = false) {
    const date = new Date(value || Date.now());
    if (Number.isNaN(date.getTime())) return '日付不明';
    return new Intl.DateTimeFormat('ja-JP', includeTime ? { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' } : { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
  }
  function escapeHTML(text) {
    return String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  }
  function noteLabel(note) { return note.title.trim() || note.content.trim().split(/\n/)[0]?.slice(0, 22) || '名前のないメモ'; }
  function renderList() {
    const query = ui.search.value.trim().toLocaleLowerCase('ja');
    const filtered = notes.filter((note) => `${note.title}\n${note.content}`.toLocaleLowerCase('ja').includes(query))
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    ui.noteCount.textContent = String(notes.length);
    ui.noteList.innerHTML = filtered.map((note) => {
      const preview = note.content.replace(/\s+/g, ' ').trim() || '本文はまだありません';
      return `<button class="note-item${note.id === activeId ? ' active' : ''}" role="listitem" data-id="${escapeHTML(note.id)}" aria-current="${note.id === activeId ? 'true' : 'false'}"><p class="note-item-title">${escapeHTML(noteLabel(note))}</p><p class="note-item-preview">${escapeHTML(preview)}</p><span class="note-item-date">${escapeHTML(formatDate(note.updatedAt))}</span></button>`;
    }).join('');
    ui.emptyList.hidden = notes.length > 0 || query.length > 0;
    ui.noResults.hidden = !(notes.length > 0 && filtered.length === 0);
    ui.noteList.hidden = filtered.length === 0;
  }
  function activate(id) {
    activeId = id;
    const note = notes.find((item) => item.id === id);
    if (!note) return showWelcome();
    ui.welcome.hidden = true;
    ui.editor.hidden = false;
    ui.title.value = note.title;
    ui.content.value = note.content;
    ui.editorDate.textContent = formatDate(note.createdAt);
    ui.paperDate.textContent = formatDate(note.updatedAt, true);
    ui.charCount.textContent = `${[...note.content].length} 文字`;
    setDirection(note.direction || 'vertical');
    renderList();
  }
  function showWelcome() {
    activeId = null;
    ui.editor.hidden = true;
    ui.welcome.hidden = false;
    renderList();
  }
  function createNote() {
    const now = new Date().toISOString();
    const note = { id: globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`, title: '', content: '', direction: 'vertical', createdAt: now, updatedAt: now };
    notes.unshift(note);
    persist();
    activate(note.id);
    ui.title.focus();
  }
  function saveActive() {
    const note = notes.find((item) => item.id === activeId);
    if (!note) return;
    note.title = ui.title.value;
    note.content = ui.content.value;
    note.updatedAt = new Date().toISOString();
    ui.paperDate.textContent = formatDate(note.updatedAt, true);
    ui.charCount.textContent = `${[...note.content].length} 文字`;
    ui.savedIndicator.innerHTML = '<span class="status-dot"></span>保存中';
    ui.saveStatus.textContent = '変更を保存中';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { persist(); renderList(); }, 180);
  }
  function setDirection(direction) {
    ui.paper.classList.toggle('vertical', direction === 'vertical');
    ui.paper.classList.toggle('horizontal', direction === 'horizontal');
    document.querySelectorAll('.direction-button').forEach((button) => {
      const active = button.dataset.direction === direction;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    const note = notes.find((item) => item.id === activeId);
    if (note) { note.direction = direction; persist(); }
  }
  function removeActive() {
    const note = notes.find((item) => item.id === activeId);
    if (!note) return;
    const name = noteLabel(note);
    if (!window.confirm(`「${name}」を削除しますか？\n削除したメモは元に戻せません。`)) return;
    notes = notes.filter((item) => item.id !== activeId);
    persist();
    if (notes.length) activate([...notes].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))[0].id);
    else showWelcome();
  }
  ui.noteList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-id]');
    if (button) activate(button.dataset.id);
  });
  $('#new-note').addEventListener('click', createNote);
  $('#welcome-new').addEventListener('click', createNote);
  $('#first-note').addEventListener('click', createNote);
  $('#delete-note').addEventListener('click', removeActive);
  ui.search.addEventListener('input', renderList);
  ui.title.addEventListener('input', saveActive);
  ui.content.addEventListener('input', saveActive);
  document.querySelectorAll('.direction-button').forEach((button) => button.addEventListener('click', () => setDirection(button.dataset.direction)));
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); ui.search.focus(); }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'n') { event.preventDefault(); createNote(); }
    if (event.key === 'Escape' && document.activeElement === ui.search) { ui.search.value = ''; renderList(); ui.search.blur(); }
  });
  renderList();
  if (notes.length) activate([...notes].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))[0].id);
})();
