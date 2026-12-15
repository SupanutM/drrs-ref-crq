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
//
// /** กล่องข้อความเตือน (แถบสีซ้าย + พื้นสีอ่อน) — ใช้ร่วมกับ ErrorResultContent */
// export function AlertBox({ color, icon, children }) {
//     return (
//         <MKBox display="flex" alignItems="flex-start" gap={1.25} mt={2} px={1.75} py={1.5} textAlign="left"
//             sx={({ palette, functions: { rgba } }) => ({
//                 borderRadius: "10px",
//                 borderLeft: `4px solid ${palette[color].main}`,
//                 backgroundColor: rgba(palette[color].main, 0.08),
//             })}
//         >
//             <MKBox component="span" display="flex" flexShrink={0} mt={0.25} sx={({ palette }) => ({ color: palette[color].main })}>
//                 <Icon sx={{ fontSize: "20px !important" }}>{icon}</Icon>
//             </MKBox>
//             <MKBox flex={1} minWidth={0}>
//                 {children}
//             </MKBox>
//         </MKBox>
//     );
// }
//
// AlertBox.propTypes = {
//     color: PropTypes.string.isRequired,
//     icon: PropTypes.string.isRequired,
//     children: PropTypes.node.isRequired,
// };
//
// /**
//  * เนื้อหา modal "ดาวน์โหลดสัญญา" — เปิดหลัง backend ทำครบทุกขั้นแล้ว
//  * ส่วนหัว (ไอคอน + หัวข้อตามผล) -> กล่องเตือน (ถ้ามี) -> การ์ดสถานะ CBS/อีเมล -> รหัสผ่านเปิดไฟล์
//  */
// function DownloadResultContent({ rejectedAccounts, isEmailFailed, steps }) {
//     const hasRejected = rejectedAccounts.length > 0;
//     const isWarning = hasRejected || isEmailFailed;
//     // backend ตั้ง sendEmail = SKIPPED เมื่อลูกค้าไม่มีอีเมล (ดู downloadAndEmailContractPdfController.js)
//     const isNoEmail = steps?.sendEmail?.status === "SKIPPED";
//     const tone = isWarning ? "error" : "success";
//
//     const title = hasRejected ? "บางบัญชีไม่สามารถลงทะเบียนได้" : isEmailFailed ? "ไม่สามารถส่งอีเมลได้" : "ลงทะเบียนสำเร็จ";
//     const subtitle = hasRejected ? "กรุณาดาวน์โหลดสัญญาสำหรับบัญชีที่สำเร็จ เพื่อเก็บไว้เป็นหลักฐาน" : "กรุณาดาวน์โหลดสัญญา เพื่อเก็บไว้เป็นหลักฐาน";
//
//     return (
//         <MKBox pt={1}>
//             {/* ส่วนหัว */}
//             <MKBox display="flex" flexDirection="column" alignItems="center" textAlign="center">
//                 <MKBox
//                     display="flex"
//                     alignItems="center"
//                     justifyContent="center"
//                     sx={({ palette, functions: { rgba } }) => ({
//                         width: 72,
//                         height: 72,
//                         borderRadius: "50%",
//                         backgroundColor: rgba(palette[tone].main, 0.12),
//                         color: palette[tone].main,
//                     })}
//                 >
//                     <Icon sx={{ fontSize: "40px !important" }}>{isWarning ? "priority_high" : "task_alt"}</Icon>
//                 </MKBox>
//                 <MKTypography variant="h5" fontWeight="bold" mt={2}
//                     sx={({ palette }) => ({
//                         color: palette[tone].main,
//                         fontSize: { xs: "1.1rem", md: "1.25rem" },
//                     })}
//                 >
//                     {title}
//                 </MKTypography>
//                 {/* ลูกค้าไม่มีอีเมล = ไม่มีสัญญาส่งไปทางอีเมล ไฟล์ที่ดาวน์โหลดเป็นสำเนาเดียวที่ลูกค้าจะได้
//                     จึงเน้นเป็นหมายเหตุสีแดงตัวหนา — กรณีมีอีเมลยังเป็นข้อความสีเทาปกติ */}
//                 {isWarning && (<MKTypography variant="body2" /*fontWeight="bold"*/ color="error" mt={0.75} sx={{ fontSize: { xs: "13px", md: "14px" }, lineHeight: 1.5 }}>
//                     {`กรุณาติดต่อสาขา หรือ GSB Contact Center 1115`}
//                 </MKTypography>)
//                     
//                 }
//                 {isNoEmail ? (
//                     <MKTypography variant="body2" color="error" /*fontWeight="bold"*/ mt={0.75} sx={{ fontSize: { xs: "13px", md: "14px" }, lineHeight: 1.5 }}>
//                         {`หมายเหตุ: ${subtitle}`}
//                     </MKTypography>
//                 ) : (
//                     <MKTypography variant="body2" color="text" mt={0.5} sx={{ fontSize: { xs: "13px", md: "14px" } }}>
//                         {subtitle}
//                     </MKTypography>
//                 )}
//             </MKBox>
//
//             {/* บัญชีที่ CBS ปฏิเสธ */}
//             {hasRejected && (
//                 <AlertBox color="error" icon="error_outline">
//                     <MKTypography variant="button" color="dark" fontWeight="bold" display="block" mb={0.5}>
//                         {`บัญชีที่ลงทะเบียนไม่สำเร็จ (${rejectedAccounts.length} บัญชี)`}
//                     </MKTypography>
//                     <NumberedErrorList items={rejectedAccounts} />
//                 </AlertBox>
//             )}
//
//             {/* ส่งอีเมลไม่สำเร็จ */}
//             {isEmailFailed && (
//                 <AlertBox color="warning" icon="mark_email_unread">
//                     <MKTypography variant="button" color="dark" fontWeight="bold" display="block" mb={0.5}>
//                         ไม่สามารถส่ง E-mail ได้
//                     </MKTypography>
//                     <MKTypography variant="caption" color="text" display="block" sx={{ lineHeight: 1.5 }}>
//                         กรุณา Download เอกสาร หรือกรุณาติดต่อสาขา หรือ GSB Contact Center 1115
//                     </MKTypography>
//                 </AlertBox>
//             )}
//
//             {/* สถานะ CBS / อีเมล */}
//             <MKTypography variant="caption" color="text" fontWeight="bold" display="block" textAlign="left" mt={2.5} mb={-1}>
//                 สถานะการดำเนินการ
//             </MKTypography>
//             <ContractStepStatus steps={steps} />
//
//             {/* รหัสผ่านเปิดไฟล์ */}
//             <AlertBox color="info" icon="lock">
//                 <MKTypography variant="button" color="dark" fontWeight="bold" display="block" mb={0.25}>
//                     รหัสผ่านสำหรับเปิดไฟล์
//                 </MKTypography>
//                 <MKTypography variant="caption" color="text" display="block" sx={{ lineHeight: 1.5 }}>
//                     วันเดือนปีเกิดของท่าน ในรูปแบบ <b>DDMMYYYY</b> (ปี พ.ศ.)
//                     <br />
//                     เช่น เกิดวันที่ 5 มกราคม 2513 รหัสคือ <b>05012513</b>
//                 </MKTypography>
//             </AlertBox>
//         </MKBox>
//     );
// }
//
// DownloadResultContent.propTypes = {
//     rejectedAccounts: PropTypes.arrayOf(
//         PropTypes.shape({
//             accountNo: PropTypes.string,
//             message: PropTypes.string,
//         })
//     ).isRequired,
//     isEmailFailed: PropTypes.bool.isRequired,
//     steps: PropTypes.object,
// };
//
// export default DownloadResultContent;
//
