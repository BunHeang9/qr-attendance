const API_URL =
  "https://script.google.com/macros/s/AKfycbyoaHts-hzcpkAwhpD2RlYbBivhCpfBhg0yqSxyC8hK7W0ZivbLjLYuz4zCppNnM6nJdA/exec";
function safeGet(key) {
  try {
    return localStorage.getItem(key);
  } catch (e) {
    return null;
  }
}
function safeSet(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (e) {
    console.error(e);
  }
}
function safeRemove(key) {
  try {
    localStorage.removeItem(key);
  } catch (e) {
    console.error(e);
  }
}

function getDeviceId() {
  let deviceId = safeGet("student_device_token");
  if (!deviceId) {
    deviceId =
      window.crypto && window.crypto.randomUUID
        ? window.crypto.randomUUID()
        : Math.random().toString(36).substring(2, 15) +
          Math.random().toString(36).substring(2, 15);
    safeSet("student_device_token", deviceId);
  }
  return deviceId;
}

function loadProfile() {
  try {
    const raw = safeGet("student_profile");
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    safeRemove("student_profile");
    return null;
  }
}

let sessionsOpen = [];

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.innerText = text;
}

function fillYears(items) {
  const sel = document.getElementById("yearStudy");
  const keep = sel.value;
  const placeholder = sel.options[0];
  sel.innerHTML = "";
  sel.appendChild(placeholder);
  items.forEach(function (v) {
    const o = document.createElement("option");
    o.value = v;
    o.textContent = v;
    sel.appendChild(o);
  });
  sel.value = keep;
}

function fillSessions(id, open, suggested) {
  const sel = document.getElementById(id);
  const keep = sel.value;
  sel.innerHTML = "";
  open.forEach(function (v) {
    const o = document.createElement("option");
    o.value = v;
    o.textContent = v;
    sel.appendChild(o);
  });
  if (open.indexOf(keep) !== -1) sel.value = keep;
  else if (suggested) sel.value = suggested;
}

function applySessions(data) {
  sessionsOpen = data.open || [];
  fillSessions("sessionStudy", sessionsOpen, data.suggested);
  fillSessions("sessionReturn", sessionsOpen, data.suggested);

  const hasOpen = sessionsOpen.length > 0;
  let note = "";
  if (!hasOpen) {
    note = data.next
      ? "ຍັງບໍ່ມີຮອບຮຽນທີ່ເປີດ. ຮອບຕໍ່ໄປເລີ່ມ " +
        data.next.start +
        " (ເປີດລົງຊື່ " +
        data.next.opensAt +
        ")"
      : "ບໍ່ມີຮອບຮຽນທີ່ເປີດໃນຕອນນີ້";
  }
  setText("sessionNote", note);
  setText("returnNote", note);

  document.getElementById("sessionStudy").disabled = !hasOpen;
  document.getElementById("sessionReturn").disabled = !hasOpen;
  const submitBtn = document.getElementById("submitBtn");
  const checkinBtn = document.getElementById("checkinBtn");
  if (submitBtn) submitBtn.disabled = !hasOpen;
  if (checkinBtn) checkinBtn.disabled = !hasOpen;
}

function loadOptions() {
  fetch(API_URL + "?action=options")
    .then((r) => r.json())
    .then((data) => {
      if (data.status !== "success") throw new Error("options");
      fillYears(data.years || []);
      applySessions(data);
    })
    .catch((err) => {
      console.error("Options error:", err);
      const statusDiv = document.getElementById("status");
      statusDiv.className = "error";
      statusDiv.innerText = "ໂຫຼດຂໍ້ມູນບໍ່ໄດ້ ກະລຸນາ refresh ໜ້າ";
    });
}

window.onload = function () {
  const info = document.createElement("small");

  const student = loadProfile();
  if (student) showReturning(student);
  info.innerText =
    "Device :" +
    getDeviceId().slice(-4) +
    " | Profile : " +
    (student ? "yes" : "no");
  document.getElementById("info").appendChild(info);
  loadOptions();
};

function showReturning(student) {
  document.getElementById("formSection").style.display = "none";
  document.getElementById("welcomeBox").style.display = "block";
  document.getElementById("returnPicker").style.display = "block";
  setText("resultTitle", "ສະບາຍດີ");
  setText("resultName", student.fullNameLao || "");
  setText("resultClass", student.yearStudy || "");
  const st = document.getElementById("resultStatus");
  st.innerText = "";
  st.className = "result-status";
}

function statusClass(text) {
  const t = String(text || "");
  if (t.indexOf("Late") !== -1) return "late";
  if (t.indexOf("Early") !== -1) return "early";
  if (t.indexOf("On Time") !== -1) return "ontime";
  return "";
}

function showResult(title, data, student) {
  document.getElementById("formSection").style.display = "none";
  document.getElementById("welcomeBox").style.display = "block";
  document.getElementById("returnPicker").style.display = "none";
  setText("resultTitle", title);
  setText("resultName", data.name || student.fullNameLao || "");
  const year = data.year || student.yearStudy || "";
  const session = data.session ? " · ຮອບ " + data.session : "";
  setText("resultClass", year + session);
  const st = document.getElementById("resultStatus");
  st.innerText = data.result || "";
  st.className = "result-status " + statusClass(data.result);
}

function clearProfile() {
  safeRemove("student_profile");
  document.getElementById("welcomeBox").style.display = "none";
  document.getElementById("returnPicker").style.display = "none";
  document.getElementById("formSection").style.display = "block";
  const statusDiv = document.getElementById("status");
  statusDiv.className = "";
  statusDiv.innerText = "";
}

function setBusy(isBusy) {
  const noSession = sessionsOpen.length === 0;
  const submitBtn = document.getElementById("submitBtn");
  const checkinBtn = document.getElementById("checkinBtn");
  if (submitBtn) {
    submitBtn.disabled = isBusy || noSession;
    submitBtn.innerText = isBusy
      ? "ກຳລັງບັນທຶກຂໍ້ມູນ..."
      : "ລົງທະບຽນ ແລະ ບັນທຶກການເຂົ້າຮຽນ";
  }
  if (checkinBtn) {
    checkinBtn.disabled = isBusy || noSession;
    checkinBtn.innerText = isBusy ? "ກຳລັງບັນທຶກ..." : "ເຂົ້າຮຽນ";
  }
}

function handleManualSubmit() {
  const student = {
    studentId: document.getElementById("studentId").value.trim().toUpperCase(),
    fullNameLao: document.getElementById("fullNameLao").value.trim(),
    fullNameEng: document.getElementById("fullNameEng").value.trim(),
    gender: document.getElementById("gender").value,
    yearStudy: document.getElementById("yearStudy").value,
  };
  const session = document.getElementById("sessionStudy").value;
  const statusDiv = document.getElementById("status");

  if (
    !student.studentId ||
    !student.fullNameLao ||
    !student.fullNameEng ||
    !student.gender ||
    !student.yearStudy ||
    !session
  ) {
    statusDiv.className = "error";
    statusDiv.innerText = "ກະລຸນາປ້ອນຂໍ້ມູນໃຫ້ຄົບຖ້ວນທຸກຊ່ອງ!";
    return;
  }

  sendAttendance(student, false, session);
}

function handleReturningCheckIn() {
  const student = loadProfile();
  const statusDiv = document.getElementById("status");
  if (!student) {
    clearProfile();
    return;
  }
  const session = document.getElementById("sessionReturn").value;
  if (!session) {
    statusDiv.className = "error";
    statusDiv.innerText = "ກະລຸນາເລືອກເວລາຮຽນ";
    return;
  }
  sendAttendance(student, true, session);
}

function sendAttendance(student, isReturning, session) {
  const statusDiv = document.getElementById("status");
  const payload = {
    ...student,
    session: session,
    deviceId: getDeviceId(),
    returning: isReturning,
  };

  setBusy(true);
  statusDiv.className = "info";
  statusDiv.innerText = "ກຳລັງສົ່ງຂໍ້ມູນການເຂົ້າຮຽນ ກະລຸນາລໍຖ້າ...";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  fetch(API_URL, {
    method: "POST",
    body: JSON.stringify(payload),
    signal: controller.signal,
  })
    .then(async (r) => {
      const text = await r.text();
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      try {
        return JSON.parse(text);
      } catch (e) {
        throw new Error("Server returned non-JSON: " + text.substring(0, 60));
      }
    })
    .then((result) => {
      clearTimeout(timer);

      if (result.status === "unregistered") {
        clearProfile();
        statusDiv.className = "error";
        statusDiv.innerText = result.message;
        setBusy(false);
        return;
      }

      if (result.status === "success" || result.status === "duplicate") {
        if (!isReturning) safeSet("student_profile", JSON.stringify(student));
        showResult(
          result.status === "success"
            ? "ທ່ານໄດ້ເຂົ້າຮຽນສຳເລັດ"
            : "ທ່ານໄດ້ບັນທຶກການເຂົ້າຮຽນຮອບນີ້ແລ້ວ",
          result,
          student,
        );
        statusDiv.className = "";
        statusDiv.innerText = "";
        setBusy(false);
        return;
      }

      statusDiv.className = "error";
      statusDiv.innerText = result.message;
      if (result.status === "session_closed") loadOptions();
      setBusy(false);
    })
    .catch((err) => {
      clearTimeout(timer);
      console.error("Fetch error:", err);
      statusDiv.className = "error";
      statusDiv.innerText =
        err.name === "AbortError"
          ? "ໝົດເວລາລໍຖ້າ ກະລຸນາລອງໃໝ່ອີກຄັ້ງ"
          : "ມີບັນຫາການເຊື່ອມຕໍ່ (" + err.message + ")";
      setBusy(false);
    });
}

function resetBtn() {
  const btn = document.getElementById("submitBtn");
  if (btn) {
    btn.disabled = false;
    btn.innerText = "ລົງທະບຽນ ແລະ ບັນທຶກການເຂົ້າຮຽນ";
  }
}