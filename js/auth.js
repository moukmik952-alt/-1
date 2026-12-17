/**
 * auth.js
 * Authentication (4 Account Types), Password Hash Verification,
 * Strict Role-Based Access Control (RBAC), Notifications, Audit Trail, and App Shell.
 */
(function (global) {
  'use strict';

  const DB = global.RMS_DB;
  const UI = global.RMS_UI;
  const SESSION_KEY = DB.KEYS.SESSION;
  const FLASH_KEY = 'rms_kktech_flash_msg';

  function isInPagesDir() {
    return window.location.pathname.replace(/\\/g, '/').includes('/pages/');
  }

  function resolvePath(targetFromRoot) {
    return isInPagesDir() ? '../' + targetFromRoot : targetFromRoot;
  }

  function getDashboardPathByRole(role) {
    if (role === DB.ROLES.ADMIN) return 'pages/admin-dashboard.html';
    if (role === DB.ROLES.TECHNICIAN) return 'pages/technician-dashboard.html';
    return 'pages/user-dashboard.html';
  }

  const MENUS = {
    USER: [
      { key: 'dashboard', label: 'หน้าหลัก', href: 'pages/user-dashboard.html', icon: '🏠' },
      { key: 'report', label: 'แจ้งซ่อมใหม่', href: 'pages/report-repair.html', icon: '🛠️' },
      { key: 'my-repairs', label: 'รายการแจ้งซ่อมของฉัน', href: 'pages/user-tracking.html?view=list', icon: '📋' },
      { key: 'tracking', label: 'ติดตามสถานะ', href: 'pages/user-tracking.html?view=status', icon: '🔍' },
      { key: 'contact', label: 'ติดต่อครู / บุคลากร', href: 'pages/contact.html', icon: '📞' },
      { key: 'profile', label: 'โปรไฟล์ของฉัน', href: 'pages/user-dashboard.html?tab=profile', icon: '👤' }
    ],
    TECHNICIAN: [
      { key: 'dashboard', label: 'Dashboard งานซ่อม', href: 'pages/technician-dashboard.html', icon: '📊' },
      { key: 'assigned', label: 'งานที่ได้รับมอบหมาย', href: 'pages/technician-jobs.html?filter=all', icon: '🧰' },
      { key: 'pending', label: 'งานรอดำเนินการ', href: 'pages/technician-jobs.html?filter=pending', icon: '⏳' },
      { key: 'in-progress', label: 'งานกำลังซ่อม', href: 'pages/technician-jobs.html?filter=in_progress', icon: '🔧' },
      { key: 'completed', label: 'งานซ่อมเสร็จแล้ว', href: 'pages/technician-history.html?filter=completed', icon: '✅' },
      { key: 'history', label: 'ประวัติการซ่อม', href: 'pages/technician-history.html', icon: '📜' },
      { key: 'profile', label: 'โปรไฟล์ช่าง', href: 'pages/technician-dashboard.html?tab=profile', icon: '👷' }
    ],
    ADMIN: [
      { key: 'dashboard', label: 'Dashboard ภาพรวม', href: 'pages/admin-dashboard.html', icon: '📈' },
      { key: 'repairs', label: 'จัดการรายการแจ้งซ่อม', href: 'pages/admin-dashboard.html?tab=repairs', icon: '🛠️' },
      { key: 'security', label: 'Security Center', href: 'pages/admin-security.html', icon: '🛡️' },
      { key: 'technicians', label: 'จัดการเจ้าหน้าที่ซ่อม', href: 'pages/admin-users.html?role=TECHNICIAN', icon: '👷' },
      { key: 'users', label: 'จัดการผู้ใช้งาน', href: 'pages/admin-users.html', icon: '👥' },
      { key: 'rooms', label: 'จัดการอาคารและห้อง', href: 'pages/admin-rooms.html', icon: '🏫' },
      { key: 'staff', label: 'จัดการครู / บุคลากร', href: 'pages/admin-staff.html', icon: '🎓' },
      { key: 'reports', label: 'รายงานสรุป', href: 'pages/admin-reports.html', icon: '📑' },
      { key: 'settings', label: 'ตั้งค่าระบบ', href: 'pages/admin-reports.html?tab=settings', icon: '⚙️' }
    ]
  };

  const RMS_AUTH = {
    /**
     * Authenticates user by username OR accountCode (student/teacher/tech/admin code) + password + accountType.
     */
    login: function (identifier, password, selectedAccountType) {
      const cleanId = String(identifier || '').trim();
      const rawPass = String(password || '');

      if (!cleanId || !rawPass) {
        return { ok: false, message: 'กรุณากรอกชื่อผู้ใช้งาน/รหัสประจำตัว และรหัสผ่านให้ครบถ้วน' };
      }

      const user = DB.getUserByIdentifier(cleanId);
      if (!user) {
        return { ok: false, message: 'ไม่พบบัญชีผู้ใช้งานนี้ในระบบ กรุณาตรวจสอบชื่อผู้ใช้หรือรหัสประจำตัวอีกครั้ง' };
      }

      // Check password against salted SHA-256 hash (also tolerate accidental leading/trailing space if trimmed matches)
      const passValid = DB.verifyPassword(rawPass, user) || (rawPass.trim() !== rawPass && DB.verifyPassword(rawPass.trim(), user));
      if (!passValid) {
        DB.addAuditTrail({
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'LOGIN_FAILED',
          targetType: 'Auth',
          targetId: user.username,
          detail: 'กรอกรหัสผ่านไม่ถูกต้อง'
        });
        return { ok: false, message: 'รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง' };
      }

      // Verify selected Account Type matches user's actual accountType
      if (selectedAccountType && user.accountType && user.accountType !== selectedAccountType) {
        const expectedLabel = UI.roleLabel(user.role, user.accountType);
        return {
          ok: false,
          message: `ประเภทบัญชีไม่ตรงกัน! บัญชีนี้เป็น "${expectedLabel}" กรุณาเลือกประเภทบัญชีให้ถูกต้องก่อนเข้าสู่ระบบ`
        };
      }

      if (user.status === 'inactive') {
        return { ok: false, message: 'บัญชีผู้ใช้งานนี้ถูกระงับการใช้งานโดยผู้ดูแลระบบ' };
      }

      const session = {
        userId: user.id,
        username: user.username,
        role: user.role,
        accountType: user.accountType,
        fullName: user.fullName,
        loginAt: new Date().toISOString()
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));

      DB.addAuditTrail({
        actorId: user.id,
        actorName: user.fullName,
        actorRole: user.role,
        action: 'LOGIN_SUCCESS',
        targetType: 'Auth',
        targetId: user.username,
        detail: `เข้าสู่ระบบด้วยประเภท ${UI.roleLabel(user.role, user.accountType)}`
      });

      return {
        ok: true,
        user: user,
        redirectUrl: resolvePath(getDashboardPathByRole(user.role))
      };
    },

    logout: function () {
      const current = this.getSessionUser();
      if (current) {
        DB.addAuditTrail({
          actorId: current.id,
          actorName: current.fullName,
          actorRole: current.role,
          action: 'LOGOUT',
          targetType: 'Auth',
          targetId: current.username,
          detail: 'ออกจากระบบ'
        });
      }
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.setItem(FLASH_KEY, JSON.stringify({ type: 'info', text: 'ออกจากระบบเรียบร้อยแล้ว' }));
      window.location.href = resolvePath('login.html');
    },

    getSessionUser: function () {
      try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.userId) return null;
        const user = DB.getUserById(parsed.userId);
        if (!user || user.status === 'inactive') {
          localStorage.removeItem(SESSION_KEY);
          return null;
        }
        return user;
      } catch (e) {
        return null;
      }
    },

    getDashboardUrl: function (role) {
      return resolvePath(getDashboardPathByRole(role));
    },

    consumeFlash: function () {
      try {
        const raw = sessionStorage.getItem(FLASH_KEY);
        if (!raw) return null;
        sessionStorage.removeItem(FLASH_KEY);
        return JSON.parse(raw);
      } catch (e) {
        return null;
      }
    },

    /**
     * Strict Role-Based Access Control (RBAC)
     */
    requireRole: function (allowedRoles) {
      const user = this.getSessionUser();
      if (!user) {
        sessionStorage.setItem(
          FLASH_KEY,
          JSON.stringify({ type: 'warning', text: 'กรุณาเข้าสู่ระบบก่อนใช้งานหน้านี้' })
        );
        window.location.replace(resolvePath('login.html'));
        return null;
      }

      const allowed = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
      if (!allowed.includes(user.role)) {
        DB.addAuditTrail({
          actorId: user.id,
          actorName: user.fullName,
          actorRole: user.role,
          action: 'ACCESS_DENIED',
          targetType: 'Route',
          targetId: window.location.pathname,
          detail: 'พยายามเข้าถึงหน้าที่ไม่ได้รับอนุญาตตามสิทธิ์บทบาท'
        });
        sessionStorage.setItem(
          FLASH_KEY,
          JSON.stringify({
            type: 'error',
            text: `ไม่มีสิทธิ์เข้าถึงหน้าดังกล่าว (บัญชีของคุณอยู่ในสิทธิ์ ${UI.roleLabel(user.role, user.accountType)})`
          })
        );
        window.location.replace(resolvePath(getDashboardPathByRole(user.role)));
        return null;
      }

      document.documentElement.classList.remove('auth-pending');
      return user;
    },

    renderShell: function (user, activeMenuKey, pageTitle, pageSubtitle) {
      const settings = DB.getSettings();
      const menuItems = MENUS[user.role] || [];
      const sidebarEl = document.getElementById('app-sidebar');
      const topbarEl = document.getElementById('app-topbar');

      if (sidebarEl) {
        const roleBadgeText = UI.roleLabel(user.role, user.accountType);
        const navHtml = menuItems
          .map((item) => {
            const activeClass = item.key === activeMenuKey ? ' active' : '';
            return `
              <a href="${resolvePath(item.href)}" class="sidebar-link${activeClass}" data-menu-key="${item.key}">
                <span class="sidebar-icon">${item.icon}</span>
                <span class="sidebar-text">${UI.escapeHTML(item.label)}</span>
              </a>
            `;
          })
          .join('');

        sidebarEl.innerHTML = `
          <div class="sidebar-brand">
            <img src="${resolvePath('assets/logo.png')}" alt="โลโก้วิทยาลัยเทคโนโลยีขอนแก่น" class="brand-logo" />
            <div class="brand-info">
              <div class="brand-title">${UI.escapeHTML(settings.systemName)}</div>
              <div class="brand-college">${UI.escapeHTML(settings.collegeName)}</div>
            </div>
          </div>

          <div class="sidebar-role-box">
            <span class="role-chip role-${user.role.toLowerCase()}">${UI.escapeHTML(roleBadgeText)}</span>
          </div>

          <nav class="sidebar-nav" aria-label="เมนูหลัก">
            ${navHtml}
          </nav>

          <div class="sidebar-footer">
            <div class="sidebar-user-card">
              <div class="user-avatar">${UI.escapeHTML((user.fullName || user.username).charAt(0))}</div>
              <div class="user-meta">
                <div class="user-name">${UI.escapeHTML(user.fullName)}</div>
                <div class="user-dept">${UI.escapeHTML(user.department || user.userType)}</div>
              </div>
            </div>
            <button type="button" id="btn-logout-sidebar" class="btn-logout">
              <span>🚪</span> ออกจากระบบ
            </button>
          </div>
        `;
      }

      // Notifications for topbar
      const notis = DB.getNotificationsForUser(user);
      const unreadCount = notis.filter((n) => !(n.readBy || []).includes(user.id)).length;
      const notiItemsHtml = notis.length
        ? notis
            .slice(0, 10)
            .map((n) => {
              const unread = !(n.readBy || []).includes(user.id);
              return `
                <div class="noti-item${unread ? ' unread' : ''}">
                  <div style="font-weight:700;color:#1e3a8a;">${UI.escapeHTML(n.title)}</div>
                  <div style="color:#475569;margin-top:2px;">${UI.escapeHTML(n.message)}</div>
                  <div style="font-size:11px;color:#94a3b8;margin-top:3px;">${UI.formatDateTime(n.createdAt)}</div>
                </div>
              `;
            })
            .join('')
        : '<div style="padding:18px;text-align:center;color:#64748b;font-size:13px;">ยังไม่มีการแจ้งเตือน</div>';

      if (topbarEl) {
        topbarEl.innerHTML = `
          <div class="topbar-left">
            <button type="button" id="btn-mobile-menu" class="mobile-menu-btn" aria-label="เปิดเมนู">
              <span></span><span></span><span></span>
            </button>
            <div>
              <h1 class="page-title">${UI.escapeHTML(pageTitle || '')}</h1>
              ${pageSubtitle ? `<p class="page-subtitle">${UI.escapeHTML(pageSubtitle)}</p>` : ''}
            </div>
          </div>
          <div class="topbar-right">
            <div class="noti-wrap">
              <button type="button" id="btn-noti-bell" class="noti-btn" title="การแจ้งเตือน">
                🔔
                <span id="noti-badge-count" class="noti-count${unreadCount > 0 ? ' show' : ''}">${unreadCount}</span>
              </button>
              <div id="noti-dropdown" class="noti-dropdown">
                <div class="noti-head">
                  <span>การแจ้งเตือน (${unreadCount} ใหม่)</span>
                  <button type="button" id="btn-mark-noti-read" class="btn btn-outline btn-sm" style="padding:3px 8px;font-size:11.5px;">อ่านทั้งหมด</button>
                </div>
                <div class="noti-list">${notiItemsHtml}</div>
              </div>
            </div>
            <div class="topbar-college-pill">
              <span class="pulse-dot"></span>
              <span>${UI.escapeHTML(settings.collegeName)}</span>
            </div>
            <button type="button" id="btn-logout-topbar" class="btn btn-outline-danger btn-sm">
              ออกจากระบบ
            </button>
          </div>
        `;
      }

      ['btn-logout-sidebar', 'btn-logout-topbar'].forEach((id) => {
        const btn = document.getElementById(id);
        if (btn) btn.addEventListener('click', () => this.logout());
      });

      const bellBtn = document.getElementById('btn-noti-bell');
      const dropdown = document.getElementById('noti-dropdown');
      const markReadBtn = document.getElementById('btn-mark-noti-read');
      if (bellBtn && dropdown) {
        bellBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          dropdown.classList.toggle('open');
        });
        document.addEventListener('click', (e) => {
          if (!dropdown.contains(e.target) && e.target !== bellBtn) {
            dropdown.classList.remove('open');
          }
        });
      }
      if (markReadBtn) {
        markReadBtn.addEventListener('click', () => {
          DB.markNotificationsRead(user.id);
          const badge = document.getElementById('noti-badge-count');
          if (badge) badge.classList.remove('show');
          document.querySelectorAll('.noti-item.unread').forEach((el) => el.classList.remove('unread'));
          UI.toast('ทำเครื่องหมายว่าอ่านการแจ้งเตือนทั้งหมดแล้ว', 'info');
        });
      }

      let backdrop = document.getElementById('sidebar-backdrop');
      if (!backdrop) {
        backdrop = document.createElement('div');
        backdrop.id = 'sidebar-backdrop';
        backdrop.className = 'sidebar-backdrop';
        document.body.appendChild(backdrop);
      }

      const toggleDrawer = (open) => {
        if (!sidebarEl) return;
        sidebarEl.classList.toggle('open', open);
        backdrop.classList.toggle('show', open);
      };

      const mobileBtn = document.getElementById('btn-mobile-menu');
      if (mobileBtn) {
        mobileBtn.addEventListener('click', () => toggleDrawer(!sidebarEl.classList.contains('open')));
      }
      backdrop.addEventListener('click', () => toggleDrawer(false));

      const flash = this.consumeFlash();
      if (flash && flash.text) {
        setTimeout(() => UI.toast(flash.text, flash.type || 'info'), 120);
      }

      // Mount AI Assistant Widget automatically if module is loaded
      if (global.RMS_AI && typeof global.RMS_AI.mountWidget === 'function') {
        global.RMS_AI.mountWidget(user);
      }
    }
  };

  global.RMS_AUTH = RMS_AUTH;
})(window);
