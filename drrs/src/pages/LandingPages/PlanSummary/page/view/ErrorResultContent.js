// ============================================================================
// [OLD v1] โค้ดเก่า — ถูก comment ทั้งไฟล์ เก็บไว้อ้างอิง/ย้อนกลับ (ยังไม่ลบ)
// แทนที่ด้วย RegistrationResultContent.js (modal ผลลงทะเบียนแบบใหม่ ตามรูปอ้างอิง 3 กรณี)
// ถ้าต้องการย้อนกลับ: เอา "// " หน้าทุกบรรทัดด้านล่างออก
// ============================================================================
// import React from "react";
// import PropTypes from "prop-types";
//
// import Icon from "@mui/material/Icon";
//
// import MKBox from "components/MKBox";
// import MKTypography from "components/MKTypography";
//
// import ContractStepStatus from "./ContractStepStatus";
// import NumberedErrorList from "./NumberedErrorList";
// import { AlertBox } from "./DownloadResultContent";
//
// /**
//  * เนื้อหา modal "ดำเนินการไม่สำเร็จ" — ส่วนหัว (ไอคอน + หัวข้อ + ข้อความหลัก)
//  * -> รายการบัญชีที่ไม่สำเร็จแบ่งเป็นข้อๆ (ถ้ามี) -> การ์ดสถานะลงทะเบียน/อีเมล
//  *   message = ข้อความหลักหนึ่งบรรทัดจากระบบ (กรณี error ทั่วไป)
//  *   items   = รายการบัญชีที่ถูกปฏิเสธ [{ accountNo, message }] (กรณี CBS ปฏิเสธทุกบัญชี)
//  */
// function ErrorResultContent({ message, items, steps }) {
//     const hasItems = items.length > 0;
//
//     return (
//         <MKBox pt={1}>
//             <MKBox display="flex" flexDirection="column" alignItems="center" textAlign="center">
//                 <MKBox display="flex" alignItems="center" justifyContent="center"
//                     sx={({ palette, functions: { rgba } }) => ({
//                         width: 72,
//                         height: 72,
//                         borderRadius: "50%",
//                         backgroundColor: rgba(palette.error.main, 0.12),
//                         color: palette.error.main,
//                     })}
//                 >
//                     <Icon sx={{ fontSize: "40px !important" }}>close</Icon>
//                 </MKBox>
//                 <MKTypography variant="h5" fontWeight="bold" color="error" mt={2} sx={{ fontSize: { xs: "1.1rem", md: "1.25rem" } }}>
//                     ดำเนินการไม่สำเร็จ
//                 </MKTypography>
//                 {message && (
//                     <MKTypography variant="body2" color="error" mt={0.5} sx={{ fontSize: { xs: "13px", md: "14px" }, wordBreak: "break-word" }}>
//                         {message}
//                     </MKTypography>
//                 )}
//             </MKBox>
//
//             {hasItems && (
//                 <AlertBox color="error" icon="error_outline">
//                     <MKTypography variant="button" color="dark" fontWeight="bold" display="block" mb={1}>
//                         {`บัญชีที่ลงทะเบียนไม่สำเร็จ (${items.length} บัญชี)`}
//                     </MKTypography>
//                     <NumberedErrorList items={items} />
//                 </AlertBox>
//             )}
//
//             {steps && (
//                 <>
//                     <MKTypography variant="caption" color="text" fontWeight="bold" display="block" textAlign="left" mt={2.5} mb={-1}>
//                         สถานะการดำเนินการ
//                     </MKTypography>
//                     <ContractStepStatus steps={steps} />
//                 </>
//             )}
//         </MKBox>
//     );
// }
//
// ErrorResultContent.propTypes = {
//     message: PropTypes.string,
//     items: PropTypes.arrayOf(
//         PropTypes.shape({
//             accountNo: PropTypes.string,
//             message: PropTypes.string,
//         })
//     ),
//     steps: PropTypes.object,
// };
//
// ErrorResultContent.defaultProps = {
//     message: "",
//     items: [],
//     steps: null,
// };
//
// export default ErrorResultContent;
//
