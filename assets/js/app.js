(function () {
  var content = window.radioContent || {};
  var scheduleList = document.querySelector("[data-schedule-list]");
  var staffList = document.querySelector("[data-staff-list]");
  var menuButton = document.querySelector("[data-menu-button]");
  var nav = document.querySelector("[data-main-nav]");
  var audio = document.querySelector("[data-audio]");
  var playButton = document.querySelector("[data-play-button]");
  var playIcon = document.querySelector("[data-play-icon]");
  var playerStatus = document.querySelector("[data-player-status]");
  var playerCard = document.querySelector(".player");
  var volume = document.querySelector("[data-volume]");
  var currentShow = document.querySelector("[data-current-show]");
  var airState = document.querySelector("[data-air-state]");
  var reconnectTimer = null;
  var reconnectAttempts = 0;
  var galleryItems = [];
  var galleryIndex = 0;
  var lightbox = null;

  function initials(name) {
    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map(function (part) {
        return part.charAt(0);
      })
      .join("");
  }

  function setStatus(message) {
    if (playerStatus) playerStatus.textContent = message;
  }

  function minutesFromTime(value) {
    var parts = value.split(":");
    return Number(parts[0]) * 60 + Number(parts[1]);
  }

  function currentMinutes() {
    var now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }

  function isWeekday() {
    var day = new Date().getDay();
    return day >= 1 && day <= 5;
  }

  function showLabel(item) {
    if (item.program && item.program !== "Programación regular") {
      return item.program + " con " + item.host;
    }

    if (item.title === item.host) {
      return item.host + " al aire";
    }

    return item.title + " con " + item.host;
  }

  function findCurrentShow() {
    if (!Array.isArray(content.schedule)) return null;

    var minutes = currentMinutes();
    var active = content.schedule.find(function (item) {
      return item.start && item.end && minutes >= minutesFromTime(item.start) && minutes < minutesFromTime(item.end);
    });

    if (active && isWeekday()) {
      return {
        label: "Ahora: " + showLabel(active),
        status: "Al aire"
      };
    }

    var next = content.schedule.find(function (item) {
      return item.start && minutes < minutesFromTime(item.start);
    }) || content.schedule[0];

    return next
      ? {
          label: "A continuación: " + showLabel(next),
          status: isWeekday() ? "Próximo" : "Programación de lunes a viernes"
        }
      : null;
  }

  function galleryButton(name, image, focus, className) {
    if (!image) {
      return '<div class="' + className + '" aria-hidden="true">' + initials(name) + "</div>";
    }

    var style = focus ? ' style="object-position: ' + focus + ';"' : "";
    var index = galleryItems.findIndex(function (item) {
      return item.image === image && item.name === name;
    });

    if (index === -1) {
      galleryItems.push({ name: name, image: image, focus: focus || "50% 50%" });
      index = galleryItems.length - 1;
    }

    return [
      '<button class="gallery-trigger" type="button" data-gallery-index="' + index + '" aria-label="Ver fotografía de ' + name + '">',
      '<img class="' + className + '" src="' + image + '" alt="' + name + '"' + style + ">",
      "</button>"
    ].join("");
  }

  function streamSource() {
    var baseUrl = content.streamUrl || "";
    var separator = baseUrl.indexOf("?") === -1 ? "?" : "&";
    return baseUrl + separator + "live=" + Date.now();
  }

  function scheduleReconnect(reason) {
    if (!audio || audio.paused || reconnectTimer) return;

    reconnectAttempts += 1;
    setStatus(reason || "Reconectando con la señal...");

    reconnectTimer = window.setTimeout(function () {
      reconnectTimer = null;
      audio.src = streamSource();
      audio.load();
      audio.play().catch(function () {
        if (reconnectAttempts < 4) {
          scheduleReconnect("Intentando recuperar la señal...");
        } else {
          setStatus("La señal no está disponible en este momento.");
        }
      });
    }, Math.min(1000 * reconnectAttempts, 5000));
  }

  function renderSchedule() {
    if (!scheduleList || !Array.isArray(content.schedule)) return;

    var minutes = currentMinutes();

    scheduleList.innerHTML = content.schedule
      .map(function (item) {
        var isActive = isWeekday() && item.start && item.end && minutes >= minutesFromTime(item.start) && minutes < minutesFromTime(item.end);

        return [
          '<article class="program-card' + (item.special ? " program-special" : "") + (isActive ? " is-live" : "") + '">',
          isActive ? '<span class="live-badge">Al aire</span>' : "",
          "<time>" + item.time + "</time>",
          galleryButton(item.host, item.image, item.focus, "avatar"),
          "<h3>" + item.title + "</h3>",
          item.program ? '<small class="program-note">' + item.program + "</small>" : "",
          item.note ? '<small class="program-extra">' + item.note + "</small>" : "",
          "</article>"
        ].join("");
      })
      .join("");
  }

  function renderStaff() {
    if (!staffList || !Array.isArray(content.staff)) return;

    staffList.innerHTML = content.staff
      .map(function (person) {
        return [
          '<article class="staff-card">',
          '<div class="staff-photo-wrap">' + galleryButton(person.name, person.image, person.focus, "avatar") + "</div>",
          "<strong>" + person.role + "</strong>",
          "<h3>" + person.name + "</h3>",
          "<p>" + person.bio + "</p>",
          "</article>"
        ].join("");
      })
      .join("");
  }

  function createLightbox() {
    lightbox = document.createElement("div");
    lightbox.className = "photo-lightbox";
    lightbox.setAttribute("aria-hidden", "true");
    lightbox.innerHTML = [
      '<div class="photo-lightbox__panel" role="dialog" aria-modal="true" aria-label="Galería de fotografías">',
      '<button class="photo-lightbox__close" type="button" data-gallery-close aria-label="Cerrar galería"></button>',
      '<button class="photo-lightbox__nav photo-lightbox__nav--prev" type="button" data-gallery-prev aria-label="Fotografía anterior"></button>',
      '<figure>',
      '<img src="" alt="" data-gallery-image>',
      '<figcaption><strong data-gallery-name></strong><span data-gallery-count></span></figcaption>',
      "</figure>",
      '<button class="photo-lightbox__nav photo-lightbox__nav--next" type="button" data-gallery-next aria-label="Fotografía siguiente"></button>',
      "</div>"
    ].join("");
    document.body.appendChild(lightbox);

    lightbox.addEventListener("click", function (event) {
      if (event.target === lightbox || event.target.closest("[data-gallery-close]")) closeGallery();
      if (event.target.closest("[data-gallery-prev]")) showGallery(galleryIndex - 1);
      if (event.target.closest("[data-gallery-next]")) showGallery(galleryIndex + 1);
    });
  }

  function showGallery(index) {
    if (!galleryItems.length) return;
    if (!lightbox) createLightbox();

    galleryIndex = (index + galleryItems.length) % galleryItems.length;
    var item = galleryItems[galleryIndex];
    var image = lightbox.querySelector("[data-gallery-image]");
    var name = lightbox.querySelector("[data-gallery-name]");
    var count = lightbox.querySelector("[data-gallery-count]");

    image.src = item.image;
    image.alt = item.name;
    image.style.objectPosition = item.focus;
    name.textContent = item.name;
    count.textContent = galleryIndex + 1 + " / " + galleryItems.length;
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.classList.add("gallery-open");
  }

  function closeGallery() {
    if (!lightbox) return;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.classList.remove("gallery-open");
  }

  function bindGallery() {
    document.addEventListener("click", function (event) {
      var trigger = event.target.closest("[data-gallery-index]");
      if (!trigger) return;
      showGallery(Number(trigger.getAttribute("data-gallery-index")));
    });

    document.addEventListener("keydown", function (event) {
      if (!lightbox || !lightbox.classList.contains("is-open")) return;
      if (event.key === "Escape") closeGallery();
      if (event.key === "ArrowLeft") showGallery(galleryIndex - 1);
      if (event.key === "ArrowRight") showGallery(galleryIndex + 1);
    });
  }

  if (currentShow) {
    var show = findCurrentShow();
    currentShow.textContent = show ? show.label : content.currentShow;
    if (airState && show) airState.textContent = show.status;
    if (show && !audio) setStatus(show.status);
  }

  if (content.streamUrl && audio) {
    audio.src = streamSource();
    audio.volume = 0.7;
  }

  if (menuButton && nav) {
    menuButton.addEventListener("click", function () {
      nav.classList.toggle("is-open");
    });
  }

  if (volume && audio) {
    volume.addEventListener("input", function () {
      audio.volume = Number(volume.value);
    });
  }

  if (playButton && playIcon && audio) {
    playerCard.classList.add("is-paused");

    playButton.addEventListener("click", function () {
      if (audio.paused) {
        setStatus("Conectando con la señal...");
        audio
          .play()
          .then(function () {
            reconnectAttempts = 0;
            playButton.classList.add("is-playing");
            playerCard.classList.remove("is-paused");
            playIcon.textContent = "";
            playButton.setAttribute("aria-label", "Pausar radio");
            setStatus("Transmitiendo desde Viva 98.3 FM");
          })
          .catch(function () {
            setStatus("No se pudo iniciar el stream. Intenta nuevamente.");
          });
      } else {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
        reconnectAttempts = 0;
        audio.pause();
        playButton.classList.remove("is-playing");
        playerCard.classList.add("is-paused");
        playIcon.textContent = "";
        playButton.setAttribute("aria-label", "Reproducir radio");
        setStatus("Reproducción pausada");
      }
    });

    audio.addEventListener("waiting", function () {
      setStatus("Cargando señal...");
    });

    audio.addEventListener("stalled", function () {
      scheduleReconnect("La señal se detuvo, reconectando...");
    });

    audio.addEventListener("playing", function () {
      reconnectAttempts = 0;
      setStatus("Transmitiendo desde Viva 98.3 FM");
    });

    audio.addEventListener("ended", function () {
      scheduleReconnect("Recuperando transmisión en vivo...");
    });

    audio.addEventListener("error", function () {
      scheduleReconnect("Hubo un problema con la señal, reconectando...");
    });
  }

  renderSchedule();
  renderStaff();
  bindGallery();
})();
