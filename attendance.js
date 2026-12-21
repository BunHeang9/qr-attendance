const API_URL =
  "https://script.google.com/macros/s/AKfycbzrvtDStNLJJpHLObmu9U_lSUhwbMe2VfGQQHWXTilPcaFYrV1nG683KZAj2zqgUTbdlQ/exec";

function getDeviceId() {
  let deviceId = localStorage.getItem("student_device_token");
  if (!deviceId) {
    deviceId = "DEV-" + Math.random().toString(36).substring(2, 15) + "_" + Date.now();
    localStorage.setItem("student_device_token", deviceId);
  }
  return deviceId;
}

window.onload = function () {
  const savedProfile = localStorage.getItem("student_profile");
  if (savedProfile) {
    const student = JSON.parse(savedProfile);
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
  const savedProfile = localStorage.getItem("student_profile");
  if (savedProfile) sendAttendance(JSON.parse(savedProfile), true);
}

function sendAttendance(student, isReturning) {
  const btn = document.getElementById("submitBtn");
  const retryBtn = document.getElementById("retryBtn");
  const statusDiv = document.getElementById("status");

  if (btn) {
    btn.disabled = true;
    btn.innerText = "ກຳລັງບັນທຶກຂໍ້ມູນ...";
  }
  if (retryBtn) retryBtn.style.display = "none";

  statusDiv.className = "info";
  statusDiv.innerText = "ກຳລັງສົ່ງຂໍ້ມູນການເຂົ້າຮຽນ ກະລຸນາລໍຖ້າ...";

  const payload = {
    ...student,
    deviceId: getDeviceId(),
  };

    fetch(API_URL, {
      method: "POST",
      body: JSON.stringify(payload),
    })
      .then(async (r) => {
        const text = await r.text();
        if (!r.ok) {
          throw new Error(`HTTP ${r.status}`);
        }
        try {
          return JSON.parse(text);
        } catch (e) {
          throw new Error("Server returned non-JSON: " + text.substring(0, 60));
        }
      })
      .then((result) => {
        statusDiv.className = result.status === "success" ? "success" : "error";
        statusDiv.innerText = result.message;

        if (result.status === "success" && !isReturning) {
          localStorage.setItem("student_profile", JSON.stringify(student));
          showWelcomeScreen(student);
        }
        resetBtn();
      })
      .catch((err) => {
        console.error("Fetch error:", err);
        statusDiv.className = "error";
        statusDiv.innerText = "ມີບັນຫາການເຊື່ອມຕໍ່ (" + err.message + ")";
        if (isReturning && retryBtn) retryBtn.style.display = "block";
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
