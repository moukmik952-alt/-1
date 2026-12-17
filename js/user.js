/**
 * user.js
 * Handles User Dashboard (Student / Teacher) and User Profile management
 */
(function (global) {
  'use strict';

  const DB = global.RMS_DB;
  const AUTH = global.RMS_AUTH;
  const UI = global.RMS_UI;

  const user = AUTH.requireRole([DB.ROLES.USER]);
  if (!user) return;

  const params = new URLSearchParams(window.location.search);
  const activeTab = params.get('tab') === 'profile' ? 'profile' : 'overview';

  AUTH.renderShell(
    user,
    activeTab === 'profile' ? 'profile' : 'dashboard',
    activeTab === 'profile' ? 'โปรไฟล์ของฉัน' : 'หน้าหลักผู้แจ้งซ่อม',
    activeTab === 'profile'
      ? 'ดูและแก้ไขข้อมูลส่วนตัวสำหรับการแจ้งซ่อมอุปกรณ์'
      : 'ภาพรวมคำขอแจ้งซ่อมและสถานะการดำเนินการของคุณ'
  );

  const overviewSection = document.getElementById('user-overview-section');
  const profileSection = document.getElementById('user-profile-section');

  function showTab(tab) {
    if (tab === 'profile') {
      overviewSection.style.display = 'none';
      profileSection.style.display = 'block';
    } else {
      overviewSection.style.display = 'block';
      profileSection.style.display = 'none';
    }
  }

  function renderDashboard() {
    const myRepairs = DB.getRepairsByUser(user.id);
    const stats = DB.getStats(myRepairs);

    document.getElementById('welcome-name').textContent = `สวัสดี, ${user.fullName}`;
    document.getElementById('welcome-sub').textContent =
      `${user.userType} • ${user.department || 'วิทยาลัยเทคโนโลยีขอนแก่น'} — สามารถแจ้งซ่อมและติดตามสถานะงานซ่อมของท่านได้ที่นี่`;

    document.getElementById('stat-total').textContent = stats.total;
    document.getElementById('stat-pending').textContent = stats.pending;
    document.getElementById('stat-progress').textContent = stats.inProgress;
    document.getElementById('stat-completed').textContent = stats.completed;

    const tbody = document.getElementById('recent-repairs-tbody');
    if (myRepairs.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6">
            <div class="empty-state">
              <div class="empty-state-icon">🛠️</div>
              <div>คุณยังไม่มีรายการแจ้งซ่อม กดปุ่ม "แจ้งซ่อมใหม่" เพื่อเริ่มต้น</div>
            </div>
          </td>
        </tr>`;
      return;
    }

    tbody.innerHTML = myRepairs
      .slice(0, 6)
      .map((r) => {
        return `
          <tr>
            <td><strong>${UI.escapeHTML(r.ticketNo)}</strong></td>
            <td>
              <div style="font-weight:700;">${UI.escapeHTML(r.equipmentName)}</div>
              <div style="font-size:12px;color:#64748b;">${UI.escapeHTML(r.category)}</div>
            </td>
            <td>
              <div>${UI.escapeHTML(r.buildingName)}</div>
              <div style="font-size:12px;color:#64748b;">${UI.escapeHTML(r.roomName)}</div>
            </td>
            <td>${UI.escapeHTML(r.assignedTechName || 'รอผู้ดูแลมอบหมายช่าง')}</td>
            <td>${UI.statusBadge(r.status)}</td>
            <td>
              <a href="user-tracking.html?ticket=${encodeURIComponent(r.id)}" class="btn btn-outline btn-sm">ดูสถานะ</a>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function populateProfile() {
    const freshUser = DB.getUserById(user.id) || user;
    document.getElementById('prof-username').value = freshUser.username;
    document.getElementById('prof-usertype').value = freshUser.userType || 'นักเรียน';
    document.getElementById('prof-fullname').value = freshUser.fullName || '';
    document.getElementById('prof-department').value = freshUser.department || '';
    document.getElementById('prof-phone').value = freshUser.phone || '';
    document.getElementById('prof-email').value = freshUser.email || '';
    document.getElementById('prof-password').value = '';
  }

  const profileForm = document.getElementById('user-profile-form');
  if (profileForm) {
    profileForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const fullName = document.getElementById('prof-fullname').value.trim();
      const department = document.getElementById('prof-department').value.trim();
      const phone = document.getElementById('prof-phone').value.trim();
      const email = document.getElementById('prof-email').value.trim();
      const newPass = document.getElementById('prof-password').value;

      if (!fullName) {
        UI.toast('กรุณากรอกชื่อ-นามสกุล', 'error');
        return;
      }

      const patch = { fullName, department, phone, email };
      if (newPass.trim()) {
        patch.password = newPass.trim();
      }

      try {
        const updated = DB.updateUser(user.id, patch);
        UI.toast('บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว', 'success');
        AUTH.renderShell(updated, 'profile', 'โปรไฟล์ของฉัน', 'ดูและแก้ไขข้อมูลส่วนตัวสำหรับการแจ้งซ่อมอุปกรณ์');
        populateProfile();
      } catch (err) {
        UI.toast(err.message, 'error');
      }
    });
  }

  showTab(activeTab);
  renderDashboard();
  populateProfile();
})(window);
