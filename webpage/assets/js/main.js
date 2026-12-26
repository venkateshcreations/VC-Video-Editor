(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const desktop = window.matchMedia('(min-width: 1001px)');

  const header = $('#site-header');
  const root = document.documentElement;

  const onScroll = () => {
    if (header) header.classList.toggle('scrolled', window.scrollY > 16);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const menuBtn = $('#menu-btn');
  const navMenu = $('#nav-menu');

  if (header && menuBtn && navMenu) {
    const setMenu = (open) => {
      header.classList.toggle('nav-open', open);
      root.classList.toggle('nav-open', open);
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    const menuIsOpen = () => header.classList.contains('nav-open');

    menuBtn.addEventListener('click', () => setMenu(!menuIsOpen()));

    navMenu.addEventListener('click', (event) => {
      if (event.target.closest('a') && !desktop.matches) setMenu(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuIsOpen()) {
        setMenu(false);
        menuBtn.focus();
      }
    });

    document.addEventListener('pointerdown', (event) => {
      if (!menuIsOpen()) return;
      if (event.target.closest('#nav-menu') || event.target.closest('#menu-btn')) return;
      setMenu(false);
    });

    const onBreakpoint = () => {
      if (desktop.matches) setMenu(false);
    };
    if (typeof desktop.addEventListener === 'function') desktop.addEventListener('change', onBreakpoint);
    else if (typeof desktop.addListener === 'function') desktop.addListener(onBreakpoint);
  }

  const revealEls = $$('[data-reveal]');
  if (revealEls.length) {
    if ('IntersectionObserver' in window && !reduceMotion.matches) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        });
      }, { rootMargin: '0px 0px -7% 0px', threshold: 0.06 });
      revealEls.forEach((el) => io.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add('in'));
    }
  }

  const navLinks = $$('.nav-links a[href^="#"]');
  const spySections = navLinks
    .map((link) => document.getElementById(link.getAttribute('href').slice(1)))
    .filter(Boolean);

  if (navLinks.length && spySections.length) {
    const setActive = (id) => {
      navLinks.forEach((link) => {
        const on = Boolean(id) && link.getAttribute('href') === `#${id}`;
        link.classList.toggle('active', on);
        if (on) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    };

    const updateSpy = () => {
      const line = window.innerHeight * 0.38;
      let current = null;
      spySections.forEach((section) => {
        if (section.getBoundingClientRect().top <= line) current = section;
      });
      setActive(current ? current.id : null);
    };

    let spyQueued = false;
    const requestSpy = () => {
      if (spyQueued) return;
      spyQueued = true;
      window.requestAnimationFrame(() => {
        spyQueued = false;
        updateSpy();
      });
    };

    window.addEventListener('scroll', requestSpy, { passive: true });
    window.addEventListener('resize', requestSpy);
    window.addEventListener('load', requestSpy);
    updateSpy();
  }

  const lb = $('#lightbox');
  const triggers = $$('[data-zoom]');

  if (lb && triggers.length) {
    const lbImg = $('#lb-img', lb);
    const lbCap = $('#lb-cap', lb);
    const lbCount = $('#lb-count', lb);
    const btnClose = $('.lb-close', lb);
    const btnPrev = $('.lb-prev', lb);
    const btnNext = $('.lb-next', lb);
    const pad = (n) => String(n).padStart(2, '0');
    const total = triggers.length;
    let index = 0;
    let lastFocus = null;
    let closeTimer = 0;
    let swapTimer = 0;

    const show = (nextIndex, animate = true) => {
      index = (nextIndex + total) % total;
      const trigger = triggers[index];
      const caption = trigger.getAttribute('data-caption') || '';
      const apply = () => {
        lbImg.src = trigger.getAttribute('data-full') || '';
        lbImg.alt = caption;
        lbCap.textContent = caption;
        lbCount.textContent = `${pad(index + 1)} / ${pad(total)}`;
        lbImg.classList.remove('is-swapping');
      };

      window.clearTimeout(swapTimer);
      if (animate && !reduceMotion.matches) {
        lbImg.classList.add('is-swapping');
        swapTimer = window.setTimeout(apply, 130);
      } else {
        apply();
      }

      [index + 1, index - 1].forEach((i) => {
        const neighbor = triggers[(i + total) % total];
        if (!neighbor) return;
        const preload = new Image();
        preload.src = neighbor.getAttribute('data-full') || '';
      });
    };

    const open = (i, trigger) => {
      lastFocus = trigger || document.activeElement;
      window.clearTimeout(closeTimer);
      show(i, false);
      lb.hidden = false;
      root.classList.add('lb-open');
      void lb.offsetWidth;
      lb.classList.add('open');
      btnClose.focus({ preventScroll: true });
    };

    const close = () => {
      lb.classList.remove('open');
      root.classList.remove('lb-open');
      window.clearTimeout(swapTimer);
      closeTimer = window.setTimeout(() => {
        lb.hidden = true;
        lbImg.removeAttribute('src');
        lbImg.classList.remove('is-swapping');
      }, 280);
      if (lastFocus && typeof lastFocus.focus === 'function') {
        lastFocus.focus({ preventScroll: true });
      }
    };

    triggers.forEach((trigger, i) => {
      trigger.addEventListener('click', () => open(i, trigger));
    });

    btnClose.addEventListener('click', close);
    btnPrev.addEventListener('click', () => show(index - 1));
    btnNext.addEventListener('click', () => show(index + 1));

    lb.addEventListener('click', (event) => {
      if (event.target === lb) close();
    });

    document.addEventListener('keydown', (event) => {
      if (lb.hidden) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        show(index - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        show(index + 1);
      } else if (event.key === 'Tab') {
        const focusables = [btnClose, btnPrev, btnNext];
        const pos = focusables.indexOf(document.activeElement);
        event.preventDefault();
        let next;
        if (event.shiftKey) next = pos <= 0 ? focusables.length - 1 : pos - 1;
        else next = pos === focusables.length - 1 ? 0 : pos + 1;
        focusables[next].focus();
      }
    });
  }

  const copyBtn = $('.copy-btn');
  if (copyBtn) {
    const label = $('.copy-label', copyBtn);
    const codeBlock = $('#get-code');
    let copyTimer = 0;

    const getCommands = () => $$('.c-cmd', codeBlock || document)
      .map((node) => node.textContent.trim())
      .join('\n');

    const legacyCopy = (value) => {
      const area = document.createElement('textarea');
      area.value = value;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (err) {
        ok = false;
      }
      area.remove();
      return ok;
    };

    const flash = (ok) => {
      copyBtn.classList.toggle('copied', ok);
      copyBtn.classList.toggle('failed', !ok);
      label.textContent = ok ? 'Copied' : 'Select & copy';
      copyBtn.setAttribute('aria-label', ok ? 'Build commands copied' : 'Copy failed — select the commands and copy manually');
      window.clearTimeout(copyTimer);
      copyTimer = window.setTimeout(() => {
        copyBtn.classList.remove('copied', 'failed');
        label.textContent = 'Copy';
        copyBtn.setAttribute('aria-label', 'Copy build commands');
      }, 2200);
    };

    copyBtn.addEventListener('click', async () => {
      const value = getCommands();
      let ok = false;
      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(value);
          ok = true;
        } catch (err) {
          ok = false;
        }
      }
      if (!ok) ok = legacyCopy(value);
      flash(ok);
    });
  }

  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
