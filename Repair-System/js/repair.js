/**
 * repair.js
 * Handles:
 * 1) report-repair.html (AI Ticket Classification, AI Image Screening, Anti-Abuse Detection, Create Repair)
 * 2) user-tracking.html (View user's repair list, filter, search, and visual 3-step tracking)
 */
(function (global) {
  'use strict';

  const DB = global.RMS_DB;
  const AUTH = global.RMS_AUTH;
  const UI = global.RMS_UI;
  const SEC = global.RMS_SECURITY;
  const AI = global.RMS_AI;

  const user = AUTH.requireRole([DB.ROLES.USER]);
  if (!user) return;

  const pageMode = document.body.dataset.page;

  // =========================================================
  // PAGE 1: report-repair.html
  // =========================================================
  if (pageMode === 'report-repair') {
    AUTH.renderShell(
      user,
      'report',
      'แจ้งซ่อมอุปกรณ์และครุภัณฑ์',
      'กรอกรายละเอียดอาการเสีย เลือกสถานที่ พร้อมระบบ AI คัดกรองเบื้องต้น'
    );

    const buildingSel = document.getElementById('rep-building');
    const roomSel = document.getElementById('rep-room');
    const catSel = document.getElementById('rep-category');
    const urgencySel = document.getElementById('rep-urgency');
    const fileInput = document.getElementById('rep-image');
    const dropZone = document.getElementById('upload-zone');
    const previewWrap = document.getElementById('upload-preview-wrap');
    const previewImg = document.getElementById('upload-preview-img');
    const previewName = document.getElementById('upload-preview-name');
    const previewStatus = document.getElementById('upload-screening-status');
    const removeImgBtn = document.getElementById('btn-remove-image');
    const aiBox = document.getElementById('ai-screening-box');
    const secBanner = document.getElementById('security-warning-banner');
    const dupWrap = document.getElementById('duplicate-confirm-wrap');
    const dupCheck = document.getElementById('chk-confirm-duplicate');

    let imageScreeningResult = { ok: true, status: 'none', reason: '', imageData: '', imageHash: '' };
    let lastClassification = null;

    // Check if user is under temporary cooldown
    const susp = SEC.checkUserTemporarySuspension(user);
    if (susp.blocked) {
      secBanner.textContent = '⚠️ ' + susp.reason;
      secBanner.style.display = 'block';
    }

    const buildings = DB.getBuildings();
    buildingSel.innerHTML =
      '<option value="">-- เลือกอาคาร --</option>' +
      buildings.map((b) => `<option value="${b.id}">${UI.escapeHTML(b.name)}</option>`).join('');

    const categories = DB.getCategories();
    catSel.innerHTML =
      '<option value="">-- เลือกหมวดหมู่อุปกรณ์ --</option>' +
      categories.map((c) => `<option value="${UI.escapeHTML(c.name)}">${c.icon} ${UI.escapeHTML(c.name)}</option>`).join('');

    function populateRooms(buildingId) {
      if (!buildingId) {
        roomSel.innerHTML = '<option value="">-- กรุณาเลือกอาคารก่อน --</option>';
        roomSel.disabled = true;
        return;
      }
      const rooms = DB.getRooms(buildingId);
      roomSel.disabled = false;
      if (rooms.length === 0) {
        roomSel.innerHTML = '<option value="">-- ไม่มีข้อมูลห้องในอาคารนี้ --</option>';
        return;
      }
      roomSel.innerHTML =
        '<option value="">-- เลือกห้องเรียน / สถานที่ --</option>' +
        rooms.map((r) => `<option value="${r.id}">${UI.escapeHTML(r.name)} (${UI.escapeHTML(r.floor)})</option>`).join('');
    }

    buildingSel.addEventListener('change', () => populateRooms(buildingSel.value));

    function runAIScreening() {
      const eq = document.getElementById('rep-equipment').value.trim();
      const cat = catSel.value;
      const desc = document.getElementById('rep-description').value.trim();

      if (!eq && !desc) {
        UI.toast('กรุณากรอกชื่ออุปกรณ์หรืออาการเสียก่อนให้ AI วิเคราะห์', 'warning');
        return;
      }

      const cls = AI.classifyRepairIssue(eq, cat, desc);
      lastClassification = cls;

      // Auto-suggest urgency if currently normal
      if (cls.urgency && urgencySel.value === 'ปกติ' && cls.urgency !== 'ปกติ') {
        urgencySel.value = cls.urgency;
      }

      DB.addAILog({
        userId: user.id,
        userRole: user.role,
        actionType: 'AI Ticket Screening',
        topic: `${eq || cat}: ${desc.slice(0, 60)}`,
        aiCategory: cls.domain,
        suggestedUrgency: cls.urgency,
        privacyFiltered: false
      });

      const stepsHtml = cls.steps.map((s) => `<li>${UI.escapeHTML(s)}</li>`).join('');
      aiBox.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
          <strong style="color:#1e3a8a;">🤖 ผลการคัดกรองเบื้องต้นโดย AI</strong>
          <span>ความเร่งด่วนแนะนำ: ${UI.urgencyBadge(cls.urgency)}</span>
        </div>
        <div style="font-size:13.5px;margin-bottom:6px;">
          <strong>หมวดงานที่วิเคราะห์ได้:</strong> ${UI.escapeHTML(cls.domain)}<br />
          <strong>ผู้รับผิดชอบที่แนะนำให้ส่งต่อ:</strong> ${UI.escapeHTML(cls.escalation)}
        </div>
        <div style="font-size:13.5px;">
          <strong>แนวทางตรวจเช็กเบื้องต้น:</strong>
          <ul style="margin:4px 0 6px;padding-left:20px;">${stepsHtml}</ul>
        </div>
        <div style="font-size:12px;color:#0369a1;font-weight:600;">📚 แหล่งอ้างอิง: ${UI.escapeHTML(cls.citation)}</div>
        <div style="font-size:11.5px;color:#64748b;margin-top:4px;">⚠️ ${UI.escapeHTML(cls.disclaimer)}</div>
      `;
      aiBox.classList.add('show');
    }

    document.getElementById('btn-ai-screen').addEventListener('click', runAIScreening);

    async function handleFileSelect(file) {
      if (!file) return;
      UI.toast('กำลังตรวจสอบภาพด้วย AI Image Screening...', 'info');
      const res = await SEC.screenRepairImage(file, user);
      if (!res.ok) {
        imageScreeningResult = { ok: false, status: 'rejected', reason: res.reason, imageData: '', imageHash: '' };
        fileInput.value = '';
        previewWrap.classList.remove('show');
        UI.toast(res.reason, 'error');
        return;
      }

      imageScreeningResult = res;
      previewImg.src = res.imageData;
      previewName.textContent = file.name;
      previewStatus.textContent = res.reason;
      previewStatus.style.color = res.riskLevel === SEC.RISK_LEVELS.UNDER_REVIEW ? '#d97706' : '#16a34a';
      previewWrap.classList.add('show');
      UI.toast(res.reason, res.riskLevel === SEC.RISK_LEVELS.UNDER_REVIEW ? 'warning' : 'success');
    }

    dropZone.addEventListener('click', () => fileInput.click());
    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('dragover');
    });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFileSelect(e.dataTransfer.files[0]);
      }
    });

    fileInput.addEventListener('change', () => {
      if (fileInput.files && fileInput.files[0]) {
        handleFileSelect(fileInput.files[0]);
      }
    });

    removeImgBtn.addEventListener('click', () => {
      imageScreeningResult = { ok: true, status: 'none', reason: '', imageData: '', imageHash: '' };
      fileInput.value = '';
      previewImg.src = '';
      previewWrap.classList.remove('show');
    });

    document.getElementById('repair-form').addEventListener('submit', function (e) {
      e.preventDefault();
      const buildingId = buildingSel.value;
      const roomId = roomSel.value;
      const category = catSel.value;
      const equipmentName = document.getElementById('rep-equipment').value.trim();
      const assetCode = document.getElementById('rep-asset-code').value.trim();
      const urgency = urgencySel.value;
      const description = document.getElementById('rep-description').value.trim();

      if (!buildingId || !roomId || !category || !equipmentName || !description) {
        UI.toast('กรุณากรอกข้อมูลที่มีเครื่องหมาย * ให้ครบถ้วน', 'error');
        return;
      }

      // Run Anti-Abuse Detection check
      const freshUser = DB.getUserById(user.id) || user;
      const secEval = SEC.evaluateRepairSubmission(
        freshUser,
        {
          buildingId,
          roomId,
          category,
          equipmentName,
          description,
          confirmDuplicate: dupCheck.checked
        },
        imageScreeningResult
      );

      if (!secEval.allowed) {
        if (secEval.requireConfirmDuplicate) {
          dupWrap.style.display = 'block';
          document.getElementById('duplicate-confirm-text').textContent = secEval.message;
        }
        secBanner.textContent = '⚠️ ' + secEval.message;
        secBanner.style.display = 'block';
        UI.toast(secEval.message, 'warning');
        return;
      }

      if (!lastClassification) {
        lastClassification = AI.classifyRepairIssue(equipmentName, category, description);
      }

      const created = DB.createRepair({
        userId: user.id,
        userName: user.fullName,
        userType: user.userType,
        buildingId,
        roomId,
        category,
        equipmentName,
        assetCode,
        urgency,
        aiCategory: lastClassification.domain,
        aiEscalation: lastClassification.escalation,
        description,
        imageData: imageScreeningResult.imageData || '',
        imageHash: imageScreeningResult.imageHash || '',
        imageModeration: imageScreeningResult.status || 'none',
        imageModerationReason: imageScreeningResult.reason || ''
      });

      UI.toast(`ส่งคำขอแจ้งซ่อมสำเร็จ! เลขที่ใบแจ้งซ่อม ${created.ticketNo}`, 'success');
      setTimeout(() => {
        window.location.href = `user-tracking.html?ticket=${encodeURIComponent(created.id)}`;
      }, 900);
    });
  }

  // =========================================================
  // PAGE 2: user-tracking.html
  // =========================================================
  if (pageMode === 'user-tracking') {
    const params = new URLSearchParams(window.location.search);
    const viewMode = params.get('view') === 'status' ? 'status' : 'list';
    const focusTicketId = params.get('ticket');

    AUTH.renderShell(
      user,
      viewMode === 'status' ? 'tracking' : 'my-repairs',
      viewMode === 'status' ? 'ติดตามสถานะการซ่อม' : 'รายการแจ้งซ่อมของฉัน',
      'ตรวจสอบความคืบหน้าของอุปกรณ์ที่แจ้งซ่อมแบบเรียลไทม์'
    );

    const searchEl = document.getElementById('track-search');
    const statusEl = document.getElementById('track-status');
    const listContainer = document.getElementById('tracking-list');

    function renderStepper(status) {
      const step = status === DB.STATUS.COMPLETED ? 3 : status === DB.STATUS.IN_PROGRESS ? 2 : 1;
      const cls = (n) => (step > n ? 'done' : step === n ? 'current' : '');
      const icon = (n) => (step > n ? '✓' : n);
      return `
        <div class="status-stepper">
          <div class="step-node ${cls(1)}">
            <div class="step-circle">${icon(1)}</div>
            <div>
              <div style="font-weight:800;font-size:13.5px;">1. รอดำเนินการ</div>
              <div style="font-size:12px;">รับคำขอ / รอมอบหมายช่าง</div>
            </div>
          </div>
          <div class="step-node ${cls(2)}">
            <div class="step-circle">${icon(2)}</div>
            <div>
              <div style="font-weight:800;font-size:13.5px;">2. กำลังซ่อม</div>
              <div style="font-size:12px;">เจ้าหน้าที่กำลังดำเนินการ</div>
            </div>
          </div>
          <div class="step-node ${cls(3)}">
            <div class="step-circle">${icon(3)}</div>
            <div>
              <div style="font-weight:800;font-size:13.5px;">3. ซ่อมเสร็จแล้ว</div>
              <div style="font-size:12px;">พร้อมใช้งานตามปกติ</div>
            </div>
          </div>
        </div>
      `;
    }

    function openDetailModal(repairId) {
      const r = DB.getRepairById(repairId);
      if (!r || r.userId !== user.id) return;

      const body = document.getElementById('track-modal-body');
      const timelineHtml = (r.timeline || [])
        .slice()
        .reverse()
        .map(
          (t) => `
            <div class="timeline-item">
              <div class="timeline-head">
                <strong>${UI.escapeHTML(t.status)} • โดย ${UI.escapeHTML(t.actor)}</strong>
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
          ${UI.statusBadge(r.status)}
        </div>

        ${renderStepper(r.status)}

        <div class="form-grid" style="margin-top:14px;background:#f8fafc;padding:14px;border-radius:12px;border:1px solid #e2e8f0;">
          <div><strong>อุปกรณ์:</strong> ${UI.escapeHTML(r.equipmentName)}</div>
          <div><strong>รหัสครุภัณฑ์:</strong> ${UI.escapeHTML(r.assetCode || '-')}</div>
          <div><strong>หมวดหมู่:</strong> ${UI.escapeHTML(r.category)}</div>
          <div><strong>ความเร่งด่วน:</strong> ${UI.urgencyBadge(r.urgency)}</div>
          <div><strong>อาคาร/ห้อง:</strong> ${UI.escapeHTML(r.buildingName)} / ${UI.escapeHTML(r.roomName)}</div>
          <div><strong>ช่างผู้รับผิดชอบ:</strong> ${UI.escapeHTML(r.assignedTechName || 'รอผู้ดูแลมอบหมาย')}</div>
        </div>

        ${
          r.aiCategory
            ? `<div style="margin-top:12px;padding:10px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;font-size:13px;">
                <strong>🤖 การคัดกรองโดย AI:</strong> ${UI.escapeHTML(r.aiCategory)} • แนะนำส่งต่อ: ${UI.escapeHTML(r.aiEscalation || '-')}
              </div>`
            : ''
        }

        <div style="margin-top:14px;">
          <strong>อาการเสียที่แจ้ง:</strong>
          <p style="margin:4px 0 0;color:#334155;">${UI.escapeHTML(r.description)}</p>
        </div>

        ${
          r.repairNote
            ? `<div style="margin-top:12px;padding:12px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;">
                <strong style="color:#15803d;">บันทึกผลการซ่อมจากช่าง:</strong>
                <div style="margin-top:4px;">${UI.escapeHTML(r.repairNote)}</div>
                ${r.partsUsed ? `<div style="font-size:13px;color:#475569;margin-top:4px;">อะไหล่/วัสดุที่ใช้: ${UI.escapeHTML(r.partsUsed)}</div>` : ''}
              </div>`
            : ''
        }

        ${
          r.imageData
            ? `<div style="margin-top:14px;">
                <strong>รูปภาพอุปกรณ์ที่แนบ:</strong>
                <img src="${r.imageData}" alt="รูปอุปกรณ์" class="detail-img-preview" style="margin-top:8px;" />
              </div>`
            : ''
        }

        <div style="margin-top:16px;">
          <strong style="display:block;margin-bottom:8px;">ประวัติการอัปเดตสถานะ</strong>
          <div class="timeline-list">${timelineHtml}</div>
        </div>
      `;
      UI.openModal('track-detail-modal');
    }

    function renderList() {
      const q = (searchEl.value || '').trim().toLowerCase();
      const st = statusEl.value;
      const items = DB.getRepairsByUser(user.id).filter((r) => {
        const matchStatus = !st || r.status === st;
        const matchText =
          !q ||
          r.ticketNo.toLowerCase().includes(q) ||
          r.equipmentName.toLowerCase().includes(q) ||
          r.roomName.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q);
        return matchStatus && matchText;
      });

      if (items.length === 0) {
        listContainer.innerHTML = `
          <div class="card">
            <div class="empty-state">
              <div class="empty-state-icon">🔍</div>
              <div>ไม่พบรายการแจ้งซ่อมที่ตรงกับเงื่อนไข</div>
              <a href="report-repair.html" class="btn btn-primary btn-sm" style="margin-top:12px;">+ แจ้งซ่อมใหม่</a>
            </div>
          </div>`;
        return;
      }

      listContainer.innerHTML = items
        .map((r) => {
          return `
            <article class="tracking-card">
              <div class="tracking-card-top">
                <div>
                  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <span style="font-weight:800;color:#1d4ed8;">${UI.escapeHTML(r.ticketNo)}</span>
                    ${UI.urgencyBadge(r.urgency)}
                    <span style="font-size:12.5px;color:#64748b;">แจ้งเมื่อ ${UI.formatDateTime(r.createdAt)}</span>
                  </div>
                  <h3 style="margin:6px 0 2px;font-size:17px;">${UI.escapeHTML(r.equipmentName)}</h3>
                  <div style="font-size:13.5px;color:#475569;">
                    📍 ${UI.escapeHTML(r.buildingName)} • ${UI.escapeHTML(r.roomName)} | หมวด: ${UI.escapeHTML(r.category)}
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:8px;">
                  ${UI.statusBadge(r.status)}
                  <button type="button" class="btn btn-outline btn-sm btn-view-track" data-id="${r.id}">รายละเอียด</button>
                </div>
              </div>

              ${renderStepper(r.status)}

              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:10px;font-size:13px;color:#475569;">
                <span>👷 ช่างผู้รับผิดชอบ: <strong>${UI.escapeHTML(r.assignedTechName || 'รอผู้ดูแลระบบมอบหมาย')}</strong></span>
                <span>อัปเดตล่าสุด: ${UI.formatDateTime(r.updatedAt)}</span>
              </div>
            </article>
          `;
        })
        .join('');

      listContainer.querySelectorAll('.btn-view-track').forEach((btn) => {
        btn.addEventListener('click', () => openDetailModal(btn.dataset.id));
      });
    }

    searchEl.addEventListener('input', renderList);
    statusEl.addEventListener('change', renderList);

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => UI.closeModal(btn.dataset.closeModal));
    });

    renderList();

    if (focusTicketId) {
      openDetailModal(focusTicketId);
    }
  }
})(window);
