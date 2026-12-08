/**
 * ตัวช่วยสำหรับรันในเครื่อง (local dev) เท่านั้น — ไม่ถูกรวมใน build
 *
 * ถ้าตั้ง env `LOCAL_BACKEND_URL` (ทำให้โดย `npm run dev:local`) จะดัก request ของ `config.js`
 * แล้วตอบ config เดิมจาก `public/config.js` + ทับ `BACKEND_URL` ด้วยค่าจาก env
 * จึงไม่ต้องแก้ `public/config.js` เอง และไฟล์จริงไม่ถูกแก้ไข
 *
 * ถ้าไม่ตั้ง `LOCAL_BACKEND_URL` (เช่น `npm run dev` ปกติ) ไม่ทำอะไร
 *
 * ถูกเรียกจาก `src/setupProxy.js` (ชื่อไฟล์นั้นต้องคงไว้ เพราะ Create React App โหลดเฉพาะชื่อนี้)
 */
const fs = require("fs");
const path = require("path");

module.exports = function localDevConfig(app) {
  const localBackendUrl = process.env.LOCAL_BACKEND_URL;
  if (!localBackendUrl) return;

  const configPath = path.join(__dirname, "..", "public", "config.js");

  // ตอบทั้ง /config.js และ /drrs/config.js (PUBLIC_URL มาจาก "homepage" ใน package.json)
  app.get(/\/config\.js$/, (req, res) => {
    let base = "window.APP_CONFIG = window.APP_CONFIG || {};";
    try {
      base = fs.readFileSync(configPath, "utf8");
    } catch (e) {
      // ไม่มี public/config.js ก็ใช้ค่าว่างแล้วให้ส่วนที่ทับด้านล่างทำงานต่อ
    }
    const override = `\nwindow.APP_CONFIG.BACKEND_URL = ${JSON.stringify(localBackendUrl)};\n`;
    res.type("application/javascript").set("Cache-Control", "no-store").send(base + override);
  });
};
