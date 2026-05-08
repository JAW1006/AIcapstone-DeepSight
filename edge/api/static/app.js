(() => {
  const screens = {
    ready: document.getElementById("ready-screen"),
    busy: document.getElementById("busy-screen"),
    pass: document.getElementById("pass-screen"),
    fail: document.getElementById("fail-screen"),
    skipped: document.getElementById("skipped-screen"),
    error: document.getElementById("error-screen"),
  };

  const startButton = document.getElementById("start-button");
  const readyHint = document.getElementById("ready-hint");
  const failDefects = document.getElementById("fail-defects");
  const errorMessage = document.getElementById("error-message");

  const DEFECT_LABEL = {
    TRACE_OPEN: "단선",
    METAL_DAMAGE: "까짐",
    FIDUCIAL_MISSING: "피듀셜 누락",
  };

  function show(name) {
    const target = screens[name];
    if (!target) {
      console.error("[show] unknown screen:", name);
      return;
    }
    Object.values(screens).forEach((s) => {
      s.classList.remove("is-active");
      s.style.display = "none";
    });
    target.classList.add("is-active");
    target.style.display = "flex";
  }

  function setHint(text) {
    readyHint.textContent = text || "";
  }

  function formatDefects(defects) {
    const counts = defects.reduce((acc, type) => {
      acc[type] = (acc[type] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts)
      .map(([type, count]) => {
        const label = DEFECT_LABEL[type] || type;
        return count > 1 ? `${label} ${count}` : label;
      })
      .join(" · ");
  }

  function formatFailReason(body) {
    const defects = body.defects || [];
    if (defects.length > 0) {
      return formatDefects(defects);
    }
    const angle = body.angleErrorDeg;
    if (typeof angle === "number" && angle > 0) {
      return `기판 기울어짐 (${angle.toFixed(1)}°)`;
    }
    return "검출 실패";
  }

  async function runInspection() {
    startButton.disabled = true;
    setHint("");
    show("busy");

    try {
      const res = await fetch("/edge/inspect/trigger", { method: "POST" });
      const body = await res.json().catch(() => ({}));

      if (!res.ok) {
        const detail = body.detail || `HTTP ${res.status}`;
        errorMessage.textContent = detail;
        show("error");
        return;
      }

      const result = body.result;
      if (result === "PASS") {
        show("pass");
      } else if (result === "FAIL") {
        failDefects.textContent = formatFailReason(body);
        show("fail");
      } else if (result === "SKIPPED") {
        show("skipped");
      } else {
        errorMessage.textContent = body.message || "알 수 없는 응답";
        show("error");
      }
    } catch (err) {
      errorMessage.textContent =
        (err && err.message) || "네트워크 오류";
      show("error");
    } finally {
      startButton.disabled = false;
    }
  }

  function dismiss() {
    show("ready");
    setHint("");
  }

  startButton.addEventListener("click", runInspection);
  document.querySelectorAll("[data-dismiss]").forEach((btn) => {
    btn.addEventListener("click", dismiss);
  });

  // 결과 화면에서 빈 영역을 터치해도 대기 화면으로 복귀
  ["pass", "fail", "skipped", "error"].forEach((name) => {
    screens[name].addEventListener("click", (e) => {
      if (e.target === screens[name]) dismiss();
    });
  });
})();
