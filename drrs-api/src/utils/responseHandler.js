const sendSuccess = (res, message = 'ดำเนินการสำเร็จ', data = null, template = null, statusCode = 200) => {
    return res.status(statusCode).json({
        success: true,
        message: message,
        data: data,
        template: template
    });
};

// แนบรายละเอียด error เฉพาะ Dev และ UAT (ไว้ไล่ปัญหาตอนทดสอบ)
// ค่าอื่นทั้งหมด รวมถึงไม่ได้ตั้ง NODE_ENV = ไม่แนบ (กันหลุดบน Production)
// (เดิมเช็ค !== 'production' ทำให้ server ที่ไม่ได้ตั้ง/สะกด NODE_ENV ผิด ส่งรายละเอียดหลุดออกไป)
const SHOW_ERROR_DETAIL_ENVS = ['development', 'uat'];

const sendError = (res, message = 'เกิดข้อผิดพลาดในระบบ', statusCode = 500, errorDetails = null) => {
    const response = {
        success: false,
        message: message
    };

    const nodeEnv = String(process.env.NODE_ENV || '').trim().toLowerCase();
    if (errorDetails && SHOW_ERROR_DETAIL_ENVS.includes(nodeEnv)) {
        response.error = errorDetails.message || errorDetails;
    }

    return res.status(statusCode).json(response);
};

const sendPagination = (res, message = 'ดึงข้อมูลสำเร็จ', data = [], total = 0, page = 1, limit = 10) => {
    const totalPages = Math.ceil(total / limit);
    
    return res.status(200).json({
        success: true,
        message: message,
        data: data,
        pagination: {
            totalItems: total,
            totalPages: totalPages,
            currentPage: Number(page),
            itemCount: data.length,
            limit: Number(limit)
        }
    });
};

module.exports = {
    sendSuccess,
    sendError,
    sendPagination
};