document.addEventListener("DOMContentLoaded", () => {
  // === CONFIGURACIÓN: pega aquí la URL de tu Google Apps Script desplegado ===
  const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxZN4GNd8zxgxT4hG5JiMYyTbKMzcj6V9kq2QrpW5eyjgVsxZEbJjAIeQSDt8wCnos/exec";

  // =========================================================
  // 1. SOBRE DESPLEGABLE
  // =========================================================
  const stage = document.getElementById("envelope-stage");
  const env = document.getElementById("env");
  const openSeal = document.getElementById("open-seal");
  const stageHint = document.getElementById("stage-hint");
  const page = document.getElementById("page");
  const heroVideo = document.getElementById("hero-video");

  if (openSeal && stage && env && page) {
    openSeal.addEventListener("click", () => {
      env.classList.add("is-open");
      if (stageHint) stageHint.style.opacity = "0";

      // Desbloquear reproducción del vídeo en móviles tras interacción
      if (heroVideo) {
        heroVideo.play().catch(() => {});
      }

      setTimeout(() => {
        page.hidden = false;
        stage.classList.add("is-leaving");
        document.body.classList.remove("is-locked");
        window.scrollTo(0, 0);
        initScrollReveal();
      }, 1250);

      setTimeout(() => {
        stage.remove();
      }, 2150);
    });
  } else {
    initScrollReveal();
  }

  // =========================================================
  // 2. ANIMACIÓN SUAVE AL HACER SCROLL
  // =========================================================
  function initScrollReveal() {
    const items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );

    items.forEach((el) => observer.observe(el));
  }

  // =========================================================
  // 3. CUENTAS ATRÁS (HORA DE CANARIAS EN VERANO: UTC+1)
  // =========================================================
  const weddingTarget = new Date("2027-08-06T16:30:00+01:00").getTime();
  const rsvpTarget = new Date("2027-07-01T23:59:59+01:00").getTime();

  function renderCountdown(targetMs, ids, onFinish) {
    const distance = targetMs - Date.now();
    if (distance <= 0) {
      Object.values(ids).forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.textContent = "00";
      });
      if (onFinish) onFinish();
      return;
    }

    const days = Math.floor(distance / (1000 * 60 * 60 * 24));
    const hours = Math.floor((distance / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((distance / (1000 * 60)) % 60);
    const secs = Math.floor((distance / 1000) % 60);

    const pad = (n) => String(n).padStart(2, "0");
    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };

    set(ids.d, String(days));
    set(ids.h, pad(hours));
    set(ids.m, pad(mins));
    set(ids.s, pad(secs));
  }

  function tickCountdowns() {
    renderCountdown(weddingTarget, { d: "w-days", h: "w-hours", m: "w-mins", s: "w-secs" });
    renderCountdown(
      rsvpTarget,
      { d: "r-days", h: "r-hours", m: "r-mins", s: "r-secs" },
      () => {
        const box = document.getElementById("rsvp-deadline");
        if (box) {
          box.innerHTML = "<p class='deadline-label'>El plazo de confirmación ha finalizado. Si necesitan avisarnos de algo, escríbanos directamente.</p>";
        }
      }
    );
  }

  tickCountdowns();
  setInterval(tickCountdowns, 1000);

  // =========================================================
  // 4. BIZUM DESPLEGABLE Y BOTÓN COPIAR
  // =========================================================
  const toggleGiftBtn = document.getElementById("toggle-gift");
  const giftPanel = document.getElementById("gift-panel");
  const copyBizumBtn = document.getElementById("copy-bizum");
  const bizumNumber = document.getElementById("bizum-number");

  if (toggleGiftBtn && giftPanel) {
    toggleGiftBtn.addEventListener("click", () => {
      const isHidden = giftPanel.hidden;
      giftPanel.hidden = !isHidden;
      toggleGiftBtn.setAttribute("aria-expanded", String(isHidden));
      toggleGiftBtn.textContent = isHidden ? "Ocultar datos" : "Ver datos de Bizum";
    });
  }

  if (copyBizumBtn && bizumNumber) {
    copyBizumBtn.addEventListener("click", async () => {
      const rawNumber = bizumNumber.textContent.replace(/\s+/g, "");
      try {
        await navigator.clipboard.writeText(rawNumber);
        copyBizumBtn.textContent = "¡Copiado!";
        setTimeout(() => {
          copyBizumBtn.textContent = "Copiar número";
        }, 2000);
      } catch {
        copyBizumBtn.textContent = rawNumber;
      }
    });
  }

  // =========================================================
  // 5. FORMULARIO RSVP CON BUSCADOR DE INVITADOS
  // =========================================================
  const allGuests = Array.isArray(window.INVITADOS_BODA) ? window.INVITADOS_BODA : [];
  const selectedGuests = new Map(); // nombre -> "Sí" | "No"

  const searchInput = document.getElementById("guest-search");
  const optionsList = document.getElementById("guest-options");
  const chipsList = document.getElementById("guest-chips");
  const emptyState = document.getElementById("guest-empty");
  const form = document.getElementById("rsvp-form");
  const errorBox = document.getElementById("form-error");
  const submitBtn = document.getElementById("submit-btn");
  const thanksBox = document.getElementById("rsvp-thanks");
  const thanksText = document.getElementById("thanks-text");
  const sendAgainBtn = document.getElementById("send-again");

  const normalize = (str) =>
    str
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();

  function renderDropdown(query) {
    if (!optionsList || !searchInput) return;
    const clean = normalize(query);

    if (!clean) {
      optionsList.hidden = true;
      searchInput.setAttribute("aria-expanded", "false");
      return;
    }

    const matches = allGuests
      .filter((name) => !selectedGuests.has(name) && normalize(name).includes(clean))
      .slice(0, 8);

    optionsList.innerHTML = "";

    if (matches.length === 0) {
      const li = document.createElement("li");
      li.className = "is-empty";
      li.textContent = "No encontramos ese nombre en la lista";
      optionsList.appendChild(li);
    } else {
      matches.forEach((name) => {
        const li = document.createElement("li");
        li.setAttribute("role", "option");
        li.textContent = name;
        li.addEventListener("mousedown", (e) => {
          e.preventDefault();
          addGuest(name);
        });
        optionsList.appendChild(li);
      });
    }

    optionsList.hidden = false;
    searchInput.setAttribute("aria-expanded", "true");
  }

  function addGuest(name) {
    if (selectedGuests.has(name)) return;
    selectedGuests.set(name, "Sí");
    searchInput.value = "";
    optionsList.hidden = true;
    searchInput.setAttribute("aria-expanded", "false");
    hideError();
    renderChips();
  }

  function renderChips() {
    if (!chipsList || !emptyState) return;
    chipsList.innerHTML = "";
    emptyState.hidden = selectedGuests.size > 0;

    selectedGuests.forEach((status, name) => {
      const li = document.createElement("li");
      li.className = "guest-chip";

      const label = document.createElement("span");
      label.className = "guest-chip-name";
      label.textContent = name;

      const actions = document.createElement("div");
      actions.className = "guest-chip-actions";

      const toggle = document.createElement("div");
      toggle.className = "status-toggle";

      const yesBtn = document.createElement("button");
      yesBtn.type = "button";
      yesBtn.className = `status-btn ${status === "Sí" ? "is-selected" : ""}`;
      yesBtn.dataset.val = "Sí";
      yesBtn.textContent = "Sí, asiste";
      yesBtn.addEventListener("click", () => {
        selectedGuests.set(name, "Sí");
        renderChips();
      });

      const noBtn = document.createElement("button");
      noBtn.type = "button";
      noBtn.className = `status-btn ${status === "No" ? "is-selected" : ""}`;
      noBtn.dataset.val = "No";
      noBtn.textContent = "No podrá ir";
      noBtn.addEventListener("click", () => {
        selectedGuests.set(name, "No");
        renderChips();
      });

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "chip-remove";
      removeBtn.setAttribute("aria-label", `Quitar a ${name}`);
      removeBtn.innerHTML = "&times;";
      removeBtn.addEventListener("click", () => {
        selectedGuests.delete(name);
        renderChips();
      });

      toggle.append(yesBtn, noBtn);
      actions.append(toggle, removeBtn);
      li.append(label, actions);
      chipsList.appendChild(li);
    });
  }

  function showError(msg) {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.hidden = false;
  }

  function hideError() {
    if (!errorBox) return;
    errorBox.hidden = true;
    errorBox.textContent = "";
  }

  if (searchInput) {
    searchInput.addEventListener("input", (e) => renderDropdown(e.target.value));
    searchInput.addEventListener("focus", (e) => {
      if (e.target.value.trim()) renderDropdown(e.target.value);
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#combo")) {
        optionsList.hidden = true;
        searchInput.setAttribute("aria-expanded", "false");
      }
    });
  }

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      hideError();

      if (selectedGuests.size === 0) {
        showError("Por favor, busquen y añadan al menos a un invitado antes de enviar.");
        searchInput.focus();
        return;
      }

      if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL.includes("PEGA_AQUI")) {
        showError("Falta configurar la URL del Google Apps Script en js/main.js.");
        return;
      }

      const invitadosArray = Array.from(selectedGuests.entries()).map(([nombre, asistencia]) => ({
        nombre,
        asistencia
      }));

      const payload = {
        invitados: invitadosArray,
        alojamiento: document.getElementById("hotel-stay").value,
        alergias: document.getElementById("alergias").value.trim(),
        mensaje: document.getElementById("mensaje").value.trim()
      };

      submitBtn.disabled = true;
      submitBtn.textContent = "Enviando...";

      try {
        const res = await fetch(APPS_SCRIPT_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (!res.ok || data.status !== "ok") {
          throw new Error(data.message || "Error al guardar la confirmación.");
        }

        const attendingCount = invitadosArray.filter((g) => g.asistencia === "Sí").length;
        thanksText.textContent =
          attendingCount > 0
            ? `Hemos registrado la respuesta de ${invitadosArray.length} ${invitadosArray.length === 1 ? "persona" : "personas"}. ¡Qué ilusión poder celebrar este día con ustedes!`
            : "Hemos registrado su respuesta. Sentimos mucho que no puedan acompañarnos, pero les agradecemos de corazón que nos hayan avisado.";

        form.hidden = true;
        thanksBox.hidden = false;
        thanksBox.focus();
      } catch (err) {
        showError("No se pudo enviar la confirmación en este momento. Por favor, inténtenlo de nuevo en unos segundos.");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Enviar confirmación";
      }
    });
  }

  if (sendAgainBtn) {
    sendAgainBtn.addEventListener("click", () => {
      selectedGuests.clear();
      renderChips();
      form.reset();
      thanksBox.hidden = true;
      form.hidden = false;
      searchInput.focus();
    });
  }
});