/**
 * admin.js
 * Handles all Admin pages:
 * - admin-dashboard.html (Overview & Repair Assignment/Management)
 * - admin-users.html (Users & Technicians CRUD)
 * - admin-rooms.html (Buildings & Rooms CRUD)
 * - admin-staff.html (Teachers/Staff CRUD & User Contact Messages)
 * - admin-reports.html (Reports/Statistics & System Settings)
 */
(function (global) {
  'use strict';

  const DB = global.RMS_DB;
  const AUTH = global.RMS_AUTH;
  const UI = global.RMS_UI;

  const user = AUTH.requireRole([DB.ROLES.ADMIN]);
  if (!user) return;

  const pageMode = document.body.dataset.page;
  const params = new URLSearchParams(window.location.search);

  function bindModalClose() {
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => UI.closeModal(btn.dataset.closeModal));
    });
  }

  // =========================================================
  // PAGE 1: admin-dashboard.html
  // =========================================================
  if (pageMode === 'admin-dashboard') {
    const activeTab = params.get('tab') === 'repairs' ? 'repairs' : 'overview';

    AUTH.renderShell(
      user,
      activeTab === 'repairs' ? 'repairs' : 'dashboard',
      activeTab === 'repairs' ? 'จัดการรายการแจ้งซ่อม' : 'Dashboard ภาพรวมระบบ',
      activeTab === 'repairs'
        ? 'ตรวจสอบคำขอแจ้งซ่อมทั้งหมด มอบหมายงานให้ช่าง และติดตามสถานะ'
        : 'สรุปภาพรวมงานแจ้งซ่อมอุปกรณ์และครุภัณฑ์ทั้งหมดในวิทยาลัย'
    );

    const overviewEl = document.getElementById('admin-overview-section');
    const repairsEl = document.getElementById('admin-repairs-section');

    function showSection(tab) {
      if (tab === 'repairs') {
        overviewEl.style.display = 'none';
        repairsEl.style.display = 'block';
      } else {
        overviewEl.style.display = 'block';
        repairsEl.style.display = 'none';
      }
    }

    function openAssignModal(repairId) {
      const r = DB.getRepairById(repairId);
      if (!r) return;
      const techs = DB.getUsersByRole(DB.ROLES.TECHNICIAN).filter((t) => t.status !== 'inactive');

      document.getElementById('assign-repair-id').value = r.id;
      document.getElementById('assign-ticket-info').textContent =
        `${r.ticketNo} — ${r.equipmentName} (${r.roomName})`;

      const techSel = document.getElementById('assign-tech-select');
      techSel.innerHTML =
        '<option value="">-- เลือกเจ้าหน้าที่ซ่อม --</option>' +
        techs
          .map(
            (t) =>
              `<option value="${t.id}" ${t.id === r.assignedTechId ? 'selected' : ''}>${UI.escapeHTML(t.fullName)} (${UI.escapeHTML(t.specialty || t.department)})</option>`
          )
          .join('');

      UI.openModal('admin-assign-modal');
    }

    function openAdminDetailModal(repairId) {
      const r = DB.getRepairById(repairId);
      if (!r) return;
      const body = document.getElementById('admin-detail-body');

      const timelineHtml = (r.timeline || [])
        .slice()
        .reverse()
        .map(
          (t) => `
          <div class="timeline-item">
            <div class="timeline-head">
              <strong>${UI.escapeHTML(t.status)} • ${UI.escapeHTML(t.actor)}</strong>
              <span>${UI.formatDateTime(t.timestamp)}</span>
            </div>
            <div class="timeline-note">${UI.escapeHTML(t.note)}</div>
          </div>`
        )
        .join('');

      body.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <div>
            <span style="font-size:12.5px;color:#64748b;">เลขที่ใบแจ้งซ่อม</span>
            <h3 style="margin:0;color:#1d4ed8;">${UI.escapeHTML(r.ticketNo)}</h3>
          </div>
          <div style="display:flex;gap:8px;">
            ${UI.urgencyBadge(r.urgency)}
            ${UI.statusBadge(r.status)}
          </div>
        </div>
        <div class="form-grid" style="background:#f8fafc;padding:14px;border-radius:12px;border:1px solid #e2e8f0;margin-bottom:14px;">
          <div><strong>ผู้แจ้ง:</strong> ${UI.escapeHTML(r.userName)} (${UI.escapeHTML(r.userType)})</div>
          <div><strong>วันที่แจ้ง:</strong> ${UI.formatDateTime(r.createdAt)}</div>
          <div><strong>อุปกรณ์:</strong> ${UI.escapeHTML(r.equipmentName)}</div>
          <div><strong>รหัสครุภัณฑ์:</strong> ${UI.escapeHTML(r.assetCode || '-')}</div>
          <div><strong>อาคาร/ห้อง:</strong> ${UI.escapeHTML(r.buildingName)} / ${UI.escapeHTML(r.roomName)}</div>
          <div><strong>ช่างผู้รับผิดชอบ:</strong> ${UI.escapeHTML(r.assignedTechName || 'ยังไม่มอบหมาย')}</div>
        </div>
        <div style="margin-bottom:14px;">
          <strong>อาการเสีย:</strong>
          <p style="margin:4px 0 0;">${UI.escapeHTML(r.description)}</p>
        </div>
        ${
          r.imageData
            ? `<div style="margin-bottom:14px;"><strong>รูปภาพแนบ:</strong><img src="${r.imageData}" alt="รูปอุปกรณ์" class="detail-img-preview" style="margin-top:8px;" /></div>`
            : ''
        }
        ${
          r.repairNote
            ? `<div style="margin-bottom:14px;padding:12px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;">
                <strong style="color:#15803d;">ผลการซ่อม:</strong>
                <div>${UI.escapeHTML(r.repairNote)}</div>
                ${r.partsUsed ? `<div style="font-size:13px;margin-top:4px;">อะไหล่ที่ใช้: ${UI.escapeHTML(r.partsUsed)}</div>` : ''}
              </div>`
            : ''
        }
        <div>
          <strong style="display:block;margin-bottom:8px;">ไทม์ไลน์การดำเนินงาน</strong>
          <div class="timeline-list">${timelineHtml}</div>
        </div>
      `;
      UI.openModal('admin-detail-modal');
    }

    function renderOverview() {
      const repairs = DB.getRepairs();
      const stats = DB.getStats(repairs);

      document.getElementById('stat-total').textContent = stats.total;
      document.getElementById('stat-pending').textContent = stats.pending;
      document.getElementById('stat-progress').textContent = stats.inProgress;
      document.getElementById('stat-completed').textContent = stats.completed;

      const alertBanner = document.getElementById('unassigned-alert');
      if (stats.unassigned > 0) {
        alertBanner.style.display = 'flex';
        document.getElementById('unassigned-count-text').textContent =
          `มีคำขอแจ้งซ่อมใหม่ ${stats.unassigned} รายการ ที่ยังไม่ได้มอบหมายเจ้าหน้าที่ซ่อม`;
      } else {
        alertBanner.style.display = 'none';
      }

      // Category breakdown bars
      const catContainer = document.getElementById('overview-category-bars');
      const entries = Object.entries(stats.byCategory).sort((a, b) => b[1] - a[1]);
      const maxVal = Math.max(1, ...entries.map((e) => e[1]));
      catContainer.innerHTML = entries.length
        ? entries
            .map(([name, count]) => {
              const pct = Math.round((count / maxVal) * 100);
              return `
                <div>
                  <div class="chart-row-head">
                    <span>${UI.escapeHTML(name)}</span>
                    <span>${count} งาน</span>
                  </div>
                  <div class="chart-track"><div class="chart-fill" style="width:${pct}%"></div></div>
                </div>
              `;
            })
            .join('')
        : '<div style="color:#64748b;">ยังไม่มีข้อมูล</div>';

      // Technician workload summary
      const techs = DB.getUsersByRole(DB.ROLES.TECHNICIAN);
      const techBox = document.getElementById('overview-tech-load');
      techBox.innerHTML = techs
        .map((t) => {
          const jobs = DB.getRepairsByTechnician(t.id);
          const active = jobs.filter((j) => j.status !== DB.STATUS.COMPLETED).length;
          const done = jobs.filter((j) => j.status === DB.STATUS.COMPLETED).length;
          return `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fbff;">
              <div>
                <div style="font-weight:700;">${UI.escapeHTML(t.fullName)}</div>
                <div style="font-size:12px;color:#64748b;">${UI.escapeHTML(t.specialty || t.department)}</div>
              </div>
              <div style="text-align:right;font-size:12.5px;">
                <span class="badge badge-progress">ค้าง ${active}</span>
                <span class="badge badge-completed" style="margin-left:4px;">เสร็จ ${done}</span>
              </div>
            </div>
          `;
        })
        .join('');

      // Recent repairs table
      const recentTbody = document.getElementById('overview-recent-tbody');
      recentTbody.innerHTML = repairs
        .slice(0, 6)
        .map(
          (r) => `
          <tr>
            <td><strong>${UI.escapeHTML(r.ticketNo)}</strong></td>
            <td>${UI.escapeHTML(r.equipmentName)}</td>
            <td>${UI.escapeHTML(r.roomName)}</td>
            <td>${UI.escapeHTML(r.userName)}</td>
            <td>${r.assignedTechName ? UI.escapeHTML(r.assignedTechName) : '<span style="color:#dc2626;font-weight:700;">ยังไม่มอบหมาย</span>'}</td>
            <td>${UI.statusBadge(r.status)}</td>
            <td>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-outline btn-sm btn-ov-detail" data-id="${r.id}">ดู</button>
                <button type="button" class="btn btn-primary btn-sm btn-ov-assign" data-id="${r.id}">${r.assignedTechId ? 'เปลี่ยนช่าง' : 'มอบหมายช่าง'}</button>
              </div>
            </td>
          </tr>
        `
        )
        .join('');

      recentTbody.querySelectorAll('.btn-ov-detail').forEach((b) =>
        b.addEventListener('click', () => openAdminDetailModal(b.dataset.id))
      );
      recentTbody.querySelectorAll('.btn-ov-assign').forEach((b) =>
        b.addEventListener('click', () => openAssignModal(b.dataset.id))
      );
    }

    function renderAllRepairs() {
      const q = (document.getElementById('rep-filter-search').value || '').trim().toLowerCase();
      const st = document.getElementById('rep-filter-status').value;
      const bId = document.getElementById('rep-filter-building').value;

      const list = DB.getRepairs().filter((r) => {
        const matchSt = !st || r.status === st;
        const matchB = !bId || r.buildingId === bId;
        const matchQ =
          !q ||
          r.ticketNo.toLowerCase().includes(q) ||
          r.equipmentName.toLowerCase().includes(q) ||
          r.userName.toLowerCase().includes(q) ||
          r.roomName.toLowerCase().includes(q);
        return matchSt && matchB && matchQ;
      });

      const tbody = document.getElementById('admin-repairs-tbody');
      if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state">ไม่พบรายการแจ้งซ่อม</div></td></tr>`;
        return;
      }

      tbody.innerHTML = list
        .map(
          (r) => `
          <tr>
            <td>
              <strong>${UI.escapeHTML(r.ticketNo)}</strong>
              <div style="margin-top:3px;">${UI.urgencyBadge(r.urgency)}</div>
            </td>
            <td>
              ${
                r.imageData
                  ? `<img src="${r.imageData}" alt="รูปอุปกรณ์" class="thumb-img btn-rep-detail" data-id="${r.id}" />`
                  : '<span style="font-size:12px;color:#94a3b8;">ไม่มีรูป</span>'
              }
            </td>
            <td>
              <div style="font-weight:700;">${UI.escapeHTML(r.equipmentName)}</div>
              <div style="font-size:12px;color:#64748b;">${UI.escapeHTML(r.category)}</div>
            </td>
            <td>
              <div>${UI.escapeHTML(r.buildingName)}</div>
              <div style="font-size:12px;color:#64748b;">${UI.escapeHTML(r.roomName)}</div>
            </td>
            <td>
              <div>${UI.escapeHTML(r.userName)}</div>
              <div style="font-size:12px;color:#64748b;">${UI.formatDateShort(r.createdAt)}</div>
            </td>
            <td>${r.assignedTechName ? UI.escapeHTML(r.assignedTechName) : '<span style="color:#dc2626;font-weight:700;">รอมอบหมาย</span>'}</td>
            <td>${UI.statusBadge(r.status)}</td>
            <td>
              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                <button type="button" class="btn btn-outline btn-sm btn-rep-detail" data-id="${r.id}">รายละเอียด</button>
                <button type="button" class="btn btn-primary btn-sm btn-rep-assign" data-id="${r.id}">มอบหมายช่าง</button>
                <button type="button" class="btn btn-outline-danger btn-sm btn-rep-del" data-id="${r.id}">ลบ</button>
              </div>
            </td>
          </tr>
        `
        )
        .join('');

      tbody.querySelectorAll('.btn-rep-detail').forEach((b) =>
        b.addEventListener('click', () => openAdminDetailModal(b.dataset.id))
      );
      tbody.querySelectorAll('.btn-rep-assign').forEach((b) =>
        b.addEventListener('click', () => openAssignModal(b.dataset.id))
      );
      tbody.querySelectorAll('.btn-rep-del').forEach((b) =>
        b.addEventListener('click', () => {
          if (confirm('ยืนยันการลบรายการแจ้งซ่อมนี้?')) {
            DB.deleteRepair(b.dataset.id, user);
            UI.toast('ลบรายการแจ้งซ่อมเรียบร้อยแล้ว', 'info');
            renderOverview();
            renderAllRepairs();
          }
        })
      );
    }

    // Populate building filter
    const bSel = document.getElementById('rep-filter-building');
    bSel.innerHTML =
      '<option value="">ทุกอาคาร</option>' +
      DB.getBuildings().map((b) => `<option value="${b.id}">${UI.escapeHTML(b.name)}</option>`).join('');

    ['rep-filter-search', 'rep-filter-status', 'rep-filter-building'].forEach((id) => {
      document.getElementById(id).addEventListener(id.includes('search') ? 'input' : 'change', renderAllRepairs);
    });

    document.getElementById('admin-assign-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const repairId = document.getElementById('assign-repair-id').value;
      const techId = document.getElementById('assign-tech-select').value;
      if (!techId) {
        UI.toast('กรุณาเลือกเจ้าหน้าที่ซ่อม', 'error');
        return;
      }
      DB.assignTechnician(repairId, techId, user.fullName, user);
      UI.closeModal('admin-assign-modal');
      UI.toast('มอบหมายงานให้เจ้าหน้าที่ซ่อมเรียบร้อยแล้ว', 'success');
      renderOverview();
      renderAllRepairs();
    });

    bindModalClose();
    showSection(activeTab);
    renderOverview();
    renderAllRepairs();
  }

  // =========================================================
  // PAGE 2: admin-users.html
  // =========================================================
  if (pageMode === 'admin-users') {
    const roleFilterParam = params.get('role') || '';
    const isTechPage = roleFilterParam === DB.ROLES.TECHNICIAN;

    AUTH.renderShell(
      user,
      isTechPage ? 'technicians' : 'users',
      isTechPage ? 'จัดการเจ้าหน้าที่ซ่อม' : 'จัดการบัญชีผู้ใช้งาน',
      'เพิ่ม ลบ แก้ไขข้อมูลนักเรียน ครู เจ้าหน้าที่ซ่อม และผู้ดูแลระบบ'
    );

    let currentRoleFilter = roleFilterParam;
    const roleTabs = document.querySelectorAll('[data-role-tab]');
    const searchInput = document.getElementById('user-search');

    function syncRoleTabs() {
      roleTabs.forEach((btn) => btn.classList.toggle('active', btn.dataset.roleTab === currentRoleFilter));
    }

    function openUserModal(editId) {
      const form = document.getElementById('admin-user-form');
      form.reset();
      document.getElementById('au-id').value = '';
      document.getElementById('au-modal-title').textContent = 'เพิ่มบัญชีผู้ใช้งานใหม่';
      document.getElementById('au-password-hint').textContent = '* กำหนดรหัสผ่านเริ่มต้น';

      if (editId) {
        const u = DB.getUserById(editId);
        if (!u) return;
        document.getElementById('au-modal-title').textContent = `แก้ไขผู้ใช้งาน: ${u.username}`;
        document.getElementById('au-id').value = u.id;
        document.getElementById('au-username').value = u.username;
        document.getElementById('au-role').value = u.role;
        document.getElementById('au-usertype').value = u.userType;
        document.getElementById('au-fullname').value = u.fullName;
        document.getElementById('au-department').value = u.department || '';
        document.getElementById('au-specialty').value = u.specialty || '';
        document.getElementById('au-phone').value = u.phone || '';
        document.getElementById('au-email').value = u.email || '';
        document.getElementById('au-status').value = u.status || 'active';
        document.getElementById('au-password-hint').textContent = '(เว้นว่างไว้หากไม่ต้องการเปลี่ยนรหัสผ่าน)';
      } else if (currentRoleFilter) {
        document.getElementById('au-role').value = currentRoleFilter;
        document.getElementById('au-usertype').value =
          currentRoleFilter === 'TECHNICIAN' ? 'เจ้าหน้าที่ซ่อมบำรุง' : currentRoleFilter === 'ADMIN' ? 'ผู้ดูแลระบบ' : 'นักเรียน';
      }

      UI.openModal('admin-user-modal');
    }

    function renderUsers() {
      const q = (searchInput.value || '').trim().toLowerCase();
      const list = DB.getUsers().filter((u) => {
        const matchRole = !currentRoleFilter || u.role === currentRoleFilter;
        const matchQ =
          !q ||
          u.username.toLowerCase().includes(q) ||
          u.fullName.toLowerCase().includes(q) ||
          (u.department || '').toLowerCase().includes(q);
        return matchRole && matchQ;
      });

      const tbody = document.getElementById('admin-users-tbody');
      if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state">ไม่พบข้อมูลผู้ใช้งาน</div></td></tr>`;
        return;
      }

      tbody.innerHTML = list
        .map(
          (u) => `
          <tr>
            <td><strong>${UI.escapeHTML(u.username)}</strong></td>
            <td>
              <div style="font-weight:700;">${UI.escapeHTML(u.fullName)}</div>
              <div style="font-size:12px;color:#64748b;">${UI.escapeHTML(u.email || '-')}</div>
            </td>
            <td>
              <span class="badge ${u.role === 'ADMIN' ? 'badge-progress' : u.role === 'TECHNICIAN' ? 'badge-pending' : 'badge-completed'}">
                ${UI.escapeHTML(u.userType || u.role)}
              </span>
            </td>
            <td>
              <div>${UI.escapeHTML(u.department || '-')}</div>
              ${u.specialty ? `<div style="font-size:12px;color:#2563eb;">เชี่ยวชาญ: ${UI.escapeHTML(u.specialty)}</div>` : ''}
            </td>
            <td>${UI.escapeHTML(u.phone || '-')}</td>
            <td>
              <span style="font-weight:700;color:${u.status === 'inactive' ? '#dc2626' : '#16a34a'};">
                ${u.status === 'inactive' ? 'ระงับใช้งาน' : 'ปกติ'}
              </span>
            </td>
            <td>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-outline btn-sm btn-edit-user" data-id="${u.id}">แก้ไข</button>
                ${
                  u.id === user.id
                    ? '<span style="font-size:12px;color:#64748b;padding:4px 6px;">(บัญชีปัจจุบัน)</span>'
                    : `<button type="button" class="btn btn-outline-danger btn-sm btn-del-user" data-id="${u.id}">ลบ</button>`
                }
              </div>
            </td>
          </tr>
        `
        )
        .join('');

      tbody.querySelectorAll('.btn-edit-user').forEach((b) =>
        b.addEventListener('click', () => openUserModal(b.dataset.id))
      );
      tbody.querySelectorAll('.btn-del-user').forEach((b) =>
        b.addEventListener('click', () => {
          if (confirm('ยืนยันการลบบัญชีผู้ใช้งานนี้?')) {
            DB.deleteUser(b.dataset.id);
            UI.toast('ลบผู้ใช้งานเรียบร้อยแล้ว', 'info');
            renderUsers();
          }
        })
      );
    }

    document.getElementById('btn-add-user').addEventListener('click', () => openUserModal(null));

    document.getElementById('au-role').addEventListener('change', function () {
      const ut = document.getElementById('au-usertype');
      if (this.value === 'TECHNICIAN') ut.value = 'เจ้าหน้าที่ซ่อมบำรุง';
      else if (this.value === 'ADMIN') ut.value = 'ผู้ดูแลระบบ';
      else if (ut.value === 'เจ้าหน้าที่ซ่อมบำรุง' || ut.value === 'ผู้ดูแลระบบ') ut.value = 'นักเรียน';
    });

    document.getElementById('admin-user-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const id = document.getElementById('au-id').value;
      const username = document.getElementById('au-username').value.trim();
      const password = document.getElementById('au-password').value.trim();
      const role = document.getElementById('au-role').value;
      const userType = document.getElementById('au-usertype').value;
      const fullName = document.getElementById('au-fullname').value.trim();
      const department = document.getElementById('au-department').value.trim();
      const specialty = document.getElementById('au-specialty').value.trim();
      const phone = document.getElementById('au-phone').value.trim();
      const email = document.getElementById('au-email').value.trim();
      const status = document.getElementById('au-status').value;

      if (!username || !fullName) {
        UI.toast('กรุณากรอก Username และชื่อ-นามสกุล', 'error');
        return;
      }
      if (!id && !password) {
        UI.toast('กรุณากำหนดรหัสผ่านสำหรับผู้ใช้ใหม่', 'error');
        return;
      }

      try {
        const accountType =
          role === 'ADMIN'
            ? 'ADMIN'
            : role === 'TECHNICIAN'
            ? 'TECHNICIAN'
            : userType === 'อาจารย์' || userType === 'ครู'
            ? 'TEACHER'
            : 'STUDENT';

        if (id) {
          const patch = { username, role, accountType, userType, fullName, department, specialty, phone, email, status };
          if (password) patch.password = password;
          DB.updateUser(id, patch);
          UI.toast('แก้ไขข้อมูลผู้ใช้งานเรียบร้อยแล้ว', 'success');
        } else {
          DB.createUser({ username, password, role, accountType, userType, fullName, department, specialty, phone, email, status });
          UI.toast('เพิ่มผู้ใช้งานใหม่เรียบร้อยแล้ว', 'success');
        }
        UI.closeModal('admin-user-modal');
        renderUsers();
      } catch (err) {
        UI.toast(err.message, 'error');
      }
    });

    roleTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        currentRoleFilter = btn.dataset.roleTab;
        syncRoleTabs();
        renderUsers();
      });
    });
    searchInput.addEventListener('input', renderUsers);

    bindModalClose();
    syncRoleTabs();
    renderUsers();
  }

  // =========================================================
  // PAGE 3: admin-rooms.html
  // =========================================================
  if (pageMode === 'admin-rooms') {
    AUTH.renderShell(
      user,
      'rooms',
      'จัดการอาคารและห้องเรียน',
      'เพิ่ม ลบ และแก้ไขข้อมูลอาคาร สถานที่ และห้องเรียนสำหรับระบบแจ้งซ่อม'
    );

    const filterBuildingSel = document.getElementById('room-building-filter');

    function populateBuildingSelects() {
      const buildings = DB.getBuildings();
      const curVal = filterBuildingSel.value;
      filterBuildingSel.innerHTML =
        '<option value="">ทุกอาคาร</option>' +
        buildings.map((b) => `<option value="${b.id}">${UI.escapeHTML(b.name)}</option>`).join('');
      filterBuildingSel.value = curVal;

      const modalSel = document.getElementById('rm-building');
      modalSel.innerHTML = buildings
        .map((b) => `<option value="${b.id}">${UI.escapeHTML(b.name)}</option>`)
        .join('');
    }

    function openBuildingModal(editId) {
      document.getElementById('building-form').reset();
      document.getElementById('bld-id').value = '';
      document.getElementById('bld-modal-title').textContent = 'เพิ่มอาคารใหม่';
      if (editId) {
        const b = DB.getBuildings().find((x) => x.id === editId);
        if (!b) return;
        document.getElementById('bld-modal-title').textContent = 'แก้ไขข้อมูลอาคาร';
        document.getElementById('bld-id').value = b.id;
        document.getElementById('bld-code').value = b.code;
        document.getElementById('bld-name').value = b.name;
        document.getElementById('bld-floors').value = b.floors;
        document.getElementById('bld-desc').value = b.description || '';
      }
      UI.openModal('building-modal');
    }

    function openRoomModal(editId) {
      populateBuildingSelects();
      document.getElementById('room-form').reset();
      document.getElementById('rm-id').value = '';
      document.getElementById('rm-modal-title').textContent = 'เพิ่มห้องเรียน / ห้องปฏิบัติการ';
      if (editId) {
        const r = DB.getRooms().find((x) => x.id === editId);
        if (!r) return;
        document.getElementById('rm-modal-title').textContent = 'แก้ไขข้อมูลห้อง';
        document.getElementById('rm-id').value = r.id;
        document.getElementById('rm-building').value = r.buildingId;
        document.getElementById('rm-name').value = r.name;
        document.getElementById('rm-floor').value = r.floor;
        document.getElementById('rm-type').value = r.type;
      }
      UI.openModal('room-modal');
    }

    function renderBuildingsAndRooms() {
      populateBuildingSelects();
      const buildings = DB.getBuildings();
      const rooms = DB.getRooms();

      const bGrid = document.getElementById('buildings-grid');
      bGrid.innerHTML = buildings
        .map((b) => {
          const roomCount = rooms.filter((r) => r.buildingId === b.id).length;
          return `
            <div class="building-card">
              <div class="building-card-head">
                <div>
                  <span class="building-code">${UI.escapeHTML(b.code)}</span>
                  <h3 style="margin:6px 0 2px;font-size:17px;">${UI.escapeHTML(b.name)}</h3>
                  <div style="font-size:13px;color:#64748b;">${b.floors} ชั้น • ${roomCount} ห้อง</div>
                </div>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn btn-outline btn-sm btn-edit-bld" data-id="${b.id}">แก้ไข</button>
                  <button type="button" class="btn btn-outline-danger btn-sm btn-del-bld" data-id="${b.id}">ลบ</button>
                </div>
              </div>
              <p style="margin:0;font-size:13.5px;color:#475569;">${UI.escapeHTML(b.description || '-')}</p>
            </div>
          `;
        })
        .join('');

      bGrid.querySelectorAll('.btn-edit-bld').forEach((b) =>
        b.addEventListener('click', () => openBuildingModal(b.dataset.id))
      );
      bGrid.querySelectorAll('.btn-del-bld').forEach((b) =>
        b.addEventListener('click', () => {
          if (confirm('การลบอาคารจะลบห้องทั้งหมดในอาคารนี้ด้วย ยืนยันหรือไม่?')) {
            DB.deleteBuilding(b.dataset.id);
            UI.toast('ลบอาคารเรียบร้อยแล้ว', 'info');
            renderBuildingsAndRooms();
          }
        })
      );

      const filterB = filterBuildingSel.value;
      const filteredRooms = filterB ? rooms.filter((r) => r.buildingId === filterB) : rooms;
      const tbody = document.getElementById('rooms-tbody');

      if (filteredRooms.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state">ไม่พบข้อมูลห้องเรียน</div></td></tr>`;
        return;
      }

      tbody.innerHTML = filteredRooms
        .map((r) => {
          const b = buildings.find((x) => x.id === r.buildingId);
          return `
            <tr>
              <td><strong>${UI.escapeHTML(r.name)}</strong></td>
              <td>${UI.escapeHTML(b ? b.name : '-')}</td>
              <td>${UI.escapeHTML(r.floor)}</td>
              <td>${UI.escapeHTML(r.type)}</td>
              <td>
                <div style="display:flex;gap:6px;">
                  <button type="button" class="btn btn-outline btn-sm btn-edit-rm" data-id="${r.id}">แก้ไข</button>
                  <button type="button" class="btn btn-outline-danger btn-sm btn-del-rm" data-id="${r.id}">ลบ</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');

      tbody.querySelectorAll('.btn-edit-rm').forEach((b) =>
        b.addEventListener('click', () => openRoomModal(b.dataset.id))
      );
      tbody.querySelectorAll('.btn-del-rm').forEach((b) =>
        b.addEventListener('click', () => {
          if (confirm('ยืนยันการลบห้องนี้?')) {
            DB.deleteRoom(b.dataset.id);
            UI.toast('ลบห้องเรียนเรียบร้อยแล้ว', 'info');
            renderBuildingsAndRooms();
          }
        })
      );
    }

    document.getElementById('btn-add-building').addEventListener('click', () => openBuildingModal(null));
    document.getElementById('btn-add-room').addEventListener('click', () => openRoomModal(null));
    filterBuildingSel.addEventListener('change', renderBuildingsAndRooms);

    document.getElementById('building-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const id = document.getElementById('bld-id').value;
      const code = document.getElementById('bld-code').value.trim();
      const name = document.getElementById('bld-name').value.trim();
      const floors = Number(document.getElementById('bld-floors').value) || 1;
      const description = document.getElementById('bld-desc').value.trim();

      if (!code || !name) {
        UI.toast('กรุณากรอกรหัสและชื่ออาคาร', 'error');
        return;
      }
      if (id) {
        DB.updateBuilding(id, { code, name, floors, description });
        UI.toast('แก้ไขข้อมูลอาคารเรียบร้อยแล้ว', 'success');
      } else {
        DB.createBuilding({ code, name, floors, description });
        UI.toast('เพิ่มอาคารใหม่เรียบร้อยแล้ว', 'success');
      }
      UI.closeModal('building-modal');
      renderBuildingsAndRooms();
    });

    document.getElementById('room-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const id = document.getElementById('rm-id').value;
      const buildingId = document.getElementById('rm-building').value;
      const name = document.getElementById('rm-name').value.trim();
      const floor = document.getElementById('rm-floor').value.trim();
      const type = document.getElementById('rm-type').value;

      if (!buildingId || !name) {
        UI.toast('กรุณาเลือกอาคารและกรอกชื่อห้อง', 'error');
        return;
      }
      if (id) {
        DB.updateRoom(id, { buildingId, name, floor, type });
        UI.toast('แก้ไขข้อมูลห้องเรียบร้อยแล้ว', 'success');
      } else {
        DB.createRoom({ buildingId, name, floor, type });
        UI.toast('เพิ่มห้องใหม่เรียบร้อยแล้ว', 'success');
      }
      UI.closeModal('room-modal');
      renderBuildingsAndRooms();
    });

    bindModalClose();
    renderBuildingsAndRooms();
  }

  // =========================================================
  // PAGE 4: admin-staff.html
  // =========================================================
  if (pageMode === 'admin-staff') {
    AUTH.renderShell(
      user,
      'staff',
      'จัดการข้อมูลครูและบุคลากร',
      'จัดการรายชื่อและช่องทางติดต่อครู/บุคลากรที่แสดงในหน้าติดต่อสอบถาม'
    );

    const searchInput = document.getElementById('staff-search');

    function openStaffModal(editId) {
      document.getElementById('staff-form').reset();
      document.getElementById('st-id').value = '';
      document.getElementById('st-modal-title').textContent = 'เพิ่มข้อมูลครู / บุคลากร';
      if (editId) {
        const s = DB.getStaff().find((x) => x.id === editId);
        if (!s) return;
        document.getElementById('st-modal-title').textContent = 'แก้ไขข้อมูลครู / บุคลากร';
        document.getElementById('st-id').value = s.id;
        document.getElementById('st-name').value = s.name;
        document.getElementById('st-position').value = s.position;
        document.getElementById('st-department').value = s.department;
        document.getElementById('st-office').value = s.officeRoom || '';
        document.getElementById('st-phone').value = s.phone || '';
        document.getElementById('st-email').value = s.email || '';
        document.getElementById('st-line').value = s.lineId || '';
      }
      UI.openModal('staff-modal');
    }

    function renderStaffTable() {
      const q = (searchInput.value || '').trim().toLowerCase();
      const list = DB.getStaff().filter(
        (s) =>
          !q ||
          s.name.toLowerCase().includes(q) ||
          s.position.toLowerCase().includes(q) ||
          s.department.toLowerCase().includes(q)
      );

      const tbody = document.getElementById('admin-staff-tbody');
      if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">ไม่พบข้อมูลครู / บุคลากร</div></td></tr>`;
        return;
      }

      tbody.innerHTML = list
        .map(
          (s) => `
          <tr>
            <td><strong>${UI.escapeHTML(s.name)}</strong></td>
            <td>${UI.escapeHTML(s.position)}</td>
            <td>${UI.escapeHTML(s.department)}</td>
            <td>
              <div>📱 ${UI.escapeHTML(s.phone || '-')}</div>
              <div style="font-size:12px;color:#64748b;">✉️ ${UI.escapeHTML(s.email || '-')}</div>
            </td>
            <td>${UI.escapeHTML(s.officeRoom || '-')}</td>
            <td>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn btn-outline btn-sm btn-edit-st" data-id="${s.id}">แก้ไข</button>
                <button type="button" class="btn btn-outline-danger btn-sm btn-del-st" data-id="${s.id}">ลบ</button>
              </div>
            </td>
          </tr>
        `
        )
        .join('');

      tbody.querySelectorAll('.btn-edit-st').forEach((b) =>
        b.addEventListener('click', () => openStaffModal(b.dataset.id))
      );
      tbody.querySelectorAll('.btn-del-st').forEach((b) =>
        b.addEventListener('click', () => {
          if (confirm('ยืนยันการลบข้อมูลบุคลากรท่านนี้?')) {
            DB.deleteStaff(b.dataset.id);
            UI.toast('ลบข้อมูลบุคลากรเรียบร้อยแล้ว', 'info');
            renderStaffTable();
          }
        })
      );

      // Incoming messages from users
      const msgs = DB.getMessages();
      const msgBox = document.getElementById('admin-messages-list');
      msgBox.innerHTML = msgs.length
        ? msgs
            .slice(0, 8)
            .map(
              (m) => `
            <div style="padding:12px 14px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fbff;">
              <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                <span><strong>${UI.escapeHTML(m.senderName)}</strong> → ${UI.escapeHTML(m.staffName)}</span>
                <span style="font-size:12px;color:#64748b;">${UI.formatDateTime(m.createdAt)}</span>
              </div>
              <div style="font-weight:700;color:#1d4ed8;margin-top:4px;">${UI.escapeHTML(m.subject)}</div>
              <div style="font-size:13.5px;color:#334155;">${UI.escapeHTML(m.message)}</div>
            </div>`
            )
            .join('')
        : '<div style="color:#64748b;">ยังไม่มีข้อความติดต่อเข้ามา</div>';
    }

    document.getElementById('btn-add-staff').addEventListener('click', () => openStaffModal(null));
    searchInput.addEventListener('input', renderStaffTable);

    document.getElementById('staff-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const id = document.getElementById('st-id').value;
      const data = {
        name: document.getElementById('st-name').value.trim(),
        position: document.getElementById('st-position').value.trim(),
        department: document.getElementById('st-department').value.trim(),
        officeRoom: document.getElementById('st-office').value.trim(),
        phone: document.getElementById('st-phone').value.trim(),
        email: document.getElementById('st-email').value.trim(),
        lineId: document.getElementById('st-line').value.trim()
      };

      if (!data.name || !data.position || !data.department) {
        UI.toast('กรุณากรอกชื่อ ตำแหน่ง และแผนกให้ครบถ้วน', 'error');
        return;
      }

      if (id) {
        DB.updateStaff(id, data);
        UI.toast('แก้ไขข้อมูลบุคลากรเรียบร้อยแล้ว', 'success');
      } else {
        DB.createStaff(data);
        UI.toast('เพิ่มข้อมูลบุคลากรเรียบร้อยแล้ว', 'success');
      }
      UI.closeModal('staff-modal');
      renderStaffTable();
    });

    bindModalClose();
    renderStaffTable();
  }

  // =========================================================
  // PAGE 5: admin-reports.html (Reports & System Settings)
  // =========================================================
  if (pageMode === 'admin-reports') {
    const activeTab = params.get('tab') === 'settings' ? 'settings' : 'reports';

    AUTH.renderShell(
      user,
      activeTab === 'settings' ? 'settings' : 'reports',
      activeTab === 'settings' ? 'ตั้งค่าระบบ' : 'รายงานสรุปและสถิติงานซ่อม',
      activeTab === 'settings'
        ? 'กำหนดค่าข้อมูลวิทยาลัย หมวดหมู่อุปกรณ์ และจัดการฐานข้อมูลจำลอง'
        : 'วิเคราะห์สถิติงานแจ้งซ่อม ประสิทธิภาพเจ้าหน้าที่ และส่งออกรายงาน'
    );

    const reportsEl = document.getElementById('admin-reports-section');
    const settingsEl = document.getElementById('admin-settings-section');

    function showSection(tab) {
      if (tab === 'settings') {
        reportsEl.style.display = 'none';
        settingsEl.style.display = 'block';
      } else {
        reportsEl.style.display = 'block';
        settingsEl.style.display = 'none';
      }
    }

    function renderReports() {
      const repairs = DB.getRepairs();
      const stats = DB.getStats(repairs);
      const completionRate = stats.total ? Math.round((stats.completed / stats.total) * 100) : 0;

      document.getElementById('rep-total').textContent = stats.total;
      document.getElementById('rep-completed').textContent = stats.completed;
      document.getElementById('rep-active').textContent = stats.pending + stats.inProgress;
      document.getElementById('rep-rate').textContent = completionRate + '%';

      // Building bars
      const bEntries = Object.entries(stats.byBuilding).sort((a, b) => b[1] - a[1]);
      const maxB = Math.max(1, ...bEntries.map((e) => e[1]));
      document.getElementById('report-building-bars').innerHTML = bEntries
        .map(
          ([name, count]) => `
          <div>
            <div class="chart-row-head"><span>${UI.escapeHTML(name)}</span><span>${count} รายการ</span></div>
            <div class="chart-track"><div class="chart-fill" style="width:${Math.round((count / maxB) * 100)}%"></div></div>
          </div>`
        )
        .join('');

      // Category bars
      const cEntries = Object.entries(stats.byCategory).sort((a, b) => b[1] - a[1]);
      const maxC = Math.max(1, ...cEntries.map((e) => e[1]));
      document.getElementById('report-category-bars').innerHTML = cEntries
        .map(
          ([name, count]) => `
          <div>
            <div class="chart-row-head"><span>${UI.escapeHTML(name)}</span><span>${count} รายการ</span></div>
            <div class="chart-track"><div class="chart-fill" style="width:${Math.round((count / maxC) * 100)}%"></div></div>
          </div>`
        )
        .join('');

      // Technician Performance Table
      const techs = DB.getUsersByRole(DB.ROLES.TECHNICIAN);
      document.getElementById('report-tech-tbody').innerHTML = techs
        .map((t) => {
          const jobs = DB.getRepairsByTechnician(t.id);
          const s = DB.getStats(jobs);
          const pct = s.total ? Math.round((s.completed / s.total) * 100) : 0;
          return `
            <tr>
              <td><strong>${UI.escapeHTML(t.fullName)}</strong></td>
              <td>${UI.escapeHTML(t.specialty || '-')}</td>
              <td>${s.total}</td>
              <td>${s.pending}</td>
              <td>${s.inProgress}</td>
              <td>${s.completed}</td>
              <td><strong>${pct}%</strong></td>
            </tr>
          `;
        })
        .join('');
    }

    function renderSettings() {
      const s = DB.getSettings();
      document.getElementById('set-sys-name').value = s.systemName || '';
      document.getElementById('set-college-name').value = s.collegeName || '';
      document.getElementById('set-address').value = s.address || '';
      document.getElementById('set-phone').value = s.supportPhone || '';
      document.getElementById('set-email').value = s.supportEmail || '';

      const catWrap = document.getElementById('settings-categories-list');
      catWrap.innerHTML = DB.getCategories()
        .map(
          (c) => `
          <span class="category-chip">
            <span>${c.icon} ${UI.escapeHTML(c.name)}</span>
            <button type="button" class="btn-del-cat" data-id="${c.id}" title="ลบหมวดหมู่">×</button>
          </span>
        `
        )
        .join('');

      catWrap.querySelectorAll('.btn-del-cat').forEach((btn) =>
        btn.addEventListener('click', () => {
          DB.deleteCategory(btn.dataset.id);
          UI.toast('ลบหมวดหมู่อุปกรณ์แล้ว', 'info');
          renderSettings();
        })
      );
    }

    document.getElementById('btn-export-csv').addEventListener('click', function () {
      const repairs = DB.getRepairs();
      const headers = ['เลขที่ใบแจ้งซ่อม', 'ผู้แจ้ง', 'อุปกรณ์', 'หมวดหมู่', 'อาคาร', 'ห้อง', 'ความด่วน', 'ช่างผู้รับผิดชอบ', 'สถานะ', 'ผลการซ่อม', 'วันที่แจ้ง'];
      const rows = repairs.map((r) => [
        r.ticketNo,
        r.userName,
        r.equipmentName,
        r.category,
        r.buildingName,
        r.roomName,
        r.urgency,
        r.assignedTechName || '-',
        r.status,
        (r.repairNote || '').replace(/\r?\n/g, ' '),
        UI.formatDateTime(r.createdAt)
      ]);
      const csvContent =
        '\uFEFF' +
        [headers, ...rows]
          .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
          .join('\r\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `repair-report-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      UI.toast('ส่งออกไฟล์รายงาน CSV เรียบร้อยแล้ว', 'success');
    });

    document.getElementById('btn-print-report').addEventListener('click', () => window.print());

    document.getElementById('system-settings-form').addEventListener('submit', function (e) {
      e.preventDefault();
      DB.updateSettings({
        systemName: document.getElementById('set-sys-name').value.trim(),
        collegeName: document.getElementById('set-college-name').value.trim(),
        address: document.getElementById('set-address').value.trim(),
        supportPhone: document.getElementById('set-phone').value.trim(),
        supportEmail: document.getElementById('set-email').value.trim()
      });
      UI.toast('บันทึกการตั้งค่าระบบเรียบร้อยแล้ว', 'success');
      AUTH.renderShell(user, 'settings', 'ตั้งค่าระบบ', 'กำหนดค่าข้อมูลวิทยาลัย หมวดหมู่อุปกรณ์ และจัดการฐานข้อมูลจำลอง');
    });

    document.getElementById('add-category-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const name = document.getElementById('new-cat-name').value.trim();
      const icon = document.getElementById('new-cat-icon').value.trim() || '🔧';
      if (!name) return;
      DB.createCategory(name, icon);
      document.getElementById('new-cat-name').value = '';
      UI.toast('เพิ่มหมวดหมู่อุปกรณ์ใหม่แล้ว', 'success');
      renderSettings();
    });

    document.getElementById('btn-export-json').addEventListener('click', function () {
      const data = JSON.stringify(DB.exportAllData(), null, 2);
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rms-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      UI.toast('สำรองข้อมูล JSON เรียบร้อยแล้ว', 'success');
    });

    document.getElementById('btn-reset-demo').addEventListener('click', function () {
      if (confirm('ต้องการรีเซ็ตข้อมูลทั้งหมดกลับเป็นค่าเริ่มต้นสำหรับสาธิตระบบใช่หรือไม่?')) {
        DB.resetDemoData();
        UI.toast('รีเซ็ตข้อมูลจำลองกลับเป็นค่าเริ่มต้นแล้ว', 'success');
        renderReports();
        renderSettings();
      }
    });

    showSection(activeTab);
    renderReports();
    renderSettings();
  }

  // =========================================================
  // PAGE 6: admin-security.html (Security Center & Audit Trail)
  // =========================================================
  if (pageMode === 'admin-security') {
    AUTH.renderShell(
      user,
      'security',
      'Security Center (ศูนย์รักษาความปลอดภัย)',
      'ตรวจสอบพฤติกรรมผิดปกติ การคัดกรองรูปภาพ การจำกัดสแปม และ Audit Trail ย้อนหลัง'
    );

    const riskFilter = document.getElementById('sec-risk-filter');
    const decisionFilter = document.getElementById('sec-decision-filter');
    const searchInput = document.getElementById('sec-search');

    function renderSecurityCenter() {
      const logs = DB.getSecurityLogs();
      const users = DB.getUsers();
      const audits = DB.getAuditTrails();
      const aiLogs = DB.getAILogs();

      const anomalies = logs.filter((l) => l.riskLevel !== DB.RISK_LEVELS.NORMAL);
      const pendingReview = logs.filter((l) => l.adminDecision === 'pending');
      const suspendedUsers = users.filter(
        (u) => u.status === 'inactive' || (u.suspendedUntil && new Date(u.suspendedUntil).getTime() > Date.now())
      );
      const flaggedImages = logs.filter((l) => l.imageModeration === 'rejected' || l.imageModeration === 'flagged');

      document.getElementById('sec-total-events').textContent = anomalies.length;
      document.getElementById('sec-pending-review').textContent = pendingReview.length;
      document.getElementById('sec-suspended-users').textContent = suspendedUsers.length;
      document.getElementById('sec-flagged-images').textContent = flaggedImages.length;

      // Filter logs
      const rf = riskFilter.value;
      const df = decisionFilter.value;
      const q = (searchInput.value || '').trim().toLowerCase();

      const filtered = logs.filter((l) => {
        const matchRisk = !rf || l.riskLevel === rf;
        const matchDec = !df || l.adminDecision === df;
        const matchQ =
          !q ||
          (l.userName || '').toLowerCase().includes(q) ||
          (l.eventType || '').toLowerCase().includes(q) ||
          (l.summary || '').toLowerCase().includes(q);
        return matchRisk && matchDec && matchQ;
      });

      const tbody = document.getElementById('sec-events-tbody');
      if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state">ไม่พบเหตุการณ์ที่ตรงกับเงื่อนไข</div></td></tr>`;
      } else {
        tbody.innerHTML = filtered
          .map((l) => {
            const decBadge =
              l.adminDecision === 'approved'
                ? '<span class="badge badge-completed">อนุมัติ / ปกติ</span>'
                : l.adminDecision === 'rejected'
                ? '<span class="badge badge-pending" style="background:#fee2e2;color:#b91c1c;">ปฏิเสธ / ตักเตือน</span>'
                : l.adminDecision === 'suspended'
                ? '<span class="badge badge-pending" style="background:#fee2e2;color:#b91c1c;">ระงับชั่วคราว</span>'
                : '<span class="badge badge-progress">รอ Admin ตรวจสอบ</span>';

            return `
              <tr>
                <td style="white-space:nowrap;font-size:12.5px;color:#64748b;">${UI.formatDateTime(l.createdAt)}</td>
                <td>
                  <div style="font-weight:700;">${UI.escapeHTML(l.userName)}</div>
                  <div style="font-size:11.5px;color:#64748b;">${UI.escapeHTML(l.userRole || '-')}</div>
                </td>
                <td><strong>${UI.escapeHTML(l.eventType)}</strong></td>
                <td>${UI.riskBadge(l.riskLevel)}</td>
                <td style="max-width:280px;">
                  <div>${UI.escapeHTML(l.summary)}</div>
                  ${l.evidenceMasked ? `<div style="font-size:12px;color:#64748b;">หลักฐาน: ${UI.escapeHTML(l.evidenceMasked)}</div>` : ''}
                </td>
                <td>
                  ${decBadge}
                  ${l.reviewedBy ? `<div style="font-size:11.5px;color:#64748b;margin-top:2px;">โดย ${UI.escapeHTML(l.reviewedBy)}</div>` : ''}
                </td>
                <td>
                  <div style="display:flex;gap:5px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-success btn-sm btn-sec-approve" data-id="${l.id}">อนุมัติ</button>
                    <button type="button" class="btn btn-outline btn-sm btn-sec-reject" data-id="${l.id}">ปฏิเสธ</button>
                    ${
                      l.userId && l.userId !== user.id
                        ? `<button type="button" class="btn btn-outline-danger btn-sm btn-sec-suspend" data-id="${l.id}" data-uid="${l.userId}">ระงับชั่วคราว</button>`
                        : ''
                    }
                  </div>
                </td>
              </tr>
            `;
          })
          .join('');

        tbody.querySelectorAll('.btn-sec-approve').forEach((btn) =>
          btn.addEventListener('click', () => {
            const log = DB.updateSecurityLogDecision(btn.dataset.id, 'approved', user, 'ผู้ดูแลตรวจสอบและอนุมัติให้ใช้งานปกติ');
            if (log.userId) {
              DB.updateUser(log.userId, { status: 'active', suspendedUntil: null, suspendReason: '', riskLevel: DB.RISK_LEVELS.NORMAL });
            }
            DB.addAuditTrail({
              actorId: user.id,
              actorName: user.fullName,
              actorRole: user.role,
              action: 'SECURITY_APPROVE',
              targetType: 'SecurityLog',
              targetId: log.id,
              detail: `อนุมัติเหตุการณ์ ${log.eventType} ของ ${log.userName}`
            });
            UI.toast('อนุมัติเหตุการณ์และปรับสถานะบัญชีเป็นปกติแล้ว', 'success');
            renderSecurityCenter();
          })
        );

        tbody.querySelectorAll('.btn-sec-reject').forEach((btn) =>
          btn.addEventListener('click', () => {
            const log = DB.updateSecurityLogDecision(btn.dataset.id, 'rejected', user, 'ผู้ดูแลปฏิเสธคำร้อง/บันทึกการตักเตือน');
            DB.addAuditTrail({
              actorId: user.id,
              actorName: user.fullName,
              actorRole: user.role,
              action: 'SECURITY_REJECT',
              targetType: 'SecurityLog',
              targetId: log.id,
              detail: `ปฏิเสธเหตุการณ์ ${log.eventType} ของ ${log.userName}`
            });
            UI.toast('บันทึกผลการปฏิเสธเหตุการณ์แล้ว', 'info');
            renderSecurityCenter();
          })
        );

        tbody.querySelectorAll('.btn-sec-suspend').forEach((btn) =>
          btn.addEventListener('click', () => {
            if (!confirm('ยืนยันการระงับสิทธิ์การส่งคำร้องชั่วคราว 24 ชั่วโมงสำหรับบัญชีนี้?')) return;
            const log = DB.updateSecurityLogDecision(btn.dataset.id, 'suspended', user, 'ระงับการส่งคำร้องชั่วคราว 24 ชม. โดย Admin');
            DB.updateUser(btn.dataset.uid, {
              riskLevel: DB.RISK_LEVELS.HIGH_RISK,
              suspendedUntil: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
              suspendReason: 'ระงับชั่วคราวโดยผู้ดูแลระบบจากเหตุการณ์ก่อกวน/สแปม'
            });
            DB.addAuditTrail({
              actorId: user.id,
              actorName: user.fullName,
              actorRole: user.role,
              action: 'SECURITY_SUSPEND_USER',
              targetType: 'User',
              targetId: btn.dataset.uid,
              detail: `ระงับสิทธิ์ชั่วคราว 24 ชม. (${log.userName})`
            });
            UI.toast('ระงับการส่งคำร้องชั่วคราว 24 ชม. เรียบร้อยแล้ว', 'warning');
            renderSecurityCenter();
          })
        );
      }

      // Suspended / Restricted Accounts List
      const suspTbody = document.getElementById('sec-suspended-tbody');
      if (suspendedUsers.length === 0) {
        suspTbody.innerHTML = `<tr><td colspan="5"><div class="empty-state" style="padding:18px;">ไม่มีบัญชีที่ถูกจำกัดหรือระงับชั่วคราวในขณะนี้</div></td></tr>`;
      } else {
        suspTbody.innerHTML = suspendedUsers
          .map(
            (u) => `
            <tr>
              <td><strong>${UI.escapeHTML(u.fullName)}</strong> (${UI.escapeHTML(u.username)})</td>
              <td>${UI.escapeHTML(UI.roleLabel(u.role, u.accountType))}</td>
              <td>${UI.escapeHTML(u.suspendReason || 'จำกัดชั่วคราว')}</td>
              <td>${u.suspendedUntil ? UI.formatDateTime(u.suspendedUntil) : 'ระงับโดย Admin'}</td>
              <td>
                <button type="button" class="btn btn-success btn-sm btn-unsuspend" data-uid="${u.id}">ปลดระงับบัญชี</button>
              </td>
            </tr>`
          )
          .join('');

        suspTbody.querySelectorAll('.btn-unsuspend').forEach((btn) =>
          btn.addEventListener('click', () => {
            const target = DB.getUserById(btn.dataset.uid);
            DB.updateUser(btn.dataset.uid, {
              status: 'active',
              suspendedUntil: null,
              suspendReason: '',
              riskLevel: DB.RISK_LEVELS.NORMAL
            });
            DB.addAuditTrail({
              actorId: user.id,
              actorName: user.fullName,
              actorRole: user.role,
              action: 'UNSUSPEND_USER',
              targetType: 'User',
              targetId: btn.dataset.uid,
              detail: `ปลดระงับบัญชี ${target ? target.fullName : btn.dataset.uid}`
            });
            UI.toast('ปลดระงับบัญชีเรียบร้อยแล้ว', 'success');
            renderSecurityCenter();
          })
        );
      }

      // Audit Trail Table
      document.getElementById('sec-audit-tbody').innerHTML = audits
        .slice(0, 30)
        .map(
          (a) => `
          <tr>
            <td style="white-space:nowrap;font-size:12.5px;color:#64748b;">${UI.formatDateTime(a.timestamp)}</td>
            <td><strong>${UI.escapeHTML(a.actorName)}</strong> <span style="font-size:11.5px;color:#64748b;">(${UI.escapeHTML(a.actorRole)})</span></td>
            <td><span class="building-code">${UI.escapeHTML(a.action)}</span></td>
            <td>${UI.escapeHTML(a.targetType)}: ${UI.escapeHTML(a.targetId)}</td>
            <td>${UI.escapeHTML(a.detail)}</td>
          </tr>`
        )
        .join('');

      // AI Logs (Privacy-safe)
      document.getElementById('sec-ailogs-tbody').innerHTML = aiLogs
        .slice(0, 20)
        .map(
          (ai) => `
          <tr>
            <td style="white-space:nowrap;font-size:12.5px;color:#64748b;">${UI.formatDateTime(ai.createdAt)}</td>
            <td>${UI.escapeHTML(ai.userRole)}</td>
            <td><strong>${UI.escapeHTML(ai.actionType)}</strong></td>
            <td>${UI.escapeHTML(ai.topic)}</td>
            <td>${ai.privacyFiltered ? '<span class="risk-pill risk-high">ป้องกันข้อมูลลับ</span>' : '<span class="risk-pill risk-normal">ปกติ</span>'}</td>
          </tr>`
        )
        .join('');
    }

    [riskFilter, decisionFilter, searchInput].forEach((el) => {
      el.addEventListener(el === searchInput ? 'input' : 'change', renderSecurityCenter);
    });

    renderSecurityCenter();
  }
})(window);
