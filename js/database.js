/**
 * database.js
 * Upgraded Relational LocalStorage Database Layer for Repair Management System
 * Stores: Users, Students, Teachers, Admins, Technicians, Repairs, Repair Status,
 * Repair Images, AI Logs (no secrets), Security Logs, Notifications, Audit Trails.
 */
(function (global) {
  'use strict';

  const STORAGE_PREFIX = 'rms_kktech_v2_';

  const KEYS = {
    INIT: STORAGE_PREFIX + 'initialized',
    USERS: STORAGE_PREFIX + 'users',
    STUDENTS: STORAGE_PREFIX + 'students',
    TEACHERS: STORAGE_PREFIX + 'teachers',
    ADMINS: STORAGE_PREFIX + 'admins',
    TECHNICIANS: STORAGE_PREFIX + 'technicians',
    BUILDINGS: STORAGE_PREFIX + 'buildings',
    ROOMS: STORAGE_PREFIX + 'rooms',
    CATEGORIES: STORAGE_PREFIX + 'categories',
    STAFF: STORAGE_PREFIX + 'staff',
    REPAIRS: STORAGE_PREFIX + 'repairs',
    REPAIR_STATUSES: STORAGE_PREFIX + 'repair_statuses',
    REPAIR_IMAGES: STORAGE_PREFIX + 'repair_images',
    AI_LOGS: STORAGE_PREFIX + 'ai_logs',
    SECURITY_LOGS: STORAGE_PREFIX + 'security_logs',
    NOTIFICATIONS: STORAGE_PREFIX + 'notifications',
    AUDIT_TRAILS: STORAGE_PREFIX + 'audit_trails',
    MESSAGES: STORAGE_PREFIX + 'messages',
    SETTINGS: STORAGE_PREFIX + 'settings',
    SESSION: STORAGE_PREFIX + 'session'
  };

  const STATUS = {
    PENDING: 'รอดำเนินการ',
    IN_PROGRESS: 'กำลังซ่อม',
    COMPLETED: 'ซ่อมเสร็จแล้ว'
  };

  const ROLES = {
    USER: 'USER',
    TECHNICIAN: 'TECHNICIAN',
    ADMIN: 'ADMIN'
  };

  const ACCOUNT_TYPES = {
    STUDENT: 'STUDENT',
    TEACHER: 'TEACHER',
    ADMIN: 'ADMIN',
    TECHNICIAN: 'TECHNICIAN'
  };

  const RISK_LEVELS = {
    NORMAL: 'Normal',
    SUSPICIOUS: 'Suspicious',
    HIGH_RISK: 'High Risk',
    UNDER_REVIEW: 'Under Review'
  };

  function nowISO() {
    return new Date().toISOString();
  }

  function hoursAgoISO(hours) {
    return new Date(Date.now() - hours * 3600 * 1000).toISOString();
  }

  function daysAgoISO(days) {
    return new Date(Date.now() - days * 24 * 3600 * 1000).toISOString();
  }

  function generateId(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  // Pure-JS SHA-256 implementation so password hashing works reliably on HTTP and file://
  function sha256(str) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const mathPow = Math.pow;
    const maxWord = mathPow(2, 32);
    let result = '';
    const words = [];
    const ascii = unescape(encodeURIComponent(str));
    const asciiBitLength = ascii.length * 8;

    const hash = [];
    const k = [];
    let primeCounter = 0;
    const isComposite = {};

    for (let candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }

    let padded = ascii + '\x80';
    while ((padded.length % 64) - 56) padded += '\x00';
    for (let i = 0; i < padded.length; i++) {
      const j = padded.charCodeAt(i);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;

    for (let j = 0; j < words.length; ) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];
        const a = hash[0];
        const e = hash[4];
        const temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        const temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

        hash.unshift((temp1 + temp2) | 0);
        hash[4] = (hash[4] + temp1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }

    for (let i = 0; i < 8; i++) {
      for (let j = 3; j + 1; j--) {
        const b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  function hashPassword(password, salt) {
    const useSalt = salt || 'kktech_salt_2569';
    return sha256(useSalt + '::' + String(password));
  }

  function verifyPassword(plainPassword, user) {
    if (!user) return false;
    const raw = String(plainPassword || '');
    if (user.passwordHash) {
      return hashPassword(raw, user.salt) === user.passwordHash;
    }
    if (typeof user.password === 'string') {
      return raw === user.password;
    }
    return false;
  }

  function makeSampleImage(title, accent) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320" viewBox="0 0 480 320">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#eff6ff"/>
          <stop offset="100%" stop-color="#dbeafe"/>
        </linearGradient>
      </defs>
      <rect width="480" height="320" fill="url(#bg)"/>
      <rect x="32" y="32" width="416" height="256" rx="18" fill="#ffffff" stroke="#bfdbfe" stroke-width="2"/>
      <circle cx="240" cy="128" r="44" fill="${accent}" opacity="0.14"/>
      <path d="M222 114h36a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6h-36a6 6 0 0 1-6-6v-24a6 6 0 0 1 6-6zm4 42h28m-14-6v6" fill="none" stroke="${accent}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="240" y="206" text-anchor="middle" font-family="Sarabun, sans-serif" font-size="18" font-weight="700" fill="#1e293b">${title}</text>
      <text x="240" y="234" text-anchor="middle" font-family="Sarabun, sans-serif" font-size="13" fill="#64748b">ภาพประกอบอุปกรณ์แจ้งซ่อม (ตัวอย่าง)</text>
    </svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  function makeSafeUserRecord(u) {
    const salt = u.salt || ('salt_' + u.id);
    const plain = u.password || '1234';
    return {
      id: u.id,
      username: u.username,
      accountCode: u.accountCode,
      passwordHash: hashPassword(plain, salt),
      salt: salt,
      role: u.role,
      accountType: u.accountType,
      fullName: u.fullName,
      userType: u.userType,
      department: u.department,
      phone: u.phone,
      email: u.email,
      specialty: u.specialty || '',
      status: u.status || 'active',
      suspendedUntil: null,
      suspendReason: '',
      riskLevel: RISK_LEVELS.NORMAL,
      createdAt: u.createdAt || daysAgoISO(30)
    };
  }

  function getSeedData() {
    const users = [
      makeSafeUserRecord({
        id: 'u_student1',
        username: 'user1',
        accountCode: '6701001',
        password: '1234',
        role: ROLES.USER,
        accountType: ACCOUNT_TYPES.STUDENT,
        fullName: 'นายกิตติภพ ใจดี',
        userType: 'นักเรียน',
        department: 'ปวช.2 เทคโนโลยีสารสนเทศ',
        phone: '081-452-8891',
        email: 'kittiphop@kktech.ac.th',
        createdAt: daysAgoISO(60)
      }),
      makeSafeUserRecord({
        id: 'u_teacher1',
        username: 'teacher1',
        accountCode: 'TCH-001',
        password: '1234',
        role: ROLES.USER,
        accountType: ACCOUNT_TYPES.TEACHER,
        fullName: 'อาจารย์สมหญิง รักเรียน',
        userType: 'อาจารย์',
        department: 'แผนกวิชาคอมพิวเตอร์ธุรกิจ',
        phone: '089-712-3304',
        email: 'somying@kktech.ac.th',
        createdAt: daysAgoISO(90)
      }),
      makeSafeUserRecord({
        id: 'u_tech1',
        username: 'tech1',
        accountCode: 'TECH-001',
        password: '1234',
        role: ROLES.TECHNICIAN,
        accountType: ACCOUNT_TYPES.TECHNICIAN,
        fullName: 'นายสมชาย ช่างเก่ง',
        userType: 'เจ้าหน้าที่ซ่อมบำรุง',
        department: 'ศูนย์ซ่อมบำรุงและไอที',
        phone: '084-551-2090',
        email: 'somchai.tech@kktech.ac.th',
        specialty: 'คอมพิวเตอร์ / เครือข่าย / โปรเจคเตอร์',
        createdAt: daysAgoISO(120)
      }),
      makeSafeUserRecord({
        id: 'u_tech2',
        username: 'tech2',
        accountCode: 'TECH-002',
        password: '1234',
        role: ROLES.TECHNICIAN,
        accountType: ACCOUNT_TYPES.TECHNICIAN,
        fullName: 'นายวิชัย มั่นคง',
        userType: 'เจ้าหน้าที่ซ่อมบำรุง',
        department: 'งานอาคารสถานที่และไฟฟ้า',
        phone: '086-903-4418',
        email: 'wichai.tech@kktech.ac.th',
        specialty: 'ไฟฟ้า / เครื่องปรับอากาศ / ครุภัณฑ์ทั่วไป',
        createdAt: daysAgoISO(110)
      }),
      makeSafeUserRecord({
        id: 'u_admin1',
        username: 'admin',
        accountCode: 'ADM-001',
        password: '1234',
        role: ROLES.ADMIN,
        accountType: ACCOUNT_TYPES.ADMIN,
        fullName: 'นางสาวปวีณา บริหารระบบ',
        userType: 'ผู้ดูแลระบบ',
        department: 'งานบริหารทั่วไปและพัสดุ',
        phone: '043-221-889',
        email: 'admin@kktech.ac.th',
        specialty: 'บริหารระบบและความปลอดภัยข้อมูล',
        createdAt: daysAgoISO(150)
      })
    ];

    const students = [
      {
        id: 'stu_1',
        userId: 'u_student1',
        studentCode: '6701001',
        fullName: 'นายกิตติภพ ใจดี',
        classLevel: 'ปวช.2/1',
        department: 'เทคโนโลยีสารสนเทศ',
        advisor: 'อาจารย์สมหญิง รักเรียน'
      }
    ];

    const teachers = [
      {
        id: 'tch_1',
        userId: 'u_teacher1',
        teacherCode: 'TCH-001',
        fullName: 'อาจารย์สมหญิง รักเรียน',
        position: 'หัวหน้าแผนกวิชาคอมพิวเตอร์ธุรกิจ',
        department: 'แผนกคอมพิวเตอร์ธุรกิจ',
        officeRoom: 'ห้อง 102 อาคาร 1'
      }
    ];

    const admins = [
      {
        id: 'adm_1',
        userId: 'u_admin1',
        adminCode: 'ADM-001',
        fullName: 'นางสาวปวีณา บริหารระบบ',
        department: 'งานบริหารทั่วไปและพัสดุ',
        securityLevel: 'Super Admin'
      }
    ];

    const technicians = [
      {
        id: 'tec_1',
        userId: 'u_tech1',
        techCode: 'TECH-001',
        fullName: 'นายสมชาย ช่างเก่ง',
        department: 'ศูนย์ซ่อมบำรุงและไอที',
        specialty: 'คอมพิวเตอร์ / เครือข่าย / โปรเจคเตอร์',
        availability: 'พร้อมปฏิบัติงาน'
      },
      {
        id: 'tec_2',
        userId: 'u_tech2',
        techCode: 'TECH-002',
        fullName: 'นายวิชัย มั่นคง',
        department: 'งานอาคารสถานที่และไฟฟ้า',
        specialty: 'ไฟฟ้า / เครื่องปรับอากาศ / ครุภัณฑ์ทั่วไป',
        availability: 'พร้อมปฏิบัติงาน'
      }
    ];

    const buildings = [
      { id: 'b_1', code: 'B1', name: 'อาคาร 1 อำนวยการและเทคโนโลยี', floors: 3, description: 'ห้องธุรการ ห้องประชุม และห้องพักครู' },
      { id: 'b_2', code: 'B2', name: 'อาคาร 2 ปฏิบัติการคอมพิวเตอร์', floors: 4, description: 'ห้องปฏิบัติการคอมพิวเตอร์และศูนย์เครือข่าย' },
      { id: 'b_3', code: 'B3', name: 'อาคาร 3 ช่างอุตสาหกรรม', floors: 2, description: 'โรงฝึกงานไฟฟ้า อิเล็กทรอนิกส์ และช่างยนต์' },
      { id: 'b_4', code: 'B4', name: 'อาคารหอประชุมใหญ่', floors: 2, description: 'หอประชุมและระบบโสตทัศนูปกรณ์' }
    ];

    const rooms = [
      { id: 'r_101', buildingId: 'b_1', name: 'ห้อง 101 งานทะเบียนและธุรการ', floor: 'ชั้น 1', type: 'สำนักงาน' },
      { id: 'r_102', buildingId: 'b_1', name: 'ห้อง 102 ห้องพักครูคอมพิวเตอร์', floor: 'ชั้น 2', type: 'ห้องพักครู' },
      { id: 'r_201', buildingId: 'b_2', name: 'ห้อง Lab คอมพิวเตอร์ 201', floor: 'ชั้น 2', type: 'ห้องปฏิบัติการ' },
      { id: 'r_202', buildingId: 'b_2', name: 'ห้องปฏิบัติการเครือข่าย 202', floor: 'ชั้น 2', type: 'ห้องปฏิบัติการ' },
      { id: 'r_203', buildingId: 'b_2', name: 'ห้องเรียน Smart Classroom 301', floor: 'ชั้น 3', type: 'ห้องเรียน' },
      { id: 'r_301', buildingId: 'b_3', name: 'ห้องปฏิบัติการอิเล็กทรอนิกส์ 301', floor: 'ชั้น 1', type: 'โรงฝึกงาน' },
      { id: 'r_401', buildingId: 'b_4', name: 'หอประชุมใหญ่', floor: 'ชั้น 1', type: 'หอประชุม' }
    ];

    const categories = [
      { id: 'cat_1', name: 'คอมพิวเตอร์ / โน้ตบุ๊ก', icon: '💻' },
      { id: 'cat_2', name: 'ระบบเครือข่าย / อินเทอร์เน็ต', icon: '🌐' },
      { id: 'cat_3', name: 'เครื่องพิมพ์ / สแกนเนอร์', icon: '🖨️' },
      { id: 'cat_4', name: 'โปรเจคเตอร์ / ระบบเสียง', icon: '📽️' },
      { id: 'cat_5', name: 'ไฟฟ้า / เครื่องปรับอากาศ', icon: '❄️' },
      { id: 'cat_6', name: 'ครุภัณฑ์ / โต๊ะ-เก้าอี้', icon: '🪑' }
    ];

    const staff = [
      {
        id: 'st_1',
        name: 'อาจารย์สมหญิง รักเรียน',
        position: 'หัวหน้าแผนกวิชาคอมพิวเตอร์ธุรกิจ',
        department: 'แผนกคอมพิวเตอร์ธุรกิจ',
        phone: '089-712-3304',
        email: 'somying@kktech.ac.th',
        lineId: '@kru_somying',
        officeRoom: 'ห้อง 102 อาคาร 1'
      },
      {
        id: 'st_2',
        name: 'อาจารย์ธนากร ศรีขอนแก่น',
        position: 'หัวหน้าศูนย์เทคโนโลยีสารสนเทศ',
        department: 'แผนกเทคโนโลยีสารสนเทศ',
        phone: '081-998-4512',
        email: 'thanakorn@kktech.ac.th',
        lineId: '@it_kktech',
        officeRoom: 'ห้อง 202 อาคาร 2'
      },
      {
        id: 'st_3',
        name: 'นางสาวปวีณา บริหารระบบ',
        position: 'เจ้าหน้าที่บริหารงานพัสดุและครุภัณฑ์',
        department: 'งานบริหารทั่วไปและพัสดุ',
        phone: '043-221-889',
        email: 'admin@kktech.ac.th',
        lineId: '@asset_kktech',
        officeRoom: 'ห้อง 101 อาคาร 1'
      },
      {
        id: 'st_4',
        name: 'นายสมชาย ช่างเก่ง',
        position: 'หัวหน้างานซ่อมบำรุงอุปกรณ์ไอที',
        department: 'ศูนย์ซ่อมบำรุงและไอที',
        phone: '084-551-2090',
        email: 'somchai.tech@kktech.ac.th',
        lineId: '@tech_somchai',
        officeRoom: 'ห้องศูนย์ซ่อม อาคาร 2'
      }
    ];

    const img1 = makeSampleImage('PC-14 หน้าจอไม่ติด', '#2563eb');
    const img2 = makeSampleImage('โปรเจคเตอร์ไฟ Lamp กะพริบ', '#0284c7');
    const img3 = makeSampleImage('เครื่องพิมพ์กระดาษติด', '#1d4ed8');
    const img4 = makeSampleImage('Switch Port 1-8 ขัดข้อง', '#0369a1');
    const img5 = makeSampleImage('แอร์มีน้ำหยด', '#0ea5e9');

    const repairs = [
      {
        id: 'rep_1',
        ticketNo: 'REP-2569-001',
        userId: 'u_student1',
        userName: 'นายกิตติภพ ใจดี',
        userType: 'นักเรียน',
        buildingId: 'b_2',
        buildingName: 'อาคาร 2 ปฏิบัติการคอมพิวเตอร์',
        roomId: 'r_201',
        roomName: 'ห้อง Lab คอมพิวเตอร์ 201',
        category: 'คอมพิวเตอร์ / โน้ตบุ๊ก',
        equipmentName: 'เครื่องคอมพิวเตอร์ตั้งโต๊ะ PC-14',
        assetCode: 'KKT-IT-2041',
        urgency: 'เร่งด่วน',
        aiCategory: 'อุปกรณ์คอมพิวเตอร์',
        aiEscalation: 'เจ้าหน้าที่ซ่อมบำรุง (ด้านไอที)',
        description: 'เปิดเครื่องแล้วหน้าจอไม่แสดงผล มีเสียงบี๊บดัง 3 ครั้ง คาดว่าแรมหลวมหรือการ์ดจอมีปัญหา',
        imageData: img1,
        status: STATUS.IN_PROGRESS,
        assignedTechId: 'u_tech1',
        assignedTechName: 'นายสมชาย ช่างเก่ง',
        repairNote: 'กำลังตรวจสอบโมดูล RAM และทำความสะอาดหน้าสัมผัส Slot',
        repairedEquipment: 'เครื่องคอมพิวเตอร์ตั้งโต๊ะ PC-14',
        partsUsed: 'ทำความสะอาดหน้าสัมผัส RAM',
        createdAt: hoursAgoISO(26),
        updatedAt: hoursAgoISO(4),
        assignedAt: hoursAgoISO(20),
        startedAt: hoursAgoISO(4),
        completedAt: null,
        timeline: [
          { status: STATUS.PENDING, note: 'ผู้แจ้งส่งคำขอแจ้งซ่อมเข้าระบบ', actor: 'นายกิตติภพ ใจดี', timestamp: hoursAgoISO(26) },
          { status: STATUS.PENDING, note: 'ผู้ดูแลระบบมอบหมายงานให้ นายสมชาย ช่างเก่ง', actor: 'นางสาวปวีณา บริหารระบบ', timestamp: hoursAgoISO(20) },
          { status: STATUS.IN_PROGRESS, note: 'ช่างรับงานและเริ่มตรวจเช็กเครื่อง PC-14', actor: 'นายสมชาย ช่างเก่ง', timestamp: hoursAgoISO(4) }
        ]
      },
      {
        id: 'rep_2',
        ticketNo: 'REP-2569-002',
        userId: 'u_teacher1',
        userName: 'อาจารย์สมหญิง รักเรียน',
        userType: 'อาจารย์',
        buildingId: 'b_2',
        buildingName: 'อาคาร 2 ปฏิบัติการคอมพิวเตอร์',
        roomId: 'r_203',
        roomName: 'ห้องเรียน Smart Classroom 301',
        category: 'โปรเจคเตอร์ / ระบบเสียง',
        equipmentName: 'โปรเจคเตอร์ Epson EB-X500',
        assetCode: 'KKT-AV-089',
        urgency: 'ฉุกเฉิน',
        aiCategory: 'อุปกรณ์ภายในอาคาร / โสตฯ',
        aiEscalation: 'เจ้าหน้าที่ซ่อมบำรุง (ด้านโสตฯ/ไอที)',
        description: 'ภาพขึ้นสีเหลืองจางและเครื่องดับเองหลังจากเปิดใช้งานประมาณ 10 นาที ไฟแจ้งเตือน Lamp กะพริบสีส้ม',
        imageData: img2,
        status: STATUS.PENDING,
        assignedTechId: 'u_tech1',
        assignedTechName: 'นายสมชาย ช่างเก่ง',
        repairNote: '',
        repairedEquipment: '',
        partsUsed: '',
        createdAt: hoursAgoISO(12),
        updatedAt: hoursAgoISO(10),
        assignedAt: hoursAgoISO(10),
        startedAt: null,
        completedAt: null,
        timeline: [
          { status: STATUS.PENDING, note: 'ผู้แจ้งส่งคำขอแจ้งซ่อมเข้าระบบ', actor: 'อาจารย์สมหญิง รักเรียน', timestamp: hoursAgoISO(12) },
          { status: STATUS.PENDING, note: 'ผู้ดูแลระบบมอบหมายงานให้ นายสมชาย ช่างเก่ง', actor: 'นางสาวปวีณา บริหารระบบ', timestamp: hoursAgoISO(10) }
        ]
      },
      {
        id: 'rep_3',
        ticketNo: 'REP-2569-003',
        userId: 'u_student1',
        userName: 'นายกิตติภพ ใจดี',
        userType: 'นักเรียน',
        buildingId: 'b_1',
        buildingName: 'อาคาร 1 อำนวยการและเทคโนโลยี',
        roomId: 'r_101',
        roomName: 'ห้อง 101 งานทะเบียนและธุรการ',
        category: 'เครื่องพิมพ์ / สแกนเนอร์',
        equipmentName: 'เครื่องพิมพ์ Canon G3010',
        assetCode: 'KKT-PR-015',
        urgency: 'ปกติ',
        aiCategory: 'อุปกรณ์คอมพิวเตอร์ / ต่อพ่วง',
        aiEscalation: 'เจ้าหน้าที่ซ่อมบำรุง (ด้านไอที)',
        description: 'กระดาษติดบ่อยเวลาสั่งพิมพ์หลายหน้า และหัวพิมพ์สีดำออกไม่ครบเส้น',
        imageData: img3,
        status: STATUS.COMPLETED,
        assignedTechId: 'u_tech1',
        assignedTechName: 'นายสมชาย ช่างเก่ง',
        repairNote: 'นำเศษกระดาษที่ค้างในลูกยางดึงกระดาษออก ทำความสะอาดลูกยาง และสั่งล้างหัวพิมพ์ 2 รอบ ทดสอบพิมพ์คมชัดปกติ',
        repairedEquipment: 'เครื่องพิมพ์ Canon G3010 (KKT-PR-015)',
        partsUsed: 'น้ำยาทำความสะอาดหัวพิมพ์และลูกยาง',
        createdAt: daysAgoISO(4),
        updatedAt: daysAgoISO(3),
        assignedAt: daysAgoISO(4),
        startedAt: daysAgoISO(3.5),
        completedAt: daysAgoISO(3),
        timeline: [
          { status: STATUS.PENDING, note: 'ผู้แจ้งส่งคำขอแจ้งซ่อมเข้าระบบ', actor: 'นายกิตติภพ ใจดี', timestamp: daysAgoISO(4) },
          { status: STATUS.PENDING, note: 'ผู้ดูแลระบบมอบหมายงานให้ นายสมชาย ช่างเก่ง', actor: 'นางสาวปวีณา บริหารระบบ', timestamp: daysAgoISO(4) },
          { status: STATUS.IN_PROGRESS, note: 'ช่างรับงานและเริ่มถอดตรวจชุดลูกยางดึงกระดาษ', actor: 'นายสมชาย ช่างเก่ง', timestamp: daysAgoISO(3.5) },
          { status: STATUS.COMPLETED, note: 'ล้างหัวพิมพ์และทดสอบการพิมพ์เรียบร้อย ใช้งานได้ปกติ', actor: 'นายสมชาย ช่างเก่ง', timestamp: daysAgoISO(3) }
        ]
      },
      {
        id: 'rep_4',
        ticketNo: 'REP-2569-004',
        userId: 'u_teacher1',
        userName: 'อาจารย์สมหญิง รักเรียน',
        userType: 'อาจารย์',
        buildingId: 'b_2',
        buildingName: 'อาคาร 2 ปฏิบัติการคอมพิวเตอร์',
        roomId: 'r_202',
        roomName: 'ห้องปฏิบัติการเครือข่าย 202',
        category: 'ระบบเครือข่าย / อินเทอร์เน็ต',
        equipmentName: 'Switch 24 Port Rack 1',
        assetCode: 'KKT-NW-012',
        urgency: 'เร่งด่วน',
        aiCategory: 'เครือข่ายอินเทอร์เน็ต',
        aiEscalation: 'เจ้าหน้าที่ซ่อมบำรุง (ด้านเครือข่าย)',
        description: 'พอร์ตแลนแถวที่ 1-8 ไฟไม่ติด ทำให้นักเรียนฝั่งซ้ายของห้องไม่สามารถเชื่อมต่ออินเทอร์เน็ตได้',
        imageData: img4,
        status: STATUS.PENDING,
        assignedTechId: '',
        assignedTechName: '',
        repairNote: '',
        repairedEquipment: '',
        partsUsed: '',
        createdAt: hoursAgoISO(3),
        updatedAt: hoursAgoISO(3),
        assignedAt: null,
        startedAt: null,
        completedAt: null,
        timeline: [
          { status: STATUS.PENDING, note: 'ผู้แจ้งส่งคำขอแจ้งซ่อมเข้าระบบ (รอมอบหมายช่าง)', actor: 'อาจารย์สมหญิง รักเรียน', timestamp: hoursAgoISO(3) }
        ]
      },
      {
        id: 'rep_5',
        ticketNo: 'REP-2569-005',
        userId: 'u_student1',
        userName: 'นายกิตติภพ ใจดี',
        userType: 'นักเรียน',
        buildingId: 'b_3',
        buildingName: 'อาคาร 3 ช่างอุตสาหกรรม',
        roomId: 'r_301',
        roomName: 'ห้องปฏิบัติการอิเล็กทรอนิกส์ 301',
        category: 'ไฟฟ้า / เครื่องปรับอากาศ',
        equipmentName: 'เครื่องปรับอากาศ Carrier 24000 BTU',
        assetCode: 'KKT-AC-031',
        urgency: 'ปกติ',
        aiCategory: 'ปัญหาไฟฟ้าและปรับอากาศ',
        aiEscalation: 'เจ้าหน้าที่ซ่อมบำรุง (ด้านไฟฟ้า/อาคาร)',
        description: 'แอร์มีน้ำหยดลงพื้นบริเวณด้านหน้าห้อง และความเย็นลดลง',
        imageData: img5,
        status: STATUS.COMPLETED,
        assignedTechId: 'u_tech2',
        assignedTechName: 'นายวิชัย มั่นคง',
        repairNote: 'ล้างท่อน้ำทิ้งแอร์ที่อุดตันและล้างฟิลเตอร์คอยล์เย็น ทดสอบเปิดใช้งาน 1 ชั่วโมง ไม่มีน้ำหยด',
        repairedEquipment: 'เครื่องปรับอากาศ Carrier 24000 BTU (KKT-AC-031)',
        partsUsed: 'ไม่มี (ล้างท่อระบายน้ำ)',
        createdAt: daysAgoISO(6),
        updatedAt: daysAgoISO(5),
        assignedAt: daysAgoISO(6),
        startedAt: daysAgoISO(5.5),
        completedAt: daysAgoISO(5),
        timeline: [
          { status: STATUS.PENDING, note: 'ผู้แจ้งส่งคำขอแจ้งซ่อมเข้าระบบ', actor: 'นายกิตติภพ ใจดี', timestamp: daysAgoISO(6) },
          { status: STATUS.PENDING, note: 'ผู้ดูแลระบบมอบหมายงานให้ นายวิชัย มั่นคง', actor: 'นางสาวปวีณา บริหารระบบ', timestamp: daysAgoISO(6) },
          { status: STATUS.IN_PROGRESS, note: 'ช่างเข้าตรวจสอบท่อระบายน้ำทิ้ง', actor: 'นายวิชัย มั่นคง', timestamp: daysAgoISO(5.5) },
          { status: STATUS.COMPLETED, note: 'ล้างท่อน้ำทิ้งและแผ่นกรองอากาศเสร็จสมบูรณ์', actor: 'นายวิชัย มั่นคง', timestamp: daysAgoISO(5) }
        ]
      }
    ];

    const repairStatuses = repairs.map((r) => ({
      id: 'rst_' + r.id,
      repairId: r.id,
      ticketNo: r.ticketNo,
      status: r.status,
      updatedBy: r.assignedTechName || r.userName,
      updatedAt: r.updatedAt
    }));

    const repairImages = repairs.map((r) => ({
      id: 'rimg_' + r.id,
      repairId: r.id,
      ticketNo: r.ticketNo,
      userId: r.userId,
      imageHash: sha256(r.id + '_seed'),
      moderationStatus: 'approved',
      moderationReason: 'ผ่านการคัดกรองภาพอุปกรณ์แจ้งซ่อม',
      imageData: r.imageData,
      createdAt: r.createdAt
    }));

    const securityLogs = [
      {
        id: 'sec_1',
        userId: 'u_student1',
        userName: 'นายกิตติภพ ใจดี',
        userRole: ROLES.USER,
        eventType: 'Duplicate Check',
        riskLevel: RISK_LEVELS.NORMAL,
        summary: 'ตรวจสอบคำร้อง REP-2569-001 ผ่านเกณฑ์ปกติ',
        evidenceMasked: 'อุปกรณ์ PC-14 ห้อง Lab 201',
        imageModeration: 'approved',
        adminDecision: 'approved',
        reviewedBy: 'ระบบอัตโนมัติ',
        reviewedAt: hoursAgoISO(26),
        createdAt: hoursAgoISO(26)
      },
      {
        id: 'sec_2',
        userId: 'u_student1',
        userName: 'นายกิตติภพ ใจดี',
        userRole: ROLES.USER,
        eventType: 'AI Privacy Guard',
        riskLevel: RISK_LEVELS.SUSPICIOUS,
        summary: 'ตรวจพบคำถามที่เข้าข่ายขอข้อมูลส่วนบุคคลใน AI Assistant (ระบบปฏิเสธและปิดกั้นข้อมูลลับอัตโนมัติ)',
        evidenceMasked: '[MASKED_PRIVACY_QUERY]',
        imageModeration: 'none',
        adminDecision: 'pending',
        reviewedBy: '',
        reviewedAt: null,
        createdAt: hoursAgoISO(5)
      }
    ];

    const aiLogs = [
      {
        id: 'ailog_1',
        userId: 'u_student1',
        userRole: ROLES.USER,
        actionType: 'AI Ticket Screening',
        topic: 'คัดกรองปัญหาคอมพิวเตอร์หน้าจอไม่ติด (PC-14)',
        aiCategory: 'อุปกรณ์คอมพิวเตอร์',
        suggestedUrgency: 'เร่งด่วน',
        privacyFiltered: false,
        createdAt: hoursAgoISO(26)
      }
    ];

    const auditTrails = [
      {
        id: 'aud_1',
        actorId: 'u_student1',
        actorName: 'นายกิตติภพ ใจดี',
        actorRole: ROLES.USER,
        action: 'CREATE_REPAIR',
        targetType: 'Repair',
        targetId: 'REP-2569-001',
        detail: 'สร้างใบแจ้งซ่อมเครื่องคอมพิวเตอร์ตั้งโต๊ะ PC-14',
        timestamp: hoursAgoISO(26)
      },
      {
        id: 'aud_2',
        actorId: 'u_admin1',
        actorName: 'นางสาวปวีณา บริหารระบบ',
        actorRole: ROLES.ADMIN,
        action: 'ASSIGN_TECHNICIAN',
        targetType: 'Repair',
        targetId: 'REP-2569-001',
        detail: 'มอบหมายงาน REP-2569-001 ให้ นายสมชาย ช่างเก่ง',
        timestamp: hoursAgoISO(20)
      },
      {
        id: 'aud_3',
        actorId: 'u_tech1',
        actorName: 'นายสมชาย ช่างเก่ง',
        actorRole: ROLES.TECHNICIAN,
        action: 'UPDATE_STATUS',
        targetType: 'Repair',
        targetId: 'REP-2569-001',
        detail: 'รับงานซ่อมและเปลี่ยนสถานะเป็น กำลังซ่อม',
        timestamp: hoursAgoISO(4)
      }
    ];

    const notifications = [
      {
        id: 'noti_1',
        targetRole: ROLES.ADMIN,
        targetUserId: '',
        title: 'พบรายการแจ้งซ่อมใหม่รอมอบหมาย',
        message: 'REP-2569-004: Switch 24 Port Rack 1 (ห้อง 202) รอมอบหมายช่าง',
        type: 'info',
        readBy: [],
        createdAt: hoursAgoISO(3)
      },
      {
        id: 'noti_2',
        targetRole: ROLES.ADMIN,
        targetUserId: '',
        title: 'แจ้งเตือน Security Center',
        message: 'พบเหตุการณ์ระดับ Suspicious (AI Privacy Guard) รอผู้ดูแลตรวจสอบ',
        type: 'warning',
        readBy: [],
        createdAt: hoursAgoISO(5)
      },
      {
        id: 'noti_3',
        targetRole: ROLES.USER,
        targetUserId: 'u_student1',
        title: 'อัปเดตสถานะ REP-2569-001',
        message: 'ช่างสมชาย ช่างเก่ง รับงานซ่อม PC-14 แล้ว (กำลังซ่อม)',
        type: 'info',
        readBy: [],
        createdAt: hoursAgoISO(4)
      },
      {
        id: 'noti_4',
        targetRole: ROLES.TECHNICIAN,
        targetUserId: 'u_tech1',
        title: 'ได้รับมอบหมายงานใหม่',
        message: 'REP-2569-002: โปรเจคเตอร์ Epson EB-X500 (ฉุกเฉิน)',
        type: 'warning',
        readBy: [],
        createdAt: hoursAgoISO(10)
      }
    ];

    const messages = [
      {
        id: 'msg_1',
        senderId: 'u_student1',
        senderName: 'นายกิตติภพ ใจดี',
        staffId: 'st_2',
        staffName: 'อาจารย์ธนากร ศรีขอนแก่น',
        subject: 'สอบถามการเปิดใช้งานห้อง Lab 202 ช่วงบ่าย',
        message: 'สวัสดีครับอาจารย์ ขออนุญาตสอบถามว่าช่วงบ่ายห้อง 202 สามารถเข้าซ้อมทักษะเครือข่ายได้ไหมครับ',
        createdAt: hoursAgoISO(18),
        status: 'ส่งข้อความแล้ว'
      }
    ];

    const settings = {
      systemName: 'Repair Management System',
      collegeName: 'วิทยาลัยเทคโนโลยีขอนแก่น',
      address: 'ต.ในเมือง อ.เมือง จ.ขอนแก่น',
      supportPhone: '043-221-889',
      supportEmail: 'repair@kktech.ac.th',
      allowImageUpload: true,
      maxImageSizeMB: 2,
      autoNotifyStatus: true,
      rateLimitCount: 3,
      rateLimitMinutes: 5
    };

    return {
      users,
      students,
      teachers,
      admins,
      technicians,
      buildings,
      rooms,
      categories,
      staff,
      repairs,
      repairStatuses,
      repairImages,
      aiLogs,
      securityLogs,
      notifications,
      auditTrails,
      messages,
      settings
    };
  }

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      console.error('Storage read error for', key, e);
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error('Storage write error for', key, e);
      return false;
    }
  }

  function initDatabase(forceReset) {
    const seed = getSeedData();
    const isInit = localStorage.getItem(KEYS.INIT) === '1';

    if (forceReset || !isInit) {
      writeJSON(KEYS.USERS, seed.users);
      writeJSON(KEYS.STUDENTS, seed.students);
      writeJSON(KEYS.TEACHERS, seed.teachers);
      writeJSON(KEYS.ADMINS, seed.admins);
      writeJSON(KEYS.TECHNICIANS, seed.technicians);
      writeJSON(KEYS.BUILDINGS, seed.buildings);
      writeJSON(KEYS.ROOMS, seed.rooms);
      writeJSON(KEYS.CATEGORIES, seed.categories);
      writeJSON(KEYS.STAFF, seed.staff);
      writeJSON(KEYS.REPAIRS, seed.repairs);
      writeJSON(KEYS.REPAIR_STATUSES, seed.repairStatuses);
      writeJSON(KEYS.REPAIR_IMAGES, seed.repairImages);
      writeJSON(KEYS.AI_LOGS, seed.aiLogs);
      writeJSON(KEYS.SECURITY_LOGS, seed.securityLogs);
      writeJSON(KEYS.NOTIFICATIONS, seed.notifications);
      writeJSON(KEYS.AUDIT_TRAILS, seed.auditTrails);
      writeJSON(KEYS.MESSAGES, seed.messages);
      writeJSON(KEYS.SETTINGS, seed.settings);
      localStorage.setItem(KEYS.INIT, '1');
      return;
    }

    // Auto-heal any missing table if upgrading
    const tableMap = [
      [KEYS.USERS, seed.users],
      [KEYS.STUDENTS, seed.students],
      [KEYS.TEACHERS, seed.teachers],
      [KEYS.ADMINS, seed.admins],
      [KEYS.TECHNICIANS, seed.technicians],
      [KEYS.BUILDINGS, seed.buildings],
      [KEYS.ROOMS, seed.rooms],
      [KEYS.CATEGORIES, seed.categories],
      [KEYS.STAFF, seed.staff],
      [KEYS.REPAIRS, seed.repairs],
      [KEYS.REPAIR_STATUSES, seed.repairStatuses],
      [KEYS.REPAIR_IMAGES, seed.repairImages],
      [KEYS.AI_LOGS, seed.aiLogs],
      [KEYS.SECURITY_LOGS, seed.securityLogs],
      [KEYS.NOTIFICATIONS, seed.notifications],
      [KEYS.AUDIT_TRAILS, seed.auditTrails],
      [KEYS.MESSAGES, seed.messages],
      [KEYS.SETTINGS, seed.settings]
    ];
    tableMap.forEach(([k, def]) => {
      if (!localStorage.getItem(k)) writeJSON(k, def);
    });
  }

  initDatabase(false);

  // Sync role-specific profile tables when user changes
  function syncRoleTablesForUser(user) {
    if (!user) return;
    if (user.accountType === ACCOUNT_TYPES.STUDENT) {
      const list = readJSON(KEYS.STUDENTS, []);
      const idx = list.findIndex((x) => x.userId === user.id);
      const rec = {
        id: idx >= 0 ? list[idx].id : generateId('stu'),
        userId: user.id,
        studentCode: user.accountCode || user.username,
        fullName: user.fullName,
        classLevel: user.department || '',
        department: user.department || '',
        advisor: idx >= 0 ? list[idx].advisor : 'อาจารย์ที่ปรึกษาแผนก'
      };
      if (idx >= 0) list[idx] = rec;
      else list.push(rec);
      writeJSON(KEYS.STUDENTS, list);
    } else if (user.accountType === ACCOUNT_TYPES.TEACHER) {
      const list = readJSON(KEYS.TEACHERS, []);
      const idx = list.findIndex((x) => x.userId === user.id);
      const rec = {
        id: idx >= 0 ? list[idx].id : generateId('tch'),
        userId: user.id,
        teacherCode: user.accountCode || user.username,
        fullName: user.fullName,
        position: idx >= 0 ? list[idx].position : 'อาจารย์ประจำแผนก',
        department: user.department || '',
        officeRoom: idx >= 0 ? list[idx].officeRoom : 'อาคาร 1'
      };
      if (idx >= 0) list[idx] = rec;
      else list.push(rec);
      writeJSON(KEYS.TEACHERS, list);
    } else if (user.accountType === ACCOUNT_TYPES.ADMIN) {
      const list = readJSON(KEYS.ADMINS, []);
      const idx = list.findIndex((x) => x.userId === user.id);
      const rec = {
        id: idx >= 0 ? list[idx].id : generateId('adm'),
        userId: user.id,
        adminCode: user.accountCode || user.username,
        fullName: user.fullName,
        department: user.department || '',
        securityLevel: 'Admin'
      };
      if (idx >= 0) list[idx] = rec;
      else list.push(rec);
      writeJSON(KEYS.ADMINS, list);
    } else if (user.accountType === ACCOUNT_TYPES.TECHNICIAN) {
      const list = readJSON(KEYS.TECHNICIANS, []);
      const idx = list.findIndex((x) => x.userId === user.id);
      const rec = {
        id: idx >= 0 ? list[idx].id : generateId('tec'),
        userId: user.id,
        techCode: user.accountCode || user.username,
        fullName: user.fullName,
        department: user.department || '',
        specialty: user.specialty || '',
        availability: 'พร้อมปฏิบัติงาน'
      };
      if (idx >= 0) list[idx] = rec;
      else list.push(rec);
      writeJSON(KEYS.TECHNICIANS, list);
    }
  }

  const RMS_DB = {
    KEYS,
    STATUS,
    ROLES,
    ACCOUNT_TYPES,
    RISK_LEVELS,
    sha256,
    hashPassword,
    verifyPassword,
    init: initDatabase,

    resetDemoData: function () {
      const currentSession = readJSON(KEYS.SESSION, null);
      initDatabase(true);
      if (currentSession) {
        const exists = this.getUserById(currentSession.userId);
        if (!exists) localStorage.removeItem(KEYS.SESSION);
      }
      return true;
    },

    // ---- Audit Trails ----
    getAuditTrails: function () {
      return readJSON(KEYS.AUDIT_TRAILS, []).slice().sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    },
    addAuditTrail: function (entry) {
      const list = readJSON(KEYS.AUDIT_TRAILS, []);
      const item = {
        id: generateId('aud'),
        actorId: entry.actorId || 'system',
        actorName: entry.actorName || 'ระบบ',
        actorRole: entry.actorRole || 'SYSTEM',
        action: entry.action || 'ACTION',
        targetType: entry.targetType || 'System',
        targetId: entry.targetId || '-',
        detail: String(entry.detail || ''),
        timestamp: nowISO()
      };
      list.push(item);
      writeJSON(KEYS.AUDIT_TRAILS, list.slice(-300));
      return item;
    },

    // ---- Notifications ----
    getNotificationsForUser: function (user) {
      if (!user) return [];
      const list = readJSON(KEYS.NOTIFICATIONS, []);
      return list
        .filter((n) => {
          if (n.targetUserId) return n.targetUserId === user.id;
          return n.targetRole === user.role;
        })
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },
    addNotification: function (data) {
      const list = readJSON(KEYS.NOTIFICATIONS, []);
      const item = {
        id: generateId('noti'),
        targetRole: data.targetRole || '',
        targetUserId: data.targetUserId || '',
        title: String(data.title || ''),
        message: String(data.message || ''),
        type: data.type || 'info',
        readBy: [],
        createdAt: nowISO()
      };
      list.push(item);
      writeJSON(KEYS.NOTIFICATIONS, list.slice(-200));
      return item;
    },
    markNotificationsRead: function (userId) {
      const list = readJSON(KEYS.NOTIFICATIONS, []);
      list.forEach((n) => {
        n.readBy = n.readBy || [];
        if (!n.readBy.includes(userId)) n.readBy.push(userId);
      });
      writeJSON(KEYS.NOTIFICATIONS, list);
    },

    // ---- Security Logs ----
    getSecurityLogs: function () {
      return readJSON(KEYS.SECURITY_LOGS, []).slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },
    addSecurityLog: function (data) {
      const list = readJSON(KEYS.SECURITY_LOGS, []);
      const item = {
        id: generateId('sec'),
        userId: data.userId || '',
        userName: data.userName || 'ไม่ระบุ',
        userRole: data.userRole || '',
        eventType: data.eventType || 'Security Check',
        riskLevel: data.riskLevel || RISK_LEVELS.NORMAL,
        summary: String(data.summary || ''),
        evidenceMasked: String(data.evidenceMasked || ''),
        imageModeration: data.imageModeration || 'none',
        adminDecision: data.adminDecision || (data.riskLevel === RISK_LEVELS.NORMAL ? 'approved' : 'pending'),
        reviewedBy: data.reviewedBy || '',
        reviewedAt: data.reviewedAt || null,
        createdAt: nowISO()
      };
      list.push(item);
      writeJSON(KEYS.SECURITY_LOGS, list.slice(-300));
      return item;
    },
    updateSecurityLogDecision: function (logId, decision, adminUser, note) {
      const list = readJSON(KEYS.SECURITY_LOGS, []);
      const idx = list.findIndex((x) => x.id === logId);
      if (idx === -1) throw new Error('ไม่พบรายการเหตุการณ์ความปลอดภัย');
      list[idx].adminDecision = decision;
      list[idx].reviewedBy = adminUser ? adminUser.fullName : 'ผู้ดูแลระบบ';
      list[idx].reviewedAt = nowISO();
      if (note) list[idx].adminNote = String(note);
      writeJSON(KEYS.SECURITY_LOGS, list);
      return list[idx];
    },

    // ---- AI Logs (Privacy-safe, never store secrets) ----
    getAILogs: function () {
      return readJSON(KEYS.AI_LOGS, []).slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },
    addAILog: function (data) {
      const list = readJSON(KEYS.AI_LOGS, []);
      const item = {
        id: generateId('ailog'),
        userId: data.userId || '',
        userRole: data.userRole || '',
        actionType: data.actionType || 'AI Chat',
        topic: String(data.topic || '').slice(0, 120),
        aiCategory: data.aiCategory || '',
        suggestedUrgency: data.suggestedUrgency || '',
        privacyFiltered: Boolean(data.privacyFiltered),
        createdAt: nowISO()
      };
      list.push(item);
      writeJSON(KEYS.AI_LOGS, list.slice(-250));
      return item;
    },

    // ---- Repair Images ----
    getRepairImages: function () {
      return readJSON(KEYS.REPAIR_IMAGES, []);
    },
    addRepairImage: function (data) {
      const list = readJSON(KEYS.REPAIR_IMAGES, []);
      const item = {
        id: generateId('rimg'),
        repairId: data.repairId || '',
        ticketNo: data.ticketNo || '',
        userId: data.userId || '',
        imageHash: data.imageHash || '',
        moderationStatus: data.moderationStatus || 'approved',
        moderationReason: data.moderationReason || '',
        imageData: data.imageData || '',
        createdAt: nowISO()
      };
      list.push(item);
      writeJSON(KEYS.REPAIR_IMAGES, list);
      return item;
    },

    // ---- Settings ----
    getSettings: function () {
      return readJSON(KEYS.SETTINGS, getSeedData().settings);
    },
    updateSettings: function (patch) {
      const updated = Object.assign({}, this.getSettings(), patch);
      writeJSON(KEYS.SETTINGS, updated);
      return updated;
    },

    // ---- Users & Role Tables ----
    getUsers: function () {
      return readJSON(KEYS.USERS, []);
    },
    getUsersByRole: function (role) {
      return this.getUsers().filter((u) => u.role === role);
    },
    getStudents: function () {
      return readJSON(KEYS.STUDENTS, []);
    },
    getTeachers: function () {
      return readJSON(KEYS.TEACHERS, []);
    },
    getAdmins: function () {
      return readJSON(KEYS.ADMINS, []);
    },
    getTechnicians: function () {
      return readJSON(KEYS.TECHNICIANS, []);
    },
    getUserById: function (id) {
      return this.getUsers().find((u) => u.id === id) || null;
    },
    getUserByIdentifier: function (identifier) {
      const norm = String(identifier || '').trim().toLowerCase();
      if (!norm) return null;
      return (
        this.getUsers().find(
          (u) =>
            (u.username || '').toLowerCase() === norm ||
            (u.accountCode || '').toLowerCase() === norm
        ) || null
      );
    },
    getUserByUsername: function (username) {
      return this.getUserByIdentifier(username);
    },
    createUser: function (data) {
      const users = this.getUsers();
      if (this.getUserByIdentifier(data.username)) {
        throw new Error('ชื่อผู้ใช้งาน (Username) นี้มีอยู่ในระบบแล้ว');
      }
      const id = generateId('u');
      const salt = 'salt_' + id;
      const role = data.role || ROLES.USER;
      const accountType =
        data.accountType ||
        (role === ROLES.ADMIN
          ? ACCOUNT_TYPES.ADMIN
          : role === ROLES.TECHNICIAN
          ? ACCOUNT_TYPES.TECHNICIAN
          : data.userType === 'อาจารย์' || data.userType === 'ครู'
          ? ACCOUNT_TYPES.TEACHER
          : ACCOUNT_TYPES.STUDENT);

      const user = {
        id: id,
        username: String(data.username).trim(),
        accountCode: String(data.accountCode || data.username).trim(),
        passwordHash: hashPassword(data.password || '1234', salt),
        salt: salt,
        role: role,
        accountType: accountType,
        fullName: String(data.fullName || '').trim(),
        userType:
          data.userType ||
          (accountType === ACCOUNT_TYPES.ADMIN
            ? 'ผู้ดูแลระบบ'
            : accountType === ACCOUNT_TYPES.TECHNICIAN
            ? 'เจ้าหน้าที่ซ่อมบำรุง'
            : accountType === ACCOUNT_TYPES.TEACHER
            ? 'อาจารย์'
            : 'นักเรียน'),
        department: String(data.department || '').trim(),
        phone: String(data.phone || '').trim(),
        email: String(data.email || '').trim(),
        specialty: String(data.specialty || '').trim(),
        status: data.status || 'active',
        suspendedUntil: null,
        suspendReason: '',
        riskLevel: RISK_LEVELS.NORMAL,
        createdAt: nowISO()
      };
      users.push(user);
      writeJSON(KEYS.USERS, users);
      syncRoleTablesForUser(user);
      return user;
    },
    updateUser: function (id, patch) {
      const users = this.getUsers();
      const idx = users.findIndex((u) => u.id === id);
      if (idx === -1) throw new Error('ไม่พบข้อมูลผู้ใช้งาน');

      const nextPatch = Object.assign({}, patch);
      if (nextPatch.username && nextPatch.username.toLowerCase() !== users[idx].username.toLowerCase()) {
        if (this.getUserByIdentifier(nextPatch.username)) {
          throw new Error('ชื่อผู้ใช้งาน (Username) นี้ซ้ำกับผู้อื่น');
        }
      }
      if (nextPatch.password) {
        const salt = users[idx].salt || ('salt_' + users[idx].id);
        nextPatch.salt = salt;
        nextPatch.passwordHash = hashPassword(nextPatch.password, salt);
        delete nextPatch.password;
      }

      users[idx] = Object.assign({}, users[idx], nextPatch);
      writeJSON(KEYS.USERS, users);
      syncRoleTablesForUser(users[idx]);
      return users[idx];
    },
    deleteUser: function (id) {
      writeJSON(KEYS.USERS, this.getUsers().filter((u) => u.id !== id));
      writeJSON(KEYS.STUDENTS, this.getStudents().filter((x) => x.userId !== id));
      writeJSON(KEYS.TEACHERS, this.getTeachers().filter((x) => x.userId !== id));
      writeJSON(KEYS.ADMINS, this.getAdmins().filter((x) => x.userId !== id));
      writeJSON(KEYS.TECHNICIANS, this.getTechnicians().filter((x) => x.userId !== id));
      return true;
    },

    // ---- Buildings & Rooms ----
    getBuildings: function () {
      return readJSON(KEYS.BUILDINGS, []);
    },
    createBuilding: function (data) {
      const list = this.getBuildings();
      const item = {
        id: generateId('b'),
        code: String(data.code || '').trim(),
        name: String(data.name || '').trim(),
        floors: Number(data.floors) || 1,
        description: String(data.description || '').trim()
      };
      list.push(item);
      writeJSON(KEYS.BUILDINGS, list);
      return item;
    },
    updateBuilding: function (id, patch) {
      const list = this.getBuildings();
      const idx = list.findIndex((b) => b.id === id);
      if (idx === -1) throw new Error('ไม่พบข้อมูลอาคาร');
      list[idx] = Object.assign({}, list[idx], patch);
      writeJSON(KEYS.BUILDINGS, list);
      return list[idx];
    },
    deleteBuilding: function (id) {
      writeJSON(KEYS.BUILDINGS, this.getBuildings().filter((b) => b.id !== id));
      writeJSON(KEYS.ROOMS, this.getRooms().filter((r) => r.buildingId !== id));
      return true;
    },
    getRooms: function (buildingId) {
      const list = readJSON(KEYS.ROOMS, []);
      return buildingId ? list.filter((r) => r.buildingId === buildingId) : list;
    },
    createRoom: function (data) {
      const list = this.getRooms();
      const item = {
        id: generateId('r'),
        buildingId: data.buildingId,
        name: String(data.name || '').trim(),
        floor: String(data.floor || 'ชั้น 1').trim(),
        type: String(data.type || 'ห้องเรียน').trim()
      };
      list.push(item);
      writeJSON(KEYS.ROOMS, list);
      return item;
    },
    updateRoom: function (id, patch) {
      const list = this.getRooms();
      const idx = list.findIndex((r) => r.id === id);
      if (idx === -1) throw new Error('ไม่พบข้อมูลห้อง');
      list[idx] = Object.assign({}, list[idx], patch);
      writeJSON(KEYS.ROOMS, list);
      return list[idx];
    },
    deleteRoom: function (id) {
      writeJSON(KEYS.ROOMS, this.getRooms().filter((r) => r.id !== id));
      return true;
    },

    // ---- Categories ----
    getCategories: function () {
      return readJSON(KEYS.CATEGORIES, []);
    },
    createCategory: function (name, icon) {
      const list = this.getCategories();
      const item = { id: generateId('cat'), name: String(name).trim(), icon: icon || '🔧' };
      list.push(item);
      writeJSON(KEYS.CATEGORIES, list);
      return item;
    },
    deleteCategory: function (id) {
      writeJSON(KEYS.CATEGORIES, this.getCategories().filter((c) => c.id !== id));
      return true;
    },

    // ---- Staff ----
    getStaff: function () {
      return readJSON(KEYS.STAFF, []);
    },
    createStaff: function (data) {
      const list = this.getStaff();
      const item = {
        id: generateId('st'),
        name: String(data.name || '').trim(),
        position: String(data.position || '').trim(),
        department: String(data.department || '').trim(),
        phone: String(data.phone || '').trim(),
        email: String(data.email || '').trim(),
        lineId: String(data.lineId || '').trim(),
        officeRoom: String(data.officeRoom || '').trim()
      };
      list.push(item);
      writeJSON(KEYS.STAFF, list);
      return item;
    },
    updateStaff: function (id, patch) {
      const list = this.getStaff();
      const idx = list.findIndex((s) => s.id === id);
      if (idx === -1) throw new Error('ไม่พบข้อมูลบุคลากร');
      list[idx] = Object.assign({}, list[idx], patch);
      writeJSON(KEYS.STAFF, list);
      return list[idx];
    },
    deleteStaff: function (id) {
      writeJSON(KEYS.STAFF, this.getStaff().filter((s) => s.id !== id));
      return true;
    },

    // ---- Contact Messages ----
    getMessages: function (userId) {
      const list = readJSON(KEYS.MESSAGES, []);
      const sorted = list.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      return userId ? sorted.filter((m) => m.senderId === userId) : sorted;
    },
    createMessage: function (data) {
      const list = readJSON(KEYS.MESSAGES, []);
      const item = {
        id: generateId('msg'),
        senderId: data.senderId,
        senderName: data.senderName,
        staffId: data.staffId,
        staffName: data.staffName,
        subject: String(data.subject || '').trim(),
        message: String(data.message || '').trim(),
        createdAt: nowISO(),
        status: 'ส่งข้อความแล้ว'
      };
      list.push(item);
      writeJSON(KEYS.MESSAGES, list);
      return item;
    },

    // ---- Repairs ----
    getRepairs: function () {
      const list = readJSON(KEYS.REPAIRS, []);
      return list.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    },
    getRepairById: function (id) {
      return this.getRepairs().find((r) => r.id === id) || null;
    },
    getRepairsByUser: function (userId) {
      return this.getRepairs().filter((r) => r.userId === userId);
    },
    getRepairsByTechnician: function (techId) {
      return this.getRepairs().filter((r) => r.assignedTechId === techId);
    },
    generateTicketNo: function () {
      const repairs = readJSON(KEYS.REPAIRS, []);
      const thaiYear = new Date().getFullYear() + 543;
      const num = repairs.length + 1;
      return `REP-${thaiYear}-${String(num).padStart(3, '0')}`;
    },
    createRepair: function (data) {
      const repairs = readJSON(KEYS.REPAIRS, []);
      const building = this.getBuildings().find((b) => b.id === data.buildingId);
      const room = this.getRooms().find((r) => r.id === data.roomId);
      const user = this.getUserById(data.userId);
      const ts = nowISO();

      const item = {
        id: generateId('rep'),
        ticketNo: this.generateTicketNo(),
        userId: data.userId,
        userName: user ? user.fullName : data.userName,
        userType: user ? user.userType : (data.userType || 'ผู้แจ้งซ่อม'),
        buildingId: data.buildingId,
        buildingName: building ? building.name : (data.buildingName || ''),
        roomId: data.roomId,
        roomName: room ? room.name : (data.roomName || ''),
        category: data.category,
        equipmentName: String(data.equipmentName || '').trim(),
        assetCode: String(data.assetCode || '').trim(),
        urgency: data.urgency || 'ปกติ',
        aiCategory: data.aiCategory || '',
        aiEscalation: data.aiEscalation || '',
        description: String(data.description || '').trim(),
        imageData: data.imageData || '',
        status: STATUS.PENDING,
        assignedTechId: '',
        assignedTechName: '',
        repairNote: '',
        repairedEquipment: '',
        partsUsed: '',
        createdAt: ts,
        updatedAt: ts,
        assignedAt: null,
        startedAt: null,
        completedAt: null,
        timeline: [
          {
            status: STATUS.PENDING,
            note: 'ผู้แจ้งส่งคำขอแจ้งซ่อมเข้าระบบ',
            actor: user ? user.fullName : data.userName,
            timestamp: ts
          }
        ]
      };

      repairs.push(item);
      writeJSON(KEYS.REPAIRS, repairs);

      // Update Repair Status table
      const statuses = readJSON(KEYS.REPAIR_STATUSES, []);
      statuses.push({
        id: generateId('rst'),
        repairId: item.id,
        ticketNo: item.ticketNo,
        status: item.status,
        updatedBy: item.userName,
        updatedAt: ts
      });
      writeJSON(KEYS.REPAIR_STATUSES, statuses);

      // Save image record if attached
      if (item.imageData) {
        this.addRepairImage({
          repairId: item.id,
          ticketNo: item.ticketNo,
          userId: item.userId,
          imageHash: data.imageHash || sha256(item.imageData.slice(0, 1200)),
          moderationStatus: data.imageModeration || 'approved',
          moderationReason: data.imageModerationReason || 'ผ่านการคัดกรองเบื้องต้น',
          imageData: item.imageData
        });
      }

      // Audit Trail & Notification
      this.addAuditTrail({
        actorId: item.userId,
        actorName: item.userName,
        actorRole: user ? user.role : ROLES.USER,
        action: 'CREATE_REPAIR',
        targetType: 'Repair',
        targetId: item.ticketNo,
        detail: `แจ้งซ่อม ${item.equipmentName} (${item.roomName}) ความเร่งด่วน: ${item.urgency}`
      });

      this.addNotification({
        targetRole: ROLES.ADMIN,
        title: `คำขอแจ้งซ่อมใหม่ ${item.ticketNo}`,
        message: `${item.userName} แจ้งซ่อม "${item.equipmentName}" (${item.urgency})`,
        type: item.urgency === 'ฉุกเฉิน' ? 'warning' : 'info'
      });

      return item;
    },
    assignTechnician: function (repairId, techId, actorName, actorUser) {
      const repairs = readJSON(KEYS.REPAIRS, []);
      const idx = repairs.findIndex((r) => r.id === repairId);
      if (idx === -1) throw new Error('ไม่พบรายการแจ้งซ่อม');
      const tech = this.getUserById(techId);
      if (!tech || tech.role !== ROLES.TECHNICIAN) {
        throw new Error('ไม่พบข้อมูลเจ้าหน้าที่ซ่อม');
      }
      const ts = nowISO();
      repairs[idx].assignedTechId = tech.id;
      repairs[idx].assignedTechName = tech.fullName;
      repairs[idx].assignedAt = ts;
      repairs[idx].updatedAt = ts;
      repairs[idx].timeline = repairs[idx].timeline || [];
      repairs[idx].timeline.push({
        status: repairs[idx].status,
        note: `มอบหมายงานให้เจ้าหน้าที่ซ่อม: ${tech.fullName}`,
        actor: actorName || 'ผู้ดูแลระบบ',
        timestamp: ts
      });
      writeJSON(KEYS.REPAIRS, repairs);

      this.addAuditTrail({
        actorId: actorUser ? actorUser.id : 'admin',
        actorName: actorName || 'ผู้ดูแลระบบ',
        actorRole: ROLES.ADMIN,
        action: 'ASSIGN_TECHNICIAN',
        targetType: 'Repair',
        targetId: repairs[idx].ticketNo,
        detail: `มอบหมายงาน ${repairs[idx].ticketNo} ให้ ${tech.fullName}`
      });

      this.addNotification({
        targetRole: ROLES.TECHNICIAN,
        targetUserId: tech.id,
        title: `ได้รับมอบหมายงาน ${repairs[idx].ticketNo}`,
        message: `${repairs[idx].equipmentName} (${repairs[idx].roomName})`,
        type: 'info'
      });

      return repairs[idx];
    },
    updateRepairStatus: function (repairId, newStatus, details) {
      const repairs = readJSON(KEYS.REPAIRS, []);
      const idx = repairs.findIndex((r) => r.id === repairId);
      if (idx === -1) throw new Error('ไม่พบรายการแจ้งซ่อม');

      const ts = nowISO();
      const item = repairs[idx];
      const opts = details || {};

      item.status = newStatus;
      item.updatedAt = ts;

      if (newStatus === STATUS.IN_PROGRESS && !item.startedAt) {
        item.startedAt = ts;
      }
      if (newStatus === STATUS.COMPLETED) {
        if (!item.startedAt) item.startedAt = ts;
        item.completedAt = ts;
      }
      if (typeof opts.repairNote === 'string') item.repairNote = opts.repairNote.trim();
      if (typeof opts.repairedEquipment === 'string') item.repairedEquipment = opts.repairedEquipment.trim();
      if (typeof opts.partsUsed === 'string') item.partsUsed = opts.partsUsed.trim();

      item.timeline = item.timeline || [];
      item.timeline.push({
        status: newStatus,
        note: opts.timelineNote || opts.repairNote || `อัปเดตสถานะเป็น "${newStatus}"`,
        actor: opts.actorName || item.assignedTechName || 'ระบบ',
        timestamp: ts
      });

      writeJSON(KEYS.REPAIRS, repairs);

      // Update Repair Status table
      const statuses = readJSON(KEYS.REPAIR_STATUSES, []);
      statuses.push({
        id: generateId('rst'),
        repairId: item.id,
        ticketNo: item.ticketNo,
        status: newStatus,
        updatedBy: opts.actorName || item.assignedTechName || 'ระบบ',
        updatedAt: ts
      });
      writeJSON(KEYS.REPAIR_STATUSES, statuses);

      this.addAuditTrail({
        actorId: opts.actorId || item.assignedTechId || 'tech',
        actorName: opts.actorName || item.assignedTechName || 'เจ้าหน้าที่ซ่อม',
        actorRole: opts.actorRole || ROLES.TECHNICIAN,
        action: 'UPDATE_STATUS',
        targetType: 'Repair',
        targetId: item.ticketNo,
        detail: `เปลี่ยนสถานะ ${item.ticketNo} เป็น "${newStatus}"`
      });

      this.addNotification({
        targetRole: ROLES.USER,
        targetUserId: item.userId,
        title: `อัปเดตสถานะ ${item.ticketNo}`,
        message: `${item.equipmentName} เปลี่ยนสถานะเป็น "${newStatus}"`,
        type: newStatus === STATUS.COMPLETED ? 'success' : 'info'
      });

      this.addNotification({
        targetRole: ROLES.ADMIN,
        title: `ช่างอัปเดตงาน ${item.ticketNo}`,
        message: `${opts.actorName || item.assignedTechName} อัปเดตสถานะเป็น "${newStatus}"`,
        type: newStatus === STATUS.COMPLETED ? 'success' : 'info'
      });

      return item;
    },
    deleteRepair: function (repairId, actorUser) {
      const target = this.getRepairById(repairId);
      writeJSON(KEYS.REPAIRS, readJSON(KEYS.REPAIRS, []).filter((r) => r.id !== repairId));
      writeJSON(KEYS.REPAIR_IMAGES, readJSON(KEYS.REPAIR_IMAGES, []).filter((img) => img.repairId !== repairId));
      if (target && actorUser) {
        this.addAuditTrail({
          actorId: actorUser.id,
          actorName: actorUser.fullName,
          actorRole: actorUser.role,
          action: 'DELETE_REPAIR',
          targetType: 'Repair',
          targetId: target.ticketNo,
          detail: `ลบใบแจ้งซ่อม ${target.ticketNo}`
        });
      }
      return true;
    },

    // ---- Analytics & Stats ----
    getStats: function (repairsList) {
      const list = repairsList || this.getRepairs();
      const total = list.length;
      const pending = list.filter((r) => r.status === STATUS.PENDING).length;
      const inProgress = list.filter((r) => r.status === STATUS.IN_PROGRESS).length;
      const completed = list.filter((r) => r.status === STATUS.COMPLETED).length;
      const unassigned = list.filter((r) => !r.assignedTechId).length;

      const byCategory = {};
      const byBuilding = {};
      const byUrgency = { 'ปกติ': 0, 'ด่วน': 0, 'เร่งด่วน': 0, 'ด่วนมาก': 0, 'ฉุกเฉิน': 0 };

      list.forEach((r) => {
        byCategory[r.category] = (byCategory[r.category] || 0) + 1;
        const bName = r.buildingName || 'ไม่ระบุ';
        byBuilding[bName] = (byBuilding[bName] || 0) + 1;
        if (byUrgency[r.urgency] !== undefined) byUrgency[r.urgency] += 1;
      });

      return { total, pending, inProgress, completed, unassigned, byCategory, byBuilding, byUrgency };
    },

    exportAllData: function () {
      // Redact passwordHash and salt when exporting backup
      const safeUsers = this.getUsers().map((u) => {
        const copy = Object.assign({}, u);
        delete copy.passwordHash;
        delete copy.salt;
        return copy;
      });
      return {
        exportedAt: nowISO(),
        users: safeUsers,
        students: this.getStudents(),
        teachers: this.getTeachers(),
        admins: this.getAdmins(),
        technicians: this.getTechnicians(),
        buildings: this.getBuildings(),
        rooms: this.getRooms(),
        categories: this.getCategories(),
        staff: this.getStaff(),
        repairs: this.getRepairs(),
        securityLogs: this.getSecurityLogs(),
        aiLogs: this.getAILogs(),
        auditTrails: this.getAuditTrails(),
        settings: this.getSettings()
      };
    }
  };

  // Shared UI utilities
  const RMS_UI = {
    escapeHTML: function (str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },
    formatDateTime: function (iso) {
      if (!iso) return '-';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '-';
      return (
        d.toLocaleDateString('th-TH', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }) + ' น.'
      );
    },
    formatDateShort: function (iso) {
      if (!iso) return '-';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '-';
      return d.toLocaleDateString('th-TH', {
        year: '2-digit',
        month: 'short',
        day: 'numeric'
      });
    },
    statusBadge: function (status) {
      if (status === STATUS.PENDING) {
        return '<span class="badge badge-pending"><span class="badge-dot"></span>รอดำเนินการ</span>';
      }
      if (status === STATUS.IN_PROGRESS) {
        return '<span class="badge badge-progress"><span class="badge-dot"></span>กำลังซ่อม</span>';
      }
      if (status === STATUS.COMPLETED) {
        return '<span class="badge badge-completed"><span class="badge-dot"></span>ซ่อมเสร็จแล้ว</span>';
      }
      return `<span class="badge">${this.escapeHTML(status)}</span>`;
    },
    urgencyBadge: function (urgency) {
      if (urgency === 'ฉุกเฉิน' || urgency === 'ด่วนมาก') {
        return `<span class="urgency-pill urgency-critical">${this.escapeHTML(urgency)}</span>`;
      }
      if (urgency === 'เร่งด่วน' || urgency === 'ด่วน') {
        return `<span class="urgency-pill urgency-high">${this.escapeHTML(urgency)}</span>`;
      }
      return `<span class="urgency-pill urgency-normal">${this.escapeHTML(urgency || 'ปกติ')}</span>`;
    },
    riskBadge: function (risk) {
      if (risk === RISK_LEVELS.HIGH_RISK) {
        return '<span class="risk-pill risk-high">High Risk (เสี่ยงสูง)</span>';
      }
      if (risk === RISK_LEVELS.UNDER_REVIEW) {
        return '<span class="risk-pill risk-review">Under Review (รอตรวจสอบ)</span>';
      }
      if (risk === RISK_LEVELS.SUSPICIOUS) {
        return '<span class="risk-pill risk-suspicious">Suspicious (น่าสงสัย)</span>';
      }
      return '<span class="risk-pill risk-normal">Normal (ปกติ)</span>';
    },
    roleLabel: function (role, accountType) {
      if (role === ROLES.ADMIN || accountType === ACCOUNT_TYPES.ADMIN) return 'ผู้ดูแลระบบ (Admin)';
      if (role === ROLES.TECHNICIAN || accountType === ACCOUNT_TYPES.TECHNICIAN) return 'เจ้าหน้าที่ซ่อมบำรุง (Technician)';
      if (accountType === ACCOUNT_TYPES.TEACHER) return 'อาจารย์ (Teacher)';
      return 'นักเรียน (Student)';
    },
    toast: function (message, type) {
      let container = document.getElementById('rms-toast-container');
      if (!container) {
        container = document.createElement('div');
        container.id = 'rms-toast-container';
        container.className = 'toast-container';
        document.body.appendChild(container);
      }
      const el = document.createElement('div');
      el.className = `toast toast-${type || 'info'}`;
      const icon = type === 'success' ? '✓' : type === 'error' ? '!' : type === 'warning' ? '⚠' : 'i';
      el.innerHTML = `<span class="toast-icon">${icon}</span><span class="toast-text">${this.escapeHTML(message)}</span>`;
      container.appendChild(el);
      requestAnimationFrame(() => el.classList.add('show'));
      setTimeout(() => {
        el.classList.remove('show');
        setTimeout(() => el.remove(), 260);
      }, 3600);
    },
    compressImageFile: function (file, maxWidth, quality) {
      return new Promise((resolve, reject) => {
        if (!file) return resolve('');
        if (!file.type || !file.type.startsWith('image/')) {
          return reject(new Error('กรุณาเลือกไฟล์รูปภาพเท่านั้น (JPG, PNG, WEBP)'));
        }
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
        reader.onload = function (ev) {
          const img = new Image();
          img.onerror = () => reject(new Error('ไฟล์รูปภาพเสียหายหรือไม่รองรับ'));
          img.onload = function () {
            const targetW = maxWidth || 800;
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
            resolve(canvas.toDataURL('image/jpeg', quality || 0.72));
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      });
    },
    openModal: function (modalId) {
      const m = document.getElementById(modalId);
      if (m) {
        m.classList.add('open');
        document.body.style.overflow = 'hidden';
      }
    },
    closeModal: function (modalId) {
      const m = document.getElementById(modalId);
      if (m) {
        m.classList.remove('open');
        document.body.style.overflow = '';
      }
    }
  };

  global.RMS_DB = RMS_DB;
  global.RMS_UI = RMS_UI;
})(window);
