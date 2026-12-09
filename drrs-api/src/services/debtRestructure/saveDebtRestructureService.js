const baseLogger = require('../../utils/logger');
const HairCutService = require('./saveHairCutPlanService');
const InstallmentService = require('./saveInstallmentPlanService');
const createStepService = require('../util/systemLog/createStepService');
const { systemLogService } = require('../util/systemLog/systemLogService');
const { checkIncomeService } = require('./checkIncomeService');
const tblSettingsStep = require('../../entities/tblSettingsStep');
const tblAccountInstallment = require('../../entities/tblAccountInstallment');
const tblAccountHairCut = require('../../entities/tblAccountHairCut');
const tblAccountCusTarget = require('../../entities/tblAccountCusTarget');
const { formatThaiMonthYear } = require('../../utils/formatThaiMonthYear');
const { parseDbDate, isPastDate } = require('../../utils/calculateInstallmentSchedule');
const { AppDataSource } = require('../../config/database');
const logger = baseLogger.child({ context: 'saveDebtRestructureService' });

/**
 * ผลลัพธ์แบบ "ไม่ผ่านเงื่อนไข" (business rule) — ผู้เรียกเป็นคนตัดสินใจว่าจะตอบ HTTP อะไร
 * (ต่างจาก error ที่ไม่คาดคิด ซึ่ง throw ออกไปพร้อม error.actionStep)
 */
const fail = (httpStatus, message, extra, logStep) => ({
    success: false,
    httpStatus,
    message,
    extra,
    logStep,
});

const checkDuplicateAccount = async (loantype, accountNo) => {
    let step = 'CHECK_DUPLICATE';
    try {
        const entity = (loantype === "LT") ? tblAccountInstallment : tblAccountHairCut;
        const count = await AppDataSource.getRepository(entity).count({
            where: { accountNo: accountNo, status: '1' }
        });

        return count > 0;

    } catch (error) {
        error.actionStep = step;
        throw error;
    }
};

const savePlan = async (loantype, payload) => {
    let currentStep = '';
    try {
        loantype == "LT" ? currentStep = 'SAVE_INSTALLMENT_PLAN' : loantype == "HC" ? currentStep = 'SAVE_HAIR_CUT_PLAN' : '';
        const isDuplicate = await checkDuplicateAccount(loantype, payload.accountNo);

        if (isDuplicate) {
            logger.error(`บัญชี ${payload.accountNo} มีการสร้างรายการแล้ว ไม่สามารถสร้างซ้ำได้`)
            throw new Error(`บัญชี ${payload.accountNo} มีการสร้างรายการแล้ว ไม่สามารถสร้างซ้ำได้`);
        }

        const result = await (loantype === "LT" ? InstallmentService.saveInstallmentPlanService(payload) : HairCutService.saveAccHairCutPlanService(payload));

        const currentTimestamp = result.data.createdDate;
        const { month, year } = formatThaiMonthYear(currentTimestamp);

        const template = {
            filename: `condition_${year || ''}.pdf`,
            conditionMonth: month,
            conditionYear: year,
            items: [
                { desc: currentStep, accountNo: result.data.accountNo },
            ]
        }

        return {
            result: result.data,
            xmlTemplate: template
        };

    } catch (error) {
        error.actionStep = currentStep;
        throw error;
    }
};

/**
 * บันทึกแผนปรับปรุงโครงสร้างหนี้ของลูกค้า (ตั้ง stepConfirmPlan = "1" ต่อบัญชี)
 * ย้ายออกมาจาก saveDebtRestructureController เพื่อให้ปุ่ม "ยอมรับ" (generate-contract) เรียกใช้ได้
 * ตรรกะเดิมทั้งหมดคงไว้: income guard, step check, expire date guard (Haircut), กันบันทึกซ้ำ
 *
 * ผู้เรียกต้องตรวจสิทธิ์ (ownsAccount) และหา cusTargetId จาก session token มาก่อนเอง
 *
 * @param {Object} params
 * @param {number|string} params.cusTargetId - จาก session token เท่านั้น
 * @param {Array} params.payloads - [{ accountNo, loantype, planNo, planDetail }]
 * @param {boolean} [params.allowRegistered=false] - true = บัญชีที่ลงทะเบียน CBS แล้ว (stepConfirmPlan=1 และ
 *   stepSendToCbs=1) ไม่ใช่ error แต่ข้ามไป (ผลลัพธ์ status: "registered") — ใช้ที่ปุ่ม "ยอมรับ" เพื่อให้กดซ้ำได้
 *   ตอน CBS รับแล้วแต่สร้างไฟล์สัญญาไม่สำเร็จ (ผู้เรียกต้องไม่ส่ง CBS ซ้ำให้บัญชีนี้)
 * @returns {Promise<{success:true, results:Array, template:Object|null}|{success:false, httpStatus:number, message:string, extra?:Object, logStep?:string}>}
 * @throws error ที่ไม่คาดคิด (มี error.actionStep ให้ผู้เรียกใช้จัดข้อความ)
 */
const saveDebtRestructurePlans = async ({ cusTargetId, payloads, allowRegistered = false }) => {
    if (!Array.isArray(payloads) || payloads.length === 0) {
        return fail(400, 'กรุณาส่งข้อมูลให้ครบถ้วน');
    }

    // =========================================================
    // 🛡️ INCOME VALIDATION GUARD — ตรวจสอบรายได้จาก DB โดยตรงก่อนบันทึก
    // ป้องกัน bypass ไม่ว่าจะมาจาก Frontend หรือ API call ตรงก็ตาม
    // =========================================================
    {
        const accountsToCheck = payloads.map(p => ({
            accountNo: p.accountNo,
            planNo: p.planNo,
            loantype: p.loantype
        }));

        const incomeCheck = await checkIncomeService(cusTargetId, accountsToCheck);

        if (!incomeCheck.isValid) {
            // ไม่ log ตัวเลขรายได้ (PII) — เก็บแค่บัญชีที่ไม่ผ่าน
            logger.warn(`[Income Guard] รายได้สุทธิไม่เพียงพอ | cusTargetId: ${cusTargetId} | accounts: ${incomeCheck.failedAccounts.join(', ')}`);
            return fail(
                400,
                `รายได้สุทธิไม่เพียงพอชำระหนี้ (รายได้สุทธิปัจจุบัน: ${incomeCheck.netIncome.toLocaleString()} บาท / ต้องมียอดขั้นต่ำรวม: ${incomeCheck.totalMinAmount.toLocaleString()} บาท) *หมายเหตุ: โดยยอดขั้นต่ำนี้ได้รวมภาระจากบัญชีที่คุณเคยลงทะเบียนผ่อนชำระไว้ก่อนหน้านี้แล้ว กรุณาระบุรายได้อื่นๆ เพื่อประกอบการพิจารณา หรือติดต่อสาขา`,
                { netIncome: incomeCheck.netIncome, totalMinAmount: incomeCheck.totalMinAmount },
                'INCOME_INSUFFICIENT'
            );
        }
    }
    // =========================================================

    let combinedResults = [];
    let combinedTemplateItems = [];
    let lastTemplate = null;

    for (const p of payloads) {
        const {
            accountNo,
            loantype,
            planNo,
            planDetail: {
                amount = 0,
                principal = 0,
                installmentAmount = 0,
                interest = 0,
                installmentTerm = 0,
                installmentFrequency = 0
            } = {}
        } = p;

        if (!accountNo || !loantype || !planNo) {
            return fail(400, 'กรุณาส่งข้อมูลให้ครบถ้วน');
        }

        // =========================================================
        // 🌟 ตรวจสอบเงื่อนไขจาก tbl_settings_step ก่อนทำการบันทึก (Step Check)
        // =========================================================
        const settingStep = await AppDataSource.getRepository(tblSettingsStep).findOne({
            where: { accountNo: accountNo }
        }) || {};

        const stepConfirmPlan = settingStep?.stepConfirmPlan ? String(settingStep.stepConfirmPlan).trim() : '0';
        const stepSendToCbs = settingStep?.stepSendToCbs ? String(settingStep.stepSendToCbs).trim() : '0';

        if (stepConfirmPlan === '1' && stepSendToCbs === '1' && allowRegistered) {
            // ลงทะเบียน CBS ไปแล้วในรอบก่อน (เช่น สร้างไฟล์สัญญาไม่สำเร็จ แล้วลูกค้ากดยอมรับซ้ำ)
            // ไม่บันทึกแผนซ้ำ และให้ผู้เรียกรู้ว่าบัญชีนี้ไม่ต้องส่ง CBS อีก
            logger.warn(`Account ${accountNo} ลงทะเบียน CBS แล้ว (confirm_plan=1, send_to_cbs=1) ข้ามการบันทึกแผนและการส่ง CBS ซ้ำ`);
            combinedResults.push({ accountNo, loantype, planNo, status: "registered" });
            continue;
        }

        if (stepConfirmPlan === '1' && stepSendToCbs === '1') {
            logger.warn(`Account ${accountNo} ผ่านขั้นตอนการเลือกแผนและสร้างเอกสารครบแล้ว ไม่สามารถบันทึกซ้ำได้`);
            return fail(400, 'บัญชีนี้ผ่านขั้นตอนการเลือกแผนและสร้างเอกสารเรียบร้อยแล้ว ไม่สามารถบันทึกซ้ำได้', {
                stepConfirmPlan,
                stepSendToCbs
            });
        }

        if (stepConfirmPlan === '1' && stepSendToCbs === '0') {
            // เคยบันทึกแผนไปแล้วแต่ยังไม่ส่ง CBS (เช่น กดยอมรับแล้วสร้างสัญญาไม่สำเร็จ แล้วกดซ้ำ)
            // ไม่บันทึกซ้ำ ใช้แผนเดิมต่อ
            logger.warn(`Account ${accountNo} มีแผนบันทึกไว้แล้ว (confirm_plan=1, send_to_cbs=0) ข้ามการบันทึกซ้ำ`);
            const currentStep = (loantype === "LT") ? 'SAVE_INSTALLMENT_PLAN' : 'SAVE_HAIR_CUT_PLAN';
            const { month, year } = formatThaiMonthYear(new Date());
            const template = {
                filename: `condition_${year || ''}.pdf`,
                conditionMonth: month,
                conditionYear: year,
                items: [
                    { desc: currentStep, accountNo: accountNo }
                ]
            };

            combinedResults.push({ accountNo, loantype, planNo, status: "skip" });
            if (template && template.items) {
                combinedTemplateItems.push(...template.items);
                lastTemplate = template;
            }
            continue;
        }

        if (loantype === "HC") {
            if (amount === 0) {
                return fail(400, 'กรุณาระบุยอดเงินสำหรับปิดบัญชี');
            }

            // =========================================================
            // 🛡️ EXPIRE DATE GUARD (Haircut เท่านั้น) — เช็ค expire_date จาก DB โดยตรงด้วย
            // server clock (ไม่เชื่อเวลาที่ client ส่งมา/คำนวณเอง) กัน race condition ตอนกดใกล้
            // เวลาเที่ยงคืน
            // =========================================================
            {
                const accountTarget = await AppDataSource.getRepository(tblAccountCusTarget).find({
                    select: { expireDate: true },
                    where: { accountNo, planNo, status: '1' },
                    order: { createdDate: "DESC" },
                    take: 1
                });
                const expireDateParsed = (accountTarget && accountTarget.length > 0)
                    ? parseDbDate(accountTarget[0].expireDate)
                    : null;

                if (expireDateParsed && isPastDate(expireDateParsed)) {
                    logger.warn(`[Expire Date Guard] บัญชี ${accountNo} planNo ${planNo} เลยกำหนด expire_date แล้ว (${expireDateParsed.toISOString().slice(0, 10)})`);
                    await systemLogService({
                        step: 'HAIRCUT_PLAN_EXPIRED',
                        controller: 'saveDebtRestructureService',
                        payload: { cusTargetId, accountNo, planNo },
                        responseStatus: 400,
                        response: {
                            message: 'เลยกำหนดวันที่ปิดบัญชีแล้ว',
                            expireDate: expireDateParsed.toISOString().slice(0, 10)
                        },
                        createdBy: 'system'
                    }).catch((err) => logger.error(`บันทึก audit HAIRCUT_PLAN_EXPIRED ไม่สำเร็จ: ${err.message}`));

                    return fail(400, 'เลยกำหนดวันที่ปิดบัญชีแล้ว กรุณาติดต่อสาขา หรือ MyMo Call Center 1143');
                }
            }

            const hairCutPlanPayload = {
                "cusTargetId": cusTargetId,
                "accountNo": accountNo,
                "loantype": loantype,
                "planNo": planNo,
                "amount": amount
            };

            const { result, xmlTemplate } = await savePlan(loantype, hairCutPlanPayload);

            await createStepService.updateStepService(accountNo, { stepConfirmPlan: "1" }, 'stepConfirmPlan');

            combinedResults.push(result);
            if (xmlTemplate && xmlTemplate.items) {
                combinedTemplateItems.push(...xmlTemplate.items);
                lastTemplate = xmlTemplate;
            }

        } else if (loantype === "LT") {
            if (principal === 0 || installmentAmount === 0 || interest === 0 || installmentTerm === 0 || installmentFrequency === 0) {
                return fail(400, 'กรุณาระบุข้อมูลให้ครบถ้วน');
            }

            const InstallmentPlanPayload = {
                "cusTargetId": cusTargetId,
                "accountNo": accountNo,
                "loantype": loantype,
                "planNo": planNo,
                "principal": principal,
                "installmentAmount": installmentAmount,
                "interest": interest,
                "installmentTerm": installmentTerm,
                "installmentFrequency": installmentFrequency,
            };

            const { result, xmlTemplate } = await savePlan(loantype, InstallmentPlanPayload);

            await createStepService.updateStepService(accountNo, { stepConfirmPlan: "1" }, 'stepConfirmPlan');

            combinedResults.push(result);
            if (xmlTemplate && xmlTemplate.items) {
                combinedTemplateItems.push(...xmlTemplate.items);
                lastTemplate = xmlTemplate;
            }

        } else {
            return fail(400, 'ข้อมูลประเภทการปรับปรุงโครงสร้างหนี้ไม่ถูกต้อง');
        }
    }

    if (lastTemplate) {
        lastTemplate.items = combinedTemplateItems;
    }

    return { success: true, results: combinedResults, template: lastTemplate };
};

module.exports = {
    saveDebtRestructurePlans
};
