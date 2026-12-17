const API_URL =
  "https://script.google.com/macros/s/AKfycbzsngoGEk7txVZGbtRfk__dYpOZ-f7jeqII31_zrraJxDPrt-GlVn7Zfv-SWZEBcYMyCw/exec";

function logDebug(step, data = "") {
  const time = new Date().toLocaleTimeString();
  const msg = `[${time}] ${step} ${data ? "-> " + (typeof data === "object" ? JSON.stringify(data) : data) : ""}`;
  console.log(msg);
  const box = document.getElementById("debugLogs");
  if (box) {
    box.innerHTML += `<div>${msg}</div>`;
    box.scrollTop = box.scrollHeight;
  }
}

function testApiConnection() {
  logDebug("1. Testing GET to API_URL...");
  fetch(API_URL)
    .then((res) => {
      logDebug("2. GET Status:", res.status);
      return res.text();
    })
    .then((text) => logDebug("3. Server Response:", text))
    .catch((err) => logDebug("GET ERROR:", err.message));
}

function resetStorage() {
  localStorage.removeItem("student_profile");
  logDebug("Cleared saved profile. Reloading...");
  setTimeout(() => location.reload(), 500);
}

function getDeviceId() {
  let deviceId = localStorage.getItem("student_device_token");
  if (!deviceId) {
    deviceId = "DEV-" + Math.random().toString(36).substring(2, 15) + "_" + Date.now();
    localStorage.setItem("student_device_token", deviceId);
  }
  return deviceId;
}

window.onload = function () {
  logDebug("Loaded. API_URL:", API_URL);
  const savedProfile = localStorage.getItem("student_profile");
  if (savedProfile) {
    const student = JSON.parse(savedProfile);
    logDebug("Returning student:", student.studentId);
    showWelcomeScreen(student);
    sendAttendance(student, true);
  }
};

function showWelcomeScreen(student) {
  document.getElementById("formSection").style.display = "none";
  document.getElementById("welcomeBox").style.display = "block";
  document.getElementById("displayStudent").innerText =
    `${student.fullNameLao} (${student.studentId}) - ຫ້ອງ ${student.roomNumber}`;
}

function handleManualSubmit() {
  const student = {
    studentId: document.getElementById("studentId").value.trim(),
    fullNameLao: document.getElementById("fullNameLao").value.trim(),
    fullNameEng: document.getElementById("fullNameEng").value.trim(),
    gender: document.getElementById("gender").value,
    dob: document.getElementById("dob").value,
    yearStudy: document.getElementById("yearStudy").value,
    roomNumber: document.getElementById("roomNumber").value.trim(),
    address: document.getElementById("address").value.trim(),
  };

  logDebug("Submitting:", student);
  const statusDiv = document.getElementById("status");

  if (
    !student.studentId ||
    !student.fullNameLao ||
    !student.fullNameEng ||
    !student.gender ||
    !student.dob ||
    !student.yearStudy ||
    !student.roomNumber ||
    !student.address
  ) {
    logDebug("Validation failed: empty fields.");
    statusDiv.className = "error";
    statusDiv.innerText = "ກະລຸນາປ້ອນຂໍ້ມູນໃຫ້ຄົບຖ້ວນທຸກຊ່ອງ!";
    return;
  }

  sendAttendance(student, false);
}

function autoCheckIn() {
  const savedProfile = localStorage.getItem("student_profile");
  if (savedProfile) sendAttendance(JSON.parse(savedProfile), true);
}

function sendAttendance(student, isReturning) {
  const btn = document.getElementById("submitBtn");
  const retryBtn = document.getElementById("retryBtn");
  const statusDiv = document.getElementById("status");

  btn.disabled = true;
  btn.innerText = "ກຳລັງກວດສອບຕຳແໜ່ງ GPS...";
  retryBtn.style.display = "none";
  statusDiv.className = "info";
  statusDiv.innerText = "ກຳລັງກວດສອບຕຳແໜ່ງ GPS ກະລຸນາລໍຖ້າ...";

  if (!navigator.geolocation) {
    logDebug("GPS not supported.");
    statusDiv.className = "error";
    statusDiv.innerText = "Browser ຂອງທ່ານບໍ່ຮອງຮັບລະບົບ GPS!";
    resetBtn();
    return;
  }

  logDebug("Getting GPS...");
  navigator.geolocation.getCurrentPosition(
    (position) => {
      logDebug("GPS OK:", `${position.coords.latitude}, ${position.coords.longitude}`);
      btn.innerText = "ກຳລັງບັນທຶກຂໍ້ມູນ...";
      statusDiv.innerText = "ກຳລັງສົ່ງຂໍ້ມູນການເຂົ້າຮຽນ...";

      const payload = {
        ...student,
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        deviceId: getDeviceId(),
      };

      fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload),
      })
        .then(async (r) => {
          logDebug("POST Status:", r.status);
          const raw = await r.text();
          logDebug("Raw Response:", raw);
          return JSON.parse(raw);
        })
        .then((result) => {
          statusDiv.className = result.status === "success" ? "success" : "error";
          statusDiv.innerText = result.message;

          if (result.status === "success" && !isReturning) {
            localStorage.setItem("student_profile", JSON.stringify(student));
            logDebug("Saved profile to localStorage.");
            showWelcomeScreen(student);
          }
          resetBtn();
        })
        .catch((err) => {
          logDebug("POST ERROR:", err.message);
          statusDiv.className = "error";
          statusDiv.innerText = "ມີບັນຫາການເຊື່ອມຕໍ່: " + err.message;
          if (isReturning) retryBtn.style.display = "block";
          resetBtn();
        });
    },
    (error) => {
      logDebug("GPS ERROR:", `${error.code} - ${error.message}`);
      statusDiv.className = "error";
      statusDiv.innerText = "ກະລຸນາເປີດ GPS (Location) ແລະ ກົດອະນຸຍາດ (Allow) ກ່ອນ!";
      if (isReturning) retryBtn.style.display = "block";
      resetBtn();
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
}

function resetBtn() {
  const btn = document.getElementById("submitBtn");
  btn.disabled = false;
  btn.innerText = "ລົງທະບຽນ ແລະ ບັນທຶກການເຂົ້າຮຽນ";
}
