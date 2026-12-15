import React from "react";
import PropTypes from "prop-types";

import MKBox from "components/MKBox";
import MKTypography from "components/MKTypography";

// สีของแต่ละกลุ่มตามรูปอ้างอิง
//   success = กล่องเขียวอ่อน แถวบัญชีเขียวกลาง ตัวหนังสือเขียวเข้ม
//   error   = กล่องเทา/เบจ แถวบัญชีชมพู ตัวหนังสือแดง
const TONES = {
    success: {
        boxBg: "#EAF8EA",
        boxBorder: "#D2EBD2",
        title: "#1B9E3E",
        rowBg: "#C5E1B0",
        rowText: "#2E7D32",
    },
    error: {
        boxBg: "#F4F3EE",
        boxBorder: "#E8E6DA",
        title: "#E5191E",
        rowBg: "#FFB3BC",
        rowText: "#E5191E",
    },
};

/**
 * กลุ่มบัญชีใน modal ผลลงทะเบียน: หัวข้อ "สำเร็จ N บัญชี" / "ไม่สำเร็จ N บัญชี" + แถวเลขบัญชี
 *   children = ข้อความเพิ่มใต้รายการ (เช่น "กรุณาติดต่อ GSB Contact Center ...")
 */
function AccountGroup({ tone, accountNos, children }) {
    const color = TONES[tone];
    const label = tone === "success" ? "สำเร็จ" : "ไม่สำเร็จ";

    return (
        <MKBox
            px={{ xs: 1.5, sm: 2 }}
            py={1.5}
            sx={{
                backgroundColor: color.boxBg,
                border: `1px solid ${color.boxBorder}`,
                borderRadius: "16px",
            }}
        >
            {/* หัวกลุ่ม: "สำเร็จ/ไม่สำเร็จ N บัญชี" (ไม่มีไอคอนหน้าข้อความ ตามที่ผู้ใช้ขอ) */}
            <MKTypography
                variant="h6"
                fontWeight="bold"
                sx={{ color: color.title, fontSize: { xs: "1rem", sm: "1.1rem" }, textAlign: "left" }}
            >
                {`${label} ${accountNos.length} บัญชี`}
            </MKTypography>

            {accountNos.map((accountNo) => (
                <MKBox
                    key={accountNo}
                    mt={1}
                    px={2}
                    py={1}
                    sx={{
                        backgroundColor: color.rowBg,
                        borderRadius: "10px",
                        textAlign: "left",
                    }}
                >
                    <MKTypography
                        variant="body2"
                        fontWeight="medium"
                        sx={{ color: color.rowText, fontSize: { xs: "0.95rem", sm: "1rem" }, letterSpacing: "0.02em" }}
                    >
                        {accountNo}
                    </MKTypography>
                </MKBox>
            ))}

            {children}
        </MKBox>
    );
}

AccountGroup.propTypes = {
    tone: PropTypes.oneOf(["success", "error"]).isRequired,
    accountNos: PropTypes.arrayOf(PropTypes.string).isRequired,
    children: PropTypes.node,
};

AccountGroup.defaultProps = {
    children: null,
};

export default AccountGroup;
