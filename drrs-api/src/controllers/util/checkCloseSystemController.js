const { checkCloseSystemService } = require('../../services/util/checkCloseSystem');
const baseLogger = require('../../utils/logger');
const logger = baseLogger.child({ context: 'checkCloseSystemController' });

const checkCloseSystemController = async (req, res) => {
    try {
        const { channel } = req.body;

        // ดักเคสหน้าบ้านลืมส่ง planNo
        if (!channel) {
            return res.status(400).json({ 
                status: false, 
                message: "Bad Request: กรุณาระบุ channel code" 
            });
        }

        const result = await checkCloseSystemService(channel);

        // คืนค่ากลับไปให้หน้าบ้าน (HTTP 200 OK)
        return res.status(200).json(result);

    } catch (error) {
        // กรณีระบบมีปัญหา (HTTP 500) — log รายละเอียดฝั่ง server ไม่ส่ง error.message ให้ client
        logger.error(`[checkCloseSystem] เช็คสถานะระบบไม่สำเร็จ: ${error.message}`);
        return res.status(500).json({
            status: false,
            message: "เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่อีกครั้ง"
        });
    }
};

module.exports = { checkCloseSystemController };