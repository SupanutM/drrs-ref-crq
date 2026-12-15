// ============================================================================
// [OLD v1] โค้ดเก่า — ถูก comment ทั้งไฟล์ เก็บไว้อ้างอิง/ย้อนกลับ (ยังไม่ลบ)
// แทนที่ด้วย RegistrationResultContent.js (modal ผลลงทะเบียนแบบใหม่ ตามรูปอ้างอิง 3 กรณี)
// ถ้าต้องการย้อนกลับ: เอา "// " หน้าทุกบรรทัดด้านล่างออก
// ============================================================================
// import React from "react";
// import PropTypes from "prop-types";
//
// import MKBox from "components/MKBox";
// import MKTypography from "components/MKTypography";
//
// /**
//  * รายการข้อผิดพลาดแบ่งเป็นข้อๆ: วงกลมเลขข้อ | เลขบัญชี (ตัวหนา) + ข้อความจากระบบ
//  * แยกเลขบัญชีกับข้อความออกจากกัน (เดิมต่อเป็นประโยคเดียวคั่นด้วย ";" อ่านยาก)
//  * ใช้ภายใน modal ที่ variant="confirm" (content ไม่ถูกครอบด้วย <p>) จึงใช้ <div> ได้
//  */
// function NumberedErrorList({ items }) {
//     return (
//         <MKBox>
//             {items.map((item, index) => (
//                 <MKBox key={`${item.accountNo}-${index}`} display="flex" alignItems="flex-start" gap={1.25} mt={index === 0 ? 0 : 1.25}>
//                     <MKBox display="flex" alignItems="center" justifyContent="center" flexShrink={0}
//                         sx={({ palette, functions: { rgba } }) => ({
//                             width: 22,
//                             height: 22,
//                             borderRadius: "50%",
//                             backgroundColor: rgba(palette.error.main, 0.14),
//                             color: palette.error.main,
//                             fontSize: "12px",
//                             fontWeight: 700,
//                             lineHeight: 1,
//                         })}
//                     >
//                         {index + 1}
//                     </MKBox>
//                     <MKBox flex={1} minWidth={0}>
//                         <MKTypography variant="button" color="dark" fontWeight="bold" display="block" sx={{ lineHeight: 1.4 }}>
//                             {`บัญชี ${item.accountNo}`}
//                         </MKTypography>
//                         <MKTypography variant="caption" color="text" display="block" sx={{ lineHeight: 1.5, wordBreak: "break-word" }}>
//                             {item.message || "ไม่สามารถลงทะเบียนได้"}
//                         </MKTypography>
//                     </MKBox>
//                 </MKBox>
//             ))}
//         </MKBox>
//     );
// }
//
// NumberedErrorList.propTypes = {
//     items: PropTypes.arrayOf(
//         PropTypes.shape({
//             accountNo: PropTypes.string,
//             message: PropTypes.string,
//         })
//     ).isRequired,
// };
//
// export default NumberedErrorList;
//
