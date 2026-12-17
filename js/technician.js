/**
 * technician.js
 * Handles:
 * - technician-dashboard.html (Dashboard & Technician Profile)
 * - technician-jobs.html (Assigned, Pending, In-Progress jobs + Accept/Complete actions)
 * - technician-history.html (Completed jobs & Repair history)
 */
(function (global) {
  'use strict';

  const DB = global.RMS_DB;
  const AUTH = global.RMS_AUTH;
  const UI = global.RMS_UI;

  const user = AUTH.requireRole([DB.ROLES.TECHNICIAN]);
  if (!user) return;

  const pageMode = document.body.dataset.page;
  const params = new URLSearchParams(window.location.search);

  // Shared Detail & Complete Modals Logic
  function openJobDetailModal(repairId) {
    const r = DB.getRepairById(repairId);
    if (!r || r.assignedTechId !== user.id) return;

    const body = document.getElementById('tech-detail-body');
    if (!body) return;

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
        </div>
      `
      )
      .join('');

    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <div>
          <span style="font-size:13px;color:#64748b;">เลขที่ใบแจ้งซ่อม</span>
          <h3 style="margin:0;color:#1d4ed8;">${UI.escapeHTML(r.ticketNo)}</h3>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          ${UI.urgencyBadge(r.urgency)}
          ${UI.statusBadge(r.status)}
        </div>
      </div>

      <div class="form-grid" style="background:#f8fafc;padding:14px;border-radius:12px;border:1px solid #e2e8f0;margin-bottom:14px;">
        <div><strong>ผู้แจ้งซ่อม:</strong> ${UI.escapeHTML(r.userName)} (${UI.escapeHTML(r.userType)})</div>
        <div><strong>วันที่แจ้ง:</strong> ${UI.formatDateTime(r.createdAt)}</div>
        <div><strong>อุปกรณ์:</strong> ${UI.escapeHTML(r.equipmentName)}</div>
        <div><strong>รหัสครุภัณฑ์:</strong> ${UI.escapeHTML(r.assetCode || '-')}</div>
        <div><strong>หมวดหมู่:</strong> ${UI.escapeHTML(r.category)}</div>
        <div><strong>สถานที่:</strong> ${UI.escapeHTML(r.buildingName)} / ${UI.escapeHTML(r.roomName)}</div>
      </div>

      <div style="margin-bottom:14px;">
        <strong>รายละเอียดอาการเสีย:</strong>
        <p style="margin:4px 0 0;color:#334155;">${UI.escapeHTML(r.description)}</p>
      </div>

      ${
        r.imageData
          ? `<div style="margin-bottom:14px;">
              <strong>รูปภาพอุปกรณ์ที่แนบมา:</strong>
              <img src="${r.imageData}" alt="รูปอุปกรณ์" class="detail-img-preview" style="margin-top:8px;" />
            </div>`
          : `<div style="margin-bottom:14px;font-size:13.5px;color:#64748b;">ผู้แจ้งไม่ได้แนบรูปภาพ</div>`
      }

      ${
        r.repairNote
          ? `<div style="margin-bottom:14px;padding:12px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;">
              <strong style="color:#15803d;">ผลการซ่อมที่บันทึกไว้:</strong>
              <div style="margin-top:4px;">${UI.escapeHTML(r.repairNote)}</div>
              ${r.repairedEquipment ? `<div style="font-size:13px;margin-top:4px;"><strong>อุปกรณ์ที่ซ่อมเสร็จ:</strong> ${UI.escapeHTML(r.repairedEquipment)}</div>` : ''}
              ${r.partsUsed ? `<div style="font-size:13px;"><strong>อะไหล่/วัสดุ:</strong> ${UI.escapeHTML(r.partsUsed)}</div>` : ''}
            </div>`
          : ''
      }

      <div>
        <strong style="display:block;margin-bottom:8px;">ประวัติการดำเนินงาน</strong>
        <div class="timeline-list">${timelineHtml}</div>
      </div>
    `;

    UI.openModal('tech-detail-modal');
  }

  function openCompleteModal(repairId) {
    const r = DB.getRepairById(repairId);
    if (!r || r.assignedTechId !== user.id) return;

    document.getElementById('comp-repair-id').value = r.id;
    document.getElementById('comp-ticket-label').textContent = `${r.ticketNo} — ${r.equipmentName}`;
    document.getElementById('comp-repaired-eq').value = r.repairedEquipment || `${r.equipmentName}${r.assetCode ? ' (' + r.assetCode + ')' : ''}`;
    document.getElementById('comp-parts').value = r.partsUsed || '';
    document.getElementById('comp-note').value = r.repairNote || '';
    UI.openModal('tech-complete-modal');
  }

  function acceptRepairJob(repairId, onDone) {
    DB.updateRepairStatus(repairId, DB.STATUS.IN_PROGRESS, {
      actorName: user.fullName,
      timelineNote: `เจ้าหน้าที่ซ่อม (${user.fullName}) รับงานและกำลังดำเนินการซ่อม`
    });
    UI.toast('รับงานซ่อมเรียบร้อย สถานะเปลี่ยนเป็น "กำลังซ่อม"', 'success');
    if (onDone) onDone();
  }

  function bindGlobalModals(refreshCallback) {
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => UI.closeModal(btn.dataset.closeModal));
    });

    const completeForm = document.getElementById('tech-complete-form');
    if (completeForm) {
      completeForm.addEventListener('submit', function (e) {
        e.preventDefault();
        const repairId = document.getElementById('comp-repair-id').value;
        const repairedEquipment = document.getElementById('comp-repaired-eq').value.trim();
        const partsUsed = document.getElementById('comp-parts').value.trim();
        const repairNote = document.getElementById('comp-note').value.trim();

        if (!repairedEquipment || !repairNote) {
          UI.toast('กรุณาระบุอุปกรณ์ที่ซ่อมเสร็จและบันทึกผลการซ่อม', 'error');
          return;
        }

        DB.updateRepairStatus(repairId, DB.STATUS.COMPLETED, {
          actorName: user.fullName,
          repairedEquipment,
          partsUsed,
          repairNote,
          timelineNote: `ซ่อมเสร็จสิ้น: ${repairNote}`
        });

        UI.closeModal('tech-complete-modal');
        UI.toast('บันทึกผลการซ่อมและปิดงานเป็น "ซ่อมเสร็จแล้ว" เรียบร้อย', 'success');
        if (refreshCallback) refreshCallback();
      });
    }
  }

  // =========================================================
  // PAGE 1: technician-dashboard.html
  // =========================================================
  if (pageMode === 'tech-dashboard') {
    const activeTab = params.get('tab') === 'profile' ? 'profile' : 'overview';

    AUTH.renderShell(
      user,
      activeTab === 'profile' ? 'profile' : 'dashboard',
      activeTab === 'profile' ? 'โปรไฟล์เจ้าหน้าที่ซ่อม' : 'Dashboard งานซ่อม',
      activeTab === 'profile'
        ? 'จัดการข้อมูลส่วนตัวและความเชี่ยวชาญของช่าง'
        : 'สรุปงานซ่อมที่ได้รับมอบหมายและงานรอดำเนินการ'
    );

    const overviewEl = document.getElementById('tech-overview-section');
    const profileEl = document.getElementById('tech-profile-section');

    function showTab(tab) {
      if (tab === 'profile') {
        overviewEl.style.display = 'none';
        profileEl.style.display = 'block';
      } else {
        overviewEl.style.display = 'block';
        profileEl.style.display = 'none';
      }
    }

    function renderDashboard() {
      const myJobs = DB.getRepairsByTechnician(user.id);
      const stats = DB.getStats(myJobs);

      document.getElementById('tech-welcome-name').textContent = `สวัสดีช่าง ${user.fullName}`;
      document.getElementById('tech-welcome-sub').textContent =
        `${user.department || 'ศูนย์ซ่อมบำรุง'} • ความเชี่ยวชาญ: ${user.specialty || 'ซ่อมบำรุงทั่วไป'}`;

      document.getElementById('stat-assigned').textContent = stats.total;
      document.getElementById('stat-pending').textContent = stats.pending;
      document.getElementById('stat-progress').textContent = stats.inProgress;
      document.getElementById('stat-completed').textContent = stats.completed;

      const activeJobs = myJobs.filter((r) => r.status !== DB.STATUS.COMPLETED);
      const tbody = document.getElementById('tech-active-tbody');

      if (activeJobs.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6">
              <div class="empty-state">
                <div class="empty-state-icon">✅</div>
                <div>ไม่มีงานซ่อมค้างดำเนินการในขณะนี้</div>
              </div>
            </td>
          </tr>`;
        return;
      }

      tbody.innerHTML = activeJobs
        .map((r) => {
          const actionBtn =
            r.status === DB.STATUS.PENDING
              ? `<button type="button" class="btn btn-warning btn-sm btn-accept-job" data-id="${r.id}">รับงานซ่อม</button>`
              : `<button type="button" class="btn btn-success btn-sm btn-complete-job" data-id="${r.id}">บันทึกผล & เสร็จสิ้น</button>`;

          return `
            <tr>
              <td>
                <strong>${UI.escapeHTML(r.ticketNo)}</strong>
                <div style="margin-top:3px;">${UI.urgencyBadge(r.urgency)}</div>
              </td>
              <td>
                <div style="font-weight:700;">${UI.escapeHTML(r.equipmentName)}</div>
                <div style="font-size:12px;color:#64748b;">${UI.escapeHTML(r.category)}</div>
              </td>
              <td>
                <div>${UI.escapeHTML(r.buildingName)}</div>
                <div style="font-size:12px;color:#64748b;">${UI.escapeHTML(r.roomName)}</div>
              </td>
              <td>${UI.escapeHTML(r.userName)}</td>
              <td>${UI.statusBadge(r.status)}</td>
              <td>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-outline btn-sm btn-view-job" data-id="${r.id}">รายละเอียด</button>
                  ${actionBtn}
                </div>
              </td>
            </tr>
          `;
        })
        .join('');

      tbody.querySelectorAll('.btn-view-job').forEach((b) =>
        b.addEventListener('click', () => openJobDetailModal(b.dataset.id))
      );
      tbody.querySelectorAll('.btn-accept-job').forEach((b) =>
        b.addEventListener('click', () => acceptRepairJob(b.dataset.id, renderDashboard))
      );
      tbody.querySelectorAll('.btn-complete-job').forEach((b) =>
        b.addEventListener('click', () => openCompleteModal(b.dataset.id))
      );
    }

    function populateProfile() {
      const fresh = DB.getUserById(user.id) || user;
      document.getElementById('tp-username').value = fresh.username;
      document.getElementById('tp-fullname').value = fresh.fullName || '';
      document.getElementById('tp-department').value = fresh.department || '';
      document.getElementById('tp-specialty').value = fresh.specialty || '';
      document.getElementById('tp-phone').value = fresh.phone || '';
      document.getElementById('tp-email').value = fresh.email || '';
      document.getElementById('tp-password').value = '';
    }

    document.getElementById('tech-profile-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const fullName = document.getElementById('tp-fullname').value.trim();
      const department = document.getElementById('tp-department').value.trim();
      const specialty = document.getElementById('tp-specialty').value.trim();
      const phone = document.getElementById('tp-phone').value.trim();
      const email = document.getElementById('tp-email').value.trim();
      const password = document.getElementById('tp-password').value.trim();

      if (!fullName) {
        UI.toast('กรุณากรอกชื่อ-นามสกุล', 'error');
        return;
      }

      const patch = { fullName, department, specialty, phone, email };
      if (password) patch.password = password;

      const updated = DB.updateUser(user.id, patch);
      UI.toast('อัปเดตข้อมูลโปรไฟล์ช่างเรียบร้อยแล้ว', 'success');
      AUTH.renderShell(updated, 'profile', 'โปรไฟล์เจ้าหน้าที่ซ่อม', 'จัดการข้อมูลส่วนตัวและความเชี่ยวชาญของช่าง');
      populateProfile();
    });

    bindGlobalModals(renderDashboard);
    showTab(activeTab);
    renderDashboard();
    populateProfile();
  }

  // =========================================================
  // PAGE 2: technician-jobs.html
  // =========================================================
  if (pageMode === 'tech-jobs') {
    const filterParam = params.get('filter') || 'all';
    const menuKey =
      filterParam === 'pending' ? 'pending' : filterParam === 'in_progress' ? 'in-progress' : 'assigned';
    const titleMap = {
      pending: 'งานรอดำเนินการ',
      in_progress: 'งานกำลังซ่อม',
      all: 'งานที่ได้รับมอบหมายทั้งหมด'
    };

    AUTH.renderShell(
      user,
      menuKey,
      titleMap[filterParam] || 'งานที่ได้รับมอบหมาย',
      'ตรวจสอบรายละเอียดอุปกรณ์ รับงานซ่อม และบันทึกผลการซ่อม'
    );

    const searchInput = document.getElementById('tech-job-search');
    const filterBtns = document.querySelectorAll('[data-job-filter]');
    let currentFilter = filterParam;

    function updateFilterButtons() {
      filterBtns.forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.jobFilter === currentFilter);
      });
    }

    function renderJobs() {
      const q = (searchInput.value || '').trim().toLowerCase();
      let list = DB.getRepairsByTechnician(user.id);

      if (currentFilter === 'pending') {
        list = list.filter((r) => r.status === DB.STATUS.PENDING);
      } else if (currentFilter === 'in_progress') {
        list = list.filter((r) => r.status === DB.STATUS.IN_PROGRESS);
      }

      if (q) {
        list = list.filter(
          (r) =>
            r.ticketNo.toLowerCase().includes(q) ||
            r.equipmentName.toLowerCase().includes(q) ||
            r.roomName.toLowerCase().includes(q) ||
            r.userName.toLowerCase().includes(q)
        );
      }

      const container = document.getElementById('tech-jobs-grid');
      if (list.length === 0) {
        container.innerHTML = `
          <div class="card" style="grid-column:1/-1;">
            <div class="empty-state">
              <div class="empty-state-icon">🧰</div>
              <div>ไม่พบรายการงานซ่อมในหมวดนี้</div>
            </div>
          </div>`;
        return;
      }

      container.innerHTML = list
        .map((r) => {
          const actionBtn =
            r.status === DB.STATUS.PENDING
              ? `<button type="button" class="btn btn-warning btn-sm btn-accept" data-id="${r.id}">🔧 รับงาน / เริ่มซ่อม</button>`
              : r.status === DB.STATUS.IN_PROGRESS
              ? `<button type="button" class="btn btn-success btn-sm btn-complete" data-id="${r.id}">✅ บันทึกผล & ซ่อมเสร็จ</button>`
              : `<span style="font-size:12.5px;color:#16a34a;font-weight:700;">ซ่อมเสร็จสิ้นแล้ว</span>`;

          return `
            <article class="job-card">
              <div class="job-card-head">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span class="job-ticket">${UI.escapeHTML(r.ticketNo)}</span>
                  ${UI.urgencyBadge(r.urgency)}
                </div>
                ${UI.statusBadge(r.status)}
              </div>
              <div class="job-card-body">
                ${
                  r.imageData
                    ? `<img src="${r.imageData}" alt="รูปอุปกรณ์" class="job-photo btn-detail-img" data-id="${r.id}" />`
                    : `<div class="job-photo" style="display:flex;align-items:center;justify-content:center;background:#eff6ff;color:#2563eb;font-size:26px;">🛠️</div>`
                }
                <div class="job-info">
                  <h3 class="job-title">${UI.escapeHTML(r.equipmentName)}</h3>
                  <div class="job-loc">📍 ${UI.escapeHTML(r.buildingName)} • ${UI.escapeHTML(r.roomName)}</div>
                  <p class="job-desc">${UI.escapeHTML(r.description)}</p>
                  <div style="margin-top:8px;font-size:12.5px;color:#64748b;">
                    ผู้แจ้ง: <strong>${UI.escapeHTML(r.userName)}</strong> • ${UI.formatDateShort(r.createdAt)}
                  </div>
                </div>
              </div>
              <div class="job-card-footer">
                <button type="button" class="btn btn-outline btn-sm btn-detail" data-id="${r.id}">ดูรายละเอียด / รูปภาพ</button>
                ${actionBtn}
              </div>
            </article>
          `;
        })
        .join('');

      container.querySelectorAll('.btn-detail, .btn-detail-img').forEach((el) =>
        el.addEventListener('click', () => openJobDetailModal(el.dataset.id))
      );
      container.querySelectorAll('.btn-accept').forEach((el) =>
        el.addEventListener('click', () => acceptRepairJob(el.dataset.id, renderJobs))
      );
      container.querySelectorAll('.btn-complete').forEach((el) =>
        el.addEventListener('click', () => openCompleteModal(el.dataset.id))
      );
    }

    filterBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        currentFilter = btn.dataset.jobFilter;
        updateFilterButtons();
        renderJobs();
      });
    });

    searchInput.addEventListener('input', renderJobs);
    bindGlobalModals(renderJobs);
    updateFilterButtons();
    renderJobs();
  }

  // =========================================================
  // PAGE 3: technician-history.html
  // =========================================================
  if (pageMode === 'tech-history') {
    const filterCompletedOnly = params.get('filter') === 'completed';

    AUTH.renderShell(
      user,
      filterCompletedOnly ? 'completed' : 'history',
      filterCompletedOnly ? 'งานซ่อมเสร็จแล้ว' : 'ประวัติการซ่อมของฉัน',
      'ตรวจสอบรายการอุปกรณ์ที่ซ่อมเสร็จแล้วและบันทึกผลการดำเนินการย้อนหลัง'
    );

    const searchInput = document.getElementById('hist-search');
    const statusFilter = document.getElementById('hist-status');
    if (filterCompletedOnly) {
      statusFilter.value = DB.STATUS.COMPLETED;
    }

    function renderHistory() {
      const q = (searchInput.value || '').trim().toLowerCase();
      const st = statusFilter.value;
      const list = DB.getRepairsByTechnician(user.id).filter((r) => {
        const matchStatus = !st || r.status === st;
        const matchText =
          !q ||
          r.ticketNo.toLowerCase().includes(q) ||
          r.equipmentName.toLowerCase().includes(q) ||
          (r.repairedEquipment || '').toLowerCase().includes(q) ||
          (r.repairNote || '').toLowerCase().includes(q);
        return matchStatus && matchText;
      });

      const tbody = document.getElementById('tech-history-tbody');
      if (list.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="7">
              <div class="empty-state">
                <div class="empty-state-icon">📜</div>
                <div>ไม่พบประวัติงานซ่อมที่ตรงกับเงื่อนไข</div>
              </div>
            </td>
          </tr>`;
        return;
      }

      tbody.innerHTML = list
        .map(
          (r) => `
          <tr>
            <td><strong>${UI.escapeHTML(r.ticketNo)}</strong></td>
            <td>
              <div style="font-weight:700;">${UI.escapeHTML(r.repairedEquipment || r.equipmentName)}</div>
              <div style="font-size:12px;color:#64748b;">${UI.escapeHTML(r.roomName)}</div>
            </td>
            <td>${UI.escapeHTML(r.userName)}</td>
            <td style="max-width:260px;">${UI.escapeHTML(r.repairNote || '-')}</td>
            <td>${UI.escapeHTML(r.partsUsed || '-')}</td>
            <td>${UI.statusBadge(r.status)}</td>
            <td>
              <div style="display:flex;gap:6px;align-items:center;">
                <span style="font-size:12px;color:#64748b;">${UI.formatDateShort(r.completedAt || r.updatedAt)}</span>
                <button type="button" class="btn btn-outline btn-sm btn-hist-detail" data-id="${r.id}">ดูข้อมูล</button>
              </div>
            </td>
          </tr>
        `
        )
        .join('');

      tbody.querySelectorAll('.btn-hist-detail').forEach((btn) =>
        btn.addEventListener('click', () => openJobDetailModal(btn.dataset.id))
      );
    }

    searchInput.addEventListener('input', renderHistory);
    statusFilter.addEventListener('change', renderHistory);
    bindGlobalModals(renderHistory);
    renderHistory();
  }
})(window);
