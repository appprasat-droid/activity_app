// โหลดไลบรารี SweetAlert2, Chart.js และ Leaflet อัตโนมัติทุกหน้า
(function() {
  var s1 = document.createElement('script');
  s1.src = 'https://' + 'cdn.jsdelivr.net' + '/npm/sweetalert2@11';
  document.head.appendChild(s1);

  var s2 = document.createElement('script');
  s2.src = 'https://' + 'cdn.jsdelivr.net' + '/npm/chart.js';
  document.head.appendChild(s2);

  var l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = 'https://' + 'unpkg.com' + '/leaflet@1.9.4/dist/leaflet.css';
  document.head.appendChild(l);

  var s = document.createElement('script');
  s.src = 'https://' + 'unpkg.com' + '/leaflet@1.9.4/dist/leaflet.js';
  s.onload = function() {
    if (typeof initRegMap === 'function' && document.getElementById('map')) initRegMap();
    if (typeof initDashMap === 'function' && document.getElementById('dashMap')) initDashMap();
  };
  document.head.appendChild(s);
})();

const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbxRQAJxooz8sgBgJg5pZclAPkalwcxm9XLOgt15Sn5MoJD46Dzu5UZuyzituDBLIcC0/exec";


let currentUser = null;
let regBase64 = '', regFileName = '';
let actBase64 = '', actFileName = '';
let regMap = null, regMarker = null, regCircle = null;
let dashMap = null, dashMarker = null;
let distBadge = null;
let adminAllActivities = [];
let chartDeptBar = null, chartTypePie = null, chartPointsBar = null;

const COLLEGE_LAT = 14.617305;
const COLLEGE_LNG = 103.347251;
const ALLOWED_RADIUS = 200;

// ฟังก์ชันกลางสำหรับส่งข้อมูลไปหา Google Apps Script (แทนที่ google.script.run)
async function callGoogleScript(actionName, payloadData = {}) {
  const response = await fetch(WEB_APP_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: actionName, data: payloadData })
  });
  if (!response.ok) throw new Error("การเชื่อมต่อเซิร์ฟเวอร์ขัดข้อง");
  return await response.json();
}

// ทำงานอัตโนมัติเมื่อเปิดแต่ละหน้าเว็บ
window.addEventListener('DOMContentLoaded', () => {
  // 1. หากอยู่หน้าลงทะเบียน (register.html) ให้เปิดแผนที่
  if (document.getElementById('registerSection')) {
    setTimeout(initRegMap, 300);
  }

  // 2. หากอยู่หน้านักศึกษา (dashboard.html) ให้โหลดข้อมูลผู้ใช้จากหน่วยความจำ
  if (document.getElementById('dashboardSection')) {
    const savedUser = localStorage.getItem('currentUser');
    const savedActs = localStorage.getItem('userActivities');
    if (!savedUser) {
      window.location.href = 'login.html';
      return;
    }
    currentUser = JSON.parse(savedUser);
    const activities = savedActs ? JSON.parse(savedActs) : [];
    document.getElementById('userInfoText').innerText =
      'รหัส: ' + currentUser.studentId + ' | ' + currentUser.fullName + ' (' + currentUser.department + ' ' + currentUser.level + '/' + currentUser.group + ')';
    renderActivities(activities);
    setTimeout(initDashMap, 300);
  }

  // 3. หากอยู่หน้าผู้ดูแลระบบ (admin.html) ให้โหลดสถิติทั้งหมด
  if (document.getElementById('adminSection')) {
    const isAdmin = localStorage.getItem('isAdmin');
    if (!isAdmin) {
      window.location.href = 'login.html';
      return;
    }
    const savedAdminActs = localStorage.getItem('adminActivities');
    if (savedAdminActs) {
      adminAllActivities = JSON.parse(savedAdminActs);
      initAdminDashboard();
    }
  }
});

// เปลี่ยนหน้าข้ามไฟล์ HTML
function showPage(sectionId) {
  if (sectionId === 'loginSection') window.location.href = 'login.html';
  else if (sectionId === 'registerSection') window.location.href = 'register.html';
  else if (sectionId === 'dashboardSection') window.location.href = 'dashboard.html';
  else if (sectionId === 'adminSection') window.location.href = 'admin.html';
}

function getRedPinIcon() {
  return L.divIcon({
    className: 'custom-red-pin',
    html: '<svg width="38" height="48" viewBox="0 0 38 48" style="filter: drop-shadow(0 3px 4px rgba(0,0,0,0.4));"><path d="M19 2C10.16 2 3 9.16 3 18c0 11.25 16 28 16 28s16-16.75 16-28c0-8.84-7.16-16-16-16z" fill="#EA4335" stroke="#B31412" stroke-width="1.5"/><circle cx="19" cy="18" r="6" fill="#811411"/></svg>',
    iconSize: new Array(38, 48),
    iconAnchor: new Array(19, 48),
    popupAnchor: [0, -45]
  });
}

function initRegMap() {
  const mapEl = document.getElementById('map');
  if (!mapEl) return;
  if (typeof L === 'undefined') {
    setTimeout(initRegMap, 300);
    return;
  }

  if (!regMap) {
        const satHost = 'mt1.' + 'google.' + 'com';
        const googleSatUrl = 'https://' + satHost + '/vt/lyrs=y&x={x}&y={y}&z={z}';

        const osmUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

        const satelliteLayer = L.tileLayer(googleSatUrl, { maxZoom: 20, attribution: '&copy; Google Maps' });

    const streetLayer = L.tileLayer(osmUrl, { maxZoom: 19, attribution: '&copy; OpenStreetMap' });

    regMap = L.map('map', {
      center: [COLLEGE_LAT, COLLEGE_LNG],
      zoom: 16,
      layers: [satelliteLayer]
    });

    L.control.layers({
      "🛰️ ดาวเทียม": satelliteLayer,
      "🗺️ แผนที่ถนน": streetLayer
    }).addTo(regMap);

    regCircle = L.circle([COLLEGE_LAT, COLLEGE_LNG], {
      color: '#facc15',
      weight: 3,
      fillColor: '#fef08a',
      fillOpacity: 0.18,
      radius: ALLOWED_RADIUS
    }).addTo(regMap);

    regMarker = L.marker([COLLEGE_LAT, COLLEGE_LNG], {
      draggable: true,
      icon: getRedPinIcon()
    }).addTo(regMap);

    const infoControl = L.control({ position: 'topright' });
    infoControl.onAdd = function() {
      distBadge = L.DomUtil.create('div', 'dist-badge');
      distBadge.style.cssText = 'background:rgba(255,255,255,0.95); padding:5px 10px; border-radius:8px; font-size:12px; font-weight:600; color:#15803d; border:2px solid #22c55e; box-shadow:0 2px 5px rgba(0,0,0,0.2); margin-bottom:5px; text-align:center;';
      distBadge.innerHTML = '✅ อยู่ในพื้นที่ (ห่าง 0 ม.)';
      return distBadge;
    };
    infoControl.addTo(regMap);

    updateRegCoords(COLLEGE_LAT, COLLEGE_LNG);

    regMarker.on('dragend', function() {
      const pos = regMarker.getLatLng();
      updateRegCoords(pos.lat, pos.lng);
    });

    regMap.on('click', function(e) {
      regMarker.setLatLng(e.latlng);
      updateRegCoords(e.latlng.lat, e.latlng.lng);
    });
  } else {
    regMap.invalidateSize();
  }
}

function getCurrentLocation() {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(function(pos) {
      const lat = pos.coords.latitude, lng = pos.coords.longitude;
      if (regMap && regMarker) {
        regMap.setView([lat, lng], 16);
        regMarker.setLatLng([lat, lng]);
        updateRegCoords(lat, lng);
      }
    }, function() {
      Swal.fire('ไม่สามารถดึงพิกัดได้', 'กรุณาอนุญาตการเข้าถึงตำแหน่ง (GPS) บนเบราว์เซอร์', 'warning');
    }, { enableHighAccuracy: true });
  }
}

function updateRegCoords(lat, lng) {
  const latEl = document.getElementById('regLat');
  const lngEl = document.getElementById('regLng');
  if (latEl) latEl.value = lat.toFixed(6);
  if (lngEl) lngEl.value = lng.toFixed(6);

  if (regMap && distBadge) {
    const dist = Math.round(regMap.distance([COLLEGE_LAT, COLLEGE_LNG], [lat, lng]));
    if (dist <= ALLOWED_RADIUS) {
      distBadge.innerHTML = '✅ อยู่ในพื้นที่ (ห่าง ' + dist + ' ม.)';
      distBadge.style.background = 'rgba(255, 255, 255, 0.95)';
      distBadge.style.color = '#15803d';
      distBadge.style.border = '2px solid #22c55e';
      if (regCircle) regCircle.setStyle({ color: '#facc15', fillColor: '#fef08a' });
    } else {
      distBadge.innerHTML = '⚠️ ออกนอกรัศมี! (ห่าง ' + dist + ' ม.)';
      distBadge.style.background = '#fee2e2';
      distBadge.style.color = '#dc2626';
      distBadge.style.border = '2px solid #ef4444';
      if (regCircle) regCircle.setStyle({ color: '#ef4444', fillColor: '#fca5a5' });
    }
  }
}

function initDashMap() {
  const dMapEl = document.getElementById('dashMap');
  if (!dMapEl || !currentUser) return;
  if (typeof L === 'undefined') {
    setTimeout(initDashMap, 300);
    return;
  }
  const lat = parseFloat(currentUser.latitude) || COLLEGE_LAT;
  const lng = parseFloat(currentUser.longitude) || COLLEGE_LNG;
  const hasCoords = (currentUser.latitude !== '' && currentUser.longitude !== '');
  const coordText = document.getElementById('dashCoordText');

  if (coordText) {
    coordText.innerHTML = '';
    if (hasCoords) {
      coordText.appendChild(document.createTextNode('พิกัดที่ปักหมุดไว้: ' + lat + ', ' + lng + ' '));
      const link = document.createElement('a');
      link.href = 'https://google.com' + lat + ',' + lng;
      link.target = '_blank';
      link.style.color = '#2563eb';
      link.style.fontWeight = '600';
      link.innerText = '(เปิดใน Google Maps ↗)';
      coordText.appendChild(link);
    } else {
      coordText.innerText = 'ยังไม่มีข้อมูลพิกัดปักหมุดจากการลงทะเบียน';
      coordText.style.color = '#94a3b8';
    }
  }

  if (!dashMap) {
         const satHost2 = 'mt1.' + 'google.' + 'com';
        const googleSatUrl = 'https://' + satHost2 + '/vt/lyrs=y&x={x}&y={y}&z={z}';
        const osmUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

        const satelliteLayer = L.tileLayer(googleSatUrl, { maxZoom: 20, attribution: '&copy; Google Maps' });

    const streetLayer = L.tileLayer(osmUrl, { maxZoom: 19, attribution: '&copy; OpenStreetMap' });

    dashMap = L.map('dashMap', {
      center: [lat, lng],
      zoom: 16,
      layers: [satelliteLayer]
    });

    L.control.layers({
      "🛰️ ดาวเทียม": satelliteLayer,
      "🗺️ แผนที่ถนน": streetLayer
    }).addTo(dashMap);

    L.circle([COLLEGE_LAT, COLLEGE_LNG], {
      color: '#facc15',
      weight: 3,
      fillColor: '#fef08a',
      fillOpacity: 0.18,
      radius: ALLOWED_RADIUS
    }).addTo(dashMap);

    dashMarker = L.marker([lat, lng], { icon: getRedPinIcon() }).addTo(dashMap);
  } else {
    dashMap.invalidateSize();
    dashMap.setView([lat, lng], 16);
    dashMarker.setLatLng([lat, lng]);
  }
  dashMarker.bindPopup('📍 จุดเข้าร่วมกิจกรรม: ' + currentUser.fullName).openPopup();
}

function previewFile(input, previewId) {
  const file = input.files[0];
  const preview = document.getElementById(previewId);
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const maxWidth = 600;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;
      const canvas = document.createElement('canvas');
      canvas.width = img.width * scale;
      canvas.height = img.height * scale;

      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.85);
      preview.src = compressedDataUrl;
      preview.style.display = 'block';

      if (previewId === 'previewImg') {
        regBase64 = compressedDataUrl;
        regFileName = file.name;
    
      } else {
        actBase64 = compressedDataUrl;
        actFileName = file.name;
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

async function handleRegister(e) {
  e.preventDefault();
  const pass = document.getElementById('password').value;
  const confirmPass = document.getElementById('confirmPassword').value;
  if (pass !== confirmPass) {
    Swal.fire('รหัสผ่านไม่ตรงกัน', 'กรุณากรอกรหัสผ่านให้ตรงกัน', 'warning');
    return;
  }
  const lat = document.getElementById('regLat').value;
  const lng = document.getElementById('regLng').value;
  if (!lat || !lng) {
    Swal.fire('กรุณาปักหมุดแผนที่', 'โปรดเลือกตำแหน่งบนแผนที่', 'warning');
    return;
  }
  const formData = {
    studentId: document.getElementById('studentId').value,
    prefix: document.getElementById('prefix').value,
    firstName: document.getElementById('firstName').value,
    lastName: document.getElementById('lastName').value,
    department: document.getElementById('department').value,
    level: document.getElementById('level').value,
    group: document.getElementById('group').value,
    email: document.getElementById('email').value,
    password: pass,
    confirmPassword: confirmPass,
    imageBase64: regBase64,
    imageName: regFileName,
    latitude: lat,
    longitude: lng
  };

  Swal.fire({ title: 'กำลังบันทึกข้อมูล...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
  try {
    const res = await callGoogleScript('processForm', formData);
    if (res.status === 'success') {
      Swal.fire('สำเร็จ!', res.message, 'success').then(() => {
        window.location.href = 'login.html';
      });
    } else {
      Swal.fire('เกิดข้อผิดพลาด', res.message, 'error');
    }
  } catch (err) {
    Swal.fire('ระบบขัดข้อง', err.message, 'error');
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const loginData = {
    username: document.getElementById('loginUsername').value,
    password: document.getElementById('loginPassword').value
  };

  Swal.fire({ title: 'กำลังตรวจสอบข้อมูล...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
  try {
    const res = await callGoogleScript('loginUser', loginData);
    Swal.close();
    if (res.status === 'success') {
      localStorage.setItem('currentUser', JSON.stringify(res.user));
      localStorage.setItem('userActivities', JSON.stringify(res.activities || new Array()));
      window.location.href = 'dashboard.html';
    } else if (res.status === 'admin_success') {
      localStorage.setItem('isAdmin', 'true');
      localStorage.setItem('adminActivities', JSON.stringify(res.allActivities || new Array()));
      window.location.href = 'admin.html';
    } else {
      Swal.fire('เข้าสู่ระบบไม่สำเร็จ', res.message || 'ไม่ทราบสาเหตุ', 'error');
    }
  } catch (err) {
    Swal.close();
    Swal.fire('ระบบขัดข้อง', err.message, 'error');
  }
}

async function handleSaveActivity(e) {
  e.preventDefault();
  const actData = {
    studentId: currentUser.studentId,
    fullName: currentUser.fullName,
    department: currentUser.department,
    levelGroup: currentUser.level + '/' + currentUser.group,
    activityName: document.getElementById('actName').value,
    activityDate: document.getElementById('actDate').value,
    hours: document.getElementById('actHours').value,
    detail: document.getElementById('actDetail').value,
    imageBase64: actBase64,
    imageName: actFileName
  };

  Swal.fire({ title: 'กำลังบันทึกกิจกรรม...', allowOutsideClick: false, didOpen: () => Swal.showLoading() });
  try {
    const res = await callGoogleScript('saveActivity', actData);
    if (res.status === 'success') {
      Swal.fire('บันทึกสำเร็จ!', res.message, 'success');
      document.getElementById('activityForm').reset();
      document.getElementById('actPreviewImg').style.display = 'none';
      actBase64 = '';
      localStorage.setItem('userActivities', JSON.stringify(res.activities || new Array()));
      renderActivities(res.activities);
    } else {
      Swal.fire('เกิดข้อผิดพลาด', res.message, 'error');
    }
  } catch (err) {
    Swal.fire('ระบบขัดข้อง', err.message, 'error');
  }
}

function renderActivities(list) {
  const tbody = document.getElementById('activityTableBody');
  if (!tbody) return;
  tbody.innerHTML = '';
  let totalHours = 0;

  if (!list || list.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 4;
    td.style.textAlign = 'center';
    td.style.color = '#94a3b8';
    td.innerText = 'ยังไม่มีข้อมูลกิจกรรม';
    tr.appendChild(td);
    tbody.appendChild(tr);
    document.getElementById('totalActCount').innerText = '0 ครั้ง';
    document.getElementById('totalHoursCount').innerText = '0 แต้ม';
    if (document.getElementById('flagDaysCount')) {
      document.getElementById('flagDaysCount').innerText = '0 วัน';
    }
    return;
  }

  list.forEach(function(item) {
    totalHours += Number(item.hours) || 0;
    const tr = document.createElement('tr');

    const tdDate = document.createElement('td');
    tdDate.innerText = item.date;

    const tdName = document.createElement('td');
    tdName.innerText = item.name;

    const tdHrs = document.createElement('td');
    tdHrs.innerText = item.hours + ' แต้ม';

    const tdImg = document.createElement('td');
    if (item.imageUrl) {
      const a = document.createElement('a');
      a.href = item.imageUrl;
      a.target = '_blank';
      a.style.color = '#ec4899';
      a.style.fontWeight = '600';
      a.innerText = 'ดูรูปภาพ';
      tdImg.appendChild(a);
    } else {
      tdImg.innerText = '-';
    }

    tr.appendChild(tdDate);
    tr.appendChild(tdName);
    tr.appendChild(tdHrs);
    tr.appendChild(tdImg);
    tbody.appendChild(tr);
  });

  document.getElementById('totalActCount').innerText = list.length + ' ครั้ง';
  document.getElementById('totalHoursCount').innerText = totalHours + ' แต้ม';
  if (document.getElementById('flagDaysCount')) {
    document.getElementById('flagDaysCount').innerText = Math.floor(totalHours / 10) + ' วัน';
  }
}

function initAdminDashboard() {
  const filterEl = document.getElementById('gdDeptFilter');
  if (filterEl) {
    const depts = new Set(adminAllActivities.map(a => a.department || 'ไม่ระบุแผนก'));
    filterEl.innerHTML = '';
    const allOpt = document.createElement('option');
    allOpt.value = 'ALL';
    allOpt.innerText = '🏫 ทุกแผนกวิชา';
    filterEl.appendChild(allOpt);

    depts.forEach(d => {
      const opt = document.createElement('option');
      opt.value = d;
      opt.innerText = d;
      filterEl.appendChild(opt);
    });
  }
  applyGoodDeedFilter();
}

function applyGoodDeedFilter() {
  const selectedDept = document.getElementById('gdDeptFilter').value;
  const filtered = selectedDept === 'ALL'
    ? adminAllActivities
    : adminAllActivities.filter(a => (a.department || 'ไม่ระบุแผนก') === selectedDept);

  const uniqueStudents = new Set(filtered.map(a => a.studentId));
  const uniqueDepts = new Set(filtered.map(a => a.department || 'ไม่ระบุแผนก'));
  const totalPts = filtered.reduce((sum, a) => sum + (Number(a.points) || 0), 0);

  document.getElementById('gdKpiStudents').innerText = uniqueStudents.size + ' คน';
  document.getElementById('gdKpiActs').innerText = filtered.length + ' ครั้ง';
  document.getElementById('gdKpiHours').innerText = totalPts + ' แต้ม';
  document.getElementById('gdKpiFlagDays').innerText = Math.floor(totalPts / 10) + ' วัน';
  document.getElementById('gdKpiDepts').innerText = uniqueDepts.size + ' แผนก';

  const tbody = document.getElementById('gdRecentTable');
  tbody.innerHTML = '';
  const recent10 = filtered.slice(0, 10);

  if (recent10.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 6;
    td.style.textAlign = 'center';
    td.innerText = 'ไม่มีข้อมูลกิจกรรม';
    tr.appendChild(td);
    tbody.appendChild(tr);
  } else {
    recent10.forEach(item => {
      const tr = document.createElement('tr');

      const tdDate = document.createElement('td');
      tdDate.innerText = item.activityDate;

      const tdName = document.createElement('td');
      tdName.innerText = item.fullName;

      const tdDept = document.createElement('td');
      const span = document.createElement('span');
      span.className = 'gd-badge';
      span.innerText = item.department;
      tdDept.appendChild(span);

      const tdAct = document.createElement('td');
      tdAct.innerText = item.activityName;

      const tdPts = document.createElement('td');
      tdPts.style.fontWeight = '700';
      tdPts.innerText = item.points;

      const tdImg = document.createElement('td');
      if (item.imageUrl) {
        const a = document.createElement('a');
        a.href = item.imageUrl;
        a.target = '_blank';
        a.style.color = '#ec4899';
        a.style.fontWeight = '600';
        a.innerText = 'ดูรูป';
        tdImg.appendChild(a);
      } else {
        tdImg.innerText = '-';
      }

      tr.appendChild(tdDate);
      tr.appendChild(tdName);
      tr.appendChild(tdDept);
      tr.appendChild(tdAct);
      tr.appendChild(tdPts);
      tr.appendChild(tdImg);
      tbody.appendChild(tr);
    });
  }

  renderAdminCharts(filtered);
}

function renderAdminCharts(dataList) {
  if (typeof Chart === 'undefined') return;

  const deptCounts = {}, deptPoints = {}, actTypes = {};
  dataList.forEach(a => {
    const dept = a.department || 'ไม่ระบุแผนก';
    const act = a.activityName || 'อื่นๆ';
    deptCounts[dept] = (deptCounts[dept] || 0) + 1;
    deptPoints[dept] = (deptPoints[dept] || 0) + (Number(a.points) || 0);
    actTypes[act] = (actTypes[act] || 0) + 1;
  });

  const palette = new Array(
    '#6366f1', '#ec4899', '#10b981', '#f59e0b', '#06b6d4', '#8b5cf6',
    '#f43f5e', '#14b8a6', '#eab308', '#3b82f6', '#ef4444', '#84cc16'
  );

  const deptLabels = Object.keys(deptCounts);
  const deptColors = deptLabels.map((_, idx) => palette[idx % palette.length]);

  if (chartDeptBar) chartDeptBar.destroy();
  chartDeptBar = new Chart(document.getElementById('gdDeptBarChart'), {
    type: 'bar',
    data: {
      labels: deptLabels,
      datasets: [{
        label: 'จำนวนครั้ง',
        data: Object.values(deptCounts),
        backgroundColor: deptColors,
        borderRadius: 8
      }]
    },
    options: { plugins: { legend: { display: false } } }
  });

  if (chartTypePie) chartTypePie.destroy();
  chartTypePie = new Chart(document.getElementById('gdTypePieChart'), {
    type: 'doughnut',
    data: {
      labels: Object.keys(actTypes),
      datasets: [{
        data: Object.values(actTypes),
        backgroundColor: palette
      }]
    }
  });

  const pointLabels = Object.keys(deptPoints);
  const pointColors = pointLabels.map((_, idx) => palette[idx % palette.length]);

  if (chartPointsBar) chartPointsBar.destroy();
  chartPointsBar = new Chart(document.getElementById('gdPointsBarChart'), {
    type: 'bar',
    data: {
      labels: pointLabels,
      datasets: [{
        label: 'คะแนนรวม (แต้ม)',
        data: Object.values(deptPoints),
        backgroundColor: pointColors,
        borderRadius: 8
      }]
    },
    options: { plugins: { legend: { display: false } } }
  });
}

function toggleGoodDeedTheme() {
  const wrap = document.getElementById('gdMainWrap');
  const btn = document.getElementById('gdThemeBtn');
  wrap.classList.toggle('dark-mode');
  btn.innerText = wrap.classList.contains('dark-mode') ? '☀️ โหมดสว่าง' : '🌙 โหมดมืด';
}

function logout() {
  localStorage.clear();
  sessionStorage.clear();
  window.location.href = 'login.html';
}
// ฟังก์ชันดาวน์โหลด/พิมพ์รายงานสรุปผลรายบุคคล (A4 PDF) หน้าผู้ดูแลระบบ
function exportAdminPDF() {
  const deptSelect = document.getElementById('gdDeptFilter');
  const selectedDept = deptSelect ? deptSelect.value : 'ALL';
  const deptTitle = (selectedDept === 'ALL') ? 'ทุกแผนกวิชา' : selectedDept;

  const filtered = (selectedDept === 'ALL')
    ? adminAllActivities
    : adminAllActivities.filter(a => (a.department || 'ไม่ระบุแผนก') === selectedDept);

  if (!filtered || filtered.length === 0) {
    alert('ไม่พบข้อมูลกิจกรรมสำหรับออกรายงาน');
    return;
  }

  // จัดกลุ่มรวมยอดรายบุคคล
  const studentMap = {};
  let totalPts = 0;

  filtered.forEach(a => {
    const id = a.studentId || '-';
    const name = a.fullName || '-';
    const dept = a.department || 'ไม่ระบุแผนก';
    const pts = Number(a.points) || 0;
    totalPts += pts;

    if (!studentMap[id]) {
      studentMap[id] = { studentId: id, fullName: name, department: dept, count: 0, points: 0 };
    }
    studentMap[id].count += 1;
    studentMap[id].points += pts;
  });

  const summarizedList = Object.values(studentMap).sort((a, b) => a.studentId.localeCompare(b.studentId));
  const totalFlagDays = Math.floor(totalPts / 10);

  let rowsHtml = '';
  summarizedList.forEach((st, idx) => {
    const flagDays = Math.floor(st.points / 10);
    rowsHtml += '<tr>' +
      '<td style="text-align:center;">' + (idx + 1) + '</td>' +
      '<td style="text-align:center;">' + st.studentId + '</td>' +
      '<td>' + st.fullName + '</td>' +
      '<td>' + st.department + '</td>' +
      '<td style="text-align:center;">' + st.count + '</td>' +
      '<td style="text-align:center; font-weight:bold;">' + st.points + '</td>' +
      '<td style="text-align:center;">' + flagDays + ' วัน</td>' +
    '</tr>';
  });

  const now = new Date();
  const printDate = now.toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' });

  let printArea = document.getElementById('pdfPrintArea');
  if (!printArea) {
    printArea = document.createElement('div');
    printArea.id = 'pdfPrintArea';
    document.body.appendChild(printArea);
  }

  printArea.innerHTML =
    '<style>' +
      '@media screen { #pdfPrintArea { display: none; } }' +
      '@media print {' +
        'body * { visibility: hidden !important; }' +
        '#pdfPrintArea, #pdfPrintArea * { visibility: visible !important; }' +
        '#pdfPrintArea { display: block !important; position: fixed; left: 0; top: 0; width: 100%; box-sizing: border-box; background: #fff; color: #000; padding: 0 2px; z-index: 99999; }' +
        '#pdfPrintArea table { width: 99.5%; border-collapse: collapse; font-size: 13px; margin-top: 10px; box-sizing: border-box; }' +
        '#pdfPrintArea th, #pdfPrintArea td { border: 1px solid #333; padding: 6px 6px; color: #000; }' +
        '#pdfPrintArea th { background-color: #f1f5f9 !important; -webkit-print-color-adjust: exact; white-space: nowrap; }' +
        '@page { size: A4 portrait; margin: 10mm 10mm 10mm 10mm; }' +
      '}' +
    '</style>' +
    '<div style="text-align:center; margin-bottom:15px;">' +
      '<h2 style="margin:0 0 5px; font-size:20px; color:#000 !important; -webkit-text-fill-color:#000 !important; background:none !important;">รายงานสรุปผลการเข้าร่วมกิจกรรมความดี (รายบุคคล)</h2>' +
      '<p style="margin:2px 0; font-size:14px;">วิทยาลัยการอาชีพปราสาท สำนักงานคณะกรรมการการอาชีวศึกษา</p>' +
      '<p style="margin:2px 0; font-size:14px;">กลุ่มเป้าหมาย: ' + deptTitle + ' | ข้อมูล ณ วันที่ ' + printDate + '</p>' +
    '</div>' +
    '<div style="display:flex; justify-content:space-between; align-items:center; background:#f8fafc; border:1px solid #cbd5e1; padding:10px 14px; border-radius:6px; font-weight:bold; font-size:14px; margin-bottom:12px;">' +
      '<span>จำนวนนักศึกษา: ' + summarizedList.length + ' คน (' + filtered.length + ' ครั้ง)</span>' +
      '<span>คะแนนจิตอาสารวมทั้งสิ้น: ' + totalPts + ' แต้ม</span>' +
      '<span style="color:#0284c7;">เทียบเท่าเข้าแถวหน้าเสาธง: ' + totalFlagDays + ' วัน</span>' +
    '</div>' +
    '<table><thead><tr>' +
      '<th style="width:35px;">ที่</th>' +
      '<th style="width:90px;">รหัสนักศึกษา</th>' +
      '<th style="width:150px;">ชื่อ-นามสกุล</th>' +
      '<th>แผนกวิชา</th>' +
      '<th style="width:85px;">จำนวนครั้ง</th>' +
      '<th style="width:65px;">แต้มรวม</th>' +
      '<th style="width:105px; white-space:nowrap;">จำนวนวัน </th>' +
    '</tr></thead><tbody>' + rowsHtml + '</tbody></table>' +
    '<div style="display:flex; justify-content:space-around; margin-top:45px; font-size:13px; text-align:center; page-break-inside:avoid;">' +
      '<div>' +
        '<p style="margin:0 0 28px 0;">ลงชื่อ ....................................................... ผู้รายงาน</p>' +
        '<p style="margin:0 0 6px 0;">(.......................................................)</p>' +
        '<p style="margin:0;">อาจารย์ที่ปรึกษา / หัวหน้าแผนกวิชา</p>' +
      '</div>' +
      '<div>' +
        '<p style="margin:0 0 28px 0;">ลงชื่อ ....................................................... ผู้รับรอง</p>' +
        '<p style="margin:0 0 6px 0;">(.......................................................)</p>' +
        '<p style="margin:0;">หัวหน้างานกิจกรรมนักเรียน นักศึกษา</p>' +
      '</div>' +
    '</div>';

  // สั่งเปิดหน้าต่างบันทึก PDF / พิมพ์ทันที
  setTimeout(function() {
    window.print();
  }, 200);
}
