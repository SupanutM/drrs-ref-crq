const axios = require('axios');
const crypto = require('crypto');
const logger = require('../../utils/logger');
const { AppDataSource } = require('../../config/database');
const tblCusTarget = require('../../entities/tblCusTarget');
const { getCustHttpsAgent } = require('../../utils/custHttpsAgent');

const lookupCustomer = async (req, res) => {
    try {
        // cusTargetId มาจาก session token (req.auth) ไม่เชื่อค่าจาก body (กัน IDOR)
        const cusTargetId = req.auth?.cusTargetId;

        if (!cusTargetId) {
            return res.status(401).json({ success: false, message: "unauthorized" });
        }

        const cusTargetRepo = AppDataSource.getRepository(tblCusTarget);
        const cusTarget = await cusTargetRepo.findOne({ where: { id: cusTargetId } });

        if (!cusTarget) {
            return res.status(404).json({ success: false, message: "Customer target not found in database" });
        }

        const citizen_id = cusTarget.citizenId;
        const customer_number = cusTarget.cifNo || "";

        // URL ดึงจาก Environment Variable หรือใช้ Hardcode ชั่วคราว (อ้างอิงจากที่ user ให้มา)
        const CUST_API_BASE_URL = process.env.CUST_API_BASE_URL;
        const url = `${CUST_API_BASE_URL}/customer-management/v1/customers/lookup`;

        const headers = {
            "x-job-id": crypto.randomUUID(),
            "x-channel": "IB",
            "x-request-id": crypto.randomUUID(),
            "Content-Type": "application/json",
            "branch_code": "1",
            "terminal_id": "1"
        };

        const payload = {
            "rq_body": {
                "lookup_key": {
                    "customer_number": customer_number || "",
                    "citizen_id": citizen_id || ""
                }
            }
        };

        const httpsAgent = getCustHttpsAgent();

        const response = await axios.post(url, payload, { headers, httpsAgent });

        // Return back to frontend
        return res.status(200).json({
            success: true,
            data: response.data
        });

    } catch (error) {
        logger.error(`[lookupCustomer] Error calling CUST API: ${error.message}`);
        if (error.response) {
            logger.error(`[lookupCustomer] CUST API error status: ${error.response.status}`);
            // ไม่ส่ง body ที่ CUST360 ตอบกลับมา (error.response.data) ให้ client — log แค่ status ไว้แล้ว
            return res.status(error.response.status).json({
                success: false,
                message: "ไม่สามารถดึงข้อมูลลูกค้าจากระบบได้"
            });
        }
        // ไม่ส่ง error.message กลับไปให้ client (อาจมีข้อมูลระบบหลุด) รายละเอียดอยู่ใน log แล้ว
        return res.status(500).json({
            success: false,
            message: "เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง"
        });
    }
};

const updateCustomerAddress = async (req, res) => {
    try {
        const { address } = req.body;
        // cusTargetId มาจาก session token (req.auth) ไม่เชื่อค่าจาก body (กัน IDOR)
        const cusTargetId = req.auth?.cusTargetId;

        if (!cusTargetId) {
            return res.status(401).json({ success: false, message: "unauthorized" });
        }
        if (!address) {
            return res.status(400).json({ success: false, message: "address is required" });
        }

        const cusTargetRepo = AppDataSource.getRepository(tblCusTarget);
        const cusTarget = await cusTargetRepo.findOne({ where: { id: cusTargetId } });

        if (!cusTarget) {
            return res.status(404).json({ success: false, message: "Customer target not found in database" });
        }

        cusTarget.address = address;
        await cusTargetRepo.save(cusTarget);

        return res.status(200).json({ success: true, message: "Address updated successfully" });

    } catch (error) {
        logger.error(`[updateCustomerAddress] Error: ${error.message}`);
        // ไม่ส่ง error.message กลับไปให้ client (อาจมีข้อมูลระบบหลุด) รายละเอียดอยู่ใน log แล้ว
        return res.status(500).json({
            success: false,
            message: "เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง"
        });
    }
};

module.exports = {
    lookupCustomer,
    updateCustomerAddress
};
