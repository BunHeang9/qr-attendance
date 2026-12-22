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

let optionsLoaded = false;

function fillSelect(id, items) {
  const sel = document.getElementById(id);
  const placeholder = sel.options[0];
  sel.innerHTML = "";
  sel.appendChild(placeholder);
  items.forEach(function (v) {
    const o = document.createElement("option");
    o.value = v;
    o.textContent = v;
    sel.appendChild(o);
  });
}

function loadOptions() {
  fetch(API_URL + "?action=options")
    .then((r) => r.json())
    .then((data) => {
      if (data.status !== "success") throw new Error("options");
      fillSelect("yearStudy", data.years);
      fillSelect("roomNumber", data.rooms);
      optionsLoaded = true;
    })
    .catch((err) => {
      console.error("Options error:", err);
      const statusDiv = document.getElementById("status");
      statusDiv.className = "error";
      statusDiv.innerText = "ໂຫຼດລາຍການປີ/ຫ້ອງບໍ່ໄດ້ ກະລຸນາ refresh ໜ້າ";
    });
}

window.onload = function () {
  const student = loadProfile();
  if (student) {
    showWelcomeScreen(student);
    sendAttendance(student, true);
  } else {
    loadOptions();
  }
};

// shown while a returning student is being checked in
function showWelcomeScreen(student) {
  document.getElementById("formSection").style.display = "none";
  document.getElementById("welcomeBox").style.display = "block";
  document.getElementById("resultTitle").innerText = "ກຳລັງບັນທຶກ...";
  document.getElementById("resultName").innerText = student.fullNameLao || "";
  document.getElementById("resultClass").innerText =
    (student.yearStudy || "") + " · ຫ້ອງ " + (student.roomNumber || "");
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
  document.getElementById("resultTitle").innerText = title;
  document.getElementById("resultName").innerText =
    data.name || student.fullNameLao || "";
  document.getElementById("resultClass").innerText =
    (data.year || student.yearStudy || "") +
    " · ຫ້ອງ " +
    (data.room || student.roomNumber || "");
  const st = document.getElementById("resultStatus");
  st.innerText = data.result || "";
  st.className = "result-status " + statusClass(data.result);
}

function clearProfile() {
  safeRemove("student_profile");
  document.getElementById("welcomeBox").style.display = "none";
  document.getElementById("formSection").style.display = "block";
  document.getElementById("retryBtn").style.display = "none";
  const statusDiv = document.getElementById("status");
  statusDiv.className = "";
  statusDiv.innerText = "";
  if (!optionsLoaded) loadOptions();
}

function handleManualSubmit() {
  const student = {
    studentId: document.getElementById("studentId").value.trim().toUpperCase(),
    fullNameLao: document.getElementById("fullNameLao").value.trim(),
    fullNameEng: document.getElementById("fullNameEng").value.trim(),
    gender: document.getElementById("gender").value,
    yearStudy: document.getElementById("yearStudy").value,
    roomNumber: document.getElementById("roomNumber").value.trim(),
  };

  const statusDiv = document.getElementById("status");

  if (
    !student.studentId ||
    !student.fullNameLao ||
    !student.fullNameEng ||
    !student.gender ||
    !student.yearStudy ||
    !student.roomNumber
  ) {
    statusDiv.className = "error";
    statusDiv.innerText = "ກະລຸນາປ້ອນຂໍ້ມູນໃຫ້ຄົບຖ້ວນທຸກຊ່ອງ!";
    return;
  }

  sendAttendance(student, false);
}

function autoCheckIn() {
  const student = loadProfile();
  if (student) sendAttendance(student, true);
}

function sendAttendance(student, isReturning) {
  const btn = document.getElementById("submitBtn");
  const retryBtn = document.getElementById("retryBtn");
  const statusDiv = document.getElementById("status");
  const payload = {
    ...student,
    deviceId: getDeviceId(),
    returning: isReturning,
  };

  if (btn) {
    btn.disabled = true;
    btn.innerText = "ກຳລັງບັນທຶກຂໍ້ມູນ...";
  }
  if (retryBtn) retryBtn.style.display = "none";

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
        resetBtn();
        return;
      }

      if (result.status === "success" || result.status === "duplicate") {
        if (!isReturning) safeSet("student_profile", JSON.stringify(student));
        showResult(
          result.status === "success"
            ? "ທ່ານໄດ້ເຂົ້າຮຽນສຳເລັດ"
            : "ທ່ານໄດ້ບັນທຶກການເຂົ້າຮຽນມື້ນີ້ແລ້ວ",
          result,
          student,
        );
        statusDiv.className = "";
        statusDiv.innerText = "";
        resetBtn();
        return;
      }

      // any other reply is an error
      statusDiv.className = "error";
      statusDiv.innerText = result.message;
      if (isReturning) {
        document.getElementById("resultTitle").innerText =
          "ຍັງບໍ່ໄດ້ບັນທຶກການເຂົ້າຮຽນ";
      }
      resetBtn();
    })
    .catch((err) => {
      clearTimeout(timer);
      console.error("Fetch error:", err);
      statusDiv.className = "error";
      statusDiv.innerText =
        err.name === "AbortError"
          ? "ໝົດເວລາລໍຖ້າ ກະລຸນາລອງໃໝ່ອີກຄັ້ງ"
          : "ມີບັນຫາການເຊື່ອມຕໍ່ (" + err.message + ")";
      if (isReturning) {
        document.getElementById("resultTitle").innerText =
          "ຍັງບໍ່ໄດ້ບັນທຶກການເຂົ້າຮຽນ";
        if (retryBtn) retryBtn.style.display = "block";
      }
      resetBtn();
    });
}

function resetBtn() {
  const btn = document.getElementById("submitBtn");
  if (btn) {
    btn.disabled = false;
    btn.innerText = "ລົງທະບຽນ ແລະ ບັນທຶກການເຂົ້າຮຽນ";
  }
}