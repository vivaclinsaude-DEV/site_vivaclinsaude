if (document.querySelector("#gallery-photo")) {
  const gallery = [
    ["consultorio_faxada_01.webp", "Fachada da VivaClin Saúde"],
    ["consultorio-sala-mesa-escura.webp", "Consultório com mesa escura e maca", "portrait"],
    ["consultorio-sala-mesa-clara.webp", "Consultório com mesa clara e maca", "portrait"],
    ["consultorio-recepcao-com-rampa.webp", "Recepção com acesso por rampa", "portrait"],
    ["consultorio-recepcao-principal.webp", "Recepção principal da VivaClin Saúde", "portrait"],
    ["consultorio_interno_02.webp", "Sala de espera da VivaClin Saúde"],
    ["consultorio_interno_03.webp", "Sala de atendimento da VivaClin Saúde"],
    ["consultorio_interno_04.webp", "Sala de consulta da VivaClin Saúde"],
    ["consultorio-recepcao.webp", "Recepção da VivaClin Saúde", "portrait"],
    ["consultorio-sala-1.webp", "Sala de atendimento com maca", "portrait"],
    ["consultorio-sala-2.webp", "Consultório com mesa e cadeiras", "portrait"],
    ["consultorio-sala-3.webp", "Sala de atendimento com bancada e pia", "portrait"],
  ];
  let current = 0;
  const container = document.querySelector("#fotos-consultorio");
  const photo = document.querySelector("#gallery-photo");
  const caption = document.querySelector("#gallery-caption");
  const expand = container.querySelector(".gallery-expand");
  const strip = container.querySelector(".gallery-thumbnails");
  const dialog = container.querySelector(".gallery-lightbox");
  const largePhoto = dialog.querySelector(".gallery-large-photo");
  const largeCaption = dialog.querySelector(".gallery-lightbox-caption");
  const previous = document.querySelector("#previous");
  const next = document.querySelector("#next");
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let incomingAnimation;
  let outgoingPhoto;

  function animateStack(direction) {
    incomingAnimation?.cancel();
    outgoingPhoto?.remove();
    const discarded = photo.cloneNode();
    discarded.removeAttribute("id");
    discarded.alt = "";
    discarded.setAttribute("aria-hidden", "true");
    discarded.classList.add("gallery-discard");
    expand.prepend(discarded);
    outgoingPhoto = discarded;
    const sign = direction < 0 ? -1 : 1;
    const options = { duration: 380, easing: "ease-in-out" };
    discarded.animate([
      { transform: "none", opacity: 1 },
      { transform: `translate(${-sign * 34}%, 4%) rotate(${-sign * 7}deg)`, opacity: .72, offset: .55 },
      { transform: `translate(${-sign * 13}%, 9%) scale(.87)`, opacity: 0 },
    ], options).addEventListener("finish", () => discarded.remove(), { once: true });
    incomingAnimation = photo.animate([
      { transform: `translateX(${sign * 16}%) scale(.93)`, opacity: .6 },
      { transform: "none", opacity: 1 },
    ], options);
  }

  function showPhoto(index) {
    if (index !== current && !dialog.open && !prefersReducedMotion.matches && typeof photo.animate === "function") {
      animateStack(index - current);
    }
    current = (index + gallery.length) % gallery.length;
    const [file, description, layout] = gallery[current];
    photo.classList.toggle("gallery-uncropped", layout === "portrait");
    photo.src = `images/${file}`;
    photo.alt = description;
    expand.href = photo.src;
    previous.querySelector("img").src = `images/${gallery[(current + gallery.length - 1) % gallery.length][0]}`;
    next.querySelector("img").src = `images/${gallery[(current + 1) % gallery.length][0]}`;
    caption.textContent = `${current + 1} de ${gallery.length} · ${description}`;
    thumbnails.forEach((thumb, i) => thumb.setAttribute("aria-pressed", String(i === current)));
    const selected = thumbnails[current];
    const item = selected.getBoundingClientRect();
    const viewport = strip.getBoundingClientRect();
    if (item.left < viewport.left) strip.scrollLeft += item.left - viewport.left;
    if (item.right > viewport.right) strip.scrollLeft += item.right - viewport.right;
    if (dialog.open) {
      largePhoto.src = photo.src;
      largePhoto.alt = description;
      largeCaption.textContent = caption.textContent;
    }
  }

  const thumbnails = gallery.map(([file, description], index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", `Foto ${index + 1}: ${description}`);
    const image = document.createElement("img");
    image.src = `images/${file}`;
    image.alt = "";
    image.loading = "lazy";
    button.append(image);
    button.addEventListener("click", () => showPhoto(index));
    strip.append(button);
    return button;
  });
  showPhoto(0);
  previous.addEventListener("click", () => showPhoto(current - 1));
  next.addEventListener("click", () => showPhoto(current + 1));
  dialog.querySelectorAll("[data-gallery-step]").forEach((button) => {
    button.addEventListener("click", () => showPhoto(current + Number(button.dataset.galleryStep)));
  });

  let lastSwipe = -Infinity;
  expand.addEventListener("click", (event) => {
    if (performance.now() - lastSwipe < 350) {
      event.preventDefault();
      return;
    }
    if (typeof dialog.showModal !== "function") return;
    event.preventDefault();
    dialog.showModal();
    showPhoto(current);
  });
  dialog.addEventListener("close", () => expand.focus());
  container.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    showPhoto(current + (event.key === "ArrowLeft" ? -1 : 1));
  });
  container.querySelectorAll(".gallery-stage, .gallery-lightbox-stage").forEach((stage) => {
    let start;
    stage.addEventListener("touchstart", (event) => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    stage.addEventListener("touchend", (event) => {
      if (!start) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - start.clientX;
      const dy = end.clientY - start.clientY;
      start = null;
      if (Math.abs(dx) < 45 || Math.abs(dx) <= Math.abs(dy)) return;
      lastSwipe = performance.now();
      showPhoto(current + (dx < 0 ? 1 : -1));
    }, { passive: true });
  });
}

const tourVideo = document.querySelector("#clinic-tour-video");
const tourPlay = document.querySelector(".clinic-tour-play");
if (tourVideo && tourPlay) {
  tourPlay.hidden = !tourVideo.paused;
  tourPlay.addEventListener("click", () => {
    tourVideo.play().catch(() => {
      tourPlay.hidden = true;
      tourVideo.focus();
    });
  });
  tourVideo.addEventListener("play", () => {
    const returnFocus = document.activeElement === tourPlay;
    tourPlay.hidden = true;
    if (returnFocus) tourVideo.focus();
  });
}

const navigation = document.querySelector(".header nav");
const navigationGroups = navigation.querySelectorAll(".nav-group");
const compactNavigation = window.matchMedia("(max-width: 1440px)");

navigation.querySelectorAll(".nav-group:not([data-nav-click-only])").forEach((group) => {
  group.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse" && !compactNavigation.matches) group.open = true;
  });
  group.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse" && !compactNavigation.matches && !group.contains(document.activeElement)) group.open = false;
  });
});

navigationGroups.forEach((group) => {
  group.addEventListener("focusout", (event) => {
    if (!group.contains(event.relatedTarget) && !group.matches(":hover")) group.open = false;
  });
  group.addEventListener("keyup", (event) => {
    if (event.key === "Escape" && group.open) {
      group.querySelector("summary").focus();
      group.open = false;
    }
  });
  group.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      group.open = false;
      const target = link.hash && link.getAttribute("href").startsWith("#") && document.querySelector(link.hash);
      if (target) {
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
      }
    });
  });
});

document.addEventListener("pointerdown", (event) => {
  if (!navigation.contains(event.target)) navigationGroups.forEach((group) => { group.open = false; });
});

const bookingOptions = document.querySelector("#booking-options");
const bookingContact = bookingOptions.querySelector("[data-booking-contact]");
const clinicWhatsApp = bookingContact.href;
const appointmentForm = document.querySelector(".doctor-appointment-form");
let bookingTrigger;

document.querySelectorAll("[data-open-booking]").forEach((trigger) => {
  trigger.addEventListener("click", (event) => {
    if (typeof bookingOptions.showModal !== "function") return;
    event.preventDefault();
    bookingTrigger = trigger;
    bookingContact.href = appointmentForm ? professionalBookingLink() : clinicWhatsApp;
    bookingOptions.showModal();
  });
});
bookingOptions.addEventListener("close", () => {
  const group = bookingTrigger?.closest(".nav-group");
  (group?.querySelector("summary") ?? bookingTrigger)?.focus({ preventScroll: true });
});

function professionalBookingLink() {
  const destination = new URL(clinicWhatsApp);
  const professional = document.querySelector(".doctor-intro h1").textContent.trim();
  const modality = new FormData(appointmentForm).get("modalidade");
  destination.searchParams.set(
    "text", `${destination.searchParams.get("text")}\nProfissional: ${professional}\nModalidade: ${modality}`,
  );
  return destination.href;
}

const siteHeader = navigation.closest(".header");
function updateHeaderOffset() {
  document.documentElement.style.setProperty("--header-height", `${siteHeader.offsetHeight}px`);
}
updateHeaderOffset();
new ResizeObserver(updateHeaderOffset).observe(siteHeader);

const contactForm = document.querySelector("#contact-form");
if (contactForm) {
  const attendance = contactForm.elements.namedItem("atendimento");
  const partnership = contactForm.elements.namedItem("parceria");
  const partnershipField = document.querySelector("#contact-partnership");
  const privacyCheck = contactForm.elements.namedItem("ciencia");

  function updatePartnership() {
    const showPartnership = attendance.value === "Parceria";
    partnershipField.hidden = !showPartnership;
    partnership.disabled = !showPartnership;
    partnership.required = showPartnership;
    if (!showPartnership) partnership.value = "";
  }

  attendance.addEventListener("change", updatePartnership);
  window.addEventListener("pageshow", updatePartnership);
  updatePartnership();
  privacyCheck.addEventListener("invalid", () => {
    privacyCheck.setCustomValidity("Marque a caixa para confirmar que leu a Política de Privacidade.");
  });
  privacyCheck.addEventListener("change", () => privacyCheck.setCustomValidity(""));

  const appointment = new URLSearchParams(location.search);
  const requestedProfessional = appointment.get("profissional");
  const professionalNames = new Map([
    ["juliana", "Dra. Juliana Coimbra de Mendonça"],
    ["danielle", "Dra. Danielle Lima da Costa"],
    ["silvia", "Silvia Carvalho"],
    ["jaqueline", "Jaqueline Pantolfo"],
    ["bruna", "Bruna Medeiros"],
  ]);
  const professionalName = professionalNames.get(requestedProfessional);
  const modality = appointment.get("modalidade");
  const selectedModality = professionalName && (
    modality === "Presencial" || (requestedProfessional === "danielle" && modality === "Teleconsulta")
  ) ? modality : null;

  if (professionalName) {
    const area = contactForm.elements.namedItem("area");
    const medicalProfessional = requestedProfessional === "danielle" || requestedProfessional === "juliana";
    const requestedArea = appointment.get("area");
    if (medicalProfessional) {
      area.value = "";
      area.disabled = true;
      area.closest("label").hidden = true;
    } else if (Array.from(area.options).some((option) => option.value === requestedArea)) {
      area.value = requestedArea;
    }
    const selectedProfessional = document.createElement("p");
    selectedProfessional.textContent = `Profissional solicitada: ${professionalName}`;
    if (selectedModality) selectedProfessional.textContent += ` · ${selectedModality}`;
    contactForm.prepend(selectedProfessional);
  }

  contactForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;
    const data = new FormData(contactForm);
    const lines = [
      "Olá, VivaClin! Gostaria de informações sobre atendimento.",
      `Nome: ${data.get("nome").trim()}`,
      `Tipo de atendimento: ${data.get("atendimento")}`,
    ];
    if (professionalName) lines.push(`Profissional solicitada: ${professionalName}`);
    if (data.get("area") === "Clínica Geral") lines.push("Atendimento: consulta de Clínica Geral");
    if (selectedModality) lines.push(`Modalidade: ${selectedModality}`);
    if (data.get("parceria")) lines.push(`Instituição parceira: ${data.get("parceria")}`);
    const destination = new URL("https://wa.me/5531920090831");
    destination.searchParams.set("text", lines.join("\n"));
    location.assign(destination.href);
  });
  contactForm.querySelector("button[type=submit]").disabled = false;
}

const mapDialog = document.querySelector(".clinic-map");
if (typeof mapDialog?.showModal === "function") {
  document.querySelectorAll("[data-preview-map]").forEach((link) => link.addEventListener("click", (event) => {
    event.preventDefault();
    const map = mapDialog.querySelector("iframe");
    if (!map.hasAttribute("src")) map.src = map.dataset.src;
    mapDialog.showModal();
  }));
}

const lightbox = document.querySelector(".doctor-lightbox");
if (typeof lightbox?.showModal === "function") {
  const photos = Array.from(document.querySelectorAll(".doctor-gallery a"));
  const image = lightbox.querySelector(".doctor-photo-full");
  const count = lightbox.querySelector(".doctor-photo-count");
  let selected = 0;

  function showDoctorPhoto(index) {
    selected = (index + photos.length) % photos.length;
    image.src = photos[selected].href;
    image.alt = photos[selected].textContent;
    count.textContent = `Foto ${selected + 1} de ${photos.length}`;
  }

  document.querySelectorAll("[data-open-doctor-photos]").forEach((trigger) => {
    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      showDoctorPhoto(0);
      lightbox.showModal();
    });
  });
  lightbox.querySelector(".doctor-photo-prev").addEventListener("click", () => showDoctorPhoto(selected - 1));
  lightbox.querySelector(".doctor-photo-next").addEventListener("click", () => showDoctorPhoto(selected + 1));
  lightbox.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") showDoctorPhoto(selected - 1);
    if (event.key === "ArrowRight") showDoctorPhoto(selected + 1);
  });
}

const headerMenuToggle = document.querySelector(".header-menu-toggle");
function closeHeaderMenu() {
  headerMenuToggle.setAttribute("aria-expanded", "false");
  navigationGroups.forEach((group) => { group.open = false; });
}
headerMenuToggle.addEventListener("click", () => {
  if (headerMenuToggle.getAttribute("aria-expanded") === "true") closeHeaderMenu();
  else headerMenuToggle.setAttribute("aria-expanded", "true");
});
navigation.addEventListener("click", (event) => {
  if (event.target.closest("a") && headerMenuToggle.getAttribute("aria-expanded") === "true") closeHeaderMenu();
});
document.addEventListener("pointerdown", (event) => {
  if (!siteHeader.contains(event.target)) closeHeaderMenu();
});
siteHeader.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && headerMenuToggle.getAttribute("aria-expanded") === "true") {
    closeHeaderMenu();
    headerMenuToggle.focus();
  }
});
compactNavigation.addEventListener("change", closeHeaderMenu);
