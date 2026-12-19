/* The enquiry form's dropdown and calendar, drawn in the site's own style.
   The real <select> and date input stay in the form (hidden) and hold the values,
   so the email that gets written is unchanged. Without this file the browser's own controls show. */
(() => {
  const form = document.getElementById('enquiry-form');
  if (!form) return;

  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };

  // a button that stands in for the field, with a panel that opens under it
  const shell = (native, kind, popupRole) => {
    const label = native.labels[0];
    label.id = label.id || `${native.id}-label`;
    const box = make('div', `pick pick-${kind}`);
    const button = make('button', 'pick-button');
    button.type = 'button';
    button.id = `${native.id}-button`;
    button.setAttribute('aria-haspopup', popupRole);
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-labelledby', `${label.id} ${button.id}`);
    const panel = make('div', 'pick-panel');
    panel.hidden = true;
    box.append(button, panel);
    native.after(box);
    native.classList.add('visually-hidden');
    native.tabIndex = -1;
    native.setAttribute('aria-hidden', 'true');
    label.addEventListener('click', (e) => { e.preventDefault(); button.focus(); });

    const close = (refocus) => {
      if (panel.hidden) return;
      panel.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      if (refocus) button.focus();
    };
    const open = () => {
      panel.hidden = false;
      button.setAttribute('aria-expanded', 'true');
    };
    document.addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) close(false); });
    box.addEventListener('focusout', (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) close(false); });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !panel.hidden) { e.preventDefault(); e.stopPropagation(); close(true); }
    });
    return { button, panel, open, close };
  };

  /* ---------- Dropdown ---------- */
  form.querySelectorAll('select').forEach((select) => {
    const { button, panel, open, close } = shell(select, 'list', 'listbox');
    panel.setAttribute('role', 'listbox');
    panel.setAttribute('aria-labelledby', select.labels[0].id);
    const items = Array.from(select.options, (option, i) => {
      const item = make('button', 'pick-option', option.text);
      item.type = 'button';
      item.tabIndex = -1;
      item.setAttribute('role', 'option');
      item.addEventListener('click', () => { select.selectedIndex = i; show(); close(true); });
      panel.append(item);
      return item;
    });
    const show = () => {
      button.textContent = select.options[select.selectedIndex].text;
      items.forEach((item, i) => item.setAttribute('aria-selected', String(i === select.selectedIndex)));
    };
    const start = () => { open(); items[select.selectedIndex].focus(); };
    button.addEventListener('click', () => (panel.hidden ? start() : close(false)));
    button.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); start(); }
    });
    panel.addEventListener('keydown', (e) => {
      const at = items.indexOf(document.activeElement);
      const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      items[(to + items.length) % items.length].focus();
    });
    show();
  });

  /* ---------- Calendar ---------- */
  form.querySelectorAll('input[type="date"]').forEach((input) => {
    const { button, panel, open, close } = shell(input, 'date', 'dialog');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Choose a date of visit');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const long = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    const full = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const monthName = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' });
    let chosen = null;
    let cursor = new Date(today); // the day the keyboard is on; its month is the one shown

    const head = make('div', 'cal-head');
    const title = make('p', 'cal-title');
    title.setAttribute('aria-live', 'polite');
    const arrow = (text, name, step) => {
      const b = make('button', 'cal-arrow', text);
      b.type = 'button';
      b.setAttribute('aria-label', name);
      b.addEventListener('click', () => { moveMonth(step); draw(); });
      return b;
    };
    const back = arrow('‹', 'Previous month', -1);
    head.append(back, title, arrow('›', 'Next month', 1));
    const week = make('div', 'cal-week');
    week.setAttribute('aria-hidden', 'true');
    ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].forEach((d) => week.append(make('span', '', d)));
    const grid = make('div', 'cal-grid');
    const clear = make('button', 'cal-clear', 'Clear date');
    clear.type = 'button';
    panel.append(head, week, grid, clear);

    const moveMonth = (step) => {
      const last = new Date(cursor.getFullYear(), cursor.getMonth() + step + 1, 0).getDate();
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + step, Math.min(cursor.getDate(), last));
      if (cursor < today) cursor = new Date(today);
    };
    const draw = () => {
      const y = cursor.getFullYear();
      const m = cursor.getMonth();
      title.textContent = monthName.format(cursor);
      back.disabled = y === today.getFullYear() && m === today.getMonth();
      grid.replaceChildren();
      for (let i = (new Date(y, m, 1).getDay() + 6) % 7; i > 0; i--) grid.append(make('span'));
      for (let n = 1; n <= new Date(y, m + 1, 0).getDate(); n++) {
        const day = new Date(y, m, n);
        const b = make('button', 'cal-day', n);
        b.type = 'button';
        b.dataset.date = iso(day);
        b.disabled = day < today;
        b.tabIndex = iso(day) === iso(cursor) ? 0 : -1;
        b.setAttribute('aria-label', full.format(day));
        if (iso(day) === iso(today)) b.setAttribute('aria-current', 'date');
        if (chosen && iso(day) === iso(chosen)) b.setAttribute('aria-pressed', 'true');
        b.addEventListener('click', () => { chosen = day; cursor = new Date(day); show(); close(true); });
        grid.append(b);
      }
    };
    const show = () => {
      input.value = chosen ? iso(chosen) : '';
      button.textContent = chosen ? long.format(chosen) : 'Choose a date';
      button.classList.toggle('is-empty', !chosen);
    };
    const focusDay = () => grid.querySelector('[tabindex="0"]').focus();

    button.addEventListener('click', () => {
      if (!panel.hidden) { close(false); return; }
      cursor = new Date(chosen || today);
      draw();
      open();
      focusDay();
      panel.scrollIntoView({ block: 'nearest' });
    });
    grid.addEventListener('keydown', (e) => {
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (step === undefined && e.key !== 'PageUp' && e.key !== 'PageDown') return;
      e.preventDefault();
      if (step === undefined) moveMonth(e.key === 'PageUp' ? -1 : 1);
      else {
        cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + step);
        if (cursor < today) cursor = new Date(today);
      }
      draw();
      focusDay();
    });
    clear.addEventListener('click', () => { chosen = null; show(); close(true); });
    show();
  });
})();
