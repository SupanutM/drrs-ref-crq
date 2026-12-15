import React from "react";

import Icon from "@mui/material/Icon";

import MKBox from "components/MKBox";
import MKTypography from "components/MKTypography";

import text from "notiNote.json";

/**
 * กล่องบอกรหัสผ่านเปิดไฟล์สัญญา (สีฟ้า แถบซ้าย + ไอคอนแม่กุญแจ) — อยู่ล่างสุดของ modal ผลลงทะเบียน
 * รหัส = วันเดือนปีเกิดของลูกค้า DDMMYYYY (ปี พ.ศ.) ตรงกับที่ backend ตั้งรหัสไฟล์ PDF
 * ไม่แสดงในกรณีไม่มีไฟล์ให้เปิด (ไม่สำเร็จทุกบัญชี)
 */
function NotiNote() {
    return (
        <MKBox
            display="flex"
            alignItems="flex-start"
            gap={1.25}
            px={1.75}
            py={1.5}
            textAlign="left"
            sx={({ palette, functions: { rgba } }) => ({
                borderRadius: "10px",
                borderLeft: `4px solid ${palette.info.main}`,
                backgroundColor: rgba(palette.info.main, 0.08),
            })}
        >
            <MKBox component="span" display="flex" flexShrink={0} mt={0.25} sx={({ palette }) => ({ color: palette.info.main })}>
                <Icon sx={{ fontSize: "20px !important" }}>lock</Icon>
            </MKBox>
            <MKBox flex={1} minWidth={0}>
                <MKTypography variant="button" color="dark" fontWeight="bold" display="block" mb={0.25}>
                    {text.title}
                </MKTypography>
                <MKTypography variant="caption" color="text" display="block" sx={{ lineHeight: 1.5 }}>
                    {text.formatPrefix} <b>{text.formatValue}</b> {text.formatSuffix}
                    <br />
                    {text.examplePrefix} <b>{text.exampleValue}</b>
                </MKTypography>
            </MKBox>
        </MKBox>
    );
}

export default NotiNote;
