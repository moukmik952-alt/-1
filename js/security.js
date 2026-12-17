/**
 * security.js
 * Anti-Spam, Anti-Abuse Detection System & AI Image Screening / Moderation
 * Evaluates risk levels: Normal, Suspicious, High Risk, Under Review.
 * Never permanently auto-bans; notifies Admin in Security Center for final decision.
 */
(function (global) {
  'use strict';

  const DB = global.RMS_DB;
  const R = DB.RISK_LEVELS;

  const INAPPROPRIATE_PATTERNS = [
    /(ควย|เย็ด|เหี้ย|สัส|แม่ง|มึง|กู|อีดอก|ระยำ|ข่มขู่|ฆ่า|ระเบิด)/i,
    /(fuck|shit|bitch|asshole|porn|xxx|casino|สล็อต|พนัน|เว็บพนัน|แทงบอล)/i,
    /(https?:\/\/\S+|bit\.ly\/\S+)/i
  ];

  const REPAIR_RELEVANCE_KEYWORDS = [
    'คอม', 'โน้ตบุ๊ก', 'pc', 'จอ', 'เมาส์', 'คีย์บอร์ด', 'เปิดไม่ติด', 'ค้าง', 'ดับ', 'เสีย', 'พัง',
    'เน็ต', 'ไวไฟ', 'wifi', 'lan', 'อินเทอร์เน็ต', 'switch', 'router', 'สายแลน', 'เชื่อมต่อ',
    'โปรเจคเตอร์', 'projector', 'ไมค์', 'ลำโพง', 'เสียง', 'ภาพ', 'hdmi', 'vga',
    'แอร์', 'พัดลม', 'ไฟ', 'ปลั๊ก', 'สวิตช์', 'เบรกเกอร์', 'หลอดไฟ', 'น้ำหยด', 'ร้อน',
    'เครื่องพิมพ์', 'printer', 'ปริ้น', 'สแกน', 'กระดาษติด', 'หมึก',
    'โต๊ะ', 'เก้าอี้', 'ประตู', 'หน้าต่าง', 'กลอน', 'กระดาน', 'ครุภัณฑ์', 'อุปกรณ์', 'ชำรุด', 'ซ่อม'
  ];

  function tokenize(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^\u0E00-\u0E7Fa-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2);
  }

  function jaccardSimilarity(a, b) {
    const setA = new Set(tokenize(a));
    const setB = new Set(tokenize(b));
    if (setA.size === 0 || setB.size === 0) return 0;
    let inter = 0;
    setA.forEach((x) => {
      if (setB.has(x)) inter += 1;
    });
    const union = setA.size + setB.size - inter;
    return union === 0 ? 0 : inter / union;
  }

  function isGibberishOrSpamText(text) {
    const clean = String(text || '').trim();
    if (clean.length < 6) return { flagged: true, reason: 'รายละเอียดสั้นเกินไปจนไม่สามารถระบุอาการได้' };
    if (/(.)\1{6,}/.test(clean)) return { flagged: true, reason: 'พบการพิมพ์ตัวอักษรซ้ำติดกันผิดปกติ' };
    const uniqueChars = new Set(clean.replace(/\s+/g, '')).size;
    if (clean.length >= 12 && uniqueChars <= 3) {
      return { flagged: true, reason: 'ข้อความมีลักษณะสุ่ม/ซ้ำซาก (Spam pattern)' };
    }
    return { flagged: false, reason: '' };
  }

  function checkUserTemporarySuspension(user) {
    if (!user) return { blocked: false };
    if (user.status === 'inactive') {
      return { blocked: true, reason: 'บัญชีนี้ถูกผู้ดูแลระบบระงับการใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ' };
    }
    if (user.suspendedUntil) {
      const until = new Date(user.suspendedUntil).getTime();
      if (until > Date.now()) {
        const mins = Math.ceil((until - Date.now()) / 60000);
        return {
          blocked: true,
          reason: `ระบบจำกัดการส่งคำร้องชั่วคราวเนื่องจากพบความถี่หรือพฤติกรรมผิดปกติ (รออีกประมาณ ${mins} นาที หรือติดต่อ Admin ตรวจสอบ)`
        };
      }
    }
    return { blocked: false };
  }

  /**
   * AI Image Screening / Moderation
   * Validates magic bytes, resolution, pixel variance, suspicious filenames, and duplicate hashes.
   */
  function screenRepairImage(file, user) {
    return new Promise((resolve) => {
      if (!file) {
        return resolve({ ok: true, riskLevel: R.NORMAL, status: 'none', reason: '', imageData: '', imageHash: '' });
      }

      const fileName = String(file.name || '').toLowerCase();
      if (!file.type || !file.type.startsWith('image/')) {
        logSecurity(user, 'Image Moderation', R.HIGH_RISK, 'อัปโหลดไฟล์ที่ไม่ใช่รูปภาพ', fileName, 'rejected');
        return resolve({
          ok: false,
          riskLevel: R.HIGH_RISK,
          status: 'rejected',
          reason: 'ปฏิเสธไฟล์: รองรับเฉพาะไฟล์รูปภาพที่ถูกต้อง (JPG, PNG, WEBP) เท่านั้น'
        });
      }

      if (file.size > 5 * 1024 * 1024) {
        return resolve({
          ok: false,
          riskLevel: R.SUSPICIOUS,
          status: 'rejected',
          reason: 'ขนาดไฟล์รูปภาพใหญ่เกิน 5 MB กรุณาย่อขนาดภาพก่อนอัปโหลด'
        });
      }

      if (/(porn|nsfw|sex|nude|meme|selfie|casino|hack|payload|script)/i.test(fileName)) {
        logSecurity(user, 'AI Image Screening', R.UNDER_REVIEW, 'ชื่อไฟล์ภาพเข้าข่ายไม่เกี่ยวข้องกับงานซ่อมหรือไม่เหมาะสม', fileName, 'rejected');
        return resolve({
          ok: false,
          riskLevel: R.UNDER_REVIEW,
          status: 'rejected',
          reason: 'ระบบคัดกรองภาพตรวจพบชื่อไฟล์ที่ไม่เหมาะสมหรือไม่เกี่ยวกับอุปกรณ์แจ้งซ่อม'
        });
      }

      // Check magic bytes
      const headerReader = new FileReader();
      headerReader.onerror = () => {
        resolve({ ok: false, riskLevel: R.SUSPICIOUS, status: 'rejected', reason: 'ไม่สามารถตรวจสอบไฟล์ภาพได้' });
      };
      headerReader.onload = function (ev) {
        const bytes = new Uint8Array(ev.target.result);
        const isJPEG = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
        const isPNG = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
        const isGIF = bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46;
        const isWEBP = bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46;

        if (!isJPEG && !isPNG && !isGIF && !isWEBP) {
          logSecurity(user, 'Image Security Check', R.HIGH_RISK, 'ตรวจพบไฟล์ภาพปลอมแปลงนามสกุล (Invalid magic bytes)', fileName, 'rejected');
          return resolve({
            ok: false,
            riskLevel: R.HIGH_RISK,
            status: 'rejected',
            reason: 'ไฟล์รูปภาพไม่ผ่านการตรวจสอบโครงสร้างความปลอดภัย (Magic Bytes ไม่ตรงตามมาตรฐาน)'
          });
        }

        // Load image & analyze dimensions + pixel variance
        const dataReader = new FileReader();
        dataReader.onload = function (imgEv) {
          const img = new Image();
          img.onerror = () => {
            resolve({ ok: false, riskLevel: R.SUSPICIOUS, status: 'rejected', reason: 'ไฟล์รูปภาพเสียหาย ไม่สามารถเปิดอ่านได้' });
          };
          img.onload = function () {
            if (img.width < 60 || img.height < 60) {
              return resolve({
                ok: false,
                riskLevel: R.SUSPICIOUS,
                status: 'rejected',
                reason: 'ความละเอียดของภาพต่ำเกินไป (ต้องไม่น้อยกว่า 60x60 พิกเซล)'
              });
            }

            // Sample canvas to check solid blank image & compress
            const targetW = 720;
            let w = img.width;
            let h = img.height;
            if (w > targetW) {
              h = Math.round((h * targetW) / w);
              w = targetW;
            }
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);

            // Check pixel variance on 32x32 sample
            const sample = ctx.getImageData(0, 0, Math.min(w, 64), Math.min(h, 64)).data;
            let sum = 0;
            let sqSum = 0;
            const count = sample.length / 4;
            for (let i = 0; i < sample.length; i += 4) {
              const lum = 0.299 * sample[i] + 0.587 * sample[i + 1] + 0.114 * sample[i + 2];
              sum += lum;
              sqSum += lum * lum;
            }
            const mean = sum / count;
            const variance = sqSum / count - mean * mean;

            if (variance < 12) {
              logSecurity(user, 'AI Image Screening', R.SUSPICIOUS, 'ภาพที่อัปโหลดเป็นภาพสีเดียว/ภาพว่าง ไม่เห็นรายละเอียดอุปกรณ์', fileName, 'flagged');
              return resolve({
                ok: false,
                riskLevel: R.SUSPICIOUS,
                status: 'rejected',
                reason: 'AI Image Screening: ภาพนี้ดูเหมือนภาพว่างหรือภาพสีเดียว ไม่สามารถใช้ตรวจสอบอาการเสียของอุปกรณ์ได้ กรุณาถ่ายภาพอุปกรณ์ให้ชัดเจน'
              });
            }

            const compressed = canvas.toDataURL('image/jpeg', 0.72);
            const imageHash = DB.sha256(compressed.slice(0, 1500));

            // Check duplicate image spam by same user
            const existingImgs = DB.getRepairImages().filter((x) => x.userId === user.id && x.imageHash === imageHash);
            if (existingImgs.length >= 2) {
              logSecurity(user, 'Duplicate Image Spam', R.UNDER_REVIEW, 'ผู้ใช้อัปโหลดภาพเดิมซ้ำเกิน 2 ครั้ง', `hash:${imageHash.slice(0, 10)}`, 'flagged');
              return resolve({
                ok: true,
                riskLevel: R.UNDER_REVIEW,
                status: 'flagged',
                reason: 'ตรวจพบว่าคุณใช้ภาพเดิมซ้ำหลายครั้ง ระบบจะส่งแจ้งเตือนให้ผู้ดูแลตรวจสอบร่วมด้วย',
                imageData: compressed,
                imageHash: imageHash
              });
            }

            return resolve({
              ok: true,
              riskLevel: R.NORMAL,
              status: 'approved',
              reason: 'ภาพผ่านการคัดกรองเบื้องต้น (เป็นไฟล์ภาพที่ถูกต้องและมีรายละเอียด)',
              imageData: compressed,
              imageHash: imageHash
            });
          };
          img.src = imgEv.target.result;
        };
        dataReader.readAsDataURL(file);
      };
      headerReader.readAsArrayBuffer(file.slice(0, 16));
    });
  }

  function logSecurity(user, eventType, riskLevel, summary, evidenceMasked, imageModeration) {
    const entry = DB.addSecurityLog({
      userId: user ? user.id : '',
      userName: user ? user.fullName : 'Guest',
      userRole: user ? user.role : '',
      eventType,
      riskLevel,
      summary,
      evidenceMasked: String(evidenceMasked || '').slice(0, 120),
      imageModeration: imageModeration || 'none',
      adminDecision: riskLevel === R.NORMAL ? 'approved' : 'pending'
    });

    if (riskLevel === R.HIGH_RISK || riskLevel === R.UNDER_REVIEW || riskLevel === R.SUSPICIOUS) {
      DB.addNotification({
        targetRole: DB.ROLES.ADMIN,
        title: `Security Alert [${riskLevel}]`,
        message: `${user ? user.fullName : 'ผู้ใช้'}: ${summary}`,
        type: riskLevel === R.HIGH_RISK ? 'error' : 'warning'
      });
    }

    return entry;
  }

  /**
   * Evaluate a repair submission before saving to DB.
   */
  function evaluateRepairSubmission(user, payload, imageScreeningResult) {
    const suspCheck = checkUserTemporarySuspension(user);
    if (suspCheck.blocked) {
      return {
        allowed: false,
        riskLevel: R.HIGH_RISK,
        message: suspCheck.reason
      };
    }

    const settings = DB.getSettings();
    const limitCount = Number(settings.rateLimitCount) || 3;
    const limitMinutes = Number(settings.rateLimitMinutes) || 5;
    const combinedText = `${payload.equipmentName || ''} ${payload.description || ''}`.trim();

    // 1. Inappropriate / abusive text
    for (const pat of INAPPROPRIATE_PATTERNS) {
      if (pat.test(combinedText)) {
        logSecurity(user, 'Inappropriate Content', R.HIGH_RISK, 'ตรวจพบถ้อยคำไม่เหมาะสม ลิงก์สแปม หรือเนื้อหาเข้าข่ายก่อกวน', '[MASKED_INAPPROPRIATE_TEXT]', imageScreeningResult?.status);
        return {
          allowed: false,
          riskLevel: R.HIGH_RISK,
          message: 'คำขอไม่ถูกบันทึก: ระบบตรวจพบถ้อยคำไม่เหมาะสมหรือลิงก์สแปม กรุณาใช้ภาษาสุภาพเพื่อแจ้งซ่อมอุปกรณ์'
        };
      }
    }

    // 2. Gibberish / Spam text
    const gib = isGibberishOrSpamText(payload.description);
    if (gib.flagged) {
      logSecurity(user, 'Spam Text Pattern', R.SUSPICIOUS, gib.reason, payload.description.slice(0, 60), imageScreeningResult?.status);
      return {
        allowed: false,
        riskLevel: R.SUSPICIOUS,
        message: `คำขอไม่ถูกบันทึก: ${gib.reason} กรุณาระบุอาการเสียให้ชัดเจน`
      };
    }

    // 3. Rate limiting (High frequency spam)
    const windowMs = limitMinutes * 60 * 1000;
    const recentRepairs = DB.getRepairsByUser(user.id).filter(
      (r) => Date.now() - new Date(r.createdAt).getTime() <= windowMs
    );
    if (recentRepairs.length >= limitCount) {
      // Apply temporary 10-minute cooldown (NOT permanent ban!) and notify Admin
      DB.updateUser(user.id, {
        riskLevel: R.HIGH_RISK,
        suspendedUntil: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        suspendReason: 'ส่งคำร้องถี่เกินกำหนด (Rate Limit)'
      });
      logSecurity(
        user,
        'Rate Limit Exceeded',
        R.HIGH_RISK,
        `ส่งคำขอแจ้งซ่อม ${recentRepairs.length + 1} ครั้งภายใน ${limitMinutes} นาที (จำกัดชั่วคราว 10 นาที และส่งให้ Admin ตรวจสอบ)`,
        `${payload.equipmentName}`,
        imageScreeningResult?.status
      );
      return {
        allowed: false,
        riskLevel: R.HIGH_RISK,
        message: `คุณส่งคำร้องถี่เกินกำหนด (${limitCount} ครั้ง/${limitMinutes} นาที) ระบบได้ระงับการส่งชั่วคราวและแจ้ง Admin เพื่อตรวจสอบแล้ว`
      };
    }

    // 4. Duplicate repair detection (never auto-ban on a single duplicate)
    const openRepairs = DB.getRepairsByUser(user.id).filter((r) => r.status !== DB.STATUS.COMPLETED);
    let duplicateMatch = null;
    for (const old of openRepairs) {
      const sameRoom = old.roomId === payload.roomId;
      const simEquip = jaccardSimilarity(old.equipmentName, payload.equipmentName);
      const simDesc = jaccardSimilarity(old.description, payload.description);
      if (sameRoom && (simEquip >= 0.6 || simDesc >= 0.65)) {
        duplicateMatch = old;
        break;
      }
    }

    if (duplicateMatch && !payload.confirmDuplicate) {
      logSecurity(
        user,
        'Duplicate Repair Detected',
        R.SUSPICIOUS,
        `พบคำขอใกล้เคียงกับใบแจ้งซ่อมเดิม ${duplicateMatch.ticketNo} (ยังเปิดอยู่)`,
        `${payload.equipmentName} @ ${duplicateMatch.ticketNo}`,
        imageScreeningResult?.status
      );
      return {
        allowed: false,
        requireConfirmDuplicate: true,
        duplicateTicketNo: duplicateMatch.ticketNo,
        riskLevel: R.SUSPICIOUS,
        message: `ระบบพบใบแจ้งซ่อมที่ใกล้เคียงกัน (${duplicateMatch.ticketNo}: ${duplicateMatch.equipmentName}) ที่ยังดำเนินการอยู่ หากเป็นการแจ้งปัญหาใหม่จริง กรุณากดยืนยันอีกครั้ง`
      };
    }

    // 5. Off-topic check (soft warning / Under Review if no repair keywords at all)
    const hasRelevance = REPAIR_RELEVANCE_KEYWORDS.some((kw) => combinedText.toLowerCase().includes(kw));
    let finalRisk = R.NORMAL;
    let warningNote = '';

    if (duplicateMatch && payload.confirmDuplicate) {
      finalRisk = R.UNDER_REVIEW;
      warningNote = 'ผู้ใช้ยืนยันส่งคำร้องซ้ำ (ส่งต่อ Admin ตรวจสอบตามขั้นตอน)';
      logSecurity(user, 'Confirmed Duplicate', R.UNDER_REVIEW, warningNote, payload.equipmentName, imageScreeningResult?.status);
    } else if (!hasRelevance) {
      finalRisk = R.UNDER_REVIEW;
      warningNote = 'ข้อความอาจไม่ระบุอุปกรณ์/อาการเสียชัดเจน (ส่งเข้าคิว Under Review โดยไม่ระงับสิทธิ์ผู้ใช้)';
      logSecurity(user, 'Off-Topic / Unclear Content', R.UNDER_REVIEW, warningNote, payload.equipmentName, imageScreeningResult?.status);
    } else if (imageScreeningResult && imageScreeningResult.riskLevel === R.UNDER_REVIEW) {
      finalRisk = R.UNDER_REVIEW;
    } else {
      logSecurity(user, 'Normal Screening', R.NORMAL, `คำร้องแจ้งซ่อม ${payload.equipmentName} ผ่านการตรวจสอบปกติ`, payload.equipmentName, imageScreeningResult?.status);
    }

    return {
      allowed: true,
      riskLevel: finalRisk,
      warningNote: warningNote
    };
  }

  global.RMS_SECURITY = {
    RISK_LEVELS: R,
    checkUserTemporarySuspension,
    screenRepairImage,
    evaluateRepairSubmission,
    logSecurity
  };
})(window);
