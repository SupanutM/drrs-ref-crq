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
// // โชว์ให้ผู้ใช้เห็นแค่ 2 ขั้นที่ผู้ใช้ต้องรู้ผล: ลงทะเบียน (ส่ง CBS) และส่งอีเมล (ตามลำดับที่ backend ทำ)
// // backend ยังส่ง steps ครบ 4 ขั้น (savePlan, sendToCbs, generatePdf, sendEmail) ไว้ใช้ตัดสินใจฝั่งหน้าเว็บ
// // เช่น steps.savePlan.status === "FAILED" — แค่ไม่นำมาแสดงใน modal
// const STEP_ORDER = [
//     { key: "sendToCbs", label: "ลงทะเบียนปรับปรุงโครงสร้างหนี้", icon: "account_balance" },
//     { key: "sendEmail", label: "ส่งอีเมลสัญญา", icon: "mail_outline" },
// ];
//
// // สถานะที่ backend ส่งมา -> ไอคอน (Material Icons)/ข้อความ/สีของ theme ที่ใช้โชว์
// const STATUS_VIEW = {
//     SUCCESS: { icon: "check_circle", text: "สำเร็จ", color: "success" },
//     PARTIAL: { icon: "error", text: "สำเร็จบางบัญชี", color: "warning" },
//     FAILED: { icon: "cancel", text: "ไม่สำเร็จ", color: "error" },
//     SKIPPED: { icon: "block", text: "ข้ามขั้นตอน", color: "secondary" },
//     NOT_RUN: { icon: "schedule", text: "ยังไม่ได้ดำเนินการ", color: "secondary" },
// };
//
// /** บรรทัดสรุปจำนวนบัญชี: "สำเร็จ X บัญชี  |  ไม่สำเร็จ Y บัญชี" (ใช้กับขั้นลงทะเบียน) */
// function AccountCounts({ successCount, failedCount }) {
//     return (
//         <MKTypography component="span" display="block" variant="caption" color="text" sx={{ lineHeight: 1.6 }}>
//             <MKTypography component="span" variant="caption" color="success" fontWeight="bold">
//                 {`สำเร็จ ${successCount} บัญชี`}
//             </MKTypography>
//             {"  |  "}
//             <MKTypography component="span" variant="caption" color={failedCount > 0 ? "error" : "text"} fontWeight={failedCount > 0 ? "bold" : "regular"}>
//                 {`ไม่สำเร็จ ${failedCount} บัญชี`}
//             </MKTypography>
//         </MKTypography>
//     );
// }
//
// AccountCounts.propTypes = {
//     successCount: PropTypes.number.isRequired,
//     failedCount: PropTypes.number.isRequired,
// };
//
// /**
//  * การ์ดสถานะของปุ่ม "ยอมรับ" (ใช้ใน content ของ ModalComponent)
//  * แต่ละแถว: ไอคอนขั้นตอน | ชื่อขั้นตอน + รายละเอียด | ป้ายสถานะ
//  *   - ขั้นลงทะเบียน: โชว์จำนวนบัญชีที่สำเร็จ/ไม่สำเร็จ (backend ส่ง successCount/failedCount มาใน steps.sendToCbs)
//  *   - ขั้นส่งอีเมล: ถ้าไม่ได้ระบุอีเมล (SKIPPED) แถวนี้ถูก disable (จางลง) ไม่ใช่สถานะผิดพลาด
//  * ใช้ component="span" ทั้งหมด เพราะ modal บางตัวครอบ content ด้วย <p> ของ MKTypography
//  * (กัน DOM nesting warning) — จัด layout ด้วย display block/flex แทน
//  */
// function ContractStepStatus({ steps }) {
//     if (!steps) return null;
//
//     return (
//         <MKBox component="span" display="block" mt={2} textAlign="left"
//             sx={({ palette: { grey, white } }) => ({
//                 border: `1px solid ${grey[300]}`,
//                 borderRadius: "12px",
//                 overflow: "hidden",
//                 backgroundColor: white.main,
//             })}
//         >
//             {
//                 STEP_ORDER.map(({ key, label, icon }, index) => {
//                     const step = steps[key] || { status: "NOT_RUN" };
//                     const view = STATUS_VIEW[step.status] || STATUS_VIEW.NOT_RUN;
//                     const isDisabled = step.status === "SKIPPED";
//                     const hasCounts = typeof step.successCount === "number" && typeof step.failedCount === "number";
//
//                     return (
//                         <MKBox component="span" key={key} display="flex" alignItems="center" gap={1.5} px={2} py={1.5} aria-disabled={isDisabled}
//                             sx={({ palette: { grey } }) => ({
//                                 borderTop: index > 0 ? `1px solid ${grey[200]}` : "none",
//                                 // แถวที่ถูกข้าม (เช่น ไม่ได้ระบุอีเมล) = disable: จางลงและพื้นเทา
//                                 opacity: isDisabled ? 0.55 : 1,
//                                 backgroundColor: isDisabled ? grey[100] : "transparent",
//                                 filter: isDisabled ? "grayscale(1)" : "none",
//                                 cursor: isDisabled ? "not-allowed" : "default",
//                             })}
//                         >
//                             {/* ไอคอนขั้นตอน ในวงกลมสีอ่อนตามสถานะ */}
//                             <MKBox component="span" display="flex" alignItems="center" justifyContent="center" flexShrink={0}
//                                 sx={({ palette, functions: { rgba } }) => ({
//                                     width: 36,
//                                     height: 36,
//                                     borderRadius: "50%",
//                                     backgroundColor: rgba(palette[view.color].main, 0.12),
//                                     color: palette[view.color].main,
//                                 })}
//                             >
//                                 <Icon sx={{ fontSize: "20px !important" }}>{icon}</Icon>
//                             </MKBox>
//
//                             {/* ชื่อขั้นตอน + รายละเอียด (จำนวนบัญชี หรือข้อความของขั้นนั้น) */}
//                             <MKBox component="span" display="block" flex={1} minWidth={0}>
//                                 <MKTypography component="span" display="block" variant="button" color="dark" fontWeight="bold" sx={{ fontSize: { xs: "13px", md: "14px" }, lineHeight: 1.4 }}>
//                                     {label}
//                                 </MKTypography>
//                                 {hasCounts ? (
//                                     <AccountCounts successCount={step.successCount} failedCount={step.failedCount} />
//                                 ) : (
//                                     step.message && (
//                                         <MKTypography component="span" display="block" variant="caption" color="text" sx={{ lineHeight: 1.4 }}>
//                                             {step.message}
//                                         </MKTypography>
//                                     )
//                                 )}
//                             </MKBox>
//
//                             {/* ป้ายสถานะ */}
//                             <MKBox component="span" display="inline-flex" alignItems="center" gap={0.5} flexShrink={0}
//                                 sx={({ palette, functions: { rgba } }) => ({
//                                     px: 1.25,
//                                     py: 0.4,
//                                     borderRadius: "999px",
//                                     backgroundColor: rgba(palette[view.color].main, 0.12),
//                                     color: palette[view.color].main,
//                                     fontSize: "12px",
//                                     fontWeight: 600,
//                                     whiteSpace: "nowrap",
//                                 })}
//                             >
//                                 <Icon sx={{ fontSize: "16px !important" }}>{view.icon}</Icon>
//                                 {view.text}
//                             </MKBox>
//                         </MKBox>
//                     );
//                 })}
//         </MKBox>
//     );
// }
//
// ContractStepStatus.propTypes = {
//     steps: PropTypes.shape({
//         savePlan: PropTypes.object,
//         generatePdf: PropTypes.object,
//         sendEmail: PropTypes.object,
//         sendToCbs: PropTypes.object,
//     }),
// };
//
// export default ContractStepStatus;
//
