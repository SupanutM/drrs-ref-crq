// ใช้ service ที่สร้าง PDF ด้วย pdfkit (ไม่เปิด Chromium) แทน puppeteer เดิม
const contractPdfService = require('../../services/condition/contractPdfKitService');
const baseLogger = require('../../utils/logger');
const logger = baseLogger.child({ context: 'generateContractController' });
const createStepService = require('../../services/util/systemLog/createStepService');
const { systemLogService } = require('../../services/util/systemLog/systemLogService');
const emailService = require('../../services/util/emailService');
const { registerDigitalLoanService } = require('../../services/register/registerDigitalLoanService');
const { saveContractFileService } = require('../../services/condition/saveContractFileService');
const { saveDebtRestructurePlans } = require('../../services/debtRestructure/saveDebtRestructureService');
const { augmentAccountsWithDbData, augmentCustomerInfoWithDbData, augmentAccountsWithCbsData } = require('../../utils/contractHelper');
const { ownsAccount } = require('../../middleware/authMiddleware');

const { format } = require('date-fns');

/**
 * สถานะของแต่ละขั้นตอนตอนกดยอมรับ — ส่งกลับให้หน้าเว็บโชว์ใน modal
 *   SUCCESS  = สำเร็จ
 *   PARTIAL  = สำเร็จบางบัญชี (ใช้กับขั้นส่ง CBS)
 *   FAILED   = ไม่สำเร็จ
 *   SKIPPED  = ข้ามตามเงื่อนไข (เช่น ไม่มีอีเมลลูกค้า)
 *   NOT_RUN  = ยังไม่ได้ทำ (ขั้นก่อนหน้าหยุดไปก่อน)
 */
const STEP_STATUS = {
    SUCCESS: 'SUCCESS',
    PARTIAL: 'PARTIAL',
    FAILED: 'FAILED',
    SKIPPED: 'SKIPPED',
    NOT_RUN: 'NOT_RUN',
};

// ลำดับ key ตรงกับลำดับที่ทำจริง (และตรงกับ ContractStepStatus.js ฝั่งหน้าเว็บ)
const createSteps = () => ({
    savePlan: { status: STEP_STATUS.NOT_RUN, message: '' },
    sendToCbs: { status: STEP_STATUS.NOT_RUN, message: '' },
    generatePdf: { status: STEP_STATUS.NOT_RUN, message: '' },
    sendEmail: { status: STEP_STATUS.NOT_RUN, message: '' },
});

// extra = ฟิลด์เพิ่มของขั้นนั้น เช่น ขั้นส่ง CBS แนบ { successCount, failedCount, totalCount }
// ให้หน้าเว็บโชว์ว่า "สำเร็จกี่บัญชี ไม่สำเร็จกี่บัญชี"
const setStep = (steps, name, status, message = '', extra = {}) => {
    steps[name] = { status, message, ...extra };
};

/**
 * ลำดับขั้นตอนของปุ่ม "ยอมรับ" (request เดียว):
 *   1) บันทึกแผน (stepConfirmPlan)
 *   2) ส่ง CBS (stepSendToCbs) — inquiry ข้อมูลบัญชีล่าสุดก่อน แล้วลงทะเบียนแผนทีละบัญชี
 *   3) สร้างไฟล์สัญญา PDF — เฉพาะบัญชีที่ CBS รับจริง (SUCCESS) เท่านั้น
 *   4) ส่งอีเมล (stepSendMail) — ไม่ว่าผลเป็นอย่างไรก็ไปต่อ (ลูกค้าได้ไฟล์ทางหน้าเว็บอยู่แล้ว):
 *        - ไม่มีอีเมลลูกค้า: ข้ามขั้นนี้ (SKIPPED, step_send_mail = "3")
 *        - มีอีเมลแต่ส่งไม่สำเร็จ: FAILED (step_send_mail = "2") หน้าเว็บแจ้งให้ดาวน์โหลดเอกสาร/ติดต่อสาขา
 *        - ส่งสำเร็จ: SUCCESS (step_send_mail = "1")
 *   5) ตอบไฟล์ให้หน้าเว็บดาวน์โหลด
 * ทุกขั้นเก็บสถานะไว้ใน `steps` แล้วส่งกลับพร้อม response ทุกกรณี (สำเร็จ/ล้มเหลว)
 *
 * ⚠️ CBS ทำก่อนสร้าง PDF: ถ้า CBS รับแล้วแต่สร้าง PDF พัง (500) ลูกค้ากดยอมรับซ้ำได้ —
 * service บันทึกแผนข้ามบัญชีที่ stepSendToCbs = "1" ให้ (allowRegistered) และขั้นส่ง CBS จะไม่ยิง CBS
 * ซ้ำให้บัญชีเหล่านั้น แต่ไปสร้างไฟล์สัญญาต่อทันที
 */
const generateContractController = async (req, res) => {
    // เช็ก res ก่อนเริ่มงาน (อยู่นอก try โดยเจตนา) — ต้องหยุดก่อนบันทึกแผน/ยิง CBS
    // รายละเอียดเก็บใน log ฝั่งเซิร์ฟเวอร์เท่านั้น ส่วน Error ที่โยนออกไปใช้ข้อความกลาง ไม่บอกชื่อฟังก์ชัน/ข้อมูลระบบ
    if (!res) {
        logger.error('[generateContract] response object (res) is required but was not provided');
        throw new Error('ไม่สามารถสร้างเอกสารได้ กรุณาติดต่อสาขา หรือ MyMo Call Center 1143');
    }

    const steps = createSteps();

    try {
        const { selectedAccounts, plans } = req.body;
        // cusTargetId มาจาก session token (req.auth) ไม่เชื่อค่าจาก body (กัน IDOR)
        const cusTargetId = req.auth?.cusTargetId;
        if (!cusTargetId) {
            return res.status(401).json({ success: false, message: 'unauthorized' });
        }

        if (!Array.isArray(selectedAccounts) || selectedAccounts.length === 0) {
            return res.status(400).json({ success: false, message: 'ไม่พบข้อมูลบัญชีที่เลือก', steps });
        }

        // เช็กว่าทุกบัญชีที่ขอทำสัญญา (และทุกแผนที่ส่งมาบันทึก) เป็นของเจ้าของ session จริง
        for (const acc of selectedAccounts) {
            if (!ownsAccount(req, acc.accountNo)) {
                logger.warn(`[IDOR Block] accountNo ${acc.accountNo} ไม่ได้เป็นของ session นี้`);
                return res.status(403).json({ success: false, message: 'ไม่มีสิทธิ์ดำเนินการกับบัญชีนี้' });
            }
        }
        const planPayloads = Array.isArray(plans) ? plans : [];
        for (const p of planPayloads) {
            if (!ownsAccount(req, p.accountNo)) {
                logger.warn(`[IDOR Block] accountNo ${p.accountNo} (plans) ไม่ได้เป็นของ session นี้`);
                return res.status(403).json({ success: false, message: 'ไม่มีสิทธิ์ดำเนินการกับบัญชีนี้' });
            }
        }
        // ทุกบัญชีที่ขอทำสัญญาต้องมีแผนที่จะบันทึกคู่กัน (และไม่มีแผนของบัญชีที่ไม่ได้เลือก)
        const selectedAccountNos = selectedAccounts.map((a) => a.accountNo);
        const planAccountNos = planPayloads.map((p) => p.accountNo);
        const plansMatchAccounts =
            selectedAccountNos.every((no) => planAccountNos.includes(no)) &&
            planAccountNos.every((no) => selectedAccountNos.includes(no));
        if (!plansMatchAccounts) {
            logger.warn('[generateContract] plans ไม่ตรงกับ selectedAccounts');
            return res.status(400).json({ success: false, message: 'ข้อมูลแผนไม่ครบถ้วน กรุณาเลือกแผนใหม่อีกครั้ง', steps });
        }

        // ข้อมูลลูกค้าจาก DB (ไม่เชื่อค่าจาก frontend) — โหลดตั้งแต่ต้นเพื่อรู้ก่อนว่า "มีอีเมลไหม"
        // ถ้าไม่มีอีเมล ทำเครื่องหมายขั้นส่งอีเมลเป็น SKIPPED ไว้ตั้งแต่ต้น หน้าเว็บจะได้แสดงแถวอีเมลเป็นสีเทา
        // (disable) ได้ในทุก response แม้ขั้นก่อนหน้าจะล้มเหลวจนไปไม่ถึงขั้นส่งอีเมลก็ตาม
        const augmentedCustomerInfo = await augmentCustomerInfoWithDbData(cusTargetId, selectedAccounts[0].accountNo);
        const emailAddress = String(augmentedCustomerInfo.email || '').trim();
        if (!emailAddress) {
            setStep(steps, 'sendEmail', STEP_STATUS.SKIPPED, 'ไม่ได้ระบุอีเมล');
        }

        // ==========================================
        // STEP 1: บันทึกแผน (stepConfirmPlan = "1")
        // ==========================================
        let saveResult;
        try {
            saveResult = await saveDebtRestructurePlans({ cusTargetId, payloads: planPayloads, allowRegistered: true });
        } catch (saveError) {
            logger.error(`เกิดข้อผิดพลาดในการบันทึกแผน [${saveError.actionStep}]: ${saveError.message}`);
            // เคส "มีการสร้างรายการแล้ว" เป็นข้อความที่ตั้งใจให้ลูกค้าอ่าน — นอกนั้นใช้ข้อความกลาง
            // (ไม่ส่ง error.message ดิบออกไป อาจมีข้อมูลระบบหลุด)
            const isDuplicate = saveError.message && saveError.message.includes('มีการสร้างรายการแล้ว');
            saveResult = {
                success: false,
                httpStatus: isDuplicate ? 400 : 500,
                message: isDuplicate ? saveError.message : 'ไม่สามารถบันทึกข้อมูลลงระบบได้',
            };
        }

        if (!saveResult.success) {
            setStep(steps, 'savePlan', STEP_STATUS.FAILED, saveResult.message);
            await systemLogService({
                step: saveResult.logStep || 'SAVE_PLAN_FAIL',
                controller: 'contractPdfController',
                payload: { cusTargetId, accountNos: selectedAccountNos },
                responseStatus: saveResult.httpStatus,
                // ไม่เก็บตัวเลขรายได้ (PII) — เก็บแค่ข้อความ/ขั้นตอนที่ล้มเหลว
                response: { message: saveResult.message }
            }).catch((err) => logger.error(`บันทึก audit SAVE_PLAN_FAIL ไม่สำเร็จ: ${err.message}`));

            // ไม่บันทึกแผน = ไม่มีอะไรให้ทำต่อ (ขั้นตอนอื่นยัง NOT_RUN)
            //   - ไม่ผ่านเงื่อนไข (รายได้ไม่พอ/แผนหมดอายุ/ซ้ำ ฯลฯ): ตอบ 200 + success:false เหมือนกรณี CBS
            //     ปฏิเสธทั้งหมด หน้าเว็บอ่าน steps/message จาก body ตรงๆ (ลองซ้ำก็ไม่ผ่าน)
            //   - error ของระบบ (>= 500): ตอบ 500 หน้าเว็บให้กดยอมรับซ้ำได้
            return res.status(saveResult.httpStatus >= 500 ? 500 : 200).json({
                success: false,
                message: saveResult.message,
                rejectedAccounts: [],
                steps,
            });
        }

        setStep(steps, 'savePlan', STEP_STATUS.SUCCESS);
        await systemLogService({
            step: 'SAVE_PLAN',
            controller: 'contractPdfController',
            payload: { cusTargetId, accountNos: selectedAccountNos },
            responseStatus: 200,
            response: { message: 'บันทึกแผนสำเร็จ (ยอมรับสัญญา)' }
        }).catch((err) => logger.error(`บันทึก audit SAVE_PLAN ไม่สำเร็จ: ${err.message}`));

        // บัญชีที่ลงทะเบียน CBS สำเร็จไปแล้วในรอบก่อน (กดยอมรับซ้ำหลังสร้างไฟล์สัญญาพัง) — ห้ามส่ง CBS ซ้ำ
        const alreadyRegisteredNos = (saveResult.results || [])
            .filter((r) => r && r.status === 'registered')
            .map((r) => r.accountNo);

        // ==========================================
        // STEP 2: ส่ง CBS (stepSendToCbs)
        // ==========================================
        // ข้อมูลยอดเงิน/งวด ดึงจาก DB หลังบันทึกแผนแล้ว (ไม่เชื่อค่าจาก frontend) และ inquiry CBS
        // เอาข้อมูลล่าสุดมาใส่สัญญา (ไม่ throw ถ้า inquiry ล้มเหลว — ตั้ง cbsInquiryFailed ที่บัญชีนั้น)
        const augmentedAccounts = await augmentAccountsWithDbData(selectedAccounts);
        await augmentAccountsWithCbsData(augmentedAccounts);

        // บัญชีที่ inquiry ไม่พบข้อมูลใน CBS — ตัดออกจากรอบนี้ทั้งหมด (ไม่ยิง Register/ไม่อยู่ใน PDF/อีเมล)
        // ใช้ mechanism partial-fail เดียวกับเดิม: บัญชีอื่นที่ inquiry ปกติไม่ถูกกระทบ
        const eligibleAccounts = [];
        const inquiryRejectedAccounts = [];
        for (const acc of augmentedAccounts) {
            if (acc.cbsInquiryFailed) {
                const msg = `เกิดข้อผิดพลาด ไม่พบข้อมูลบัญชี ${acc.accountNo} กรุณาติดต่อสาขา หรือ MyMo Call Center 1143`;
                logger.warn(`[CBS Inquiry] ตัดบัญชี ${acc.accountNo} ออกจากรอบนี้ (inquiry ไม่เจอข้อมูล) ก่อนยิง Register`);
                // cbs_status เป็น varchar(10) — ใช้ค่าสั้นๆ (NOT_FOUND) ไม่ใช่ข้อความยาว
                acc.cbsRegisterStatus = 'NOT_FOUND';
                // แนบ prefix บอกว่า error มาจากเส้นไหน (CBS Inquiry Account) เพื่อไล่ debug ย้อนหลัง
                acc.cbsRegisterDesc = `[CBS Inquiry Account] ${msg}`;
                acc.cbsRegisterTimestamp = null;
                inquiryRejectedAccounts.push(acc);
                await systemLogService({
                    step: 'SEND_TO_CBS_FAIL',
                    controller: 'contractPdfController',
                    payload: { cusTargetId, accountNo: acc.accountNo },
                    responseStatus: 200,
                    response: { message: msg }
                }).catch((err) => logger.error(`บันทึก audit SEND_TO_CBS_FAIL ไม่สำเร็จ: ${err.message}`));
            } else {
                eligibleAccounts.push(acc);
            }
        }
        const inquiryRejectedForResponse = inquiryRejectedAccounts.map((a) => ({
            accountNo: a.accountNo,
            message: `เกิดข้อผิดพลาด ไม่พบข้อมูลบัญชี ${a.accountNo} กรุณาติดต่อสาขา หรือ MyMo Call Center 1143`,
        }));

        if (eligibleAccounts.length === 0) {
            // ทุกบัญชี inquiry ไม่เจอ — ไม่มีบัญชีไหนส่ง CBS/สร้างสัญญาได้ (หน้าเว็บจะสั่งยกเลิกแผนให้)
            setStep(steps, 'sendToCbs', STEP_STATUS.FAILED, 'ไม่พบข้อมูลบัญชีจากระบบ CBS', {
                successCount: 0,
                failedCount: augmentedAccounts.length,
                totalCount: augmentedAccounts.length,
            });
            return res.status(200).json({
                success: false,
                message: 'ไม่สามารถ ลงทะเบียนเข้าร่วมมาตรการได้กรุณาลองใหม่อีกครั้ง',
                rejectedAccounts: inquiryRejectedForResponse,
                steps,
            });
        }

        const successAccounts = [];
        const cbsRejectedAccounts = [];     // บัญชีที่ eligible แต่ CBS ปฏิเสธ/ล้มเหลว (acc เต็ม พร้อมผลลัพธ์ CBS)
        const cbsRejectedForResponse = [];  // สำหรับตอบกลับ frontend: { accountNo, message }

        await Promise.all(eligibleAccounts.map(async (acc) => {
            // กดยอมรับซ้ำ: บัญชีนี้ CBS รับไปแล้วในรอบก่อน — ไม่ยิง Register ซ้ำ ใช้ต่อไปสร้างสัญญาเลย
            if (alreadyRegisteredNos.includes(acc.accountNo)) {
                acc.cbsRegisterStatus = 'SUCCESS';
                acc.cbsRegisterDesc = '[DRRS] CBS รับลงทะเบียนแล้วในรอบก่อนหน้า (กดยอมรับซ้ำ ไม่ส่ง CBS ซ้ำ)';
                acc.cbsRegisterTimestamp = null;
                successAccounts.push(acc);
                return;
            }

            try {
                const regResult = await registerDigitalLoanService({
                    accountNo: acc.accountNo,
                    isHaircut: !!acc.isHaircut,
                    paymentAmount: acc.paymentAmount,
                    installmentTerms: acc.installmentTerms,
                    // แผน Haircut: Plan1ExpireDate ใช้ expire_date จาก tbl_account_cus_target
                    // (acc.expireDateRaw, YYYYMMDD — ดู augmentAccountsWithDbData) ไม่ใช่ ScheduledNextDate จาก CBS แล้ว
                    expireDate: acc.expireDateRaw,
                });

                if (regResult.success) {
                    // แนบผลลัพธ์ดิบจาก CBS ไว้ที่ acc เพื่อให้ saveContractFileService บันทึกลง
                    // tbl_contract_file_account ได้ (reprint ย้อนหลัง) พร้อม prefix บอกแหล่งที่มา
                    acc.cbsRegisterStatus = regResult.data?.Status ?? null;
                    acc.cbsRegisterDesc = regResult.data?.Desc ? `[CBS Register Digitalloan] ${regResult.data.Desc}` : null;
                    acc.cbsRegisterTimestamp = regResult.data?.TimeStamp ?? null;
                    successAccounts.push(acc);
                    // ตั้ง stepSendToCbs = "1" เฉพาะบัญชีที่ CBS ยืนยัน SUCCESS จริงเท่านั้น
                    await createStepService.updateStepService(acc.accountNo, { stepSendToCbs: "1" }, 'stepSendToCbs');
                    await systemLogService({
                        step: 'SEND_TO_CBS_SUCCESS',
                        controller: 'contractPdfController',
                        payload: { cusTargetId, accountNo: acc.accountNo },
                        responseStatus: 200,
                        response: { message: 'ลงทะเบียนแผนกับ CBS สำเร็จ', cbsResponse: regResult.data }
                    }).catch((err) => logger.error(`บันทึก audit SEND_TO_CBS_SUCCESS ไม่สำเร็จ: ${err.message}`));
                    return;
                }

                // ครอบทั้งเคส HTTP error (regResult.error) และเคส CBS ตอบ 200 แต่ Status: "REJECT"
                logger.warn(`[CBS Register] ลงทะเบียนแผนไม่สำเร็จสำหรับ ${acc.accountNo}: ${regResult.message}`);
                acc.cbsRegisterStatus = regResult.data?.Status ?? 'REJECT';
                acc.cbsRegisterDesc = `[CBS Register Digitalloan] ${regResult.data?.Desc || regResult.message || 'ไม่มีคำอธิบาย'}`;
                acc.cbsRegisterTimestamp = regResult.data?.TimeStamp ?? null;
                cbsRejectedAccounts.push(acc);
                cbsRejectedForResponse.push({ accountNo: acc.accountNo, message: regResult.message });
                await systemLogService({
                    step: 'SEND_TO_CBS_FAIL',
                    controller: 'contractPdfController',
                    payload: { cusTargetId, accountNo: acc.accountNo },
                    responseStatus: regResult.status || 200,
                    response: { message: regResult.message, error: regResult.error, cbsResponse: regResult.data }
                }).catch((err) => logger.error(`บันทึก audit SEND_TO_CBS_FAIL ไม่สำเร็จ: ${err.message}`));
            } catch (error) {
                logger.warn(`[CBS Register] เกิดข้อผิดพลาดขณะลงทะเบียนแผนสำหรับ ${acc.accountNo}: ${error.message}`);
                acc.cbsRegisterStatus = 'ERROR';
                acc.cbsRegisterDesc = '[CBS Register Digitalloan] เกิดข้อผิดพลาดในระบบขณะติดต่อ CBS';
                acc.cbsRegisterTimestamp = null;
                cbsRejectedAccounts.push(acc);
                cbsRejectedForResponse.push({ accountNo: acc.accountNo, message: 'เกิดข้อผิดพลาดในระบบขณะติดต่อ CBS' });
            }
        }));

        // เรียงตามลำดับที่ลูกค้าเลือก (Promise.all เสร็จไม่พร้อมกัน ลำดับ push จึงไม่แน่นอน) ให้ลำดับบัญชีใน PDF คงที่
        const byOriginalOrder = (a, b) => selectedAccountNos.indexOf(a.accountNo) - selectedAccountNos.indexOf(b.accountNo);
        successAccounts.sort(byOriginalOrder);

        const rejectedAccounts = [...inquiryRejectedForResponse, ...cbsRejectedForResponse];

        // จำนวนบัญชีที่สำเร็จ/ไม่สำเร็จ นับจากทั้งหมดที่ลูกค้าเลือก (รวมบัญชีที่ถูกตัดตั้งแต่ inquiry)
        // — หน้าเว็บโชว์ตัวเลขนี้ในการ์ดสถานะ "ลงทะเบียนปรับปรุงโครงสร้างหนี้"
        const cbsCounts = {
            successCount: successAccounts.length,
            failedCount: augmentedAccounts.length - successAccounts.length,
            totalCount: augmentedAccounts.length,
        };
        // PARTIAL = สำเร็จบางบัญชีจากทั้งหมดที่ลูกค้าเลือก
        if (successAccounts.length === 0) {
            setStep(steps, 'sendToCbs', STEP_STATUS.FAILED, 'CBS ไม่รับลงทะเบียน', cbsCounts);
        } else if (rejectedAccounts.length > 0) {
            setStep(steps, 'sendToCbs', STEP_STATUS.PARTIAL, `สำเร็จ ${cbsCounts.successCount} จาก ${cbsCounts.totalCount} บัญชี`, cbsCounts);
        } else {
            setStep(steps, 'sendToCbs', STEP_STATUS.SUCCESS, '', cbsCounts);
        }

        await systemLogService({
            step: 'SEND_TO_CBS',
            controller: 'contractPdfController',
            payload: { cusTargetId, selectedAccounts: selectedAccountNos },
            responseStatus: 200,
            response: {
                message: 'ยอมรับสัญญา ลงทะเบียนกับ CBS',
                successAccounts: successAccounts.map(a => a.accountNo),
                rejectedAccounts: rejectedAccounts.map(a => a.accountNo),
                steps
            }
        }).catch((err) => logger.error(`บันทึก audit SEND_TO_CBS ไม่สำเร็จ: ${err.message}`));

        // ทุกบัญชีถูก CBS ปฏิเสธ — ไม่มีบัญชีไหนพอสร้างสัญญาได้ ไม่สร้าง PDF/ไม่ส่งเมล หน้าเว็บจะสั่งยกเลิกแผนให้
        if (successAccounts.length === 0) {
            return res.status(200).json({
                success: false,
                message: 'ไม่สามารถ ลงทะเบียนเข้าร่วมมาตรการได้กรุณาลองใหม่อีกครั้ง',
                rejectedAccounts,
                steps,
            });
        }

        // ==========================================
        // STEP 3: สร้างไฟล์สัญญา PDF — เฉพาะบัญชีที่ CBS รับจริง (successAccounts)
        // ==========================================
        let previewBuffer;
        let downloadBuffer;
        try {
            // service คืน 2 เวอร์ชันจากเอกสารชุดเดียว:
            //   preview  = ไม่ใส่รหัส สำหรับโชว์บนจอ (react-pdf ไม่เด้งถามรหัส)
            //   download = ใส่รหัส (วันเกิดลูกค้า) สำหรับดาวน์โหลด/เก็บ/ส่งเมล
            const pdfResult = await contractPdfService.generateContractPdf(augmentedCustomerInfo, successAccounts);
            previewBuffer = pdfResult.preview;
            downloadBuffer = pdfResult.download;
        } catch (pdfError) {
            logger.error(`สร้างไฟล์สัญญา PDF ไม่สำเร็จ: ${pdfError.message}`);
            setStep(steps, 'generatePdf', STEP_STATUS.FAILED, 'ไม่สามารถสร้างไฟล์สัญญาได้');
            await systemLogService({
                step: 'GEN_CONTRACT_FAIL',
                controller: 'contractPdfController',
                payload: { cusTargetId, accountNos: successAccounts.map((a) => a.accountNo) },
                responseStatus: 500,
                response: { message: 'สร้างไฟล์สัญญา PDF ไม่สำเร็จ (CBS ลงทะเบียนสำเร็จแล้ว)', error: pdfError.message }
            }).catch((err) => logger.error(`บันทึก audit GEN_CONTRACT_FAIL ไม่สำเร็จ: ${err.message}`));
            // CBS รับลงทะเบียนไปแล้ว (stepSendToCbs = 1) — กดยอมรับซ้ำได้ ระบบจะไม่ส่ง CBS ซ้ำ
            return res.status(500).json({
                success: false,
                message: 'ลงทะเบียนกับ CBS สำเร็จแล้ว แต่สร้างไฟล์สัญญาไม่สำเร็จ กรุณากดยอมรับอีกครั้งเพื่อรับไฟล์สัญญา หรือติดต่อสาขา หรือ MyMo Call Center 1143',
                steps,
            });
        }
        setStep(steps, 'generatePdf', STEP_STATUS.SUCCESS);

        const currentTimestamp = format(new Date(), 'yyyyMMdd_HHmmss');
        const filePrefix = augmentedCustomerInfo.cifNo;
        const filename = `${filePrefix}_${currentTimestamp}.pdf`;

        // ==========================================
        // STEP 4: ส่งอีเมล (stepSendMail) — ไม่ว่าผลเป็นอย่างไรก็ไปต่อ (ลูกค้าได้ไฟล์ทางหน้าเว็บ)
        //   - ไม่มีอีเมลลูกค้า : SKIPPED, step_send_mail = "3"
        //   - ส่งไม่สำเร็จ     : FAILED,  step_send_mail = "2" (หน้าเว็บแจ้งให้ลูกค้าดาวน์โหลดเอกสาร/ติดต่อสาขา)
        //   - ส่งสำเร็จ        : SUCCESS, step_send_mail = "1"
        // ค่า step_send_mail: "" / "0" = ยังไม่ถึงขั้นนี้, "1" = สำเร็จ, "2" = ส่งไม่สำเร็จ, "3" = ไม่มีอีเมล
        // ==========================================
        const successAccountNos = successAccounts.map((a) => a.accountNo);

        const setSendMailFlag = async (value) => {
            try {
                await Promise.all(successAccountNos.map((accountNo) =>
                    createStepService.updateStepService(accountNo, { stepSendMail: value }, 'stepSendMail')
                ));
            } catch (stepError) {
                // flag ใน DB พลาดไม่ควรทำให้ flow หยุด — ผลจริงยังส่งกลับหน้าเว็บทาง steps
                logger.error(`อัปเดต stepSendMail = ${value} ไม่สำเร็จ: ${stepError.message}`);
            }
        };

        if (!emailAddress) {
            setStep(steps, 'sendEmail', STEP_STATUS.SKIPPED, 'ไม่ได้ระบุอีเมล');
            await setSendMailFlag("3");
            logger.warn(`[Email] ลูกค้า cusTargetId ${cusTargetId} ไม่มีอีเมล ข้ามการส่งอีเมล`);
            await systemLogService({
                step: 'SEND_MAIL_SKIPPED',
                controller: 'contractPdfController',
                payload: { cusTargetId, selectedAccounts: successAccountNos },
                responseStatus: 200,
                response: { message: 'ไม่มีอีเมลลูกค้า ข้ามการส่งอีเมลสัญญา' }
            }).catch((err) => logger.error(`บันทึก audit SEND_MAIL_SKIPPED ไม่สำเร็จ: ${err.message}`));
        } else {
            let resEmail;
            try {
                resEmail = await emailService.triggerSendContractEmail({
                    cid: augmentedCustomerInfo.citizenId || 'Unknown',
                    email: emailAddress,
                    pdfBuffer: downloadBuffer,
                    pdfFilename: filename,
                    customerName: `${augmentedCustomerInfo.firstName || ''} ${augmentedCustomerInfo.lastName || ''}`.trim(),
                    acceptTermCondDate: format(new Date(), 'yyyyMMdd'),
                });
            } catch (mailError) {
                logger.error(`Unhandled error in email trigger: ${mailError.message}`);
                resEmail = { isSuccess: false, message: mailError.message };
            }

            if (resEmail.isSuccess) {
                setStep(steps, 'sendEmail', STEP_STATUS.SUCCESS);
                await setSendMailFlag("1");
                await systemLogService({
                    step: 'SEND_MAIL',
                    controller: 'contractPdfController',
                    payload: { cusTargetId, selectedAccounts: successAccountNos },
                    responseStatus: 200,
                    response: { message: 'ส่งอีเมลสำเร็จ อัปเดต stepSendMail' }
                }).catch((err) => logger.error(`บันทึก audit SEND_MAIL ไม่สำเร็จ: ${err.message}`));
            } else if (resEmail.skipped) {
                setStep(steps, 'sendEmail', STEP_STATUS.SKIPPED, 'ข้ามการส่งอีเมล');
            } else {
                // ส่งเมลไม่สำเร็จ (มีอีเมลแต่ส่งไม่ออก) — ไม่หยุด flow เก็บสถานะ FAILED ไว้ให้หน้าเว็บแจ้งลูกค้า
                // ให้ดาวน์โหลดเอกสาร/ติดต่อสาขา (admin ส่งสัญญาซ้ำให้ได้จากหน้า reprint)
                logger.error(`Failed to send email: ${resEmail.message}`);
                setStep(steps, 'sendEmail', STEP_STATUS.FAILED, 'ส่งอีเมลไม่สำเร็จ');
                await setSendMailFlag("2");
                await systemLogService({
                    step: 'SEND_MAIL_FAIL',
                    controller: 'contractPdfController',
                    payload: { cusTargetId, selectedAccounts: successAccountNos },
                    responseStatus: 500,
                    response: { message: 'ส่งอีเมลสัญญาไม่สำเร็จ', error: resEmail.message }
                }).catch((err) => logger.error(`บันทึก audit SEND_MAIL_FAIL ไม่สำเร็จ: ${err.message}`));
            }
        }

        // ==========================================
        // STEP 5: เก็บไฟล์สัญญา (base64 ตัวไม่มีรหัส = preview) ลง tbl_contract_file สำหรับ reprint ย้อนหลัง
        // ==========================================
        // เก็บ "ตัวไม่มีรหัส" (preview) เพื่อให้ admin เปิดดูได้โดยไม่ต้องรู้วันเกิดลูกค้า
        // รวมบัญชีที่ CBS ปฏิเสธ/หาไม่พบด้วย (ถ้ามี) — สัญญาฉบับนี้มีอยู่จริงแล้ว (สร้าง PDF ได้จาก successAccounts)
        // จึงบันทึกบัญชีที่ไม่สำเร็จไว้ที่ tbl_contract_file_account คู่กันด้วย เพื่อให้ reprint/ตรวจสอบ
        // ย้อนหลังเห็นครบทุกบัญชีที่ยื่นมาในรอบนี้ (ไฟล์ PDF มีเฉพาะบัญชีที่ cbs_status = SUCCESS)
        const contractAccountsForDb = [...successAccounts, ...cbsRejectedAccounts, ...inquiryRejectedAccounts];
        const saveFileResult = await saveContractFileService({
            cusTargetId,
            fileName: filename,
            base64Content: previewBuffer.toString('base64'),
            accounts: contractAccountsForDb
            // service ไม่ throw โดยเจตนา แต่กัน error หลุดไว้อีกชั้น — flow หลักต้องเดินต่อเสมอ
            // (ลูกค้าต้องได้ไฟล์สัญญาแม้บันทึกสำเนาไม่สำเร็จ)
        }).catch((err) => ({ success: false, message: err.message }));

        if (!saveFileResult.success) {
            // เคสนี้อันตรายเงียบๆ: ลงทะเบียน CBS/ส่งเมลไปแล้ว แต่ไม่มีแถวใน tbl_contract_file →
            // หน้า reprint ของ admin จะค้นหาสัญญาฉบับนี้ไม่เจอ จึงบันทึก audit ลง tbl_system_log ด้วย
            logger.error(`บันทึกไฟล์สัญญาลง tbl_contract_file ไม่สำเร็จ (${filename}): ${saveFileResult.message}`);
            await systemLogService({
                step: 'SAVE_CONTRACT_FILE_FAIL',
                controller: 'contractPdfController',
                payload: { cusTargetId, fileName: filename, accountNos: contractAccountsForDb.map(a => a.accountNo) },
                responseStatus: 'FAILED',
                response: {
                    message: 'บันทึกไฟล์สัญญาลง tbl_contract_file ไม่สำเร็จ — หน้า reprint ของ admin จะค้นหาสัญญาฉบับนี้ไม่เจอ',
                    error: saveFileResult.message
                }
            }).catch((err) => logger.error(`บันทึก audit SAVE_CONTRACT_FILE_FAIL ไม่สำเร็จ: ${err.message}`));
        }

        // ==========================================
        // STEP 6: ส่งไฟล์ให้หน้าเว็บเป็น base64 (2 เวอร์ชันจากเอกสารชุดเดียว เนื้อหาตรงกัน 100%)
        //   base64Preview  = โชว์บนจอ (ไม่มีรหัส)
        //   base64Download = ดาวน์โหลด (มีรหัสวันเกิด เก็บเป็นหลักฐาน)
        // rejectedAccounts (ถ้ามี) ให้หน้าเว็บแจ้งเตือนว่าบัญชีไหนไม่สำเร็จ (hasPartialFailure = true)
        // ==========================================
        return res.json({
            success: true,
            base64: downloadBuffer.toString('base64'),     // เผื่อ client เก่า (ถ้ามี) — เป็นตัว download
            base64Preview: previewBuffer.toString('base64'),
            base64Download: downloadBuffer.toString('base64'),
            fileName: filename,
            hasPartialFailure: rejectedAccounts.length > 0,
            rejectedAccounts,
            successAccountNos,
            steps,
        });
    } catch (error) {
        logger.error(`Error generating contract PDF: ${error.message}`);

        // ถ้าส่ง response ออกไปแล้ว จะส่ง header ซ้ำไม่ได้
        if (res.headersSent) {
            return;
        }

        // ขั้นแรกที่ยังเป็น NOT_RUN คือขั้นที่กำลังทำอยู่ตอนเกิด error — ทำเครื่องหมายว่า FAILED
        const runningStep = Object.keys(steps).find((name) => steps[name].status === STEP_STATUS.NOT_RUN);
        if (runningStep) {
            setStep(steps, runningStep, STEP_STATUS.FAILED, 'เกิดข้อผิดพลาดในระบบ');
        }

        // ไม่ส่ง error.message กลับไปให้ client (อาจมี path ไฟล์/ข้อมูลระบบหลุดออกไป)
        // รายละเอียดอยู่ใน logger.error ด้านบนแล้ว — แนบ steps ให้หน้าเว็บรู้ว่าขั้นไหนทำไปแล้วบ้าง
        res.status(500).json({
            success: false,
            message: 'ไม่สามารถสร้างเอกสารสัญญาได้ กรุณาลองใหม่อีกครั้ง',
            steps,
        });
    }
};

module.exports = {
    generateContractController
};
