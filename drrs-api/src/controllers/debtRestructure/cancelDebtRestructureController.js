const baseLogger = require('../../utils/logger');
const { sendSuccess, sendError } = require('../../utils/responseHandler');
const { AppDataSource } = require('../../config/database');
const createStepService = require('../../services/util/systemLog/createStepService');
const tblAccountHairCut = require('../../entities/tblAccountHairCut');
const tblAccountInstallment = require('../../entities/tblAccountInstallment');
const tblSettingsStep = require('../../entities/tblSettingsStep');
const { ownsAccount } = require('../../middleware/authMiddleware');
const logger = baseLogger.child({ context: 'cancelDebtRestructureController' });

const cancelDebtRestructureController = async (req, res) => {
    try {
        const { accounts } = req.body;

        if (!accounts || !Array.isArray(accounts) || accounts.length === 0) {
            return sendError(res, 'กรุณาส่งข้อมูลบัญชีที่ต้องการยกเลิกให้ครบถ้วน', 400);
        }

        // เช็กว่าทุก accountNo เป็นของเจ้าของ session จริง (กัน IDOR)
        for (const accountNo of accounts) {
            if (!ownsAccount(req, accountNo)) {
                logger.warn(`[IDOR Block] accountNo ${accountNo} ไม่ได้เป็นของ session นี้`);
                return sendError(res, 'ไม่มีสิทธิ์ดำเนินการกับบัญชีนี้', 403);
            }
        }

        const username = 'DRRS';

        for (const accountNo of accounts) {
            // บัญชีที่ CBS รับลงทะเบียนไปแล้ว (stepSendToCbs = "1") ยกเลิกแผนฝั่ง DRRS ไม่ได้
            // — ไม่งั้น DRRS จะบอกว่าไม่มีแผน ทั้งที่ CBS ลงทะเบียนไว้แล้ว (ลำดับขั้นตอนตอนกดยอมรับ
            // ส่ง CBS ก่อนสร้างไฟล์สัญญา จึงมีเคส CBS รับแล้วแต่สร้างไฟล์พัง แล้วลูกค้ากดยกเลิก)
            const settingStep = await AppDataSource.getRepository(tblSettingsStep).findOne({ where: { accountNo } });
            if (settingStep && String(settingStep.stepSendToCbs).trim() === '1') {
                logger.warn(`ข้ามการยกเลิกแผนของบัญชี ${accountNo}: CBS ลงทะเบียนแล้ว (step_send_to_cbs = 1)`);
                continue;
            }

            // Soft delete from tbl_account_installment
            await AppDataSource.getRepository(tblAccountInstallment).update(
                { accountNo: accountNo, status: '1' },
                { status: '0', deleteDate: new Date(), deleteBy: username }
            );

            // Soft delete from tbl_account_hair_cut
            await AppDataSource.getRepository(tblAccountHairCut).update(
                { accountNo: accountNo, status: '1' },
                { status: '0', deleteDate: new Date(), deleteBy: username }
            );

            // Reset stepConfirmPlan to "0"
            // logger.info(`[Step Log] Reset stepConfirmPlan: "0" สำหรับ AccountNo: ${accountNo}`);
            await createStepService.updateStepService(accountNo, { stepConfirmPlan: "0" }, 'cancel-plan');
        }

        return sendSuccess(res, 'ยกเลิกแผนสำเร็จ', null);

    } catch (error) {
        logger.error(`เกิดข้อผิดพลาดในการยกเลิกแผน: ${error.message}`);
        return sendError(res, 'ไม่สามารถยกเลิกแผนได้', 500, error);
    }
};

module.exports = {
    cancelDebtRestructureController
};
