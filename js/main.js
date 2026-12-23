/* Corporación Adonai Vida y Dignidad — site behaviour.
 * Vanilla JS + GSAP/ScrollTrigger.
 *
 * Motion contract:
 *   · Menu      — hamburger→X morph + panel drop + link stagger (GSAP timeline)
 *   · Scroll    — reveal-up, media scale-in, stat count-up, read-progress bar,
 *                 full-bleed hero parallax + fade-out (Somos)
 *   · Fallbacks — everything degrades to plain visible content if GSAP is
 *                 unavailable, and collapses to instant state under
 *                 prefers-reduced-motion. Never hide content in CSS.
 */
(() => {
  "use strict";

  const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reduceMotion = motionQuery.matches;

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  const hasGSAP = typeof gsap !== "undefined";
  const canAnimate = hasGSAP && !reduceMotion;

  if (hasGSAP && ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  const DESKTOP = window.matchMedia("(min-width: 60.0625rem)");

  /* ======================================================================
   * 1 · Navigation — scroll state, hamburger→X, animated dropdown panel
   * ==================================================================== */
  const nav = document.querySelector(".nav");

  if (nav) {
    const toggle = nav.querySelector(".nav__sheet-toggle");
    const panel = nav.querySelector(".nav__panel");
    const scrim = nav.querySelector("[data-menu-scrim]");
    const panelInner = nav.querySelector(".nav__panel-inner");
    const panelItems = panel ? panel.querySelectorAll(".nav__link, .nav__panel-cta") : [];

    if (canAnimate) nav.classList.add("is-gsap");

    /* --- floating pill: full at load, shrinks once the page scrolls --- */
    // Hysteresis (32px down / 8px back up) keeps it from flickering at the edge.
    // Frozen while the menu is open, since the page is scroll-locked then.
    let ticking = false;
    let small = false;
    const syncScrolled = () => {
      const y = window.scrollY;
      if (nav.dataset.menu !== "open") {
        if (!small && y > 32) small = true;
        else if (small && y < 8) small = false;
        nav.classList.toggle("is-small", small);
      }
      ticking = false;
    };
    syncScrolled();
    window.addEventListener("scroll", () => {
      if (!ticking) { ticking = true; requestAnimationFrame(syncScrolled); }
    }, { passive: true });

    /* --- open / close -------------------------------------------------- */
    let isOpen = false;
    let tl = null;
    let scrollLockY = 0;

    const lockScroll = () => {
      scrollLockY = window.scrollY;
      document.body.style.position = "fixed";
      document.body.style.top = `-${scrollLockY}px`;
      document.body.style.width = "100%";
    };
    const unlockScroll = () => {
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.width = "";
      window.scrollTo(0, scrollLockY);
    };

    const buildTimeline = () => {
      // Panel drops from 0 height so the bar appears to "push" it open.
      const t = gsap.timeline({
        paused: true,
        defaults: { ease: "power3.out" },
        onStart: () => { panel.hidden = false; scrim.hidden = false; },
        onReverseComplete: () => { panel.hidden = true; scrim.hidden = true; },
      });

      t.fromTo(panel,
        { height: 0, opacity: 0 },
        { height: () => panelInner.offsetHeight, opacity: 1, duration: 0.42 }, 0);

      t.fromTo(scrim, { opacity: 0 }, { opacity: 1, duration: 0.3 }, 0);

      t.fromTo(panelItems,
        { opacity: 0, y: -10 },
        { opacity: 1, y: 0, duration: 0.34, stagger: 0.055 }, 0.1);

      // Let height go back to auto once open, so rotation/resize can't clip it.
      t.set(panel, { height: "auto" });
      return t;
    };

    const setOpenState = (open) => {
      isOpen = open;
      nav.dataset.menu = open ? "open" : "closed";
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
      open ? lockScroll() : unlockScroll();
    };

    const openMenu = () => {
      if (isOpen) return;
      setOpenState(true);
      if (canAnimate) {
        if (!tl) tl = buildTimeline();
        tl.invalidate().play(0);
      } else {
        panel.hidden = false;
        scrim.hidden = false;
      }
    };

    const closeMenu = ({ instant = false } = {}) => {
      if (!isOpen) return;
      setOpenState(false);
      if (canAnimate && tl) {
        if (instant) {
          tl.pause(0);
          panel.hidden = true;
          scrim.hidden = true;
        } else {
          // Exit at ~75% of the entrance, per the motion scale.
          tl.timeScale(1.35).reverse();
        }
      } else {
        panel.hidden = true;
        scrim.hidden = true;
      }
    };

    if (toggle && panel && scrim) {
      toggle.addEventListener("click", () => (isOpen ? closeMenu() : openMenu()));
      scrim.addEventListener("click", () => closeMenu());
      panel.querySelectorAll("a").forEach((a) =>
        a.addEventListener("click", () => closeMenu({ instant: true })));

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && isOpen) { closeMenu(); toggle.focus(); }
      });

      // Keep focus inside the open panel.
      document.addEventListener("focusin", (e) => {
        if (isOpen && !nav.contains(e.target)) {
          panel.querySelector("a")?.focus();
        }
      });

      // Crossing into desktop must not strand a locked body or hidden panel.
      const handleBreakpoint = (e) => {
        if (e.matches && isOpen) closeMenu({ instant: true });
      };
      DESKTOP.addEventListener("change", handleBreakpoint);

      window.addEventListener("resize", () => {
        if (isOpen && canAnimate && tl) {
          gsap.set(panel, { height: "auto" });
        }
      });
    }
  }

  /* ======================================================================
   * 2 · Scroll animations
   * ==================================================================== */
  const REVEAL_SELECTOR = [
    ".section-head",
    ".reveal",
    ".mv-block",
    ".values-list .value-item",
    ".partner",
    ".gallery__item",
    ".contact-row",
    ".wompi-card",
    ".closer > *",
    ".reel > div > *",
  ].join(",");

  if (canAnimate && ScrollTrigger) {
    /* --- 2a · hero entrance (one orchestrated moment) ------------------ */
    const heroEls = document.querySelectorAll("[data-hero-reveal]");
    if (heroEls.length) {
      gsap.from(heroEls, {
        opacity: 0,
        y: 18,
        duration: 0.7,
        ease: "power3.out",
        stagger: 0.1,
        delay: 0.05,
      });
    }

    /* --- 2a' · full-bleed hero parallax (Somos) ------------------------ */
    // The photo drifts down slower than the page and dissolves away as the
    // next section arrives. Scrubbed to scroll, so it is gated with the rest
    // of `canAnimate` — reduced-motion users get the static hero.
    const parallaxHero = document.querySelector("[data-hero-parallax]");
    if (parallaxHero) {
      const media = parallaxHero.querySelector("[data-hero-media]");
      const layer = parallaxHero.querySelector("[data-hero-layer]");
      const photo = media && media.querySelector("img");

      // The hero starts at the top of the page, so scrubbing starts at scroll 0.
      const scrubOver = (distance) => ({
        trigger: parallaxHero,
        start: "top top",
        end: () => `+=${distance()}`,
        scrub: 0.4,
      });

      // Photo is the LCP — settle it in by scale only, never hide it.
      if (photo) gsap.from(photo, { scale: 1.06, duration: 1.6, ease: "power2.out" });

      const mm = gsap.matchMedia();

      // Desktop: photo fades into the paper; copy lifts away and clears first
      // so light text never sits on a half-faded background.
      mm.add(DESKTOP.media, () => {
        gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: scrubOver(() => parallaxHero.offsetHeight) })
          .to(media, { yPercent: 28, opacity: 0, duration: 1 }, 0)
          .to(layer, { yPercent: -18, opacity: 0, duration: 0.45 }, 0);
      });

      // Stacked: only the photo drifts and fades into the dark band below it;
      // the copy stays put so it can still be read.
      mm.add("(max-width: 60rem)", () => {
        gsap.to(media, { yPercent: 22, opacity: 0, ease: "none", scrollTrigger: scrubOver(() => media.offsetHeight) });
      });
    }

    /* --- 2b · reveal-up for everything below the fold ------------------ */
    // Grouped containers stagger together; loose elements reveal on their own.
    document.querySelectorAll("[data-reveal-group]").forEach((group) => {
      const items = group.querySelectorAll(".reveal");
      if (!items.length) return;
      gsap.from(items, {
        opacity: 0,
        y: 20,
        duration: 0.6,
        ease: "power3.out",
        stagger: 0.08,
        scrollTrigger: { trigger: group, start: "top 85%", once: true },
      });
    });

    const loose = Array.from(document.querySelectorAll(REVEAL_SELECTOR)).filter(
      (el) => !el.closest("[data-reveal-group]") && !el.closest(".hero")
    );
    loose.forEach((el) => {
      gsap.from(el, {
        opacity: 0,
        y: 18,
        duration: 0.55,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 88%", once: true },
      });
    });

    /* --- 2c · media scale-in (calm; no parallax scrubbing) ------------- */
    document
      .querySelectorAll(".step__media, .service__media, .stat__media, .form-photo, .product-card__media")
      .forEach((fig) => {
        fig.classList.add("reveal-media");
        const media = fig.querySelector("img, video");
        if (!media) return;
        gsap.from(media, {
          scale: 1.08,
          duration: 1.1,
          ease: "power2.out",
          scrollTrigger: { trigger: fig, start: "top 90%", once: true },
        });
      });

    /* --- 2d · step-sequence numbers ------------------------------------ */
    document.querySelectorAll(".step__stage").forEach((stage) => {
      gsap.from(stage, {
        opacity: 0,
        x: -14,
        duration: 0.5,
        ease: "power3.out",
        scrollTrigger: { trigger: stage, start: "top 90%", once: true },
      });
    });

    /* --- 2e · read-progress hairline ----------------------------------- */
    const progress = document.querySelector("[data-progress]");
    if (progress) {
      gsap.to(progress, {
        scaleX: 1,
        ease: "none",
        scrollTrigger: {
          trigger: document.documentElement,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.25,
        },
      });
    }

    // Images settle after load; stale trigger positions cause early/late fires.
    window.addEventListener("load", () => ScrollTrigger.refresh());
  }

  /* ======================================================================
   * 3 · Stat count-up
   * ==================================================================== */
  document.querySelectorAll("[data-count-to]").forEach((el) => {
    const raw = el.dataset.countTo;                       // e.g. "2.425" (es-CO)
    const target = parseFloat(raw.replace(/\./g, "").replace(",", "."));

    if (!canAnimate || !ScrollTrigger || Number.isNaN(target)) {
      el.textContent = raw;
      return;
    }

    const counter = { val: 0 };
    el.textContent = "0";
    ScrollTrigger.create({
      trigger: el,
      start: "top 90%",
      once: true,
      onEnter: () => {
        gsap.to(counter, {
          val: target,
          duration: 1.5,
          ease: "power2.out",
          onUpdate: () => {
            el.textContent = Math.round(counter.val).toLocaleString("es-CO");
          },
          onComplete: () => { el.textContent = raw; },
        });
      },
    });
  });

  /* ======================================================================
   * 4 · Reel video — click to play
   * ==================================================================== */
  document.querySelectorAll("[data-reel]").forEach((wrap) => {
    const video = wrap.querySelector("video");
    const btn = wrap.querySelector(".reel__play-btn");
    if (!video || !btn) return;
    btn.addEventListener("click", () => {
      video.play();
      wrap.dataset.playing = "true";
    });
    video.addEventListener("pause", () => { wrap.dataset.playing = "false"; });
    video.addEventListener("ended", () => { wrap.dataset.playing = "false"; });
  });

  /* ======================================================================
   * 5 · Contact form — no backend; hands off to the visitor's mail client
   * ==================================================================== */
  const form = document.querySelector("[data-contact-form]");
  if (form) {
    const status = form.querySelector(".form-status");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = form.nombre.value.trim();
      const email = form.correo.value.trim();
      const message = form.mensaje.value.trim();
      if (!name || !email || !message) {
        if (status) {
          status.textContent = "Completa nombre, correo y mensaje antes de enviar.";
          status.dataset.state = "error";
        }
        return;
      }
      const subject = encodeURIComponent(`Contacto desde la web — ${name}`);
      const body = encodeURIComponent(`Nombre: ${name}\nCorreo: ${email}\n\n${message}`);
      window.location.href = `mailto:info@corporacionad.org?subject=${subject}&body=${body}`;
      if (status) {
        status.textContent = "Abriendo tu cliente de correo para enviar el mensaje…";
        status.dataset.state = "success";
      }
    });
  }

  /* ======================================================================
   * 6 · Gallery lightbox — the photo grows out of its thumbnail (ease-in),
   *     prev/next, keyboard. Without JS the thumbnails stay plain links.
   * ==================================================================== */
  const gallery = document.querySelector(".gallery");
  const lightbox = document.querySelector("[data-lightbox]");
  if (gallery && lightbox) {
    const manifestSrc = gallery.dataset.galleryManifest;
    const stage = lightbox.querySelector("[data-lb-stage]");
    const lbImg = lightbox.querySelector("[data-lb-img]");
    const lbCount = lightbox.querySelector("[data-lb-count]");
    const btnClose = lightbox.querySelector("[data-lb-close]");
    const btnPrev = lightbox.querySelector("[data-lb-prev]");
    const btnNext = lightbox.querySelector("[data-lb-next]");
    const controls = [btnClose, btnPrev, btnNext];

    const easeIn = getComputedStyle(document.documentElement).getPropertyValue("--ease-in").trim();
    const DUR = 420;

    let current = 0;
    let lastTrigger = null;
    let items = [];

    const thumbOf = (i) => items[i] && items[i].querySelector("img");

    const setPhoto = (i) => {
      current = (i + items.length) % items.length;
      const thumb = thumbOf(current);
      lbImg.src = items[current].getAttribute("href");
      lbImg.alt = thumb ? thumb.alt : "";
      lbCount.textContent = `${current + 1} / ${items.length}`;
    };

    // Morph the full-size photo to/from its thumbnail rectangle (FLIP).
    // Uses the uniform scale that keeps the photo inside the thumb so it never
    // stretches; ease-in per the motion scale.
    const morph = (rect, reverse) => {
      const f = lbImg.getBoundingClientRect();
      const dx = (rect.left + rect.width / 2) - (f.left + f.width / 2);
      const dy = (rect.top + rect.height / 2) - (f.top + f.height / 2);
      const s = Math.min(rect.width / f.width, rect.height / f.height);
      const from = `translate(${dx}px, ${dy}px) scale(${s})`;
      const frames = [{ transform: from }, { transform: "none" }];
      return lbImg.animate(reverse ? frames.reverse() : frames, { duration: DUR, easing: easeIn });
    };

    const isVisibleRect = (r) => r.width > 0 && r.height > 0 &&
      r.bottom > 0 && r.top < window.innerHeight;

    const open = async (i, trigger) => {
      lastTrigger = trigger;
      setPhoto(i);
      lightbox.hidden = false;
      document.body.style.overflow = "hidden";
      if (!lbImg.complete) await new Promise((r) => lbImg.addEventListener("load", r, { once: true }));
      btnClose.focus({ preventScroll: true });
      if (reduceMotion) return;

      lightbox.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: "ease-out" });
      const rect = thumbOf(current).getBoundingClientRect();
      if (isVisibleRect(rect)) {
        morph(rect, false);
      } else {
        lbImg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DUR, easing: easeIn });
      }
    };

    const close = () => {
      if (lightbox.hidden) return;
      const done = () => {
        lightbox.hidden = true;
        document.body.style.overflow = "";
        if (lastTrigger) lastTrigger.focus({ preventScroll: true });
      };
      if (reduceMotion) return done();
      const rect = lastTrigger && thumbOf(current).getBoundingClientRect();
      const anim = rect && isVisibleRect(rect)
        ? morph(rect, true)
        : lightbox.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: "ease-in" });
      anim.onfinish = done;
    };

    // Switching photos: fade the new one in with the same ease.
    const step = (dir) => {
      setPhoto(current + dir);
      if (reduceMotion) return;
      const wait = lbImg.complete ? Promise.resolve() :
        new Promise((r) => lbImg.addEventListener("load", r, { once: true }));
      wait.then(() => lbImg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: easeIn }));
    };

    const installListeners = () => {
      gallery.addEventListener("click", (e) => {
        const item = e.target.closest(".gallery__item");
        if (!item || !gallery.contains(item)) return;
        e.preventDefault();
        open(items.indexOf(item), item);
      });

      btnClose.addEventListener("click", () => close());
      btnPrev.addEventListener("click", () => step(-1));
      btnNext.addEventListener("click", () => step(1));
      // Click on the dark backdrop (not the photo or controls) closes.
      stage.addEventListener("click", (e) => { if (e.target === stage) close(); });

      document.addEventListener("keydown", (e) => {
        if (lightbox.hidden) return;
        if (e.key === "Escape") close();
        else if (e.key === "ArrowLeft") step(-1);
        else if (e.key === "ArrowRight") step(1);
        else if (e.key === "Tab") {
          // Keep focus inside the dialog.
          const idx = controls.indexOf(document.activeElement);
          e.preventDefault();
          const next = e.shiftKey
            ? controls[(idx - 1 + controls.length) % controls.length]
            : controls[(idx + 1) % controls.length];
          next.focus();
        }
      });
    };

    const loadItems = () => {
      if (!manifestSrc) {
        items = Array.from(gallery.querySelectorAll(".gallery__item"));
        installListeners();
        return;
      }
      fetch(manifestSrc)
        .then((r) => r.json())
        .then((manifest) => {
          gallery.innerHTML = manifest.images.map((img) => {
            const cls = img.class || "gallery__item";
            return `<a class="${cls}" href="${img.href}"><img src="${img.src}" alt="${img.alt}" loading="lazy" width="${img.width}" height="${img.height}"></a>`;
          }).join("");
          items = Array.from(gallery.querySelectorAll(".gallery__item"));
          installListeners();
        })
        .catch((e) => {
          console.error("Gallery manifest load failed:", e);
          items = Array.from(gallery.querySelectorAll(".gallery__item"));
          installListeners();
        });
    };

    loadItems();
  }

  /* ======================================================================
   * 6b · Video lightbox — a product cover opens its video full-screen. The
   *      frame grows out of the cover on ease-in and plays with sound, since
   *      the click is the user gesture. Escape, the × and the backdrop close it.
   * ==================================================================== */
  const videoLightbox = document.querySelector("[data-lightbox-video]");
  const videoTriggers = document.querySelectorAll("[data-video-open]");
  if (videoLightbox && videoTriggers.length) {
    const lbvStage = videoLightbox.querySelector("[data-lbv-stage]");
    const lbvVideo = videoLightbox.querySelector("[data-lbv-video]");
    const lbvClose = videoLightbox.querySelector("[data-lbv-close]");
    const easeInCurve = getComputedStyle(document.documentElement).getPropertyValue("--ease-in").trim();
    const DUR_V = 420;
    let lbvTrigger = null;

    // Same FLIP as the photo lightbox: the video is morphed to and from the cover's box.
    const morphVideo = (rect, reverse) => {
      const f = lbvVideo.getBoundingClientRect();
      const dx = (rect.left + rect.width / 2) - (f.left + f.width / 2);
      const dy = (rect.top + rect.height / 2) - (f.top + f.height / 2);
      const s = Math.min(rect.width / f.width, rect.height / f.height);
      const frames = [{ transform: `translate(${dx}px, ${dy}px) scale(${s})` }, { transform: "none" }];
      return lbvVideo.animate(reverse ? frames.reverse() : frames, { duration: DUR_V, easing: easeInCurve });
    };

    const openVideo = (trigger) => {
      lbvTrigger = trigger;
      videoLightbox.hidden = false;
      document.body.style.overflow = "hidden";
      lbvClose.focus({ preventScroll: true });
      // Play straight from the click so browsers allow sound.
      lbvVideo.play().catch(() => {});
      if (reduceMotion) return;
      videoLightbox.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: "ease-out" });
      morphVideo(trigger.getBoundingClientRect(), false);
    };

    const closeVideo = () => {
      if (videoLightbox.hidden) return;
      lbvVideo.pause();
      const done = () => {
        videoLightbox.hidden = true;
        document.body.style.overflow = "";
        if (lbvTrigger) lbvTrigger.focus({ preventScroll: true });
      };
      if (reduceMotion) return done();
      const rect = lbvTrigger && lbvTrigger.getBoundingClientRect();
      const visible = rect && rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight;
      const anim = visible
        ? morphVideo(rect, true)
        : videoLightbox.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: "ease-in" });
      anim.onfinish = done;
    };

    videoTriggers.forEach((t) => t.addEventListener("click", () => openVideo(t)));
    lbvClose.addEventListener("click", () => closeVideo());
    lbvStage.addEventListener("click", (e) => { if (e.target === lbvStage) closeVideo(); });

    document.addEventListener("keydown", (e) => {
      if (videoLightbox.hidden) return;
      if (e.key === "Escape") closeVideo();
      else if (e.key === "Tab") {
        // Keep Tab inside the dialog: the video's own controls and the close button.
        e.preventDefault();
        (document.activeElement === lbvClose ? lbvVideo : lbvClose).focus();
      }
    });
  }

  /* ======================================================================
   * 7 · Footer year
   * ==================================================================== */
  document.querySelectorAll("[data-year]").forEach((el) => {
    el.textContent = new Date().getFullYear();
  });
})();
