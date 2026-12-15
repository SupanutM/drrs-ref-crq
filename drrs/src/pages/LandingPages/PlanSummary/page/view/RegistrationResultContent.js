import React from "react";
import PropTypes from "prop-types";

import Icon from "@mui/material/Icon";

import MKBox from "components/MKBox";
import MKTypography from "components/MKTypography";
import MKButton from "components/MKButton";

import AccountGroup from "./AccountGroup";
import NotiNote from "./NotiNote";

// ข้อความติดต่อ (ตามรูปอ้างอิง: GSB Contact Center โทร 1115)
const CONTACT_TEXT = "กรุณาติดต่อ GSB Contact Center โทร 1115 หรือธนาคารออมสินสาขา";

const RED = "#E5191E";
const GREEN = "#1B9E3E";

/**
 * เนื้อหา modal ผลลงทะเบียน ตามรูปอ้างอิง 3 กรณี
 *   1) สำเร็จทุกบัญชี   : หัวข้อเขียว "การลงทะเบียนสำเร็จ" + สถานะดำเนินการ + กล่องสำเร็จ + ปุ่ม "ดาวน์โหลดสัญญา" + รหัสผ่าน
 *   2) ไม่สำเร็จทุกบัญชี : หัวข้อแดง "ลงทะเบียนไม่สำเร็จ" + กล่องไม่สำเร็จ + ข้อความติดต่อ + ปุ่ม "ปิด" (ไม่มีรหัสผ่าน เพราะไม่มีไฟล์)
 *   3) สำเร็จบางบัญชี   : หัวข้อแดง "บางบัญชีลงทะเบียนไม่สำเร็จ" + กล่องไม่สำเร็จ + กล่องสำเร็จ + ปุ่มดาวน์โหลด + รหัสผ่าน
 *
 * props.result = { successAccountNos: string[], failedAccounts: [{ accountNo }], emailFailed: boolean }
 *   - emailFailed = true เฉพาะตอนลูกค้ามีอีเมลแต่ส่งไม่สำเร็จ (ไม่มีอีเมลไม่ต้องเตือน)
 * ใช้ <div> ได้ เพราะ modal เป็น variant="confirm" (content ไม่ถูกครอบด้วย <p>)
 */
function RegistrationResultContent({ result, onDownload, onClose }) {
    if (!result) return null;

    const successNos = result.successAccountNos || [];
    const failedNos = (result.failedAccounts || []).map((f) => f.accountNo);
    const hasSuccess = successNos.length > 0;
    const hasFailed = failedNos.length > 0;
    // แจ้งเตือนอีเมลเฉพาะกรณีเดียว: "ลูกค้ามีอีเมล แต่ส่งไม่สำเร็จ" (result.emailFailed) — ตัวบาง ขนาดเล็ก ไม่มีไอคอน
    // กรณีอื่นไม่แสดงอะไร: ส่งสำเร็จ (ไม่ต้องแจ้ง) และไม่มีอีเมลในระบบ (ไม่ต้องแจ้ง)
    const EMAIL_FAILED_TEXT = "ไม่สามารถส่ง E-mail ได้ กรุณา Download เอกสาร หรือติดต่อสาขา หรือ GSB Contact Center 1115";

    const isAllFailed = !hasSuccess && hasFailed;
    const isPartial = hasSuccess && hasFailed;

    const title = isAllFailed
        ? "ลงทะเบียนไม่สำเร็จ"
        : isPartial
            ? "บางบัญชีลงทะเบียนไม่สำเร็จ"
            : "การลงทะเบียนสำเร็จ";
    const titleColor = isAllFailed || isPartial ? RED : GREEN;
    // ไอคอนใหญ่เหนือหัวข้อ (Material Icons): สำเร็จ = เครื่องหมายถูก, บางบัญชี = ตกใจ, ไม่สำเร็จ = กากบาท
    const titleIcon = isAllFailed ? "cancel" : isPartial ? "error_outline" : "check_circle";

    const failedGroup = hasFailed && (
        <AccountGroup tone="error" accountNos={failedNos}>
            <MKTypography
                variant="caption"
                display="block"
                fontWeight="medium"
                mt={1.25}
                sx={{ color: RED, textAlign: "center", lineHeight: 1.5, fontSize: { xs: "0.8rem", sm: "0.85rem" } }}
            >
                {/* ไอคอนโทรศัพท์หน้าข้อความติดต่อ */}
                <Icon sx={{ fontSize: "1rem !important", verticalAlign: "text-bottom", mr: 0.5 }}>phone_in_talk</Icon>
                {CONTACT_TEXT}
            </MKTypography>
        </AccountGroup>
    );

    const successGroup = hasSuccess && <AccountGroup tone="success" accountNos={successNos} />;

    return (
        <MKBox px={{ xs: 0.5, sm: 1 }} pt={1} pb={0.5}>
            {/* ไอคอนสถานะรวม เหนือหัวข้อ */}
            <MKBox display="flex" justifyContent="center" mb={1} sx={{ color: titleColor }}>
                <Icon sx={{ fontSize: { xs: "3.2rem !important", sm: "3.6rem !important" } }}>{titleIcon}</Icon>
            </MKBox>
            <MKTypography
                variant="h4"
                fontWeight="bold"
                textAlign="center"
                sx={{ color: titleColor, fontSize: { xs: "1.35rem", sm: "1.6rem" }, lineHeight: 1.3 }}
            >
                {title}
            </MKTypography>

            {/* ไม่สำเร็จทุกบัญชี: ไม่มีหัวข้อ "สถานะดำเนินการ" (ตามรูป) */}
            {!isAllFailed && (
                <MKTypography
                    variant="h6"
                    fontWeight="bold"
                    color="dark"
                    mt={2}
                    mb={1}
                    sx={{ textAlign: "left", fontSize: { xs: "1rem", sm: "1.1rem" } }}
                >
                    สถานะดำเนินการ
                </MKTypography>
            )}

            <MKBox mt={isAllFailed ? 2 : 0} display="flex" flexDirection="column" gap={1.5}>
                {/* ไม่สำเร็จขึ้นก่อนสำเร็จ (ตามรูปกรณีสำเร็จบางบัญชี) */}
                {failedGroup}
                {successGroup}
            </MKBox>

            {/* ส่วนดาวน์โหลด: มีเฉพาะกรณีที่มีสัญญา (สำเร็จทุกบัญชี/บางบัญชี) */}
            {hasSuccess && (
                <>
                    <MKTypography
                        variant="body2"
                        fontWeight="bold"
                        textAlign="center"
                        mt={2.5}
                        sx={{ color: RED, fontSize: { xs: "0.95rem", sm: "1.05rem" }, lineHeight: 1.5 }}
                    >
                        <Icon sx={{ fontSize: "1.2rem !important", verticalAlign: "text-bottom", mr: 0.5 }}>file_download</Icon>
                        กรุณาดาวน์โหลดสัญญาเก็บไว้เป็นหลักฐาน
                    </MKTypography>

                    {/* สำเร็จบางบัญชี: บอกว่าในสัญญามีเฉพาะบัญชีที่ลงทะเบียนสำเร็จ (สอดคล้องกับ PDF ที่ backend สร้างจาก successAccounts) */}
                    {isPartial && (
                        <MKTypography
                            variant="caption"
                            textAlign="center"
                            display="block"
                            mt={0.5}
                            sx={{ color: RED, lineHeight: 1.5, fontSize: { xs: "0.8rem", sm: "0.85rem" } }}
                        >
                            ในสัญญาจะมีเฉพาะบัญชีที่ลงทะเบียนสำเร็จเท่านั้น
                        </MKTypography>
                    )}

                    {/* แจ้งเตือนอีเมล: เฉพาะ "มีอีเมลแต่ส่งไม่สำเร็จ" — ตัวบาง (light) ขนาดเล็ก ไม่มีไอคอน */}
                    {result.emailFailed && (
                        <MKTypography
                            variant="caption"
                            fontWeight="light"
                            textAlign="center"
                            display="block"
                            mt={0.75}
                            sx={{ color: RED, lineHeight: 1.45, fontSize: { xs: "0.7rem", sm: "0.75rem" } }}
                        >
                            {EMAIL_FAILED_TEXT}
                        </MKTypography>
                    )}
                </>
            )}

            <MKButton variant="gradient" color="primary" size="large" fullWidth onClick={hasSuccess ? onDownload : onClose}
                sx={{
                    mt: 2,
                    py: { xs: 1.2, sm: 1.4 },
                    borderRadius: "12px",
                    fontSize: { xs: "1rem", sm: "1.1rem" },
                    fontWeight: "bold",
                }}
            >
                {hasSuccess ? "ดาวน์โหลดสัญญา" : "ปิด"}
            </MKButton>

            {hasSuccess && (
                <MKBox mt={2}>
                    <NotiNote />
                </MKBox>
            )}
        </MKBox>
    );
}

RegistrationResultContent.propTypes = {
    result: PropTypes.shape({
        successAccountNos: PropTypes.arrayOf(PropTypes.string),
        failedAccounts: PropTypes.arrayOf(PropTypes.shape({ accountNo: PropTypes.string })),
        emailFailed: PropTypes.bool,
    }),
    onDownload: PropTypes.func.isRequired,
    onClose: PropTypes.func.isRequired,
};

RegistrationResultContent.defaultProps = {
    result: null,
};

export default RegistrationResultContent;
