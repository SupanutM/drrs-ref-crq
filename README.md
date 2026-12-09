
# 💡 Digital-Loan (DRRS)

[![React](https://img.shields.io/badge/Frontend-React%2018-61DAFB?logo=react&logoColor=black)](https://reactjs.org/)
[![MUI](https://img.shields.io/badge/UI%20Framework-MUI%20v5-007FFF?logo=mui&logoColor=white)](https://mui.com/)
[![Node.js](https://img.shields.io/badge/Backend-Node.js%2020%2B-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/API-Express%20v5-000000?logo=express&logoColor=white)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![TypeORM](https://img.shields.io/badge/ORM-TypeORM-FE0902?logo=typeorm&logoColor=white)](https://typeorm.io/)



## 📂 โครงสร้างโปรเจกต์

```text
Digital-Loan/
│
├── drrs/                     # [Frontend] Web Application (React 18 + Material Kit 2 MUI)
│   ├── public/
│   │   └── config.js         # Runtime config -> window.APP_CONFIG (แก้บน server ได้ ไม่ต้อง build ใหม่)
│   ├── web.config            # IIS: rewrite React routes + proxy /drrs/reverse/* ไป backend + header nosniff
│   └── src/
│       ├── api/              # ชั้นเรียก Backend ด้วย axios (handler, register, cbsRegister, crypto,
│       │                     #   verify, master, admin, adminHandler)
│       ├── assets/           # ธีม (Themes), สี (Colors), ฟอนต์ไทย และรูปภาพ
│       ├── components/       # Reusable UI Components (MK*, SessionGuard, AdminGuard, AdminNavbar,
│       │                     #   AdminFileUploadRow, IncomeModal, InstallmentSchedule, Dialog, Loading ...)
│       ├── examples/         # คอมโพเนนต์จากเทมเพลต Material Kit (Navbars)
│       ├── layouts/pages/landing-pages/   # Wrapper บาง ๆ ต่อ 1 route -> เรียกหน้าจริงใน pages/
│       ├── pages/LandingPages/            # ★ หน้าจริงของระบบ (โค้ดหลักอยู่ที่นี่)
│       │   ├── Consent/            # หน้าข้อตกลงและความยินยอม (จุดเริ่ม session)
│       │   ├── FormRegister/       # กรอกข้อมูลยืนยันตัวตน / ตรวจสอบ Laser ID + กรอกรายได้
│       │   ├── PlanPreview/        # หน้าแนะนำก่อนเลือกแผน
│       │   ├── SelectPlan/         # เลือกแผนปรับโครงสร้างหนี้ (ต่อบัญชี)
│       │   ├── PlanSummary/        # สรุปสัญญา + ยอมรับ + ดาวน์โหลดสัญญา (PDF)
│       │   ├── LoanPlan/           # (หน้าเดิม — flow หลักไม่ได้พาเข้าแล้ว)
│       │   ├── LoanPlanDetails/    # (หน้าเดิม — flow หลักไม่ได้พาเข้าแล้ว)
│       │   ├── GenContract/        # (หน้าเดิม — flow หลักไม่ได้พาเข้าแล้ว)
│       │   └── Admin*/             # ฝั่งเจ้าหน้าที่ (Login, MasterImport, TargetImport,
│       │                           #   ContractReprint, UserManage)
│       ├── utils/            # logger, validators (valid-*), day.js, appConfig, authToken, adminAuthToken,
│       │                     #   useSessionTimeout, useTabLimit
│       └── App.js            # ★ ประกาศ Routes ทั้งหมดของระบบ
│
└── drrs-api/                 # [Backend] RESTful API Server (Node.js + Express + TypeORM + PostgreSQL)
    ├── server.js             # Entry point: Express (HTTPS) + header nosniff + CORS + Rate Limiter
    │                         #   mount ทุก route ใต้ base path /drrs-api  (⚠️ ไฟล์นี้ไม่อยู่ใน git)
    ├── web.config            # IIS + iisnode (httpOnlyCookies, nosniff, ปิด WebDAV/OPTIONS/TRACE handler)
    ├── sql/                  # SQL scripts สำหรับสร้างและอัปเดตโครงสร้างฐานข้อมูล (รันเอง)
    ├── certs/                # CA cert ของ CUST360 (ดู certs/README.md) — ไฟล์ cert จริงไม่อยู่ใน git
    ├── assets/               # ฟอนต์ THSarabun + contract_download.pdf (เอกสารแนบท้ายสัญญา)
    └── src/
        ├── config/           # database.js (TypeORM DataSource), env.js (ตรวจ env ที่จำเป็น)
        ├── controllers/      # รับ Request -> เรียก Service
        ├── entities/         # TypeORM Entities (ตาราง PostgreSQL)
        ├── model/            # Model แปลง DataOutput ของ CBS (SUMALL / NEXTPLN1) + XML template
        ├── middleware/       # authMiddleware (JWT + กัน IDOR), checkSystemOpenMiddleware,
        │                     #   adminAuthMiddleware, requireAdminRole, requireSuperAdminRole
        ├── routes/           # API Routing — router.js รวม route ย่อยทั้งหมด
        ├── services/         # Business logic + External Services (DOPA, CUST360, SSO, CBS, AD, SMTP)
        ├── templates/        # EJS template หน้า preview สัญญา + HTML template อีเมล
        └── utils/            # logger (Winston), dbLogger, rateLimiter, crypto (AES-256-GCM), jwt,
                              #   pdfSecurityHelper, ldapAuth, custHttpsAgent, calculateInstallmentSchedule
```

> [!NOTE]
> **สถาปัตยกรรมของแต่ละหน้า (Frontend)** — 1 หน้ามี 3 ชั้น:
> 1. **Route** ใน `src/App.js` → ชี้ไปที่ Wrapper
> 2. **Wrapper** ใน `layouts/pages/landing-pages/<name>/` → import หน้าจริงมา render
> 3. **หน้าจริง** ใน `pages/LandingPages/<Name>/` แยกเป็น `index.js` (layout) +
>    `page/controller/` (state & logic) + `page/services/` (เรียก `api/*`) + `page/view/` (แสดงผล)
>
> **สภาพจริงตอนนี้ยังไม่ตรงแบบนี้ทุกหน้า:**
> * `FormRegister` ใช้โฟลเดอร์ `page/service/` (ไม่มี s)
> * `Consent`, `LoanPlan`, `PlanPreview`, `SelectPlan`, `PlanSummary` ไม่มีโฟลเดอร์ services —
>   controller เรียก `api/*` ตรง และ `PlanSummaryView.js` เรียก `generateContractPdf()` จาก view ตรง
> * หน้าใหม่ให้ทำตามแบบมาตรฐานด้านบน

---

## 🛠️ Tech Stack

### **Frontend (`drrs`)**
* **Core:** React 18 (Function Components + Hooks), React Router DOM v6, Create React App (`react-scripts` 5)
* **UI & Styling:** Material-UI (MUI v5), Material Kit 2 React Theme, Emotion, ChromaJS
* **API Client:** Axios (ผ่านชั้น `src/api/*` — ลูกค้าใช้ `api/handler.js`, admin ใช้ `api/adminHandler.js` แยก instance กัน)
* **Forms & Date Picking:** React Flatpickr, React Datepicker, Dayjs, Validator
* **Document Viewing:** React-PDF *(การ **สร้าง** PDF ทำที่ Backend ทั้งหมด)*
* **Client Security:** DOMPurify (sanitize HTML สัญญาก่อน `dangerouslySetInnerHTML` ใน `PlanSummaryView.js`)
* **ภาษา:** JavaScript (`.js`) เท่านั้น — ไม่ใช้ TypeScript

> [!NOTE]
> * `config-overrides.js` (webpack polyfill) **ไม่ได้ถูกใช้งาน** — scripts เรียก `react-scripts` ตรง ๆ ไม่ได้ใช้ `react-app-rewired`
> * `jspdf`, `html2canvas`, `pdfmake`, `ldapjs`, `multer`, `exceljs` อยู่ใน `drrs/package.json` แต่ไม่มีโค้ดใน `drrs/src` เรียกใช้

### **Backend (`drrs-api`)**
* **Runtime & Framework:** Node.js v20+, Express.js v5 (รันเป็น **HTTPS** TLSv1.2)
* **Database & ORM:** PostgreSQL (`pg`), TypeORM (`synchronize: false` — ไม่แก้โครงสร้างตารางเอง)
* **Authentication:** JSON Web Token (`jsonwebtoken`) — แยก secret ระหว่างลูกค้ากับ Admin
* **Admin Directory Auth:** LDAP.js (bind / search Active Directory)
* **Document Generation:** PDFKit, PDFKit-Table, `pdf-lib-plus-encrypt` (รวมหน้า / ใส่รหัสไฟล์), EJS (หน้า preview)
* **File Import:** Multer (เก็บไฟล์ใน memory, ไม่เกิน 10MB ต่อไฟล์), ExcelJS (`.xlsx`), Iconv-Lite (Windows-874)
* **Email:** Nodemailer
* **Security & Utility:** Crypto (AES-256-GCM), CORS, Express Rate Limit, Dotenv, Fast XML Parser, date-fns
* **Logging:** Winston + Daily Rotate File

> [!NOTE]
> * `pdf-lib` และ `selfsigned` อยู่ใน `drrs-api/package.json` แต่ไม่มีโค้ดเรียกใช้
> * `jest` / `supertest` ยังอยู่ใน devDependencies แต่ไฟล์ test ถูกลบไปแล้ว (`npm test` จึงไม่มีอะไรให้รัน)

---

## 🧭 Routes & Flow

> ประกาศทั้งหมดอยู่ใน `drrs/src/App.js` — path ที่ไม่รู้จัก (`*`) จะเด้งกลับ `/`

### 👤 ฝั่งลูกค้า (ประชาชน)

ทุกหน้า **หลังจาก** `consent` ถูกครอบด้วย `<SessionGuard>` (ต้องมี session ที่ถูกต้อง)

| ลำดับ | Route | หน้า | Guard |
|---|---|---|---|
| — | `/` | Redirect ไป `/drrs/consent` | — |
| 1 | `/drrs/consent` | ข้อตกลงและความยินยอม (ล้าง token เก่า + เช็คสถานะเปิด/ปิดระบบ) | ไม่มี |
| 2 | `/drrs/form` | กรอกข้อมูล / ตรวจสอบ Laser ID → แล้วเด้ง modal กรอกรายได้ | `SessionGuard` |
| 3 | `/drrs/plan-preview` | หน้าแนะนำก่อนเลือกแผน | `SessionGuard` |
| 4 | `/drrs/select-plan` | เลือกแผนต่อบัญชี + เช็ครายได้ (ยังไม่บันทึกแผน) | `SessionGuard` |
| 5 | `/drrs/plan-summary` | ดูสัญญา (HTML) → ยอมรับ → บันทึกแผน → ลงทะเบียน CBS → สร้าง PDF → ส่งอีเมล → ดาวน์โหลด PDF → กลับ consent | `SessionGuard` |
| — | `/drrs/plan`, `/drrs/plan-detail`, `/drrs/contract` | หน้าเดิม ยังมี route แต่ flow หลักไม่มีปุ่มพาเข้าแล้ว | `SessionGuard` |

**รายละเอียด flow ที่ควรรู้:**
* หน้า `form` ต้องเข้าจาก consent เท่านั้น (ไม่มี router state → เด้งกลับ consent)
* ข้อมูลอ่อนไหว (เลขบัตร, ชื่อ, นามสกุล, Laser ID, อีเมล, เบอร์โทร) ถูกเข้ารหัสที่ backend ก่อน
  (รวมเป็น 1 request) แล้วค่อยส่งไปยืนยันตัวตน
* ลูกค้าที่ลงทะเบียนครบทุกบัญชีแล้ว (`stepConfirmPlan=1` และ `stepSendToCbs=1`) จะเข้าระบบซ้ำไม่ได้
  ส่วนบัญชีที่เลือกแผนไว้แต่ยังไม่ส่ง CBS จะถูกล้างแผนค้างให้อัตโนมัติตอน verify
* หน้า `select-plan` ยิง CBS Inquiry ล่วงหน้าต่อบัญชี (ข้ามบัญชีที่ลงทะเบียนแล้ว) เพื่อเช็คว่า CBS ปฏิเสธไหม
  และดึงวันเริ่มชำระ/วันครบกำหนดมาโชว์
* รายได้ถูกเช็คทั้งฝั่งหน้าเว็บและฝั่ง backend (backend เช็คจาก DB เสมอ กัน bypass)
  แผนที่ `is_check_income='0'` ไม่ต้องเช็ค และยอดผ่อนเดิมของบัญชีอื่นถูกรวมเข้าไปด้วย
* แผนปิดบัญชี (Haircut) ที่เลย `expire_date` แล้ว backend จะไม่ให้บันทึก (เทียบวันตามเวลาไทยด้วยนาฬิกา server)
* ตอนกดยอมรับสัญญา (request เดียว `/api/generate-contract`): บันทึกแผน → CBS Inquiry + CBS Register → สร้าง PDF (เฉพาะบัญชีที่ CBS รับ) → เก็บสำเนาลง DB → ส่งอีเมล → ดาวน์โหลด
  พร้อมสถานะแต่ละขั้น (`steps`) ให้หน้าเว็บโชว์ใน modal
  * ไม่มีอีเมลลูกค้า → ข้ามส่งอีเมล / ส่งอีเมลไม่สำเร็จ → เตือนให้ดาวน์โหลดเอกสาร/ติดต่อสาขา (ทั้งสองกรณียังดาวน์โหลดไฟล์ได้)
  * บางบัญชีถูก CBS ปฏิเสธ → หน้าเว็บเตือนก่อน แล้วยังดาวน์โหลดสัญญาของบัญชีที่ผ่านได้
  * ทุกบัญชีถูกปฏิเสธ → ไม่สร้าง PDF ไม่ส่งเมล หน้าเว็บยกเลิกแผนแล้วพากลับ consent
  * CBS รับแล้วแต่สร้าง PDF พัง → กดยอมรับซ้ำได้ ระบบไม่ส่ง CBS ซ้ำ แค่สร้างไฟล์ใหม่
* หน้า `plan-summary` กันปุ่ม Back ของเบราว์เซอร์ และกด "ยกเลิก" = ยกเลิกแผนที่บันทึกไว้แล้วกลับ consent

### 🏦 ฝั่งเจ้าหน้าที่ (Admin)

ยืนยันตัวตนผ่าน **Active Directory (AD)** ขององค์กร — ไม่มีการเก็บ password ไว้ในระบบ

| Route | หน้า | สิทธิ์ที่ต้องมี |
|---|---|---|
| `/drrs/admin` | ทางเข้า (มี token → ไปหน้า reprint / ไม่มี → ไปหน้า login) | — |
| `/drrs/admin/login` | เข้าสู่ระบบด้วยบัญชี AD | ไม่มี |
| `/drrs/admin/contract-reprint` | พิมพ์สัญญาย้อนหลัง **(หน้าแรกหลัง login เสมอ)** | ทุก role |
| `/drrs/admin/master-import` | นำเข้าข้อมูล Master (จังหวัด/อำเภอ/ตำบล) | `ADMIN` ขึ้นไป |
| `/drrs/admin/target-import` | นำเข้าข้อมูล Target (ลูกค้า/บัญชี/แผน) | `ADMIN` ขึ้นไป |
| `/drrs/admin/user-management` | จัดการสิทธิ์ผู้ใช้ Admin | `SUPERADMIN` เท่านั้น |

**สิทธิ์แบบลำดับชั้น** (เก็บใน `tbl_admin_user.role`):

| Role | ทำอะไรได้ |
|---|---|
| `NULL` (ผู้ใช้ทั่วไป) | พิมพ์สัญญาย้อนหลังได้อย่างเดียว *(ปกติไม่มีแถวในตาราง — login AD ผ่านก็เข้าได้เลย)* |
| `ADMIN` | + นำเข้าข้อมูล Master / Target |
| `SUPERADMIN` | + จัดการสิทธิ์ผู้ใช้ Admin คนอื่น |

> [!IMPORTANT]
> ระบบต้องมี `SUPERADMIN` ที่ใช้งานได้ **อย่างน้อย 1 คนเสมอ** (ห้ามถอดสิทธิ์/ระงับคนสุดท้าย)
> การตั้ง `SUPERADMIN` คนแรกทำผ่าน SQL โดยตรง (ดูท้าย `drrs-api/sql/create_tbl_admin_user.sql`)

**Login:**
* ระบบ **ไม่สร้างแถวใหม่** ใน `tbl_admin_user` ตอน login (comment ใน SQL/entity ที่บอกว่าสร้างอัตโนมัติเป็นของเก่า)
  แถว ADMIN/SUPERADMIN จะถูกอัปเดตชื่อ/อีเมล/เวลา login ล่าสุดให้เท่านั้น
* เทียบ username แบบไม่สนตัวพิมพ์เล็ก/ใหญ่ แล้วใช้ตัวสะกดตามที่เก็บใน DB
* `AD_ALLOWED_DEPARTMENTS` (คั่นด้วย comma) จำกัดหน่วยงานที่เข้าได้ — ถ้าว่าง = ทุกหน่วยงานเข้าได้
* ผลตอบกลับ: รหัสผิด = 401, หน่วยงานไม่อยู่ใน allowlist หรือบัญชีถูกระงับ (`status='0'`) = 403,
  ต่อ AD ไม่ได้ = 503
* login ใช้ rate limiter ตัวรวมเดียวกับ API อื่น ไม่มีตัวจำกัดแยกสำหรับการเดารหัสผ่าน

**Session ของ admin:**
* token อายุตาม `JWT_ADMIN_EXPIRES_IN` (ค่าเริ่มต้น `480m`) — **ไม่มี** idle timeout และไม่จำกัดจำนวน tab
* backend เช็ค role จาก JWT อย่างเดียว ไม่เช็ค DB ซ้ำ → **ระงับบัญชี/ถอดสิทธิ์แล้ว token เดิมยังใช้ได้จนหมดอายุ**
* หน้าเว็บเช็ค role จาก profile ใน sessionStorage (backend เช็คซ้ำอีกชั้น)
* เจอ 401 → ล้าง token แล้วเก็บเหตุผลไว้โชว์ครั้งเดียวที่หน้า login (หน้าเดิมยังค้างจนกว่าจะเปลี่ยนหน้า)
* ปุ่มออกจากระบบแค่ล้าง token ฝั่งหน้าเว็บ ไม่ได้เรียก backend
* หน้า login ไม่เก็บ password ไว้ใน React state (อ่านจาก input ตรงตอนกด) และตัดช่องว่างหัวท้ายรหัสผ่าน

**หน้าจัดการสิทธิ์ (user-management):**
* เพิ่ม/แก้ได้แค่ `ADMIN` หรือ `SUPERADMIN` — ไม่มีตัวเลือก "ผู้ใช้ทั่วไป" ถ้าจะถอดสิทธิ์ทั้งหมดให้ **ระงับบัญชี** (`status='0'`)
* แก้ role/status ของตัวเองไม่ได้ (กันล็อกตัวเองออก)
* กฎ SUPERADMIN คนสุดท้ายเช็คที่ backend เท่านั้น
* ไม่มีการลบผู้ใช้

**หน้า reprint สัญญา:**
* ค้นด้วยเลขบัตร (ตรงเป๊ะ), เลขบัญชี (ตรงเป๊ะ), ชื่อ/นามสกุล (บางส่วน) — ต้องกรอกอย่างน้อย 1 ช่อง หลายช่อง = ต้องตรงทุกช่อง
* ลูกค้าตรงเงื่อนไขเกิน 500 คน = ให้ระบุให้แคบลง, ผลสัญญาแสดงสูงสุด 500 ฉบับล่าสุด (มีคำเตือน)
* ค้นรวมลูกค้าที่ถูก soft-delete ไปแล้วด้วย
* chip บัญชีมี 3 สี: เขียว = CBS รับ อยู่ในไฟล์สัญญา / แดง = CBS ไม่รับ ไม่อยู่ในไฟล์ / เทา = สัญญาเก่าที่ยังไม่เก็บสถานะ CBS
* ไฟล์ที่ดาวน์โหลดคือเวอร์ชัน **ไม่มีรหัส** (preview) ที่เก็บไว้ใน `tbl_contract_file`
* audit ลง `tbl_admin_system_log` (เลขบัตรถูกปิดเหลือ 4 ตัวท้าย)

### 📥 การนำเข้าข้อมูล (Admin)

> รายละเอียดเต็มอยู่ใน `.kiro/steering/import-target-data.md`

* อัปโหลดได้ไฟล์ละไม่เกิน **10MB** เช็คแค่ **นามสกุลไฟล์** (ไม่เช็ค mime, ไม่เช็คชื่อไฟล์)
* ไฟล์ผิดนามสกุลหรือใหญ่เกิน → backend ตอบ 500 (ไม่มี error handler ของ multer) และไม่ลง audit
* **Master data** (`.xlsx` หรือ `.csv`):
  * `.xlsx` ต้องมีหัวตาราง, `.csv` **คั่นด้วย comma** ไม่มีหัวตาราง และ **บังคับ Windows-874**
  * ลำดับ จังหวัด → อำเภอ → ตำบล (แถวที่หาจังหวัด/อำเภอแม่ไม่เจอจะถูกข้าม)
  * **ลบข้อมูลเดิมทั้งตารางจริง (hard delete)** แล้ว insert ใหม่ — ถ้าไม่มีแถวที่ถูกต้องเลยจะไม่แตะของเดิม
* **Target data** (`.csv` เท่านั้น, คั่นด้วย `|`, ไม่มีหัวตาราง, encoding เดาเอง UTF-8 → Windows-874):
  * ลูกค้า: `CIF_NO | CITIZEN_ID | NAME | LNAME | VERIFY_CODE | TYPE` — upsert ตาม `CIF_NO`
  * บัญชี: `ACCOUNT_NO | CIF_NO | PLAN_NO | PAYMENT_AMOUNT | INSTALLMENT_TERMS | EXPIRE_DATE` — แบบ delta
  * แผน: `CODE | LOAN_TYPE | DESC_TH | DESC_EN | CHECK_INCOME` — upsert ตาม `CODE` (`CHECK_INCOME` ไม่ใช่ `0` = ต้องเช็ครายได้)
  * ส่งพร้อมกันได้ 3 ไฟล์ใน request เดียว backend รันตามลำดับ ลูกค้า → บัญชี → แผน
    แต่ละไฟล์แยก transaction กัน — **ไฟล์ลูกค้าพัง ไฟล์บัญชียังรันต่อ**
  * บัญชีที่ส่ง CBS สำเร็จแล้วจะไม่ถูกแตะ — เทียบแค่ `account_no` จึงข้าม **ทุกแผน** ของบัญชีนั้น
  * โค้ดไม่ได้เช็คว่า `PLAN_NO` ต้องเป็น `1` หรือ `2`
* หน้าเว็บแสดงจำนวนแถวซ้ำ + ตัวอย่าง 3 รายการแรก แต่ไม่แสดงข้อมูลลูกค้าที่ถูกปลุกกลับ (revive)

### 🔐 การจัดการ Session (ลูกค้า)

* `SessionGuard` ป้องกันทุกหน้าหลัง consent, `AdminGuard` ป้องกันทุกหน้า admin (ยกเว้น login)
* Token ของลูกค้าและ admin เก็บใน `sessionStorage` **คนละ key เด็ดขาด**
  * ลูกค้า: `drrs_session_token` (`utils/authToken.js`)
  * admin: `drrs_admin_token`, `drrs_admin_profile`, `drrs_admin_logout_reason` (`utils/adminAuthToken.js`)
* Idle timeout / คำเตือน / จำนวน tab ปรับได้ที่ `drrs/public/config.js`
  (`SESSION_TIMEOUT`, `SESSION_WARNING`, `MAX_CONNECTIONS`) — **อย่า hardcode ตัวเลขในหน้าเว็บ**
  (ถ้าโหลด config.js ไม่ได้ ค่าสำรองคือ 120 / 15 / 5)
* ใช้กับฝั่งลูกค้าเท่านั้น — ฝั่ง admin ไม่มี idle timeout และไม่จำกัด tab
* `SessionGuard` เช็คสถานะเปิด/ปิดระบบทุกครั้งที่เข้าหน้า ถ้าปิดหรือเช็คไม่ได้ → ล้าง token แล้วกลับ consent
* ฝั่ง backend ทุก endpoint ของ flow ลูกค้าเช็คสถานะเปิด/ปิดระบบด้วย (ปิด = 503) — หน้าเว็บโชว์ข้อความแล้วพากลับ consent
  (สถานะมาจาก `tbl_settings_app` ตั้งเปิด/ปิดด้วยมือ หรือตั้งช่วงเวลาด้วย `schedule_flag` + `start_time`/`end_time`)
* หลัง verify สำเร็จ Backend จะออก **session token (JWT)** ผูกกับตัวลูกค้า (อายุตาม `JWT_EXPIRES_IN` ค่าเริ่มต้น `60m`) —
  ทุก endpoint ที่แตะข้อมูลลูกค้าต้องดึงตัวตนจาก token เท่านั้น **ห้ามเชื่อ id ที่ client ส่งมา** (กัน IDOR)

---

## 🚀 Start

### 1. Prerequisites
* [Node.js](https://nodejs.org/) (เวอร์ชัน 20.0.0 ขึ้นไป)
* [PostgreSQL](https://www.postgresql.org/) 
* Git

---

### 1.1 ตั้งค่า Config ก่อนรันครั้งแรก ⚠️

> [!WARNING]
> **คนที่ clone repo มาใหม่จะไม่มีไฟล์เหล่านี้** ต้องขอจากคนในทีมก่อน ไม่งั้นระบบรันไม่ขึ้น:
> * `drrs-api/.env` — ถูกกันไว้ใน `.gitignore`
> * `drrs-api/server.js` — ถูกกันไว้ใน `drrs-api/.gitignore` (ไฟล์ของแต่ละเครื่อง/server ไม่เหมือนกัน)
> * ไฟล์ cert/key ทั้งหมด (`*.pem *.crt *.cer *.key *.p12 *.pfx`) — ทั้ง SSL ของ backend และ CA cert ของ CUST360
>
> ส่วน `drrs/public/config.js` **อยู่ใน git แล้ว** (แม้ `drrs/.gitignore` จะมีชื่อไฟล์นี้ แต่ไม่มีผล
> เพราะไฟล์ถูก track ไปก่อน) — แก้ค่าในเครื่องได้ แต่ **ระวังอย่า commit ค่าของเครื่อง Dev ขึ้นไป**

1. **`drrs-api/.env`** — ตั้งค่าเชื่อมฐานข้อมูล, External API, Secret ต่าง ๆ

   **ตัวแปรที่ `src/config/env.js` บังคับ** (ขาดตัวใดตัวหนึ่ง โปรแกรมปิดตัวทันทีตอน start):
   `DB_TYPE`, `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME`, `DB_SCHEMA`,
   `CRYPTO_KEY`, `CRYPTO_IV`, `CRYPTO_ALGORITHM`, `JWT_SECRET`,
   `VERIFY_LASERID_URL`, `VERIFY_LASERID_APP_ID`, `VERIFY_LASERID_APP_KEY`, `VERIFY_LASERID_TOKEN`,
   `LOG_DIR`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`,
   `GET_ACCESS_TOKEN_URL`, `GET_ACCESS_TOKEN_CLIENT_ID`, `GET_ACCESS_TOKEN_CLIENT_SECRET`,
   `CBS_INQUIRY_ACCOUNT_URL`, `CBS_INQUIRY_ACCOUNT_APP_ID`, `CBS_INQUIRY_ACCOUNT_APP_KEY`,
   `CBS_REGIS_DIGITALLOAN_URL`, `CBS_REGIS_DIGITALLOAN_APP_ID`, `CBS_REGIS_DIGITALLOAN_APP_KEY`

   **ตัวแปรที่ไม่ถูกเช็คตอน start แต่ต้องมีจริง** (ไม่มี = ฟีเจอร์นั้นพังตอนใช้งาน):

   | ตัวแปร | ใช้ทำอะไร |
   |---|---|
   | `SSL_KEY_PATH`, `SSL_CERT_PATH` | path ไฟล์ key/cert ให้ `server.js` เปิด HTTPS (ไม่มี = server ไม่ listen) |
   | `CUST_API_BASE_URL`, `CUST_CA_CERT_PATH` | เรียก CUST360 ดึงที่อยู่ลูกค้า (ดู `drrs-api/certs/README.md`) — `.p12/.pfx` ต้องมี `CUST_CERT_PASSPHRASE` |
   | `PDF_OWNER_KEY` | รหัส owner ของ PDF แบบเข้ารหัส (ดูหัวข้อ 0.2) — ไม่มี = สร้างสัญญาไม่ได้ |
   | `AD_URL`, `AD_PORT`, `AD_DOMAIN`, `BASE_DN` | login admin ผ่าน AD (ถ้า `AD_URL` ไม่มี port จะเอา `AD_PORT` ต่อให้) |
   | `JWT_ADMIN_SECRET` | secret ของ admin token (ไม่ตั้ง = ใช้ `JWT_SECRET` แทน — ห้ามปล่อยแบบนี้บน Production) |

   **ตัวแปรที่มีค่าเริ่มต้น:** `PORT` (5000), `NODE_ENV` (development), `JWT_EXPIRES_IN` (60m),
   `JWT_ADMIN_EXPIRES_IN` (480m), `RATE_LIMIT_WINDOW_MS` (60000), `RATE_LIMIT_MAX` (1000),
   `DB_POOL_MAX` (20), `DB_CONN_TIMEOUT_MS` (30000), `DB_IDLE_TIMEOUT_MS` (30000),
   `DB_LOG_QUERIES` (false), `DB_SLOW_QUERY_MS` (1000), `CBS_REGIS_DIGITALLOAN_SERVICE_NAME` (REGDTLN69),
   `GET_ACCESS_TOKEN_TIMEOUT_SEC` (10), `CBS_INQUIRY_ACCOUNT_TIMEOUT_SEC` (10), `CBS_REGIS_DIGITALLOAN_TIMEOUT_SEC` (20) — timeout เรียก SSO/CBS หน่วยวินาที,
   `AD_ALLOWED_DEPARTMENTS` (ว่าง = ไม่จำกัด), `ADMIN_LOGIN_BYPASS` (false), `LOAD_TEST_MODE` (false)

2. **`drrs/public/config.js`** — Runtime config ของฝั่งเว็บ:
   ```js
   window.APP_CONFIG = {
     BACKEND_URL: "/drrs/reverse",       // Production (IIS rewrite ส่งต่อไป <HostName>/drrs-api/...)
     // BACKEND_URL: "https://localhost:5000/drrs-api", // ตอนรันในเครื่อง
     SESSION_TIMEOUT: 900,               // วินาที — idle timeout
     SESSION_WARNING: 15,                // วินาที — เตือนก่อนหมดเวลา
     MAX_CONNECTIONS: 5,                 // จำนวน tab ที่เปิดพร้อมกันได้
   };
   ```
   > * `BACKEND_URL` ต้องลงท้ายด้วย `/drrs-api` เพราะ `server.js` ต่อทุก route ไว้ใต้ path นี้
   > * `server.js` ปัจจุบันรันเป็น **HTTPS** เท่านั้น — บรรทัด comment ใน `config.js` ที่เป็น
   >   `http://localhost:5000/drrs-api` จะใช้ไม่ได้ ถ้า `server.js` ในเครื่องคุณเป็น HTTPS
   > * ถ้าใช้ cert ที่ทำเอง (self-signed) ให้เปิด `https://localhost:5000` ในเบราว์เซอร์ 1 ครั้ง แล้วกดยอมรับ cert ก่อน
   > * **ถ้าขึ้น `Cannot POST /drrs/reverse/api/...` ตอนรันในเครื่อง** สาเหตุคือ `BACKEND_URL`
   >   ยังเป็นค่าของ Production (`/drrs/reverse`) ซึ่งต้องมี IIS ช่วย rewrite
   > * ถ้าโหลด `config.js` ไม่ได้ จะใช้ `REACT_APP_BACKEND_URL` (ฝังตอน build) แทน

3. **`drrs/.env`** — มีแค่ `GENERATE_SOURCEMAP` และ `REACT_ENV` (comment ไว้)
   `utils/logger` พิมพ์ log ออก console **เฉพาะตอน `REACT_ENV=development`** เท่านั้น

4. **ฐานข้อมูล** — TypeORM ไม่สร้าง/แก้ตารางเอง (`synchronize: false`) ต้องรัน SQL ใน `drrs-api/sql/` เอง:

   | ไฟล์ | ทำอะไร |
   |---|---|
   | `create_tbl_admin_user.sql` | สร้าง `tbl_admin_user` + ตัวอย่าง SQL ตั้ง SUPERADMIN คนแรก |
   | `create_tbl_admin_system_log.sql` | สร้าง `tbl_admin_system_log` (audit ฝั่ง admin) |
   | `alter_tbl_admin_user_role.sql` | ให้ `role` เป็น NULL ได้ ไม่มีค่าเริ่มต้น |
   | `alter_tbl_target_import_csv.sql` | รองรับไฟล์ import แบบ `.csv` ใหม่ (คอลัมน์ `type`, `desc_th`, เปลี่ยน `desc` → `desc_en` ฯลฯ) |
   | `alter_tbl_account_cus_target_expire_date.sql` | เปลี่ยนชื่อ `end_date` → `expire_date` |
   | `alter_tbl_contract_file_account_new_maturity_date.sql` | เพิ่ม `new_maturity_date` (NewMdt จาก CBS) |

   > comment ในไฟล์ SQL บางจุดเป็นของเก่า (เช่น "สร้างแถวอัตโนมัติตอน login", "Windows-874 เท่านั้น",
   > "เพิ่มสิทธิ์ผ่าน SQL เท่านั้น") — พฤติกรรมจริงให้ดูตาม README นี้

---

### 2. Backend (`drrs-api`)

1. เข้าไปยังโฟลเดอร์ Backend:
   ```bash
   cd drrs-api
   ```
2. ติดตั้ง Dependencies:
   ```bash
   npm install
   ```
3. สั่งรัน API Server (Development Mode):
   ```bash
   npm run dev
   ```
   > Server จะต่อฐานข้อมูลก่อน แล้วเปิด **HTTPS** ที่พอร์ต `5000` (หรือ `PORT` ใน `.env`)
   > ถ้าต่อฐานข้อมูลไม่ได้ หรือหา cert/key ไม่เจอ server จะ **ไม่เปิดพอร์ต** — ดู error ใน log

---

### 3. Frontend (`drrs`)

1. เข้าไปยังโฟลเดอร์ Frontend:
   ```bash
   cd ../drrs
   ```
2. ติดตั้ง Dependencies:
   ```bash
   npm install
   # หรือ yarn install
   ```
3. สั่งรัน Web Application:
   ```bash
   npm run dev
   ```
   > Web Application จะเปิดทำงานที่ `http://localhost:3000` โดยจะ Redirection ไปที่ `/drrs/consent` เป็นหน้าแรก
   > (ทางเข้าฝั่งเจ้าหน้าที่คือ `http://localhost:3000/drrs/admin`)

> [!NOTE]
> CORS ฝั่ง Backend อนุญาตเฉพาะ origin ที่เขียนไว้ตรง ๆ ใน `drrs-api/server.js` (`allowedOrigins`):
> `http://localhost:3000`, `http://localhost:3001`, `http://10.22.51.191` — ถ้า origin อื่นต้องแก้ใน `server.js`

---

### 4. คำสั่งที่ใช้บ่อย

**ในโฟลเดอร์ `drrs/` (Frontend)**

| คำสั่ง | ทำอะไร |
|---|---|
| `npm install` | ติดตั้ง dependencies |
| `npm run dev` | เปิด Dev Server (`react-scripts start`) |
| `npm run build` | Build Production (ตั้ง `HTTPS=true` ด้วยคำสั่งแบบ Windows cmd) |
| `npm run lint` | ตรวจ ESLint ที่ `./src` |
| `npm run prettify` | จัด Format ด้วย Prettier |

> scripts `test:e2e*` ยังอยู่ใน `package.json` แต่ไฟล์ Playwright config และไฟล์ test ถูกลบไปแล้ว จึงรันไม่ได้

**ในโฟลเดอร์ `drrs-api/` (Backend)**

| คำสั่ง | ทำอะไร |
|---|---|
| `npm install` | ติดตั้ง dependencies |
| `npm run dev` | รัน API Server ด้วย `nodemon` (HTTPS พอร์ต `5000`) |

**Code Style:** Prettier — `printWidth 100`, `tabWidth 2`, ใส่ semicolon, ใช้ double quote, `trailingComma: es5`
ฝั่ง Frontend ใช้ **Absolute import จาก `src`** (เช่น `import { logger } from "utils/logger"`)
ห้ามใช้ relative path ยาว ๆ เช่น `../../../utils`

---

### 5. Log

* **Backend (Winston)** เขียนลงโฟลเดอร์ `LOG_DIR` หมุนไฟล์รายวัน เก็บ 30 วัน:
  * `drrs-error-YYYY-MM-DD.log` — เฉพาะ error (เขียนเสมอ)
  * `drrs-app-YYYY-MM-DD.log` — info ขึ้นไป (**ไม่เขียน** ตอน `LOAD_TEST_MODE=true`)
  * console — info ขึ้นไป (ตอน Load Test เหลือแค่ error)
* log ของ query DB **ไม่เคยพิมพ์ค่า parameter** (กันชื่อลูกค้าหลุด) — เปิด log query ได้ด้วย `DB_LOG_QUERIES=true`
  และ query ที่ช้ากว่า `DB_SLOW_QUERY_MS` จะถูก log เป็น warn
* **Audit log ใน DB:** ฝั่งลูกค้า → `tbl_system_log`, ฝั่ง admin → `tbl_admin_system_log`
* **ห้าม log ข้อมูลส่วนบุคคล** — โค้ดปัจจุบันปิด log ตัวเลขรายได้, วันเกิด (รหัส PDF), อีเมล, เบอร์โทร, ที่อยู่ไว้ทั้งหมดแล้ว
  การ revive ลูกค้าตอน import log แค่ `cus_target_id`

---

## 📦 Deployment Guide

> [!WARNING]
> **ข้อควรระวังสำคัญเรื่องไฟล์คอนฟิก (`web.config` และ `server.js`):**  
> **ไฟล์ `web.config` และ `server.js` ในสภาพแวดล้อมการพัฒนา (Development) ไม่สามารถนำไปก๊อปปี้วางทับหรือใช้งานบนเครื่อง Server จริง (Production Server) ได้โดยตรง** เนื่องจากเป็น **คนละสภาพแวดล้อม (Different Environment)** โดยมีการตั้งค่า Path, Routing, Environment Variables (`.env`), การจัดการพอร์ต, และ Policy ของ IIS (`iisnode` / URL Rewrite Module) ที่แตกต่างกันอย่างสิ้นเชิง  
> 👉 *ดังนั้น เวลา Deploy ขึ้น Server จริง จะต้องแยกและใช้ไฟล์คอนฟิกสำหรับ Production ของ Server นั้น ๆ โดยเฉพาะ ห้ามนำ `web.config` หรือ `server.js` จากเครื่อง Dev ไปวางทับไฟล์บน Server เด็ดขาด*
>
> `server.js` รองรับ iisnode แล้ว (ถ้า `PORT` เป็นชื่อ named pipe จะรับ connection ผ่าน pipe ให้เอง)

### ✅ 0. Pre-Deploy Checklist (ตรวจก่อน Deploy ทุกครั้ง)

> [!CAUTION]
> ค่าเหล่านี้ตั้งไว้สำหรับ **รันในเครื่อง (Development)** ถ้าลืมเปลี่ยนก่อนขึ้น Production
> ระบบจะเปิดช่องให้เข้าถึงได้โดยไม่ต้องยืนยันตัวตน หรือส่งรายละเอียด error ภายในออกไปให้ผู้ใช้เห็น

| ไฟล์ | ตัวแปร | ค่าตอน Dev | ✅ ค่าที่ต้องเป็นบน Production |
|---|---|---|---|
| `drrs/public/config.js` | `BACKEND_URL` | `https://localhost:5000/drrs-api` | `/drrs/reverse` (ให้ `web.config` rewrite ส่งต่อให้) |
| `drrs/web.config` | rule `Proxy to App Server` | `<HostName>` | แทนด้วย host จริงของ backend |
| `drrs-api/.env` | `ADMIN_LOGIN_BYPASS` | `true` | **`false`** (หรือลบบรรทัดทิ้ง) |
| `drrs-api/.env` | `LOAD_TEST_MODE` | `false` | **`false`** (หรือลบบรรทัดทิ้ง) |
| `drrs-api/.env` | `NODE_ENV` | `development` | UAT = **`UAT`**, Production = **`production`** |
| `drrs-api/.env` | `JWT_ADMIN_SECRET` | — | ต้องตั้งเอง และต้องไม่ซ้ำกับ `JWT_SECRET` |
| `drrs-api/.env` | `AD_ALLOWED_DEPARTMENTS` | ว่าง | ตั้งหน่วยงานที่อนุญาต (ถ้าต้องการจำกัด) |
| `drrs-api/server.js` | `allowedOrigins` | localhost | origin จริงของหน้าเว็บ |

**ผลกระทบถ้าลืมเปลี่ยน:**

* `ADMIN_LOGIN_BYPASS=true` → **ไม่เช็ค password กับ AD เลย** แค่กรอก username + password อะไรก็ได้ (ห้ามว่าง) ก็เข้าหน้า admin ได้
  ถ้า username นั้นเป็น ADMIN/SUPERADMIN ในตาราง ก็จะได้สิทธิ์นั้นทันที
  (กันได้แค่บัญชีที่ถูกระงับ และถ้าตั้ง `AD_ALLOWED_DEPARTMENTS` ไว้ทุกคนจะโดนปฏิเสธเพราะไม่มีข้อมูลหน่วยงาน)
* `LOAD_TEST_MODE=true` → ข้ามการตรวจบัตรกับ DOPA (ตอบผ่านเสมอ), ไม่ดึงที่อยู่จาก CUST360, ไม่ส่งอีเมลสัญญา, ลด log
* `NODE_ENV` เป็น `development` หรือ `UAT` (ไม่สนตัวพิมพ์) → response error ที่ส่งผ่าน `sendError`
  (`utils/responseHandler.js`) จะแนบรายละเอียด error ภายใน (field `error`) ไว้ไล่ปัญหาตอนทดสอบ
  — ค่าอื่นทั้งหมด รวมถึงไม่ได้ตั้งค่า = ไม่แนบ
  ⚠️ field นี้เห็นได้ในแท็บ Network ของ browser ถ้าสแกน Fortify กับ UAT อาจยังโดนรายงาน
* `BACKEND_URL` ผิด → หน้าเว็บเรียก API ไม่ได้ ขึ้น `Cannot POST /...`

---

### 🔑 0.1 การหมุน Secret ก่อนขึ้น Production

> [!IMPORTANT]
> `JWT_SECRET` (ลูกค้า) และ `JWT_ADMIN_SECRET` (admin) **ต้องเป็นค่าที่ไม่ซ้ำกันเด็ดขาด**
> ถ้าซ้ำกัน token ของลูกค้ากับ admin จะ verify ผ่านข้างกันได้
> หมายเหตุ: `src/config/env.js` จะ **fallback ไปใช้ `JWT_SECRET`** ถ้าไม่ได้ตั้ง `JWT_ADMIN_SECRET`
> ดังนั้นต้องตั้งค่าให้ชัดเจน ห้ามปล่อยว่าง

สร้างค่าใหม่ (รันในโฟลเดอร์ `drrs-api/`) — รัน **2 ครั้ง** เอาไปใส่คนละตัวแปร:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```

ตัวแปรที่ต้องหมุนใหม่บน Production (ห้ามใช้ค่าเดียวกับเครื่อง Dev):

* `JWT_SECRET` / `JWT_ADMIN_SECRET` (เปลี่ยนแล้ว token เดิมทั้งหมดใช้ไม่ได้ทันที)
* `CRYPTO_KEY` / `CRYPTO_IV`
* `PDF_OWNER_KEY` (ดูวิธีสร้างในหัวข้อ 0.2)
* `DB_PASS`
* key ของระบบภายนอก: `GET_ACCESS_TOKEN_CLIENT_SECRET`, `VERIFY_LASERID_APP_KEY`, `VERIFY_LASERID_TOKEN`,
  `CBS_INQUIRY_ACCOUNT_APP_KEY`, `CBS_REGIS_DIGITALLOAN_APP_KEY`

> [!NOTE]
> * `CRYPTO_KEY` ใช้เข้ารหัส AES-256-GCM แบบสุ่ม IV ทุกครั้ง (รูปแบบ `iv:encrypted:tag`)
> * `CRYPTO_IV` ใช้เฉพาะถอดรหัสข้อมูลรูปแบบเก่า (`encrypted:tag`) — ยังต้องมีค่าเพราะ env.js บังคับ
> * เปลี่ยน `CRYPTO_KEY` แล้วต้องสร้าง `PDF_OWNER_KEY` ใหม่ด้วยเสมอ

> [!WARNING]
> ไฟล์ `.env` ถูกกันไว้ใน `.gitignore` แล้ว (**ห้าม commit เด็ดขาด**)
> ถ้าเคย commit ขึ้นไปก่อนหน้านี้ ให้ถือว่า secret ทุกตัวในไฟล์นั้น **รั่วแล้ว** และต้องหมุนใหม่ทั้งหมด

---

### 🔒 0.2 รหัส Owner Password ของไฟล์ PDF (`PDF_OWNER_KEY`)

รหัส owner ของ PDF **เก็บแบบเข้ารหัส** (AES-256-GCM ด้วย `CRYPTO_KEY`) ไม่เก็บเป็น plain text ใน `.env`
และไม่มีค่า fallback ในซอร์สโค้ด ถ้าไม่ตั้งค่านี้ ระบบจะสร้าง PDF ไม่ได้ (โยน error)

**วิธีสร้างค่า** — รันในโฟลเดอร์ `drrs-api/` (เปลี่ยน `รหัสจริงของคุณ` เป็นรหัสที่ต้องการ):

```bash
node -e "require('dotenv').config(); const c=require('./src/utils/crypto'); const r=c.encryptGCM('รหัสจริงของคุณ', process.env.CRYPTO_KEY); console.log(r.iv+':'+r.encrypted+':'+r.tag)"
```

นำผลลัพธ์ (รูปแบบ `iv:encrypted:tag`) ไปใส่ใน `drrs-api/.env`:

```env
PDF_OWNER_KEY=<ผลลัพธ์จากคำสั่งข้างบน>
```

> [!IMPORTANT]
> * ต้องสร้างค่านี้ด้วย `CRYPTO_KEY` **ตัวเดียวกับที่ใช้บน Server นั้น ๆ** — ถ้าเปลี่ยน `CRYPTO_KEY`
>   ต้องสร้าง `PDF_OWNER_KEY` ใหม่ทุกครั้ง ไม่งั้นถอดรหัสไม่ได้
> * Dev กับ Production ใช้ `CRYPTO_KEY` คนละค่า จึงต้องสร้างค่านี้แยกกันทั้ง 2 สภาพแวดล้อม
> * การเปลี่ยนรหัส owner ไม่กระทบไฟล์ PDF ที่สร้างไปแล้ว

**รหัสเปิดไฟล์ (user password)** = วันเกิดลูกค้ารูปแบบ `DDMMYYYY` (แปลงจาก `birthday` ที่เก็บเป็น `YYYYMMDD`)
ถ้าลูกค้าไม่มีวันเกิดที่ใช้ได้ ไฟล์จะออกมา **แบบไม่ใส่รหัส** (มี warn ใน log)

ระบบสร้างสัญญา 2 เวอร์ชันจากเอกสารชุดเดียวกัน:
* **preview** — ไม่มีรหัส ใช้โชว์บนจอ และ **เก็บลง `tbl_contract_file`** ไว้ให้ admin reprint
* **download** — มีรหัส ใช้ดาวน์โหลดและแนบอีเมล

---

### 🛡️ 0.3 การตั้งค่าความปลอดภัยที่มีอยู่แล้ว

* Header `X-Content-Type-Options: nosniff` — ใส่ทั้งใน `server.js`, `drrs-api/web.config` และ `drrs/web.config`
* `httpOnlyCookies="true"` ใน `drrs-api/web.config`
* `drrs-api/web.config` ถอด handler `WebDAV`, `OPTIONSVerbHandler`, `TRACEVerbHandler` ออก
* HTTPS บังคับ TLSv1.2, เรียก CUST360 ด้วยการตรวจ cert จริงเสมอ (ไม่มีโหมดข้ามการตรวจ)
* API ฝั่งลูกค้าไม่ส่งรายละเอียด error ภายใน (`error.message`) ออกไปให้ผู้ใช้ — ตอบข้อความไทยกลาง ๆ
  แล้วเก็บรายละเอียดไว้ใน log ฝั่ง server (ยกเว้น `sendError` บน Dev/UAT ดูหัวข้อ 0 เรื่อง `NODE_ENV`)
* ข้อมูลบัญชีที่ลูกค้าส่งมาต้องเป็นของเจ้าของ token เสมอ (กัน IDOR)
* หน้าเว็บ log ผ่าน `utils/logger` เท่านั้น (ไม่มี `console.*` ตรง ๆ แล้ว) — Production จึงไม่พิมพ์ error ออก console

**จุดที่ยังควรปรับ (ยังไม่ได้แก้ในโค้ด):**
* controller ฝั่ง admin import (`masterDataImportController.js`, `targetDataImportController.js`)
  ยังใส่ `error.message` ไว้ในผลการ import (คนเห็นเป็นเจ้าหน้าที่ภายใน ความเสี่ยงต่ำกว่า)
* `ldapAuth.js` เอา username ไปต่อใน bindDN และ filter ของ LDAP ตรง ๆ โดยไม่ escape
* `emailService.js` ตั้ง `tls.rejectUnauthorized: false` กับ SMTP

---

### 🌐 1. Deploy Frontend (`drrs`)

1. เข้าไปยังโฟลเดอร์ `drrs` และทำการ Build Production Bundle:
   ```bash
   cd drrs
   npm run build
   ```
2. เมื่อ Build สำเร็จ จะได้โฟลเดอร์ `build/` (มี `config.js` ติดไปด้วย — แก้ค่าบน server ได้เลยไม่ต้อง build ใหม่)
3. **การนำไปวางบน IIS / Web Server:**
   - คัดลอกไฟล์ทั้งหมดภายในโฟลเดอร์ `build/` ไปวางที่ Physical Path ของเว็บไซต์บน IIS Server (เช่น `C:\inetpub\wwwroot\drrs`)
   - ตรวจสอบให้แน่ใจว่าไฟล์ `web.config` ฝั่ง Production ถูกตั้งค่าและคัดลอกไปด้วย ซึ่งทำหน้าที่:
     - Rewrite Routes ของ React Single Page Application ไป `index.html` เมื่อ Refresh หน้าเว็บ
     - ส่งต่อ `reverse/*` ไปที่ `<HostName>/drrs-api/*` (ต้องแทน `<HostName>` ด้วย host จริง)
     - ใส่ header `nosniff` และ mime type ของ `.js` / `.json`

---

### 🖥️ 2. Deploy Backend API (`drrs-api`) บน Microsoft IIS (ผ่าน `iisnode`)

> [!NOTE]
> **เนื่องจาก Server จริงไม่อนุญาตให้ติดตั้งหรือรันคำสั่ง `npm` (Offline / No Build on Server):**  
> เราจะทำการเตรียมแพ็กเกจล่วงหน้าผ่านสคริปต์ `.sh` หรือจากเครื่องเตรียมระบบ (Prep/Build Machine) ให้เสร็จเรียบร้อยก่อน แล้วจึงคัดลอกไฟล์ทั้งหมดขึ้นไปวางบน Server ทันที

1. **เตรียมแพ็กเกจล่วงหน้าจากเครื่อง Prep/Build (ผ่านสคริปต์ `.sh` หรือ Command Line):**  
   เข้าไปยังโฟลเดอร์ `drrs-api` บนเครื่องเตรียมระบบ และสั่งติดตั้งเฉพาะ Production Dependencies:
   ```bash
   cd drrs-api
   npm install --omit=dev
   ```
2. **เตรียมไฟล์คอนฟิกสำหรับ Server จริง:**  
   ตรวจสอบและเปลี่ยนไฟล์ `web.config` และ `server.js` ให้เป็นคอนฟิกสำหรับ Production (ห้ามใช้ไฟล์จากเครื่อง Dev) พร้อมสร้างไฟล์ `.env` ของ Server จริงเตรียมไว้
   และเตรียมไฟล์ cert ให้ครบตาม path ใน `.env` (`SSL_KEY_PATH`, `SSL_CERT_PATH`, `CUST_CA_CERT_PATH`)
3. **นำขึ้นวางบน IIS Server:**  
   คัดลอกโฟลเดอร์ `drrs-api` **ทั้งหมด (รวมโฟลเดอร์ `node_modules` ที่ติดตั้งเรียบร้อยแล้วในข้อ 1)** ไปวางที่ Physical Path บน Server (เช่น `C:\inetpub\wwwroot\drrs-api`) **โดยไม่ต้องรันคำสั่ง `npm install` ใด ๆ บน Server อีก**
4. **ตั้งค่าสิทธิ์และการทำงานบน IIS:**  
   - ติดตั้ง **[iisnode](https://github.com/Azure/iisnode)** และ **URL Rewrite Module** บน IIS Server
   - ตั้งค่า Application Pool ใน IIS ให้สิทธิ์การอ่าน/เขียน (Read/Write Permissions) สำหรับโฟลเดอร์ตาม `LOG_DIR` เพื่อให้ `Winston` สามารถบันทึก Log ได้
   - ไฟล์ `web.config` ฝั่ง Production จะทำการส่งต่อ Request (`/*`) ไปยัง `server.js` ผ่าน `iisnode` โดยอัตโนมัติ
5. **รัน SQL migration** ที่ยังไม่เคยรันบน DB นั้น (ดูตารางในหัวข้อ 1.1 ข้อ 4)
6. **เปลี่ยน/หมุน cert ของ CUST360** แล้วต้อง restart backend ถึงจะอ่านไฟล์ใหม่ (agent ถูก cache ไว้ตลอดอายุ process)

---

## 📝 License & Author
© Digital-Loan (DRRS) System. All Rights Reserved.
