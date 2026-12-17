/**
 * contact.js
 * Directory & messaging page for Users (Students / Teachers) to contact teachers & staff
 */
(function (global) {
  'use strict';

  const DB = global.RMS_DB;
  const AUTH = global.RMS_AUTH;
  const UI = global.RMS_UI;

  const user = AUTH.requireRole([DB.ROLES.USER]);
  if (!user) return;

  AUTH.renderShell(
    user,
    'contact',
    'ติดต่อครูและบุคลากร',
    'รายชื่อช่องทางการติดต่อครูประจำแผนก เจ้าหน้าที่พัสดุ และศูนย์ซ่อมบำรุง'
  );

  const searchInput = document.getElementById('contact-search');
  const deptSelect = document.getElementById('contact-dept');
  const staffGrid = document.getElementById('staff-contact-grid');
  const sentList = document.getElementById('sent-messages-list');

  function populateDepartments() {
    const staff = DB.getStaff();
    const depts = Array.from(new Set(staff.map((s) => s.department).filter(Boolean)));
    deptSelect.innerHTML =
      '<option value="">ทุกแผนก / หน่วยงาน</option>' +
      depts.map((d) => `<option value="${UI.escapeHTML(d)}">${UI.escapeHTML(d)}</option>`).join('');
  }

  function renderStaff() {
    const q = (searchInput.value || '').trim().toLowerCase();
    const dept = deptSelect.value;
    const list = DB.getStaff().filter((s) => {
      const matchDept = !dept || s.department === dept;
      const matchText =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.position.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q);
      return matchDept && matchText;
    });

    if (list.length === 0) {
      staffGrid.innerHTML = `
        <div class="card" style="grid-column:1/-1;">
          <div class="empty-state">
            <div class="empty-state-icon">📞</div>
            <div>ไม่พบข้อมูลครูหรือบุคลากรที่ค้นหา</div>
          </div>
        </div>`;
      return;
    }

    staffGrid.innerHTML = list
      .map(
        (s) => `
        <article class="staff-card">
          <div class="staff-head">
            <div class="staff-avatar">${UI.escapeHTML(s.name.charAt(0))}</div>
            <div>
              <h3 style="margin:0;font-size:16px;">${UI.escapeHTML(s.name)}</h3>
              <div style="font-size:13px;color:#2563eb;font-weight:700;">${UI.escapeHTML(s.position)}</div>
            </div>
          </div>
          <div class="staff-meta-list">
            <div>🏢 แผนก/ฝ่าย: ${UI.escapeHTML(s.department)}</div>
            <div>📍 ห้องทำงาน: ${UI.escapeHTML(s.officeRoom || '-')}</div>
            <div>📱 โทรศัพท์: <strong>${UI.escapeHTML(s.phone || '-')}</strong></div>
            <div>✉️ อีเมล: ${UI.escapeHTML(s.email || '-')}</div>
            <div>💬 LINE ID: ${UI.escapeHTML(s.lineId || '-')}</div>
          </div>
          <div style="margin-top:auto;padding-top:8px;">
            <button type="button" class="btn btn-primary btn-sm btn-open-msg" data-id="${s.id}" data-name="${UI.escapeHTML(s.name)}">
              ✉️ ส่งข้อความติดต่อ
            </button>
          </div>
        </article>
      `
      )
      .join('');

    staffGrid.querySelectorAll('.btn-open-msg').forEach((btn) => {
      btn.addEventListener('click', function () {
        document.getElementById('msg-staff-id').value = this.dataset.id;
        document.getElementById('msg-staff-name').value = this.dataset.name;
        document.getElementById('msg-subject').value = '';
        document.getElementById('msg-body').value = '';
        UI.openModal('contact-msg-modal');
      });
    });
  }

  function renderSentMessages() {
    const msgs = DB.getMessages(user.id);
    if (msgs.length === 0) {
      sentList.innerHTML = `<div class="empty-state" style="padding:20px;">ยังไม่มีประวัติการส่งข้อความ</div>`;
      return;
    }

    sentList.innerHTML = msgs
      .map(
        (m) => `
        <div style="padding:12px 14px;border:1px solid #e2e8f0;border-radius:12px;background:#f8fbff;">
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <strong>ถึง: ${UI.escapeHTML(m.staffName)}</strong>
            <span style="font-size:12px;color:#64748b;">${UI.formatDateTime(m.createdAt)}</span>
          </div>
          <div style="font-weight:700;color:#1d4ed8;margin:4px 0 2px;">${UI.escapeHTML(m.subject)}</div>
          <div style="font-size:13.5px;color:#334155;">${UI.escapeHTML(m.message)}</div>
        </div>
      `
      )
      .join('');
  }

  document.getElementById('contact-msg-form').addEventListener('submit', function (e) {
    e.preventDefault();
    const staffId = document.getElementById('msg-staff-id').value;
    const staffName = document.getElementById('msg-staff-name').value;
    const subject = document.getElementById('msg-subject').value.trim();
    const message = document.getElementById('msg-body').value.trim();

    if (!subject || !message) {
      UI.toast('กรุณากรอกหัวข้อและรายละเอียดข้อความ', 'error');
      return;
    }

    DB.createMessage({
      senderId: user.id,
      senderName: user.fullName,
      staffId,
      staffName,
      subject,
      message
    });

    UI.closeModal('contact-msg-modal');
    UI.toast(`ส่งข้อความถึง ${staffName} เรียบร้อยแล้ว`, 'success');
    renderSentMessages();
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => UI.closeModal(btn.dataset.closeModal));
  });

  searchInput.addEventListener('input', renderStaff);
  deptSelect.addEventListener('change', renderStaff);

  populateDepartments();
  renderStaff();
  renderSentMessages();
})(window);
