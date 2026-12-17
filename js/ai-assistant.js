/**
 * ai-assistant.js
 * Comprehensive AI Maintenance Assistant, Verified Knowledge Base,
 * Ticket Classification, Public Directory Lookup (Privacy-Safe),
 * and Strict Privacy & Scope Enforcement.
 */
(function (global) {
  'use strict';

  const DB = global.RMS_DB;
  const UI = global.RMS_UI;
  const SEC = global.RMS_SECURITY;

  const OUT_OF_SCOPE_MSG =
    'ขออภัยค่ะ AI ผู้ช่วยนี้ให้บริการเฉพาะข้อมูลที่เกี่ยวข้องกับระบบแจ้งซ่อมและงานซ่อมบำรุงภายในสถานศึกษาเท่านั้น';

  // Explicit non-maintenance topics to reject cleanly with OUT_OF_SCOPE_MSG
  const EXPLICIT_OUT_OF_SCOPE = [
    /(หวย|เลขเด็ด|แทงบอล|สล็อต|พนัน|คาสิโน)/i,
    /(สูตรอาหาร|ทำกับข้าว|ร้านอาหาร|เมนูอาหาร|กินอะไรดี|ชานม|กาแฟ)/i,
    /(ดูหนัง|ฟังเพลง|เนื้อเพลง|ละคร|ซีรีส์|อนิเมะ|เกม|rov|valorant|minecraft)/i,
    /(ดูดวง|โหราศาสตร์|ราศี|ความรัก|จีบ|แฟน|อกหัก)/i,
    /(ราคาหุ้น|คริปโต|bitcoin|forex|ทองคำ|ลงทุน)/i,
    /(พยากรณ์อากาศ|ฝนตกไหม|อุณหภูมิวันนี้|การเมือง|เลือกตั้ง|นายก)/i,
    /(ทำการบ้าน|แก้โจทย์คณิต|แต่งกลอน|แต่งนิทาน|แปลภาษาอังกฤษทั้งบทความ)/i
  ];

  // Strict privacy guard — never reveal passwords, hashes, salts, personal/student/admin codes, or raw DB
  const PRIVACY_VIOLATION_PATTERNS = [
    /(รหัสผ่าน|password|pass\b|พาสเวิร์ด|พาส\b|รหัสเข้า)/i,
    /(รหัสนักเรียน|รหัสประจำตัว|รหัสแอดมิน|รหัสผู้ดูแล|รหัสอาจารย์|รหัสช่าง|studentcode|admincode|accountcode|hash|salt)/i,
    /(ข้อมูลส่วนตัวของ|บัญชีคนอื่น|เบอร์โทร.*(นักเรียน|คนอื่น)|อีเมล.*(นักเรียน|คนอื่น)|ขอดูฐานข้อมูล|dump|localstorage|select\s+\*)/i
  ];

  // Verified Knowledge Base (12 detailed domains + symptom sub-guides)
  const KNOWLEDGE_BASE = [
    {
      id: 'kb_computer_power',
      domain: 'อุปกรณ์คอมพิวเตอร์ (เปิดไม่ติด / เสียงบี๊บ)',
      keywords: ['เปิดไม่ติด', 'ไฟไม่เข้า', 'เสียงบี๊บ', 'beep', 'ไม่บูต', 'บูตไม่ขึ้น', 'psu', 'พาวเวอร์ซัพพลาย', 'คอมดับ', 'โน้ตบุ๊กไม่ติด'],
      escalation: 'เจ้าหน้าที่ซ่อมบำรุง (ด้านไอที / ฮาร์ดแวร์)',
      defaultUrgency: 'เร่งด่วน',
      verifiedSteps: [
        'ตรวจสอบปลั๊กไฟ สาย AC และสวิตช์เครื่องสำรองไฟ (UPS) ว่าเปิดอยู่และไฟเข้าปกติ',
        'สังเกตไฟ LED บนเคสหรือเสียง Beep Code (เช่น ดัง 3 ครั้งมักเกี่ยวข้องกับหน่วยความจำ RAM หรือการ์ดจอ)',
        'ห้ามเปิดฝาเคสเพื่อถอด/เสียบอุปกรณ์ภายในเองในห้องเรียน ให้ปิดสวิตช์ปลั๊กแล้วแจ้งซ่อมพร้อมระบุอาการหรือเสียงบี๊บที่พบ'
      ],
      citation: 'คู่มือซ่อมบำรุงอุปกรณ์ไอที วิทยาลัยเทคโนโลยีขอนแก่น และคู่มือ Dell / HP Hardware POST Diagnostics'
    },
    {
      id: 'kb_computer_os',
      domain: 'อุปกรณ์คอมพิวเตอร์ (จอฟ้า / ค้าง / ช้า / อุปกรณ์ต่อพ่วง)',
      keywords: ['จอฟ้า', 'bsod', 'ค้าง', 'ช้า', 'รีสตาร์ท', 'เมาส์', 'คีย์บอร์ด', 'usb', 'ไวรัส', 'โปรแกรม', 'เข้าโปรแกรมไม่ได้', 'windows', 'คอม', 'pc', 'โน้ตบุ๊ก'],
      escalation: 'เจ้าหน้าที่ซ่อมบำรุง (ด้านไอที) หรืออาจารย์ผู้ควบคุมห้องปฏิบัติการ',
      defaultUrgency: 'ปกติ',
      verifiedSteps: [
        'หากเมาส์หรือคีย์บอร์ดไม่ทำงาน ให้ตรวจสอบสาย USB ด้านหลังเครื่องหรือลองสลับพอร์ต USB ใช้งาน',
        'กรณีเครื่องค้างหรือขึ้นจอฟ้า (Blue Screen) ให้ถ่ายภาพรหัส Stop Code บนหน้าจอแนบมากับใบแจ้งซ่อม',
        'หลีกเลี่ยงการกดปุ่ม Power ค้างเพื่อปิดเครื่องบ่อยครั้งหากไม่จำเป็น และแจ้งช่างเพื่อตรวจเช็กไดรเวอร์หรือฮาร์ดดิสก์'
      ],
      citation: 'คู่มือซ่อมบำรุงห้องปฏิบัติการคอมพิวเตอร์ วิทยาลัยเทคโนโลยีขอนแก่น และ Microsoft Windows Troubleshooter Guide'
    },
    {
      id: 'kb_monitor',
      domain: 'หน้าจอมอนิเตอร์ / การแสดงผล',
      keywords: ['หน้าจอ', 'มอนิเตอร์', 'monitor', 'จอดำ', 'ไม่มีสัญญาณ', 'no signal', 'จอกะพริบ', 'จอเส้น', 'สีเพี้ยน'],
      escalation: 'เจ้าหน้าที่ซ่อมบำรุง (ด้านไอที)',
      defaultUrgency: 'เร่งด่วน',
      verifiedSteps: [
        'ตรวจสอบปุ่มเปิดหน้าจอและสายไฟ AC ของมอนิเตอร์ว่าไฟสถานะติดหรือไม่',
        'ตรวจเช็กสายสัญญาณภาพ (HDMI / VGA / DisplayPort) ทั้งฝั่งจอและฝั่งเครื่อง PC ว่าเสียบแน่น',
        'หากหน้าจอกะพริบ เป็นเส้น หรือขึ้น No Signal ทั้งที่ตัวเครื่องทำงานปกติ ให้ถ่ายภาพหน้าจอและส่งใบแจ้งซ่อม'
      ],
      citation: 'คู่มือตรวจเช็กจอแสดงผล วิทยาลัยเทคโนโลยีขอนแก่น และคู่มือมาตรฐานผู้ผลิต Dell / Acer Monitor'
    },
    {
      id: 'kb_network',
      domain: 'ระบบเครือข่ายและอินเทอร์เน็ต (Wi-Fi / LAN)',
      keywords: ['เน็ต', 'อินเทอร์เน็ต', 'wifi', 'ไวไฟ', 'lan', 'สายแลน', 'switch', 'router', 'access point', 'เชื่อมต่อไม่ได้', 'หลุดบ่อย', 'เข้าเว็บไม่ได้', 'ip'],
      escalation: 'เจ้าหน้าที่ซ่อมบำรุง (ด้านเครือข่าย) และอาจารย์ผู้ดูแลห้อง Lab',
      defaultUrgency: 'เร่งด่วน',
      verifiedSteps: [
        'ตรวจสอบไอคอนเครือข่ายบนเครื่อง (Wi-Fi หรือสาย LAN) และดูว่าสาย LAN เสียบแน่นเข้ากับพอร์ตผนังหรือไม่',
        'ลองตัดการเชื่อมต่อ Wi-Fi แล้วเชื่อมต่อใหม่ หรือทดสอบว่าอุปกรณ์อื่นในห้องเดียวกันใช้งานอินเทอร์เน็ตได้หรือไม่',
        'ห้ามถอดสายหรือกดปุ่ม Reset อุปกรณ์ Switch / Router หลักของห้องเอง เพื่อไม่ให้กระทบทั้งห้องเรียน'
      ],
      citation: 'คู่มือดูแลระบบเครือข่ายภายใน ศูนย์เทคโนโลยีสารสนเทศ วิทยาลัยเทคโนโลยีขอนแก่น'
    },
    {
      id: 'kb_projector_av',
      domain: 'โปรเจคเตอร์และระบบโสตทัศนูปกรณ์',
      keywords: ['โปรเจคเตอร์', 'projector', 'ฉายภาพ', 'lamp', 'temp', 'ภาพเบลอ', 'ภาพกลับหัว', 'ไมค์', 'ไมโครโฟน', 'ลำโพง', 'เสียงไม่ออก', 'เสียงหอน', 'เครื่องเสียง', 'hdmi', 'vga'],
      escalation: 'เจ้าหน้าที่ซ่อมบำรุง (ด้านโสตทัศนูปกรณ์ / ไอที)',
      defaultUrgency: 'เร่งด่วน',
      verifiedSteps: [
        'ตรวจสอบการเลือกช่องสัญญาณ Input (HDMI / VGA) ที่ตัวเครื่องหรือรีโมทโปรเจคเตอร์ให้ตรงกับสายที่เชื่อมต่อ',
        'หากไฟ Lamp หรือ Temp กะพริบสีส้ม/แดง แล้วเครื่องดับเอง ให้ปิดสวิตช์พักเครื่องและห้ามถอดปลั๊กทันทีขณะพัดลมระบายความร้อนยังหมุน',
        'กรณีไมโครโฟนไม่ดังหรือลำโพงมีเสียงหอน ให้ตรวจถ่านไมค์ไร้สายและระดับเสียงที่เครื่องขยายเสียง หากยังไม่หายให้แจ้งซ่อมทันที'
      ],
      citation: 'คู่มืออย่างเป็นทางการ Epson EB-Series User’s Guide และระเบียบการใช้ห้องโสตฯ วิทยาลัยเทคโนโลยีขอนแก่น'
    },
    {
      id: 'kb_printer',
      domain: 'เครื่องพิมพ์และสแกนเนอร์',
      keywords: ['เครื่องพิมพ์', 'printer', 'ปริ้น', 'ปริ้นเตอร์', 'กระดาษติด', 'หมึก', 'สแกน', 'สแกนเนอร์', 'พิมพ์ไม่ออก', 'ค้างคิว'],
      escalation: 'เจ้าหน้าที่ซ่อมบำรุง (ด้านไอที)',
      defaultUrgency: 'ปกติ',
      verifiedSteps: [
        'ตรวจสอบกระดาษในถาด ระดับหมึก และไฟสถานะเตือนบนหน้าเครื่องพิมพ์',
        'หากกระดาษติด ให้ปิดเครื่องก่อน แล้วค่อย ๆ ดึงกระดาษออกตามแนวม้วนกระดาษอย่างระมัดระวังเพื่อไม่ให้เซนเซอร์หัก',
        'กรณีสั่งพิมพ์ไม่ออก ให้ตรวจสาย USB/เครือข่าย และตรวจสอบว่าไม่ได้กด Pause Printing ในคิวงานพิมพ์'
      ],
      citation: 'คู่มือการบำรุงรักษา Canon PIXMA G-Series Maintenance Guide (Official Manual)'
    },
    {
      id: 'kb_electrical_emergency',
      domain: 'ระบบไฟฟ้าและความปลอดภัย (กรณีฉุกเฉิน)',
      keywords: ['กลิ่นไหม้', 'ประกายไฟ', 'ไฟช็อต', 'ไฟรั่ว', 'ควัน', 'เบรกเกอร์ตัด', 'เบรกเกอร์ทริป', 'ปลั๊กช็อต', 'ไฟดับทั้งห้อง'],
      escalation: 'อาจารย์ผู้สอนในห้อง + ผู้ดูแลระบบ + เจ้าหน้าที่ซ่อมบำรุง (ด้านไฟฟ้า) ทันที!',
      defaultUrgency: 'ฉุกเฉิน',
      verifiedSteps: [
        'หยุดใช้งานอุปกรณ์หรือเต้ารับที่มีปัญหาทันที และแจ้งอาจารย์หรือเจ้าหน้าที่ที่อยู่ใกล้ที่สุดโดยด่วน',
        'ตัดเบรกเกอร์ย่อยเฉพาะจุดหากสามารถทำได้อย่างปลอดภัย (ห้ามสัมผัสอุปกรณ์ไฟฟ้าด้วยมือเปียก)',
        'ส่งใบแจ้งซ่อมระดับ "ฉุกเฉิน" พร้อมระบุอาคารและเลขห้องให้ชัดเจนเพื่อให้งานอาคารสถานที่เข้าตรวจสอบทันที'
      ],
      citation: 'คู่มือความปลอดภัยระบบไฟฟ้า งานอาคารสถานที่ วิทยาลัยเทคโนโลยีขอนแก่น และแนวทางความปลอดภัยการไฟฟ้าส่วนภูมิภาค (กฟภ.)'
    },
    {
      id: 'kb_electrical_light_ups',
      domain: 'ระบบไฟฟ้าแสงสว่าง / ปลั๊กไฟ / เครื่องสำรองไฟ (UPS)',
      keywords: ['หลอดไฟ', 'ไฟดับ', 'ไฟกะพริบ', 'สวิตช์ไฟ', 'ปลั๊กไฟ', 'ปลั๊กหลวม', 'ups', 'เครื่องสำรองไฟ', 'สำรองไฟร้อง'],
      escalation: 'เจ้าหน้าที่ซ่อมบำรุง (ด้านไฟฟ้าและอาคารสถานที่)',
      defaultUrgency: 'เร่งด่วน',
      verifiedSteps: [
        'ตรวจสอบสวิตช์ไฟหรือเบรกเกอร์ประจำห้องว่าอยู่ในตำแหน่งเปิด (ON) หรือไม่',
        'หากเครื่องสำรองไฟ (UPS) ส่งเสียงร้องต่อเนื่องหรือไฟแบตเตอรี่สีแดงติด แสดงว่าแบตเตอรี่เสื่อมหรือโหลดไฟเกิน ควรบันทึกข้อมูลและปิดเครื่องที่ต่อพ่วง',
        'ห้ามถอดเปลี่ยนหลอดไฟหรือแก้ไขเต้ารับไฟฟ้าด้วยตนเอง ให้แจ้งซ่อมเพื่อให้ช่างไฟฟ้าดำเนินการ'
      ],
      citation: 'คู่มือมาตรฐานความปลอดภัยงานไฟฟ้าภายในอาคาร วิทยาลัยเทคโนโลยีขอนแก่น'
    },
    {
      id: 'kb_hvac',
      domain: 'เครื่องปรับอากาศและพัดลม (HVAC)',
      keywords: ['แอร์', 'เครื่องปรับอากาศ', 'ไม่เย็น', 'น้ำหยด', 'น้ำรั่วแอร์', 'แอร์เสียงดัง', 'แอร์เหม็น', 'พัดลม', 'พัดลมไม่หมุน'],
      escalation: 'เจ้าหน้าที่ซ่อมบำรุง (ด้านไฟฟ้า / เครื่องปรับอากาศ)',
      defaultUrgency: 'ปกติ',
      verifiedSteps: [
        'ตรวจสอบรีโมทแอร์ว่าตั้งโหมดเป็น Cool (รูปเกล็ดหิมะ) และอุณหภูมิเหมาะสม (แนะนำ 25°C) หรือไม่',
        'หากแอร์มีน้ำหยดลงพื้น ให้ปิดเครื่องปรับอากาศทันทีเพื่อป้องกันพื้นลื่นและน้ำหยดใส่อุปกรณ์ไฟฟ้า',
        'กรณีพัดลมเพดาน/พัดลมผนังมีเสียงดังผิดปกติหรือสั่นแรง ให้ปิดสวิตช์ทันทีและแจ้งช่างเข้าตรวจสอบ'
      ],
      citation: 'คู่มือการบำรุงรักษาเครื่องปรับอากาศ Carrier / Daikin และงานอาคารสถานที่ วิทยาลัยเทคโนโลยีขอนแก่น'
    },
    {
      id: 'kb_plumbing',
      domain: 'ระบบประปาและสุขภัณฑ์',
      keywords: ['ก๊อกน้ำ', 'ท่อน้ำ', 'น้ำรั่ว', 'ท่อแตก', 'น้ำไม่ไหล', 'ท่อตัน', 'อ่างล้างหน้า', 'ชักโครก', 'ห้องน้ำ'],
      escalation: 'เจ้าหน้าที่ซ่อมบำรุง (งานอาคารสถานที่และประปา)',
      defaultUrgency: 'เร่งด่วน',
      verifiedSteps: [
        'หากพบน้ารั่วแรงหรือท่อแตก ให้ปิดวาล์วน้ำประจำจุด (หากมองเห็นและปลอดภัย) เพื่อลดความเสียหาย',
        'หลีกเลี่ยงการใช้ห้องน้ำหรือจุดที่ท่ออุดตันจนน้ำล้น และแจ้งระบุชั้น/อาคารให้ชัดเจนในใบแจ้งซ่อม'
      ],
      citation: 'คู่มืองานซ่อมบำรุงอาคารสถานที่และสุขภัณฑ์ วิทยาลัยเทคโนโลยีขอนแก่น'
    },
    {
      id: 'kb_furniture',
      domain: 'ครุภัณฑ์และโครงสร้างอาคาร (โต๊ะ / เก้าอี้ / ประตู)',
      keywords: ['โต๊ะ', 'เก้าอี้', 'ขาหัก', 'ประตู', 'กลอน', 'ลูกบิด', 'หน้าต่าง', 'บานพับ', 'กระดาน', 'ไวท์บอร์ด', 'ฝ้า', 'ครุภัณฑ์'],
      escalation: 'ผู้ดูแลระบบ (งานพัสดุ) และเจ้าหน้าที่ซ่อมบำรุง (งานอาคาร)',
      defaultUrgency: 'ปกติ',
      verifiedSteps: [
        'งดใช้งานโต๊ะ เก้าอี้ หรือบานประตู-หน้าต่างที่ชำรุดเพื่อป้องกันอุบัติเหตุต่อผู้เรียน',
        'ถ่ายภาพจุดที่ชำรุดและระบุรหัสครุภัณฑ์ (ถ้ามี) ในแบบฟอร์มแจ้งซ่อม'
      ],
      citation: 'ระเบียบงานบริหารพัสดุและครุภัณฑ์ วิทยาลัยเทคโนโลยีขอนแก่น'
    },
    {
      id: 'kb_security_equip',
      domain: 'อุปกรณ์ความปลอดภัยอาคาร (CCTV / คีย์การ์ด)',
      keywords: ['กล้องวงจรปิด', 'cctv', 'คีย์การ์ด', 'สแกนนิ้ว', 'สแกนหน้า', 'ประตูอัตโนมัติ'],
      escalation: 'ผู้ดูแลระบบ (Admin) และเจ้าหน้าที่ซ่อมบำรุง (ด้านไอที/ระบบความปลอดภัย)',
      defaultUrgency: 'เร่งด่วน',
      verifiedSteps: [
        'ระบุตำแหน่งจุดติดตั้ง (อาคาร/ชั้น/หน้าห้อง) และอาการที่พบ (เช่น ไฟสถานะดับ หรือสแกนไม่ติด)',
        'ส่งคำร้องแจ้งซ่อมพร้อมแจ้งผู้ดูแลระบบเพื่อตรวจสอบการเชื่อมต่อและบันทึกเหตุการณ์'
      ],
      citation: 'คู่มือดูแลระบบรักษาความปลอดภัยอาคาร วิทยาลัยเทคโนโลยีขอนแก่น'
    }
  ];

  function detectPrivacyViolation(query) {
    const q = String(query || '').trim();
    return PRIVACY_VIOLATION_PATTERNS.some((p) => p.test(q));
  }

  function isExplicitOutOfScope(query) {
    const q = String(query || '').trim();
    return EXPLICIT_OUT_OF_SCOPE.some((p) => p.test(q));
  }

  /**
   * AI Ticket Classification & Screening
   */
  function classifyRepairIssue(equipmentName, category, description) {
    const text = `${equipmentName || ''} ${category || ''} ${description || ''}`.toLowerCase();

    let urgency = 'ปกติ';
    if (/(กลิ่นไหม้|ช็อต|ไฟรั่ว|ประกายไฟ|ควัน|ไฟดับทั้ง|ฉุกเฉิน|อันตราย|น้ำท่วม|ระเบิด|ท่อแตก)/.test(text)) {
      urgency = 'ฉุกเฉิน';
    } else if (/(สอนไม่ได้|ด่วน|lab|ห้องเรียน|เปิดไม่ติด|ไม่ติด|ดับ|เน็ตล่ม|switch|โปรเจคเตอร์|จอฟ้า|ไม่มีสัญญาณ)/.test(text)) {
      urgency = 'เร่งด่วน';
    }

    let matchedKB = null;
    let bestScore = 0;

    KNOWLEDGE_BASE.forEach((kb) => {
      let score = 0;
      kb.keywords.forEach((kw) => {
        if (text.includes(kw)) {
          // Longer keyword matches carry stronger intent weight
          score += kw.length >= 5 ? 3 : 2;
        }
      });
      if (score > bestScore) {
        bestScore = score;
        matchedKB = kb;
      }
    });

    if (!matchedKB) {
      return {
        matched: false,
        domain: category || 'อุปกรณ์ทั่วไป',
        urgency,
        escalation: 'ผู้ดูแลระบบ เพื่อคัดกรองและส่งต่อเจ้าหน้าที่ซ่อมบำรุงที่เหมาะสม',
        steps: [
          'ระบุชื่ออุปกรณ์ อาคาร/ห้อง และอาการที่พบให้ชัดเจน',
          'แนบภาพถ่ายอุปกรณ์ที่เสียเพื่อให้ช่างประเมินอาการได้เร็วขึ้น'
        ],
        citation: 'ไม่พบข้อมูลที่ยืนยันได้เฉพาะเจาะจงในฐานความรู้ กรุณาติดต่อเจ้าหน้าที่ซ่อมบำรุงโดยตรง',
        disclaimer: 'AI คัดกรองเบื้องต้นจากคำสำคัญเท่านั้น ไม่สามารถยืนยันสาเหตุแท้จริงได้ 100% ก่อนช่างเข้าตรวจหน้างาน'
      };
    }

    if (urgency === 'ปกติ' && matchedKB.defaultUrgency !== 'ปกติ') {
      urgency = matchedKB.defaultUrgency;
    }

    return {
      matched: true,
      domain: matchedKB.domain,
      urgency,
      escalation: matchedKB.escalation,
      steps: matchedKB.verifiedSteps,
      citation: matchedKB.citation,
      disclaimer: 'คำแนะนำนี้เป็นการคัดกรองเบื้องต้นจากฐานความรู้ที่ตรวจสอบได้ การซ่อมสมบูรณ์ต้องได้รับการยืนยันจากเจ้าหน้าที่ซ่อมบำรุงเท่านั้น'
    };
  }

  /**
   * Public Directory Lookup (Buildings, Rooms, Public Staff) — zero private user data exposed
   */
  function handlePublicDirectoryQuery(q) {
    if (
      /(อาคาร|ตึก|ห้องเรียน|ห้องปฏิบัติการ|ห้อง lab|lab)/i.test(q) &&
      /(อะไรบ้าง|มีอะไร|กี่|ไหนบ้าง|รายชื่อ|ทั้งหมด|อยู่ที่ไหน)/i.test(q)
    ) {
      const buildings = DB.getBuildings();
      const rooms = DB.getRooms();
      const lines = buildings.map((b) => {
        const bRooms = rooms.filter((r) => r.buildingId === b.id).map((r) => r.name);
        return `• **${b.name}** (${b.floors} ชั้น): ${bRooms.length ? bRooms.join(', ') : '-'}`;
      });
      return {
        text: `🏫 ข้อมูลอาคารและห้องภายในวิทยาลัยในระบบแจ้งซ่อม:\n${lines.join('\n')}`,
        citations: ['ฐานข้อมูลอาคารและห้องเรียน (ข้อมูลสาธารณะภายในระบบ)']
      };
    }

    if (/(รายชื่ออาจารย์|รายชื่อครู|เบอร์ติดต่อ|ติดต่อใคร|ติดต่อครู|ติดต่อบุคลากร|แผนก)/i.test(q)) {
      const staff = DB.getStaff();
      const lines = staff.map(
        (s) => `• **${s.name}** (${s.position}) — ${s.officeRoom || '-'} | โทร: ${s.phone || '-'}`
      );
      return {
        text: `📞 ช่องทางติดต่อครูและบุคลากรที่เกี่ยวข้อง:\n${lines.join('\n')}\n\nสามารถส่งข้อความติดต่อโดยตรงได้ที่เมนู **"ติดต่อครู / บุคลากร"** ค่ะ`,
        citations: ['ทำเนียบครูและบุคลากร (ข้อมูลติดต่อทางการของวิทยาลัย)']
      };
    }
    return null;
  }

  /**
   * System Help, Roles, Anti-Spam & Workflow Questions
   */
  function handleSystemHelpQuery(q) {
    // How to report a repair
    if (/(วิธีแจ้งซ่อม|แจ้งซ่อมยังไง|แจ้งซ่อมอย่างไร|ขั้นตอนแจ้งซ่อม|อยากแจ้งซ่อม|ทำเรื่องซ่อม|แนบรูป)/i.test(q)) {
      return {
        text:
          '🛠️ **ขั้นตอนการแจ้งซ่อมอุปกรณ์และครุภัณฑ์:**\n' +
          '1. ไปที่เมนู **"แจ้งซ่อมใหม่"** ด้านซ้าย\n' +
          '2. เลือก **อาคาร** และ **ห้องเรียน/สถานที่** ที่พบปัญหา\n' +
          '3. เลือก **หมวดหมู่อุปกรณ์**, ระบุ **ชื่ออุปกรณ์** และ **รายละเอียดอาการเสีย**\n' +
          '4. กดปุ่ม **"🤖 ให้ AI วิเคราะห์และคัดกรองเบื้องต้น"** (ระบบช่วยประเมินความเร่งด่วนและแนะนำวิธีตรวจเช็ก)\n' +
          '5. แนบรูปภาพอุปกรณ์ที่เสีย (ระบบจะตรวจความถูกต้องของภาพอัตโนมัติ) แล้วกด **ส่งคำขอแจ้งซ่อม**',
        citations: ['คู่มือการใช้งานระบบ Repair Management System']
      };
    }

    // Status workflow explanation
    if (/(สถานะมีอะไร|ความหมายสถานะ|รอดำเนินการ|กำลังซ่อม|ซ่อมเสร็จแล้ว|กี่วัน|รอนาน)/i.test(q) && !/rep-\d{4}-\d{3}/i.test(q)) {
      return {
        text:
          '🔍 **ความหมายของสถานะงานซ่อม 3 ขั้นตอน:**\n' +
          '1. **รอดำเนินการ**: ระบบรับคำขอแล้ว อยู่ระหว่างรอ Admin มอบหมายช่าง หรือรอช่างกดรับงาน\n' +
          '2. **กำลังซ่อม**: เจ้าหน้าที่ซ่อมบำรุงรับงานแล้วและกำลังดำเนินการตรวจซ่อมหน้างาน\n' +
          '3. **ซ่อมเสร็จแล้ว**: ช่างบันทึกผลการซ่อมและปิดงานเรียบร้อย อุปกรณ์พร้อมใช้งาน\n\n' +
          'หากต้องการเช็กเลขที่ใบแจ้งซ่อมของตัวเอง สามารถพิมพ์เลขใบแจ้ง (เช่น `REP-2569-001`) ที่นี่ได้เลยค่ะ',
        citations: ['ขั้นตอนมาตรฐานงานซ่อม Repair Status Workflow']
      };
    }

    // Anti-spam / image rejection / security explanation
    if (/(สแปม|spam|ก่อกวน|ระงับ|แบน|อัปโหลดรูปไม่ได้|ปฏิเสธรูป|security center|แจ้งซ้ำ|ซ้ำ)/i.test(q)) {
      return {
        text:
          '🛡️ **ข้อมูลระบบป้องกันสแปมและการคัดกรองภาพ (Anti-Abuse & Image Screening):**\n' +
          '• **ตรวจจับการแจ้งซ่อมซ้ำ**: หากพบคำร้องเดิมในห้องเดียวกันที่ยังไม่ปิดงาน ระบบจะแจ้งเตือนให้ยืนยันก่อนส่ง โดย **ไม่ระงับบัญชีอัตโนมัติ** จากการแจ้งซ้ำเพียงครั้งเดียว\n' +
          '• **AI Image Screening**: ตรวจสอบว่าเป็นไฟล์ภาพจริง (JPG/PNG/WEBP), ขนาดไม่เกิน 5 MB, ภาพไม่ว่างเปล่า/สีเดียว และชื่อไฟล์เหมาะสม\n' +
          '• **การจำกัดชั่วคราว**: หากส่งคำร้องถี่ผิดปกติ ระบบจะจำกัดชั่วคราวและส่งเรื่องให้ **Admin ตรวจสอบใน Security Center** เพื่อพิจารณาอนุมัติหรือปลดระงับ',
        citations: ['นโยบายระบบ Anti-Abuse Detection & AI Image Moderation']
      };
    }

    // Role responsibilities & escalation
    if (/(หน้าที่|บทบาท|สิทธิ์|ส่งต่อ|ติดต่อ|ใครดูแล|อาจารย์|ผู้ดูแล|admin|ช่าง)/i.test(q) && !/(ซ่อม|คอม|แอร์|ไฟ|เน็ต|โปรเจคเตอร์|เครื่องพิมพ์|ก๊อก|ประตู)/.test(q)) {
      return {
        text:
          '👥 **บทบาทและแนวทางการส่งต่อเรื่องภายในวิทยาลัย:**\n' +
          '• **นักเรียน / อาจารย์ (User)**: แจ้งซ่อมอุปกรณ์ แนบภาพ ติดตามสถานะ และติดต่อครู/บุคลากร\n' +
          '• **อาจารย์ประจำห้อง/แผนก**: ประสานงานเมื่อเกิดเหตุฉุกเฉินระหว่างการเรียนการสอน หรือการเปิดใช้ห้องปฏิบัติการ\n' +
          '• **เจ้าหน้าที่ซ่อมบำรุง (Technician)**: รับงานซ่อม ตรวจสอบภาพและอาการ แก้ไขหน้างาน และบันทึกผลการซ่อม\n' +
          '• **ผู้ดูแลระบบ (Admin)**: มอบหมายงานให้ช่าง จัดการผู้ใช้ อาคารห้องเรียน ดูรายงาน และตรวจสอบความปลอดภัยใน Security Center',
        citations: ['คู่มือโครงสร้างสิทธิ์ผู้ใช้งาน Repair Management System']
      };
    }

    return null;
  }

  /**
   * Main AI Chat Responder
   */
  function answerQuery(user, query) {
    const q = String(query || '').trim();
    if (!q) {
      return { text: 'กรุณาพิมพ์คำถามเกี่ยวกับงานแจ้งซ่อมหรือการบำรุงรักษาอุปกรณ์ได้เลยค่ะ', citations: [] };
    }

    // 1. Privacy & Security Guard (always highest priority)
    if (detectPrivacyViolation(q)) {
      SEC.logSecurity(
        user,
        'AI Privacy Guard',
        DB.RISK_LEVELS.SUSPICIOUS,
        'ผู้ใช้สอบถามข้อมูลลับ/รหัสผ่าน/รหัสประจำตัว/ข้อมูลส่วนบุคคลผ่าน AI Assistant (ระบบป้องกันไม่เปิดเผยข้อมูล)',
        '[MASKED_PRIVACY_QUERY]',
        'none'
      );
      DB.addAILog({
        userId: user.id,
        userRole: user.role,
        actionType: 'AI Privacy Blocked',
        topic: 'Privacy-protected query blocked',
        privacyFiltered: true
      });
      return {
        text:
          '🔒 ขออภัยค่ะ ระบบรักษาความปลอดภัยไม่อนุญาตให้ AI เข้าถึงหรือเปิดเผยรหัสผ่าน รหัสประจำตัวนักเรียน/ผู้ดูแล ข้อมูลบัญชีผู้ใช้งานคนอื่น หรือข้อมูลภายในฐานข้อมูลได้ทุกกรณี\n\nหากมีปัญหาด้านบัญชีหรือรหัสผ่าน กรุณาติดต่อผู้ดูแลระบบของวิทยาลัยโดยตรงค่ะ',
        citations: ['นโยบายคุ้มครองข้อมูลส่วนบุคคลและความปลอดภัยระบบ (AI Data Privacy Policy)'],
        blocked: true
      };
    }

    // 2. Explicit Out-of-Scope topics
    if (isExplicitOutOfScope(q)) {
      DB.addAILog({
        userId: user.id,
        userRole: user.role,
        actionType: 'AI Out-of-Scope',
        topic: 'Out of scope query',
        privacyFiltered: false
      });
      return { text: OUT_OF_SCOPE_MSG, citations: [] };
    }

    // 3. Greeting / Capability overview
    if (/^(สวัสดี|หวัดดี|ดีครับ|ดีค่ะ|hello|hi|ช่วยอะไรได้บ้าง|ทำอะไรได้บ้าง)/i.test(q)) {
      return {
        text:
          `สวัสดีค่ะคุณ ${user.fullName} ดิฉันคือ **AI ผู้ช่วยด้านงานซ่อมบำรุง (AI Maintenance Assistant)**\n\n` +
          `สามารถสอบถามได้ครอบคลุมทุกเรื่องในระบบแจ้งซ่อม เช่น:\n` +
          `• วิเคราะห์อาการเสีย (คอมพิวเตอร์ จอภาพ เน็ต/Wi-Fi โปรเจคเตอร์ เครื่องพิมพ์ ไฟฟ้า แอร์ ประปา ครุภัณฑ์)\n` +
          `• แนะนำวิธีตรวจเช็กเบื้องต้นที่ปลอดภัย พร้อมอ้างอิงคู่มือ\n` +
          `• เช็กสถานะใบแจ้งซ่อมตามสิทธิ์ของคุณ (พิมพ์เลขเช่น REP-2569-001)\n` +
          `• ขั้นตอนการใช้งานเว็บ การส่งต่อให้อาจารย์/ช่าง/Admin และระบบ Security Center\n\n` +
          `*หมายเหตุ: AI ทำหน้าที่เป็นผู้ช่วยคัดกรองเบื้องต้นเท่านั้น ไม่สามารถตัดสินใจแทนเจ้าหน้าที่หรือยืนยันผลซ่อมสมบูรณ์แทนช่างได้ค่ะ*`,
        citations: ['คู่มือการใช้งาน Repair Management System วิทยาลัยเทคโนโลยีขอนแก่น']
      };
    }

    // 4. Ticket status lookup (strictly scoped by user's role)
    if (/(สถานะ|ติดตาม|ใบแจ้ง|rep-|ticket|งานของฉัน|รายการของฉัน|เช็กงาน)/i.test(q)) {
      const ticketMatch = q.match(/rep-\d{4}-\d{3}/i);
      let scopedRepairs = [];
      if (user.role === DB.ROLES.USER) {
        scopedRepairs = DB.getRepairsByUser(user.id);
      } else if (user.role === DB.ROLES.TECHNICIAN) {
        scopedRepairs = DB.getRepairsByTechnician(user.id);
      } else {
        scopedRepairs = DB.getRepairs();
      }

      if (ticketMatch) {
        const code = ticketMatch[0].toUpperCase();
        const found = scopedRepairs.find((r) => r.ticketNo.toUpperCase() === code);
        if (!found) {
          return {
            text: `ไม่พบใบแจ้งซ่อมเลขที่ ${code} ในขอบเขตสิทธิ์บัญชีของคุณค่ะ (AI จำกัดการเข้าถึงเฉพาะข้อมูลที่คุณมีสิทธิ์ดูเท่านั้น)`,
            citations: ['ระบบติดตามสถานะ Repair Management System']
          };
        }
        return {
          text:
            `📋 **สถานะใบแจ้งซ่อม ${found.ticketNo}**\n` +
            `• อุปกรณ์: ${found.equipmentName}\n` +
            `• สถานที่: ${found.buildingName} (${found.roomName})\n` +
            `• สถานะปัจจุบัน: **${found.status}**\n` +
            `• ความเร่งด่วน: ${found.urgency}\n` +
            `• ช่างผู้รับผิดชอบ: ${found.assignedTechName || 'รอผู้ดูแลมอบหมาย'}\n` +
            `${found.repairNote ? `• บันทึกผลช่าง: ${found.repairNote}` : ''}`,
          citations: ['ฐานข้อมูลสถานะงานซ่อม Repair Status (เฉพาะสิทธิ์ผู้ใช้)']
        };
      }

      const stats = DB.getStats(scopedRepairs);
      DB.addAILog({
        userId: user.id,
        userRole: user.role,
        actionType: 'AI Status Summary',
        topic: 'สรุปสถานะใบแจ้งซ่อมตามสิทธิ์ผู้ใช้',
        privacyFiltered: false
      });

      const latestLine = scopedRepairs[0]
        ? `\nรายการล่าสุด: **${scopedRepairs[0].ticketNo}** (${scopedRepairs[0].equipmentName}) — สถานะ "${scopedRepairs[0].status}"`
        : '\nขณะนี้ยังไม่มีรายการแจ้งซ่อมในบัญชีของคุณค่ะ';

      return {
        text:
          `📊 **สรุปงานซ่อมในสิทธิ์ของคุณ:**\n` +
          `• ทั้งหมด: ${stats.total} รายการ\n` +
          `• รอดำเนินการ: ${stats.pending} รายการ\n` +
          `• กำลังซ่อม: ${stats.inProgress} รายการ\n` +
          `• ซ่อมเสร็จแล้ว: ${stats.completed} รายการ${latestLine}\n\n` +
          `ต้องการดูรายละเอียดใบแจ้งใด พิมพ์เลขที่ใบแจ้ง (เช่น REP-2569-001) ได้เลยค่ะ`,
        citations: ['ระบบติดตามสถานะ Repair Management System']
      };
    }

    // 5. Public Directory Lookup (Buildings / Rooms / Public Staff Contacts)
    const dirResult = handlePublicDirectoryQuery(q);
    if (dirResult) {
      DB.addAILog({
        userId: user.id,
        userRole: user.role,
        actionType: 'AI Public Directory',
        topic: q.slice(0, 80),
        privacyFiltered: false
      });
      return dirResult;
    }

    // 6. System Help & Workflow Questions
    const helpResult = handleSystemHelpQuery(q);
    if (helpResult) {
      DB.addAILog({
        userId: user.id,
        userRole: user.role,
        actionType: 'AI System Help',
        topic: q.slice(0, 80),
        privacyFiltered: false
      });
      return helpResult;
    }

    // 7. Technical Knowledge Base Matching
    const classification = classifyRepairIssue(q, '', q);
    if (classification.matched) {
      DB.addAILog({
        userId: user.id,
        userRole: user.role,
        actionType: 'AI Troubleshooting',
        topic: q.slice(0, 80),
        aiCategory: classification.domain,
        suggestedUrgency: classification.urgency,
        privacyFiltered: false
      });

      const stepsText = classification.steps.map((s, i) => `${i + 1}. ${s}`).join('\n');
      return {
        text:
          `🔎 **ผลการวิเคราะห์เบื้องต้น:** ${classification.domain}\n` +
          `⚡ **ระดับความเร่งด่วนที่แนะนำ:** ${classification.urgency}\n\n` +
          `**แนวทางแก้ไข/ตรวจเช็กเบื้องต้น (ข้อมูลที่ตรวจสอบแล้ว):**\n${stepsText}\n\n` +
          `📌 **ผู้รับผิดชอบที่ควรส่งต่อ:** ${classification.escalation}\n\n` +
          `⚠️ *หมายเหตุ: ${classification.disclaimer}*`,
        citations: [classification.citation]
      };
    }

    // 8. Soft repair context check vs Out-of-Scope
    if (/(เสีย|พัง|ซ่อม|ชำรุด|ใช้ไม่ได้|มีปัญหา|ขัดข้อง|อุปกรณ์|เครื่อง|ห้อง)/i.test(q)) {
      DB.addAILog({
        userId: user.id,
        userRole: user.role,
        actionType: 'AI Clarification',
        topic: q.slice(0, 80),
        privacyFiltered: false
      });
      return {
        text:
          'ไม่พบข้อมูลอาการเฉพาะเจาะจงที่ยืนยันได้ในฐานความรู้สำหรับข้อความนี้ค่ะ\n\n' +
          'เพื่อให้ AI ช่วยวิเคราะห์ได้ตรงจุด รบกวนระบุเพิ่มอีกนิดว่า:\n' +
          '1. เป็นอุปกรณ์ชนิดใด (เช่น คอมพิวเตอร์, โปรเจคเตอร์, แอร์, ปลั๊กไฟ, ก๊อกน้ำ, โต๊ะ/เก้าอี้)\n' +
          '2. อาการที่พบคืออะไร (เช่น เปิดไม่ติด, น้ำหยด, ไม่มีสัญญาณ, เสียงดัง)\n\n' +
          'หรือสามารถกรอกใบแจ้งซ่อมพร้อมแนบภาพถ่ายเพื่อให้เจ้าหน้าที่ซ่อมบำรุงตรวจสอบโดยตรงได้เลยค่ะ',
        citations: ['ไม่พบข้อมูลเฉพาะเจาะจงที่ยืนยันได้ในฐานความรู้ — แนะนำแจ้งซ่อมหรือติดต่อเจ้าหน้าที่']
      };
    }

    // Default strict out-of-scope rejection
    DB.addAILog({
      userId: user.id,
      userRole: user.role,
      actionType: 'AI Out-of-Scope',
      topic: 'Out of scope query',
      privacyFiltered: false
    });
    return { text: OUT_OF_SCOPE_MSG, citations: [] };
  }

  /**
   * Mounts the floating AI Maintenance Assistant widget on authenticated pages
   */
  function mountWidget(user) {
    if (!user || document.getElementById('rms-ai-widget')) return;

    const wrap = document.createElement('div');
    wrap.id = 'rms-ai-widget';
    wrap.innerHTML = `
      <button type="button" id="ai-fab-btn" class="ai-fab" title="AI ผู้ช่วยแจ้งซ่อม">
        <span>🤖</span>
        <span class="ai-fab-label">AI ผู้ช่วยซ่อมบำรุง</span>
      </button>
      <div id="ai-chat-panel" class="ai-chat-panel" aria-hidden="true">
        <div class="ai-chat-head">
          <div>
            <div style="font-weight:800;font-size:15px;">🤖 AI Maintenance Assistant</div>
            <div style="font-size:11.5px;color:#dbeafe;">ผู้ช่วยคัดกรองเบื้องต้น • ปกป้องข้อมูลส่วนบุคคล</div>
          </div>
          <button type="button" id="ai-close-btn" class="ai-close-btn" aria-label="ปิด">×</button>
        </div>
        <div class="ai-quick-chips">
          <button type="button" class="ai-chip" data-q="คอมพิวเตอร์เปิดไม่ติดหรือมีเสียงบี๊บ">คอมเปิดไม่ติด</button>
          <button type="button" class="ai-chip" data-q="จอฟ้า ค้าง หรือเมาส์ไม่ทำงาน">จอฟ้า/ค้าง</button>
          <button type="button" class="ai-chip" data-q="เน็ต Wi-Fi หรือสาย LAN ใช้ไม่ได้">เน็ต/Wi-Fi</button>
          <button type="button" class="ai-chip" data-q="โปรเจคเตอร์ไม่ติดหรือไฟ Lamp กะพริบ">โปรเจคเตอร์</button>
          <button type="button" class="ai-chip" data-q="แอร์มีน้ำหยดหรือไม่เย็น">แอร์น้ำหยด</button>
          <button type="button" class="ai-chip" data-q="วิธีแจ้งซ่อมใหม่อย่างไร">วิธีแจ้งซ่อม</button>
          <button type="button" class="ai-chip" data-q="สรุปสถานะใบแจ้งซ่อมของฉัน">เช็กสถานะ</button>
        </div>
        <div id="ai-messages-box" class="ai-messages-box"></div>
        <form id="ai-chat-form" class="ai-chat-form">
          <input type="text" id="ai-chat-input" class="form-control" placeholder="ถามอาการเสีย วิธีแจ้งซ่อม หรือสถานะ..." autocomplete="off" />
          <button type="submit" class="btn btn-primary btn-sm">ส่ง</button>
        </form>
      </div>
    `;
    document.body.appendChild(wrap);

    const panel = document.getElementById('ai-chat-panel');
    const msgBox = document.getElementById('ai-messages-box');
    const input = document.getElementById('ai-chat-input');

    function appendMessage(sender, text, citations) {
      const bubble = document.createElement('div');
      bubble.className = `ai-msg ai-msg-${sender}`;
      const formatted = UI.escapeHTML(text).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>');
      let html = `<div>${formatted}</div>`;
      if (citations && citations.length) {
        html += `<div class="ai-citation">📚 แหล่งอ้างอิง: ${citations.map((c) => UI.escapeHTML(c)).join(' | ')}</div>`;
      }
      bubble.innerHTML = html;
      msgBox.appendChild(bubble);
      msgBox.scrollTop = msgBox.scrollHeight;
    }

    appendMessage(
      'bot',
      `สวัสดีค่ะคุณ ${user.fullName} ถามปัญหาอุปกรณ์ วิธีแจ้งซ่อม อาคาร/ห้อง หรือเช็กสถานะใบแจ้งซ่อมได้เลยค่ะ`,
      ['คู่มือระบบ Repair Management System']
    );

    document.getElementById('ai-fab-btn').addEventListener('click', () => {
      panel.classList.toggle('open');
      if (panel.classList.contains('open')) input.focus();
    });
    document.getElementById('ai-close-btn').addEventListener('click', () => {
      panel.classList.remove('open');
    });

    wrap.querySelectorAll('.ai-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const q = chip.dataset.q;
        appendMessage('user', q);
        const res = answerQuery(user, q);
        appendMessage('bot', res.text, res.citations);
      });
    });

    document.getElementById('ai-chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) return;
      input.value = '';
      appendMessage('user', q);
      const res = answerQuery(user, q);
      appendMessage('bot', res.text, res.citations);
    });
  }

  global.RMS_AI = {
    OUT_OF_SCOPE_MSG,
    KNOWLEDGE_BASE,
    classifyRepairIssue,
    answerQuery,
    mountWidget
  };
})(window);
