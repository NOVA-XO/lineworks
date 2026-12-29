(() => {
  "use strict";

  const root = document.documentElement;

  // Сайт зөвхөн бараан сэдэвтэй (2026-12-29). Кэшэд үлдсэн хуучин хуудсанд ч мөн адил.
  root.dataset.theme = "dark";
  document.getElementById("theme")?.remove();

  document.querySelectorAll(".table-scroll").forEach((region, index) => {
    region.tabIndex = 0;
    region.setAttribute("role", "region");

    if (!region.hasAttribute("aria-label") && !region.hasAttribute("aria-labelledby")) {
      const heading = region.closest("section")?.querySelector("h2, h3, h4");
      const name = heading?.textContent.trim() || `Хүснэгт ${index + 1}`;
      region.setAttribute("aria-label", `${name} — хэвтээ гүйлгэх`);
    }
  });

  const menu = document.getElementById("menu");
  const nav = document.getElementById("nav");

  if (!menu || !nav) return;

  const mobile = window.matchMedia("(max-width: 900px)");

  const setMenu = (open, restoreFocus = false) => {
    const expanded = mobile.matches && open;
    nav.classList.toggle("open", expanded);
    menu.setAttribute("aria-expanded", String(expanded));

    if (restoreFocus && mobile.matches) {
      menu.focus({ preventScroll: true });
    }
  };

  menu.setAttribute("aria-controls", nav.id);

  menu.addEventListener("click", () => {
    const open = menu.getAttribute("aria-expanded") !== "true";
    setMenu(open);

    if (open && mobile.matches) {
      nav.querySelector("a[href]")?.focus({ preventScroll: true });
    }
  });

  nav.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a")) {
      setMenu(false, true);
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("open")) {
      event.preventDefault();
      setMenu(false, true);
    }
  });

  document.addEventListener("click", (event) => {
    if (
      nav.classList.contains("open") &&
      event.target instanceof Node &&
      !nav.contains(event.target) &&
      !menu.contains(event.target)
    ) {
      setMenu(false, nav.contains(document.activeElement));
    }
  });

  document.addEventListener("focusin", (event) => {
    if (
      nav.classList.contains("open") &&
      event.target instanceof Node &&
      !nav.contains(event.target) &&
      !menu.contains(event.target)
    ) {
      setMenu(false);
    }
  });

  const handleBreakpoint = () => {
    const focusWasInNav = nav.contains(document.activeElement);
    setMenu(false, mobile.matches && focusWasInNav);
  };

  if (mobile.addEventListener) {
    mobile.addEventListener("change", handleBreakpoint);
  } else {
    mobile.addListener(handleBreakpoint);
  }

  setMenu(false);
  root.classList.add("nav-ready");
})();
