
document.addEventListener("DOMContentLoaded", () => {
  // ============================================================
  // CONFIGURATION
  // ============================================================

  const API_URL =
    "https://hypnotist-condone-financial.ngrok-free.dev/data";

  const POLL_INTERVAL = 2000;
  const MAX_POLL_INTERVAL = 60000;
  const REQUEST_TIMEOUT = 10000;

  // ============================================================
  // ELEMENTS
  // ============================================================

  const $ = (id) => document.getElementById(id);

  const dateOutput = $("date");
  const timeOutput = $("time");
  const countdownDisplay = $("countdown-display");
  const countdown = $("countdown");
  const siteStatus = $("json-data");
  const brb = document.querySelector(".brb-class");
  const end = document.querySelector(".ending-class");
  const holidayWish = document.getElementById("holiday-wish");
  const bigTextElement = document.querySelector(".big-text");
  const smallText2Element = document.querySelector(".small-text2");
  const timer = document.querySelector(".timer");

  // ============================================================
  // STATE
  // ============================================================

  let currentData = null;
  let pollingDelay = POLL_INTERVAL;
  let isFetching = false;
  let countdownInterval = null;
  let countdownTarget = null;
  let countdownFinished = false;
  let fetchTimeout = null;
  let stopped = false;

  // ============================================================
  // HELPERS
  // ============================================================

  function parseBoolean(value) {
    return ["true", "1", "yes"].includes(
      String(value).toLowerCase()
    );
  }

  function replaceEmojiShortcodesWithImage(text) {
    // No shortcode conversion is configured, so preserve text as-is.
    return String(text ?? "");
  }

  function setVisibility(element, visible, duration = 2000) {
    if (!element) return;

    element.style.transition =
      `opacity ${duration}ms linear, visibility 0s`;

    element.style.visibility = visible ? "visible" : "hidden";
    element.style.opacity = visible ? "1" : "0";

    if (!visible) {
      element.style.transition =
        `opacity ${duration}ms linear, visibility 0s ${duration}ms`;
    }
  }

  // ============================================================
  // UPDATE OVERLAY
  // ============================================================

  function updateJsonData(data) {
    if (!data || typeof data !== "object") {
      console.error("Invalid API response.");
      return;
    }

    try {
      // Text: use textContent to avoid interpreting API text as HTML.
      if (bigTextElement) {
        bigTextElement.textContent =
          replaceEmojiShortcodesWithImage(data["big-text"]);
      }

      if (smallText2Element) {
        smallText2Element.textContent =
          replaceEmojiShortcodesWithImage(data["small-text2"]);
      }

      // Site and username.
      if (siteStatus) {
        const username = data.username || "";
        const siteNumber = parseInt(data.site, 10);

        const site =
          siteNumber === 1
            ? "CB"
            : siteNumber === 2
              ? "SC"
              : "Unknown";

        siteStatus.textContent = `${site}: ${username}`;
        siteStatus.style.visibility =
          parseBoolean(data.status) ? "visible" : "hidden";

        if (data["user-opacity"] !== undefined) {
          const opacity = Number(data["user-opacity"]);

          if (Number.isFinite(opacity)) {
            siteStatus.style.opacity = Math.max(
              0,
              Math.min(1, opacity)
            );
          }
        }

        if (data["user-size"] !== undefined) {
          const size = String(data["user-size"]);

          // Accept a numeric pixel size, such as 27px.
          if (/^\d+(?:\.\d+)?px$/.test(size)) {
            siteStatus.style.fontSize = size;
          }
        }
      }

      // BRB.
      setVisibility(brb, parseBoolean(data.brb));

      // Ending.
      setVisibility(end, parseBoolean(data.end));

      // Holiday wish.
      if (data.christmas !== undefined) {
        setVisibility(
          holidayWish,
          parseBoolean(data.christmas),
          500
        );
      } else if (holidayWish) {
        setVisibility(holidayWish, true, 500);
      }

      // Timer.
      if (timer) {
        const timerEnabled = parseBoolean(data.timer);

        setVisibility(timer, timerEnabled);

        timer.classList.remove("slide-in", "slide-out");
        timer.classList.add(
          timerEnabled ? "slide-out" : "slide-in"
        );
      }

      // Countdown: only restart when the target actually changes.
      if (data.countdown) {
        const c = data.countdown;

        const values = [
          c.year,
          c.month,
          c.day,
          c.hour,
          c.minute
        ].map(Number);

        if (values.every(Number.isFinite)) {
          const [year, month, day, hour, minute] = values;

          const target = new Date(
            year,
            month - 1,
            day,
            hour,
            minute,
            0,
            0
          );

          if (!Number.isNaN(target.getTime())) {
            const targetKey = target.getTime();

            if (targetKey !== countdownTarget) {
              startCountdown(
                year,
                month,
                day,
                hour,
                minute
              );
            }
          }
        }
      }
    } catch (error) {
      console.error("Error updating overlay:", error);
    }
  }

  // ============================================================
  // COUNTDOWN
  // ============================================================

  function startCountdown(
    targetYear,
    targetMonth,
    targetDay,
    targetHour,
    targetMinute
  ) {
    if (countdownInterval !== null) {
      clearInterval(countdownInterval);
      countdownInterval = null;
    }

    const targetTime = new Date(
      targetYear,
      targetMonth - 1,
      targetDay,
      targetHour,
      targetMinute,
      0,
      0
    );

    countdownTarget = targetTime.getTime();
    countdownFinished = false;

    if (countdown) {
      countdown.textContent = "Stream ends in";
    }

    function renderCountdown() {
      if (!countdownDisplay) return;

      const timeDiff = targetTime.getTime() - Date.now();

      if (timeDiff <= 0) {
        if (countdownInterval !== null) {
          clearInterval(countdownInterval);
          countdownInterval = null;
        }

        if (!countdownFinished) {
          countdownFinished = true;

          if (countdown) {
            countdown.textContent = "Stream is OVER!";
          }

          countdownDisplay.textContent =
            "Thanks to everyone for your Tips, See you next Time!";

          countdownDisplay.style.color = "white";
        }

        return;
      }

      const totalSeconds = Math.floor(timeDiff / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      countdownDisplay.textContent =
        `${String(hours).padStart(2, "0")}h ` +
        `${String(minutes).padStart(2, "0")}m ` +
        `${String(seconds).padStart(2, "0")}s`;

      countdownDisplay.style.color = "";
    }

    renderCountdown();

    if (targetTime.getTime() > Date.now()) {
      countdownInterval = setInterval(renderCountdown, 1000);
    }
  }

  // ============================================================
  // CLOCK
  // ============================================================

  function updateClock() {
    const now = new Date();

    if (dateOutput) {
      dateOutput.textContent = now.toLocaleDateString("en-US", {
        month: "short",
        day: "2-digit",
        year: "numeric"
      });
    }

    if (timeOutput) {
      timeOutput.textContent = now.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      });
    }
  }

  // ============================================================
  // FETCH API
  // ============================================================

  async function fetchData() {
    if (isFetching || stopped) return;

    isFetching = true;

    const controller = new AbortController();

    fetchTimeout = setTimeout(() => {
      controller.abort();
    }, REQUEST_TIMEOUT);

    try {
      const response = await fetch(API_URL, {
        method: "GET",
        cache: "no-store",
        signal: controller.signal,
        headers: {
          "Accept": "application/json",
          "ngrok-skip-browser-warning": "true"
        }
      });

      if (response.status === 429) {
        pollingDelay = Math.min(
          pollingDelay * 2,
          MAX_POLL_INTERVAL
        );

        console.warn(
          `API rate limited. Retrying in ${pollingDelay / 1000}s.`
        );

        return;
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();

      // Successful response: return to the normal polling interval.
      pollingDelay = POLL_INTERVAL;

      // Update the overlay only if the JSON data has changed.
      const serialized = JSON.stringify(data);

      if (serialized !== currentData) {
        currentData = serialized;
        updateJsonData(data);

        console.log(
          "Overlay data updated:",
          new Date().toLocaleTimeString()
        );
      }
    } catch (error) {
      if (error.name === "AbortError") {
        console.warn("API request timed out.");
      } else {
        console.warn("API request failed:", error.message);
      }

      pollingDelay = Math.min(
        pollingDelay * 2,
        MAX_POLL_INTERVAL
      );
    } finally {
      clearTimeout(fetchTimeout);
      fetchTimeout = null;

      isFetching = false;

      if (!stopped) {
        setTimeout(fetchData, pollingDelay);
      }
    }
  }

  // ============================================================
  // BOUNCING JSON DATA
  // ============================================================

  function bounceJsonData() {
    if (!siteStatus) {
      console.warn("#json-data element not found; skipping bounce.");
      return;
    }

    let x = 0;
    let y = 0;
    let xDirection = 1;
    let yDirection = 1;

    const speed = 2;

    function move() {
      if (stopped) return;

      const maxX = Math.max(
        0,
        window.innerWidth - siteStatus.offsetWidth
      );

      const maxY = Math.max(
        0,
        window.innerHeight - siteStatus.offsetHeight
      );

      x += xDirection * speed;
      y += yDirection * speed;

      if (x <= 0 || x >= maxX) {
        x = Math.max(0, Math.min(x, maxX));
        xDirection *= -1;
      }

      if (y <= 0 || y >= maxY) {
        y = Math.max(0, Math.min(y, maxY));
        yDirection *= -1;
      }

      siteStatus.style.transform =
        `translate(${x}px, ${y}px)`;

      requestAnimationFrame(move);
    }

    requestAnimationFrame(move);
  }

  // ============================================================
  // INITIALIZE
  // ============================================================

  function initialize() {
    updateClock();
    setInterval(updateClock, 1000);

    // Start the first request immediately.
    fetchData();

    // Start animation once; data updates do not restart it.
    bounceJsonData();
  }

  initialize();

  // Optional cleanup if the page is ever unloaded.
  window.addEventListener("pagehide", () => {
    stopped = true;

    if (countdownInterval !== null) {
      clearInterval(countdownInterval);
    }

    if (fetchTimeout !== null) {
      clearTimeout(fetchTimeout);
    }
  });
});
