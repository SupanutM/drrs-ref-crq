/**
 * สร้างสัญญาย้อนหลัง ให้ลูกค้าที่ "ลงทะเบียน CBS สำเร็จแล้ว แต่สร้าง PDF ไม่สำเร็จ"
 * (เช่น ตอนนั้นไม่มี PDF_OWNER_KEY) — ลูกค้าจึงไม่ได้ไฟล์ทั้งดาวน์โหลดและเมล และไม่มีแถวใน tbl_contract_file
 *
 * ไม่ยิง CBS ใหม่เลย (ทั้ง Inquiry และ Register) — ใช้ข้อมูลที่บันทึกไว้แล้วตอนกดยอมรับสัญญา:
 *   - tbl_system_log step SEND_TO_CBS           -> วันที่ยอมรับสัญญา + cusTargetId + บัญชีที่ CBS รับ
 *   - tbl_system_log step CBS_INQUIRY_ACCOUNT   -> ตัวเลขจาก CBS ณ ตอนนั้น (SUMALL / NEXTPLN1)
 *   - tbl_system_log step SEND_TO_CBS_SUCCESS   -> ผลลงทะเบียนจาก CBS (Status/Desc/TimeStamp)
 *   - tbl_account_hair_cut / tbl_account_installment / tbl_account_cus_target / tbl_cus_target
 *
 * วิธีใช้ (รันในโฟลเดอร์ drrs-api/):
 *   node scripts/regenerateContract.js <accountNo>                 ทดลอง (dry run) ไม่เขียน DB ไม่ส่งเมล
 *   node scripts/regenerateContract.js <accountNo> --save          บันทึกลง tbl_contract_file (admin reprint ได้)
 *   node scripts/regenerateContract.js <accountNo> --save --email  บันทึก + ส่งเมลสัญญาให้ลูกค้า
 *   เพิ่ม --force ถ้ามีสัญญาของรอบนี้อยู่แล้ว แต่ต้องการสร้างซ้ำจริงๆ
 *
 * ไม่ log ข้อมูลส่วนบุคคล (ชื่อ/เลขบัตร/อีเมล/วันเกิด) — log แค่ cusTargetId, เลขบัญชี, ชื่อไฟล์
 */
const path = require('path');

// ต้องโหลด .env ก่อน require config/env (env.js เช็คตัวแปรตอน require)
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { format } = require('date-fns');
const { In } = require('typeorm');
const { AppDataSource } = require('../src/config/database');
const tblSystemLog = require('../src/entities/tblSystemLog');
const tblContractFile = require('../src/entities/tblContractFile');
const tblContractFileAccount = require('../src/entities/tblContractFileAccount');
const tblMtMasterPlan = require('../src/entities/tblMtMasterPlan');
const CbsLoanProcessSumAllDataModel = require('../src/model/CbsLoanProcessSumAllDataModel');
const CbsLoanProcessNextPln1DataModel = require('../src/model/CbsLoanProcessNextPln1DataModel');
const contractPdfService = require('../src/services/condition/contractPdfKitService');
const { saveContractFileService } = require('../src/services/condition/saveContractFileService');
const { systemLogService } = require('../src/services/util/systemLog/systemLogService');
const createStepService = require('../src/services/util/systemLog/createStepService');
const emailService = require('../src/services/util/emailService');
const { augmentAccountsWithDbData, augmentCustomerInfoWithDbData } = require('../src/utils/contractHelper');
const { formatThaiFullDate } = require('../src/utils/calculateInstallmentSchedule');
const baseLogger = require('../src/utils/logger');

const logger = baseLogger.child({ context: 'regenerateContract' });

// log CBS Inquiry ของรอบยอมรับสัญญา ถูกบันทึกก่อน SEND_TO_CBS ไม่กี่วินาที — เผื่อเวลาไว้ 15 นาที
const INQUIRY_WINDOW_MS = 15 * 60 * 1000;
// จำนวน log ล่าสุดที่ดึงมากรองต่อ 1 คำค้น (log ของบัญชีเดียวไม่ควรเยอะกว่านี้)
const LOG_SCAN_LIMIT = 50;
const CREATED_BY = 'REGEN';

const usage = () => {
    logger.info('วิธีใช้: node scripts/regenerateContract.js <accountNo> [--save] [--email] [--force]');
};

const parseArgs = (argv) => {
    const args = argv.slice(2);
    const accountNo = args.find((a) => !a.startsWith('--'));
    return {
        accountNo,
        save: args.includes('--save'),
        email: args.includes('--email'),
        force: args.includes('--force'),
    };
};

const parseJson = (text) => {
    try {
        return JSON.parse(text);
    } catch (e) {
        return null;
    }
};

/** ดึง log ของ step นี้ที่ field (payload/response) มีข้อความ needle เรียงจากล่าสุด */
const findLogs = async (step, field, needle) => {
    return AppDataSource.getRepository(tblSystemLog)
        .createQueryBuilder('l')
        .where('l.step = :step', { step })
        .andWhere(`l.${field} LIKE :needle`, { needle: `%${needle}%` })
        .orderBy('l.createdDate', 'DESC')
        .take(LOG_SCAN_LIMIT)
        .getMany();
};

/** หา log รอบยอมรับสัญญาล่าสุดที่ CBS รับบัญชีนี้ */
const findAcceptRound = async (accountNo) => {
    const logs = await findLogs('SEND_TO_CBS', 'response', `"${accountNo}"`);
    for (const log of logs) {
        const response = parseJson(log.response);
        const payload = parseJson(log.payload);
        if (response?.successAccounts?.includes(accountNo) && payload?.cusTargetId) {
            return {
                acceptDate: new Date(log.createdDate),
                cusTargetId: Number(payload.cusTargetId),
                successAccounts: response.successAccounts,
            };
        }
    }
    return null;
};

/** หา log ล่าสุด "ก่อนหรือเท่ากับ" acceptDate และไม่เก่ากว่า windowMs */
const pickLogNear = (logs, acceptDate, windowMs) => logs.find((log) => {
    const t = new Date(log.createdDate).getTime();
    return t <= acceptDate.getTime() + 1000 && t >= acceptDate.getTime() - windowMs;
});

/** ผล CBS Inquiry (SUMALL / NEXTPLN1) ที่บันทึกไว้ตอนยอมรับสัญญา */
const findInquiry = async (accountNo, subMethod, acceptDate) => {
    const logs = await findLogs('CBS_INQUIRY_ACCOUNT', 'payload', `"accountNo":"${accountNo}"`);
    const matched = logs.filter((log) => parseJson(log.payload)?.subMethod === subMethod);
    const log = pickLogNear(matched, acceptDate, INQUIRY_WINDOW_MS);
    if (!log) return null;

    const payload = parseJson(log.payload) || {};
    const cbsResponse = parseJson(log.response)?.cbsResponse || {};
    if (String(cbsResponse.Status || '').toUpperCase() !== 'SUCCESS') {
        return { planNo: payload.planNo, data: null };
    }
    const data = subMethod === 'NEXTPLN1'
        ? new CbsLoanProcessNextPln1DataModel(cbsResponse.DataOutput).toJSON()
        : new CbsLoanProcessSumAllDataModel(cbsResponse.DataOutput).toJSON();
    return { planNo: payload.planNo, data };
};

/** ผลลงทะเบียน CBS Register Digitalloan ของบัญชีนี้ในรอบยอมรับสัญญา */
const findRegisterResult = async (accountNo, acceptDate) => {
    const logs = await findLogs('SEND_TO_CBS_SUCCESS', 'payload', `"accountNo":"${accountNo}"`);
    const log = pickLogNear(logs, acceptDate, INQUIRY_WINDOW_MS);
    return log ? (parseJson(log.response)?.cbsResponse || {}) : {};
};

const hasValue = (v) => v !== undefined && v !== null && v !== '';

/** ประกอบข้อมูลบัญชีให้หน้าตาเหมือนที่ controller ใช้สร้าง PDF ตอนยอมรับสัญญาจริง */
const buildAccount = async (accountNo, acceptDate) => {
    const sumAll = await findInquiry(accountNo, 'SUMALL', acceptDate);
    if (!sumAll) {
        throw new Error(`บัญชี ${accountNo}: ไม่พบ log CBS_INQUIRY_ACCOUNT (SUMALL) ของรอบยอมรับสัญญา`);
    }
    if (!sumAll.planNo) {
        throw new Error(`บัญชี ${accountNo}: log CBS Inquiry ไม่มี planNo`);
    }

    const plan = await AppDataSource.getRepository(tblMtMasterPlan).findOne({ where: { code: String(sumAll.planNo) } });
    const isHaircut = plan?.loanType === 'HC';

    const acc = {
        accountNo,
        planNo: String(sumAll.planNo),
        isHaircut,
        loanType: plan?.descEn || (isHaircut ? 'HC' : 'LT'),
        installments: [],
    };

    // ยอดเงิน/จำนวนงวด/วันหมดอายุ (แผน Haircut) จาก DB — ฟังก์ชันเดียวกับ controller
    await augmentAccountsWithDbData([acc]);

    // วันทำสัญญา = วันที่ลูกค้ากดยอมรับจริง (ไม่ใช่วันที่รัน script)
    acc.contractDate = formatThaiFullDate(acceptDate);

    const missing = [];
    const cbs = sumAll.data || {};
    if (hasValue(cbs.CreditLimit)) acc.loanAmount = cbs.CreditLimit; else missing.push('CreditLimit');
    if (hasValue(cbs.TotalAmount)) acc.outstandingBalance = cbs.TotalAmount; else missing.push('TotalAmount');
    if (hasValue(cbs.Balance)) acc.principal = cbs.Balance; else missing.push('Balance');
    if (hasValue(cbs.AccrueInterest)) acc.interest = cbs.AccrueInterest; else missing.push('AccrueInterest');

    if (!isHaircut) {
        const nextPln1 = await findInquiry(accountNo, 'NEXTPLN1', acceptDate);
        const next = nextPln1?.data || {};
        if (hasValue(next.ScheduledNextDate)) acc.scheduledNextDate = next.ScheduledNextDate; else missing.push('ScheduledNextDate');
        if (hasValue(next.NewMdt)) acc.endDateRaw = next.NewMdt; else missing.push('NewMdt');
    }

    const reg = await findRegisterResult(accountNo, acceptDate);
    acc.cbsRegisterStatus = reg.Status ?? 'SUCCESS';
    acc.cbsRegisterDesc = reg.Desc ? `[CBS Register Digitalloan] ${reg.Desc}` : null;
    acc.cbsRegisterTimestamp = reg.TimeStamp ?? null;

    return { acc, missing };
};

/** มีสัญญาของรอบนี้ (สร้างหลังวันยอมรับ) ที่รวมบัญชีนี้อยู่แล้วหรือยัง */
const findExistingContract = async (cusTargetId, accountNo, acceptDate) => {
    const files = await AppDataSource.getRepository(tblContractFile).find({
        where: { cusTargetId },
        order: { createdDate: 'DESC' },
    });
    const sameRound = files.filter((f) => new Date(f.createdDate).getTime() >= acceptDate.getTime() - 1000);
    if (sameRound.length === 0) return null;

    const rows = await AppDataSource.getRepository(tblContractFileAccount).find({
        where: { contractFileId: In(sameRound.map((f) => f.id)), accountNo },
    });
    return rows.length > 0 ? sameRound.find((f) => f.id === rows[0].contractFileId) : null;
};

const sendEmail = async ({ customerInfo, downloadBuffer, fileName, acceptDate, accounts }) => {
    if (!customerInfo.email) {
        logger.warn('ลูกค้าไม่มีอีเมลในระบบ — ข้ามการส่งเมล');
        return false;
    }
    const resEmail = await emailService.triggerSendContractEmail({
        cid: customerInfo.citizenId || 'Unknown',
        email: customerInfo.email,
        pdfBuffer: downloadBuffer,
        pdfFilename: fileName,
        customerName: `${customerInfo.firstName || ''} ${customerInfo.lastName || ''}`.trim(),
        acceptTermCondDate: format(acceptDate, 'yyyyMMdd'),
        loanTypeCode: accounts[0]?.planNo || '1',
    });

    const accountNos = accounts.map((a) => a.accountNo);
    if (!resEmail.isSuccess) {
        logger.error(`ส่งเมลสัญญาไม่สำเร็จ: ${resEmail.message}`);
        await systemLogService({
            step: 'SEND_MAIL_FAIL',
            controller: 'regenerateContract',
            payload: { cusTargetId: customerInfo.cusTargetId, selectedAccounts: accountNos },
            responseStatus: 500,
            response: { message: 'ส่งอีเมลสัญญาย้อนหลังไม่สำเร็จ', error: resEmail.message },
            createdBy: CREATED_BY,
        });
        return false;
    }

    for (const accountNo of accountNos) {
        await createStepService.updateStepService(accountNo, { stepSendMail: '1' }, 'regenerateContract');
    }
    await systemLogService({
        step: 'SEND_MAIL',
        controller: 'regenerateContract',
        payload: { cusTargetId: customerInfo.cusTargetId, selectedAccounts: accountNos },
        responseStatus: 200,
        response: { message: 'ส่งอีเมลสัญญาย้อนหลังสำเร็จ อัปเดต stepSendMail' },
        createdBy: CREATED_BY,
    });
    return true;
};

const run = async () => {
    const opts = parseArgs(process.argv);

    // รับเฉพาะตัวเลข — ค่านี้ถูกใช้ค้นใน log (LIKE) จึงต้องตรวจก่อนเสมอ
    if (!opts.accountNo || !/^\d{6,20}$/.test(opts.accountNo)) {
        logger.error('กรุณาระบุเลขบัญชีเป็นตัวเลข 6-20 หลัก');
        usage();
        return 1;
    }

    await AppDataSource.initialize();

    const round = await findAcceptRound(opts.accountNo);
    if (!round) {
        logger.error(`ไม่พบ log SEND_TO_CBS ที่ CBS รับบัญชี ${opts.accountNo} — บัญชีนี้อาจยังไม่เคยลงทะเบียน CBS สำเร็จ`);
        return 1;
    }
    logger.info(`พบรอบยอมรับสัญญา: cusTargetId=${round.cusTargetId} วันที่=${round.acceptDate.toISOString()} บัญชีที่ CBS รับ=${round.successAccounts.join(', ')}`);

    const existing = await findExistingContract(round.cusTargetId, opts.accountNo, round.acceptDate);
    if (existing && !opts.force) {
        logger.error(`มีสัญญาของรอบนี้อยู่แล้ว (contractFileId=${existing.id}, ${existing.fileName}) — ใช้หน้า reprint ได้เลย หรือเพิ่ม --force ถ้าต้องการสร้างซ้ำจริง`);
        return 1;
    }

    const accounts = [];
    for (const accountNo of round.successAccounts) {
        const { acc, missing } = await buildAccount(accountNo, round.acceptDate);
        if (missing.length > 0) {
            logger.warn(`บัญชี ${accountNo}: ไม่มีค่าจาก CBS ใน log -> ${missing.join(', ')} (ช่องนี้ในสัญญาจะว่าง)`);
        }
        logger.info(`บัญชี ${accountNo}: แผน ${acc.planNo} (${acc.isHaircut ? 'ปิดบัญชี' : 'ผ่อนชำระ'})`);
        accounts.push(acc);
    }

    const customerInfo = await augmentCustomerInfoWithDbData(round.cusTargetId);
    if (!customerInfo.cusTargetId) {
        logger.error(`ไม่พบข้อมูลลูกค้า cusTargetId=${round.cusTargetId}`);
        return 1;
    }

    // throw ทันทีถ้า PDF_OWNER_KEY ยังไม่มี/ถอดรหัสไม่ได้ — เห็นปัญหาตั้งแต่รอบ dry run
    const { preview, download } = await contractPdfService.generateContractPdf(customerInfo, accounts);
    const fileName = `${customerInfo.cifNo}_${format(round.acceptDate, 'yyyyMMdd_HHmmss')}.pdf`;
    logger.info(`สร้าง PDF สำเร็จ: ${fileName} (preview ${preview.length} / download ${download.length} bytes)`);

    if (!opts.save && !opts.email) {
        logger.info('DRY RUN — ยังไม่บันทึก DB และไม่ส่งเมล | เพิ่ม --save เพื่อบันทึก, --email เพื่อส่งเมล');
        return 0;
    }

    if (opts.save) {
        const saveResult = await saveContractFileService({
            cusTargetId: round.cusTargetId,
            fileName,
            base64Content: preview.toString('base64'),
            accounts,
        }, CREATED_BY);
        if (!saveResult.success) {
            logger.error(`บันทึก tbl_contract_file ไม่สำเร็จ: ${saveResult.message}`);
            return 1;
        }
        await systemLogService({
            step: 'REGENERATE_CONTRACT',
            controller: 'regenerateContract',
            payload: { cusTargetId: round.cusTargetId, accountNos: accounts.map((a) => a.accountNo), acceptDate: round.acceptDate },
            responseStatus: 200,
            response: { message: 'สร้างสัญญาย้อนหลังสำเร็จ', contractFileId: saveResult.data?.id, fileName },
            createdBy: CREATED_BY,
        });
        logger.info(`บันทึก tbl_contract_file สำเร็จ (contractFileId=${saveResult.data?.id}) — admin reprint ได้แล้ว`);
    }

    if (opts.email) {
        const sent = await sendEmail({ customerInfo, downloadBuffer: download, fileName, acceptDate: round.acceptDate, accounts });
        if (sent) logger.info('ส่งเมลสัญญาให้ลูกค้าสำเร็จ');
        else return 1;
    }

    return 0;
};

run()
    .then((code) => { process.exitCode = code; })
    .catch((error) => {
        logger.error(`สร้างสัญญาย้อนหลังไม่สำเร็จ: ${error.message}`);
        process.exitCode = 1;
    })
    .finally(async () => {
        if (AppDataSource.isInitialized) await AppDataSource.destroy();
        // ให้ winston เขียน log ลงไฟล์ให้ทันก่อนปิด process
        setTimeout(() => process.exit(process.exitCode || 0), 500);
    });
