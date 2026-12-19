/* iDesire Explorations: homepage interactions (vanilla JS) */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');


  /* ---------- Sticky header ---------- */
  const header = $('#site-header');
  const onScroll = () => header.classList.toggle('is-solid', window.scrollY > 80 || document.body.classList.contains('menu-open'));
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Hero background video ---------- */
  const heroMedia = $('.hero-media[data-video]');
  // Skipped for visitors who ask for less motion or less data: they keep the photo
  if (heroMedia && !reduceMotion.matches && !navigator.connection?.saveData) {
    const player = document.createElement('video');
    player.muted = true; // browsers only autoplay silent video
    player.autoplay = true;
    player.loop = true;
    player.playsInline = true;
    player.preload = 'auto';
    player.tabIndex = -1;
    player.setAttribute('aria-hidden', 'true');
    // Reveal only once frames are moving
    player.addEventListener('playing', () => player.classList.add('is-playing'), { once: true });
    player.src = heroMedia.dataset.video;
    heroMedia.append(player);
  }

  /* ---------- Thimphu weather ---------- */
  const weather = $('.weather');
  // WMO weather codes: [highest code in the group, label, icon]
  const sky = [
    [0, 'Clear', 'sun'], [2, 'Partly cloudy', 'cloud'], [3, 'Cloudy', 'cloud'], [48, 'Fog', 'cloud'],
    [57, 'Drizzle', 'rain'], [67, 'Rain', 'rain'], [77, 'Snow', 'snow'], [82, 'Showers', 'rain'],
    [86, 'Snow showers', 'snow'], [99, 'Thunderstorm', 'rain'],
  ];
  const showWeather = async () => {
    try {
      const url = 'https://api.open-meteo.com/v1/forecast?latitude=27.47&longitude=89.64&current=temperature_2m,weather_code,is_day';
      const response = await fetch(url);
      if (!response.ok) return;
      const { current } = await response.json();
      const match = sky.find(([max]) => current.weather_code <= max);
      if (!match || !Number.isFinite(current.temperature_2m)) return;
      const [, label, icon] = match;
      $('use', weather).setAttribute('href', `#i-${icon === 'sun' && !current.is_day ? 'moon' : icon}`);
      $('.weather-text', weather).textContent = `Thimphu now · ${Math.round(current.temperature_2m)}°C · ${label}`;
      weather.hidden = false;
    } catch { /* offline or blocked: show nothing rather than a guess */ }
  };
  showWeather();

  /* ---------- Desktop dropdowns ---------- */
  const dropdowns = $$('.has-dropdown');
  const setDropdown = (item, open) => {
    item.classList.toggle('is-open', open);
    $('button', item).setAttribute('aria-expanded', String(open));
  };
  const closeDropdowns = (except) => dropdowns.forEach((d) => d !== except && setDropdown(d, false));

  // Touch screens have no hover: the first tap opens a fly-out, the second follows its link
  $$('.has-sub').forEach((sub) => {
    $(':scope > a', sub).addEventListener('click', (e) => {
      if (!window.matchMedia('(hover: none)').matches || sub.classList.contains('is-open')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      $$('.has-sub', sub.parentElement).forEach((other) => other.classList.toggle('is-open', other === sub));
    });
    sub.closest('.has-dropdown').addEventListener('focusout', (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) sub.classList.remove('is-open');
    });
  });

  dropdowns.forEach((item) => {
    const button = $('button', item);
    button.addEventListener('click', () => {
      closeDropdowns(item);
      setDropdown(item, !item.classList.contains('is-open'));
    });
    // Hover opens for mouse users only; touch and keyboard use click
    item.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') { closeDropdowns(item); setDropdown(item, true); }
    });
    item.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') setDropdown(item, false);
    });
    item.addEventListener('focusout', (e) => {
      if (!item.contains(e.relatedTarget)) setDropdown(item, false);
    });
    item.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { setDropdown(item, false); button.focus(); }
    });
    $$('a', item).forEach((a) => a.addEventListener('click', () => setDropdown(item, false)));
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.has-dropdown')) closeDropdowns();
  });

  /* ---------- Mobile menu ---------- */
  const toggle = $('.menu-toggle');
  const menu = $('#mobile-menu');
  const background = [$('#main'), $('.site-footer')];
  $$('nav > ul > li', menu).forEach((li, i) => li.style.setProperty('--i', i));

  const setMenu = (open) => {
    menu.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open); // scroll lock
    toggle.setAttribute('aria-expanded', String(open));
    onScroll();
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    background.forEach((el) => { el.inert = open; });
  };
  toggle.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
  $$('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('is-open')) { setMenu(false); toggle.focus(); }
  });
  window.matchMedia('(min-width: 1200px)').addEventListener('change', (e) => e.matches && setMenu(false));

  /* ---------- Smooth scroll for anchor links ---------- */
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute('href').slice(1);
    const target = id && document.getElementById(id);
    if (!target) { e.preventDefault(); return; } // placeholder "#" links
    e.preventDefault();
    target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    // Move focus too, so keyboard users continue from the new place
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    history.pushState(null, '', `#${id}`);
  });

  /* ---------- Scroll reveal ---------- */
  const reveals = $$('.reveal');
  if (reduceMotion.matches || !('IntersectionObserver' in window)) {
    reveals.forEach((el) => el.classList.add('is-visible'));
  } else {
    const observer = new IntersectionObserver((entries) => {
      // Stagger the elements that arrive together
      entries.filter((entry) => entry.isIntersecting).forEach((entry, i) => {
        const el = entry.target;
        el.style.setProperty('--delay', `${i * 110}ms`);
        el.classList.add('is-visible');
        observer.unobserve(el);
      });
    }, { threshold: 0.08 });
    reveals.forEach((el) => observer.observe(el));
  }

  /* ---------- Bhutan card row ---------- */
  const row = $('.row');
  if (row) {
    const arrows = $$('.row-arrow');
    const syncArrows = () => {
      arrows[0].disabled = row.scrollLeft < 5;
      arrows[1].disabled = row.scrollLeft > row.scrollWidth - row.clientWidth - 5;
    };
    // Scroll pinning: page scroll drives the row, so arrows and dragging move the page to match
    const section = $('#destinations');
    const track = $('.cats-track', section);
    const stage = $('.cats-stage', section);
    let pinned = false;
    let travel = 0;
    // the page position at which the row starts to move
    const pinStart = () => window.scrollY + track.getBoundingClientRect().top - parseFloat(getComputedStyle(stage).top);
    const goal = () => Math.max(0, Math.min(travel, window.scrollY - pinStart()));
    let shown = 0;
    let gliding = 0;
    let glideAt = 0;
    const glide = (now) => {
      const passed = glideAt ? Math.min(now - glideAt, 34) : 16;
      glideAt = now;
      const to = goal();
      shown += (to - shown) * (1 - Math.exp(-passed / 140));
      if (Math.abs(to - shown) < .5) shown = to;
      row.scrollLeft = shown;
      gliding = pinned && shown !== to ? requestAnimationFrame(glide) : 0;
      if (!gliding) { glideAt = 0; row.classList.remove('is-gliding'); }
    };
    const follow = () => {
      if (!pinned || gliding) return;
      shown = row.scrollLeft;
      row.classList.add('is-gliding');
      gliding = requestAnimationFrame(glide);
    };
    const layout = () => {
      // too short a screen to hold the heading and cards: leave it as a swipeable row
      pinned = !reduceMotion.matches && window.innerHeight >= (window.innerWidth >= 1024 ? 500 : 720);
      section.classList.toggle('is-pinned', pinned);
      travel = row.scrollWidth - row.clientWidth;
      track.style.height = pinned ? `${stage.offsetHeight + travel}px` : '';
      if (pinned) row.scrollLeft = shown = goal(); // no glide on first paint or resize
    };
    arrows.forEach((arrow) => arrow.addEventListener('click', () => {
      const step = row.firstElementChild.offsetWidth + parseFloat(getComputedStyle(row).columnGap);
      const move = step * Number(arrow.dataset.dir);
      const behavior = reduceMotion.matches ? 'auto' : 'smooth';
      if (pinned) window.scrollTo({ top: pinStart() + Math.max(0, Math.min(travel, goal() + move)), behavior });
      else row.scrollBy({ left: move, behavior });
    }));
    // tabbing to a card brings it into view
    row.addEventListener('focusin', (e) => {
      if (!pinned || !e.target.matches(':focus-visible')) return;
      window.scrollTo({ top: pinStart() + Math.min(travel, e.target.parentElement.offsetLeft - row.firstElementChild.offsetLeft), behavior: 'instant' });
    });
    window.addEventListener('scroll', follow, { passive: true });
    window.addEventListener('resize', layout);
    window.addEventListener('load', layout);
    // Cards sit on an arc: the further from the middle, the lower and more tilted
    const curve = () => {
      const half = row.clientWidth / 2;
      const middle = row.getBoundingClientRect().left + half;
      const boxes = Array.from(row.children, (item) => [item, item.getBoundingClientRect()]);
      boxes.forEach(([item, box]) => {
        const d = Math.max(-1, Math.min(1, (box.left + box.width / 2 - middle) / half));
        item.firstElementChild.style.setProperty('--arc-y', `${d * d * Math.min(90, window.innerHeight * .09)}px`);
        item.firstElementChild.style.setProperty('--arc-r', `${d * 9}deg`);
      });
    };
    const sync = () => { syncArrows(); curve(); };
    row.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    layout();
    sync();

    // Drag with a mouse; touch screens already swipe
    let start = null;
    let dragged = false;
    row.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      start = { x: e.clientX, left: row.scrollLeft };
      dragged = false;
    });
    window.addEventListener('pointermove', (e) => {
      if (!start) return;
      const dx = e.clientX - start.x;
      if (Math.abs(dx) > 6) { dragged = true; row.classList.add('is-dragging'); }
      if (!dragged) return;
      if (pinned) window.scrollTo({ top: pinStart() + Math.max(0, Math.min(travel, start.left - dx)), behavior: 'instant' });
      else row.scrollLeft = start.left - dx;
    });
    window.addEventListener('pointerup', () => { start = null; row.classList.remove('is-dragging'); });
    // A drag must not also open the card it ended on
    row.addEventListener('click', (e) => {
      if (!dragged) return;
      e.preventDefault();
      e.stopPropagation();
      dragged = false;
    }, true);

    // Each card leans toward the pointer
    if (!reduceMotion.matches) {
      $$('.card', row).forEach((card) => {
        card.addEventListener('pointermove', (e) => {
          if (e.pointerType !== 'mouse' || start) return;
          const box = card.getBoundingClientRect();
          card.style.setProperty('--ry', `${((e.clientX - box.left) / box.width - .5) * 9}deg`);
          card.style.setProperty('--rx', `${(.5 - (e.clientY - box.top) / box.height) * 9}deg`);
        });
        card.addEventListener('pointerleave', () => {
          card.style.removeProperty('--rx');
          card.style.removeProperty('--ry');
        });
      });
    }
  }

  /* ---------- Gallery: glides by itself, never runs out, and can be dragged or flicked ---------- */
  $$('.gallery-row').forEach((strip) => {
    const gap = parseFloat(getComputedStyle(strip).columnGap) || 16;
    const CRUISE = .04; // pixels a millisecond
    let pos = 0;
    let speed = reduceMotion.matches ? 0 : CRUISE;
    let drag = null;
    let inView = true;
    let last = 0;
    // Only the photos near the screen stay in the page; the rest wait in a queue.
    // A strip of every photo would be so wide that the browser stalls while painting it.
    const queue = Array.from(strip.children);
    strip.replaceChildren();
    const load = (item) => { item.firstElementChild.loading = 'eager'; return item; };
    const fill = () => {
      while (queue.length && strip.offsetWidth < window.innerWidth + 1200) strip.append(load(queue.shift()));
    };
    // photos that leave one end go to the queue, and the next in line joins the other end
    const move = (by) => {
      pos += by;
      while (pos < 0) {
        if (queue.length) {
          strip.prepend(load(queue.pop()));
          const spare = strip.lastElementChild;
          spare.remove();
          queue.unshift(spare);
        } else strip.prepend(strip.lastElementChild);
        pos += strip.firstElementChild.offsetWidth + gap;
      }
      while (pos > strip.firstElementChild.offsetWidth + gap) {
        const first = strip.firstElementChild;
        pos -= first.offsetWidth + gap;
        first.remove();
        queue.push(first);
        strip.append(load(queue.shift()));
      }
      strip.style.transform = `translate3d(${-pos}px, 0, 0)`;
    };
    fill();
    window.addEventListener('resize', fill);
    move(0);

    strip.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (e.pointerType === 'mouse') e.preventDefault(); // no text selection while dragging
      drag = { x: e.clientX, at: e.timeStamp, speed: 0 };
      strip.setPointerCapture(e.pointerId);
      strip.classList.add('is-dragging');
    });
    strip.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const by = drag.x - e.clientX;
      drag.speed = by / Math.max(e.timeStamp - drag.at, 8);
      drag.x = e.clientX;
      drag.at = e.timeStamp;
      move(by);
    });
    const drop = (e) => {
      if (!drag) return;
      // carry the flick on, unless the pointer rested before letting go
      speed = reduceMotion.matches || e.timeStamp - drag.at > 80 ? 0 : Math.max(-2.5, Math.min(2.5, drag.speed));
      drag = null;
      strip.classList.remove('is-dragging');
    };
    strip.addEventListener('pointerup', drop);
    strip.addEventListener('pointercancel', drop);
    strip.addEventListener('lostpointercapture', drop);
    strip.addEventListener('keydown', (e) => {
      const way = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!way) return;
      e.preventDefault();
      move(way * 160);
    });

    new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; }).observe(strip.parentElement);
    const step = (now) => {
      const passed = last ? Math.min(now - last, 34) : 16;
      last = now;
      if (inView && !drag) {
        // tabbing to the row holds it still
        const cruise = reduceMotion.matches || strip.matches(':focus-visible') ? 0 : CRUISE;
        // ease from a flick back to the usual pace
        speed += (cruise - speed) * (1 - Math.exp(-passed / 450));
        if (Math.abs(speed) > .001) move(speed * passed);
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });

  /* ---------- Videos: the player loads only when asked for ---------- */
  // YouTube refuses to play inside a page opened from a file, so there the link just opens YouTube
  if (window.location.protocol !== 'file:') {
    $$('a.video').forEach((link) => {
      link.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        const player = document.createElement('iframe');
        player.src = `https://www.youtube-nocookie.com/embed/${link.dataset.id}?autoplay=1&rel=0`;
        player.title = $('.video-title', link).textContent;
        player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
        player.allowFullscreen = true;
        player.referrerPolicy = 'strict-origin-when-cross-origin';
        const box = document.createElement('div');
        box.className = 'video';
        box.append(...link.childNodes);
        $('.video-frame', box).replaceChildren(player);
        link.replaceWith(box);
        player.focus();
      });
    });
  }

  /* ---------- Partners: the cards slide round in a loop ---------- */
  const partners = $('.partner-logos');
  if (partners && !reduceMotion.matches) {
    const cards = Array.from(partners.children);
    // four sets in all: the slide covers two of them, then starts again unseen
    for (let copy = 0; copy < 3; copy++) {
      cards.forEach((card) => {
        const clone = card.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        partners.append(clone);
      });
    }
    partners.parentElement.classList.add('is-sliding');
  }

  /* ---------- Screening room: the list feeds the big player ---------- */
  const screen = $('.theatre-screen');
  if (screen && window.location.protocol !== 'file:') {
    const items = $$('.playlist a');
    const play = (link) => {
      const item = items.find((a) => a.dataset.id === link.dataset.id);
      const title = $('span', item).textContent;
      const player = document.createElement('iframe');
      player.src = `https://www.youtube-nocookie.com/embed/${item.dataset.id}?autoplay=1&rel=0`;
      player.title = title;
      player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      player.allowFullscreen = true;
      player.referrerPolicy = 'strict-origin-when-cross-origin';
      screen.replaceChildren(player);
      $('.theatre-title').textContent = title;
      items.forEach((a) => a.toggleAttribute('aria-current', a === item));
    };
    [$('.theatre-poster'), ...items].forEach((link) => link.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      play(link);
      if (screen.getBoundingClientRect().top < 0) screen.scrollIntoView({ block: 'center' });
    }));
  }

  /* ---------- Forms: front-end validation ---------- */
  const wireForm = (form, onValid) => {
    if (!form) return; // not every page has both forms
    const status = $('.form-status', form);
    const fields = $$('input[required]', form);
    const messageFor = (input) => {
      if (input.type === 'checkbox') return 'Tick the box so we can email you.';
      if (input.type === 'email') return 'Enter an email address like name@example.com.';
      return `Enter your ${input.labels[0].textContent.trim().toLowerCase()}.`;
    };
    const validate = (input) => {
      let valid;
      if (input.type === 'checkbox') valid = input.checked;
      else if (input.type === 'email') valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.value.trim());
      else valid = input.value.trim().length > 0;
      input.setAttribute('aria-invalid', String(!valid));
      document.getElementById(input.getAttribute('aria-describedby')).textContent = valid ? '' : messageFor(input);
      return valid;
    };
    fields.forEach((input) => {
      input.addEventListener(input.type === 'checkbox' ? 'change' : 'input', () => {
        if (input.getAttribute('aria-invalid') === 'true') validate(input);
        status.textContent = '';
      });
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const invalid = fields.filter((input) => !validate(input));
      status.textContent = '';
      if (invalid.length) { invalid[0].focus(); return; }
      onValid(form, status);
    });
  };

  // No backend yet: the enquiry opens the visitor's own email app with the details filled in
  wireForm($('#enquiry-form'), (form, status) => {
    const lines = $$('input, select, textarea', form)
      .filter((el) => el.value.trim())
      .map((el) => `${el.labels[0].textContent.trim()}: ${el.value.trim()}`);
    window.location.href = `mailto:${form.dataset.mailto}?subject=${encodeURIComponent('Bhutan travel enquiry')}&body=${encodeURIComponent(lines.join('\n'))}`;
    status.textContent = 'Your email app should now open. Press send there to reach us.';
  });
  wireForm($('#newsletter-form'), (form, status) => {
    form.reset();
    $$('input', form).forEach((input) => input.removeAttribute('aria-invalid'));
    status.textContent = 'Thank you. Sign-up is not connected yet, so nothing was sent.';
  });

  /* ---------- Footer year ---------- */
  $('#year').textContent = new Date().getFullYear();
})();
