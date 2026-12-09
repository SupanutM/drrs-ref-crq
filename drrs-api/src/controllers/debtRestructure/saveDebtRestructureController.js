const baseLogger = require('../../utils/logger');
const { sendSuccess, sendError } = require('../../utils/responseHandler');
const { saveDebtRestructurePlans } = require('../../services/debtRestructure/saveDebtRestructureService');
const logger = baseLogger.child({ context: 'saveDebtRestructureController' });
const { ownsAccount } = require('../../middleware/authMiddleware');

// หมายเหตุ: ตรรกะบันทึกแผนทั้งหมดย้ายไปอยู่ที่ services/debtRestructure/saveDebtRestructureService.js
// (ใช้ร่วมกับปุ่ม "ยอมรับ" ที่ generate-contract) — controller นี้เหลือแค่ตรวจสิทธิ์แล้วเรียก service
const saveDebtRestructureController = async (req, res) => {
    let actionStep = ``;
    try {
        let payloads = Array.isArray(req.body) ? req.body : [req.body];

        if (payloads.length === 0) {
            return sendError(res, 'กรุณาส่งข้อมูลให้ครบถ้วน', 400);
        }

        // cusTargetId มาจาก session token (req.auth) ไม่เชื่อค่าจาก body (กัน IDOR)
        const cusTargetId = req.auth?.cusTargetId;
        if (!cusTargetId) {
            return sendError(res, 'unauthorized', 401);
        }

        // เช็กว่าทุก accountNo ที่ส่งมาเป็นของเจ้าของ session จริง (กัน IDOR ระดับบัญชี)
        for (const p of payloads) {
            if (!ownsAccount(req, p.accountNo)) {
                logger.warn(`[IDOR Block] accountNo ${p.accountNo} ไม่ได้เป็นของ session นี้`);
                return sendError(res, 'ไม่มีสิทธิ์ดำเนินการกับบัญชีนี้', 403);
            }
        }

        const saveResult = await saveDebtRestructurePlans({ cusTargetId, payloads });

        if (!saveResult.success) {
            if (saveResult.logStep) {
                res.locals.step = saveResult.logStep;
            }
            return sendError(res, saveResult.message, saveResult.httpStatus, saveResult.extra);
        }

        return sendSuccess(res, 'บันทึกข้อมูลปรับปรุงโครงสร้างหนี้สำเร็จ', saveResult.results, saveResult.template);

    } catch (error) {
        let userMessage = 'ไม่สามารถบันทึกข้อมูลลงระบบได้';
        logger.error(`เกิดข้อผิดพลาดในการบันทึกข้อมูล [${error.step}][${error.actionStep}]: ${error.message}`);

        if (error.message && error.message.includes('มีการสร้างรายการแล้ว')) {
            // ดึงข้อความที่ Throw ไว้ (เช่น "บัญชี 1234 มีการสร้างรายการแล้ว...") มาใช้เลย
            userMessage = error.message;
            return sendError(res, userMessage, 400, error);
        }
        if (actionStep === 'SAVE_HAIR_CUT_PLAN') {
            userMessage = 'ไม่สามารถบันทึกข้อมูลสัญญาได้ กรุณาตรวจสอบข้อมูล';
        } else if (actionStep === 'GET_XML_TEMPLATE') {
            userMessage = 'บันทึกข้อมูลสำเร็จ แต่ไม่สามารถสร้างเอกสาร PDF ได้ (ไม่พบ Template)';
        }
        return sendError(res, 'ไม่สามารถบันทึกข้อมูลลงระบบได้', 500, error);
    }
};

module.exports = {
    saveDebtRestructureController
};
