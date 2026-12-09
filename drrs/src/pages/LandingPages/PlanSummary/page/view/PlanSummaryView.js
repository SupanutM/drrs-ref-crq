import React, { useState } from "react";
import PropTypes from "prop-types";
import DOMPurify from "dompurify";
import { Document, Page, pdfjs } from 'react-pdf';
import { generateContractPdf } from "api/register";
import { logger } from "utils/logger";

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

// @mui material components
import Container from "@mui/material/Container";
import Checkbox from "@mui/material/Checkbox";

// Material Kit 2 React components
import MKBox from "components/MKBox";
import MKTypography from "components/MKTypography";
import MKButton from "components/MKButton";
import LoadingComponent from "components/Loading/LoadingComponent";
import ModalComponent from "components/Dialog/DialogComponent";
import DownloadResultContent from "./DownloadResultContent";
import ErrorResultContent from "./ErrorResultContent";


function PlanSummaryView(props) {
    const { state, handlers } = props;
    const [numPages, setNumPages] = useState(null);
    const [isAgreed, setIsAgreed] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const [isDownloaded, setIsDownloaded] = useState(false);
    const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
    const [downloadError, setDownloadError] = useState("");
    // รายการบัญชีที่ CBS ปฏิเสธ (กรณีปฏิเสธทุกบัญชี) — โชว์ใน modal ผิดพลาดแบบแบ่งเป็นข้อๆ
    // แทนการต่อข้อความทุกบัญชีเป็นประโยคเดียว: [{ accountNo, message }]
    const [downloadErrorItems, setDownloadErrorItems] = useState([]);
    // true เฉพาะกรณี "ทุกบัญชีถูก CBS ปฏิเสธ" (ไม่มีสัญญาให้ดาวน์โหลดเลย ไม่มีอะไรถูกบันทึกจริงที่ backend)
    // ใช้แยกจาก error อื่น (เช่น network fail ตอนแปลง blob หลัง backend บันทึกสำเร็จแล้ว) ที่ไม่ควร
    // ยกเลิกแผนซ้ำ — กรณีนี้เท่านั้นที่กดปิด modal แล้วต้องออกไปหน้า consent เลย (แผนไม่สมบูรณ์)
    const [isCbsFullReject, setIsCbsFullReject] = useState(false);
    // true เมื่อ "บันทึกแผน" (ขั้นแรกของปุ่มยอมรับ) ไม่ผ่านเงื่อนไข เช่น รายได้ไม่พอ/แผนหมดอายุ — ลองซ้ำไม่ได้
    // ปิด modal แล้วพากลับหน้า consent (ไม่เรียก cancel API เพราะไม่มีแผนที่บันทึกสำเร็จให้ยกเลิก)
    const [isSaveFailed, setIsSaveFailed] = useState(false);
    // สถานะแต่ละขั้นตอน (บันทึกแผน -> สร้าง PDF -> ส่งอีเมล -> ส่ง CBS) ที่ backend ส่งกลับมา
    // เก็บไว้โชว์ใน modal ผลลัพธ์ (สำเร็จ/ล้มเหลว/บางบัญชีไม่สำเร็จ) ให้ผู้ใช้เห็นว่าทำถึงขั้นไหนแล้ว
    const [stepStatuses, setStepStatuses] = useState(null);
    // true เมื่อลูกค้ามีอีเมลแต่ backend ส่งไม่สำเร็จ — ใช้โชว์ข้อความแจ้งใน modal ดาวน์โหลดสัญญา
    const [isEmailFailed, setIsEmailFailed] = useState(false);
    // true เฉพาะกรณี backend ตอบว่าระบบปิดให้บริการ (checkSystemOpenMiddleware, HTTP 503)
    // ไม่ใช่ error ที่แก้แล้วลองซ้ำในหน้านี้ได้ ปิด modal แล้วต้องพากลับไปหน้า consent เหมือนกัน
    // กับกรณี isCbsFullReject (ใช้ handleCancel เส้นเดียวกัน — เรียก cancel API แล้ว navigate
    // ไปหน้า consent ใน finally เสมอ ต่อให้ cancel API จะ 503 ซ้ำก็ไม่กระทบ เพราะ catch เงียบไว้)
    const [isSystemClosedError, setIsSystemClosedError] = useState(false);
    // เก็บบัญชีที่ CBS ปฏิเสธ (Status: "REJECT") — ใช้แจ้งเตือนลูกค้าก่อนดำเนินการดาวน์โหลดต่อ
    // (backend สร้าง PDF ให้เฉพาะบัญชีที่สำเร็จ ไม่ได้บล็อกทั้ง batch)
    const [rejectedAccounts, setRejectedAccounts] = useState([]);
    // modal "ดาวน์โหลดสัญญา" ตัวเดียว — เปิดหลัง backend ทำครบทุกขั้นแล้ว (บันทึกแผน -> ส่ง CBS -> สร้าง PDF
    // -> ส่งอีเมล) โชว์ผล CBS/อีเมล (สำเร็จ/เตือน) พร้อมปุ่ม "ดาวน์โหลด" ให้ผู้ใช้กดเอง
    const [isDownloadModalOpen, setIsDownloadModalOpen] = useState(false);
    // เก็บผลลัพธ์ (ไฟล์ base64) ไว้ชั่วคราว รอผู้ใช้กดปุ่ม "ดาวน์โหลด" ใน modal
    const [pendingDownloadResult, setPendingDownloadResult] = useState(null);
    // URL ของสัญญาจริงที่ backend สร้างมา (base64 -> blob) ใช้ทั้งโชว์บนจอและดาวน์โหลด
    // เดิมจอโชว์ไฟล์ตัวอย่างคงที่ contract_522_2569.pdf ซึ่งไม่ใช่ของลูกค้า
    const [contractPdfUrl, setContractPdfUrl] = useState(null);
    const containerRef = React.useRef(null);
    const [pdfWidth, setPdfWidth] = useState(800);

    // คืนหน่วยความจำของ blob url เมื่อออกจากหน้า
    React.useEffect(() => {
        return () => {
            if (contractPdfUrl) window.URL.revokeObjectURL(contractPdfUrl);
        };
    }, [contractPdfUrl]);

    /**
     * แปลง base64 -> Blob (application/pdf) แบบไม่บล็อกจอ
     * ใช้ fetch(data URI) ให้เบราว์เซอร์ decode เอง (native, เร็วกว่า loop charCodeAt
     * ทีละ byte มาก) — เดิม loop ~130,000 รอบต่อไฟล์ x2 ไฟล์ ทำ main thread ค้าง
     * spinner หมุนไม่ได้ตอนกดดาวน์โหลด
     */
    const base64ToBlob = async (base64) => {
        const res = await fetch(`data:application/pdf;base64,${base64}`);
        return res.blob();
    };

    React.useEffect(() => {
        if (!containerRef.current) return;

        setPdfWidth(containerRef.current.clientWidth);

        const resizeObserver = new ResizeObserver((entries) => {
            for (let entry of entries) {
                setPdfWidth(entry.contentRect.width);
            }
        });

        resizeObserver.observe(containerRef.current);

        return () => resizeObserver.disconnect();
    }, []);

    const onDocumentLoadSuccess = ({ numPages }) => {
        setNumPages(numPages);
    };

    const {
        isLoading,
        isLoadingHtml,
        htmlContent,
        htmlLoadError,
        targetInfo,
        customerInfo,
        selectedAccounts,
        savePlanPayload
    } = state;

    const { handleSubmit, handleCancel, handleBackToConsent, handleCloseHtmlLoadError } = handlers;

    // ปิด modal error แล้วเลือกทางไปต่อตามชนิดของข้อผิดพลาด
    const handleCloseDownloadError = () => {
        setDownloadError("");
        setDownloadErrorItems([]);
        if (isSaveFailed) {
            // บันทึกแผนไม่ผ่านเงื่อนไข ลองซ้ำไม่ได้ — กลับไปเริ่มใหม่ที่ consent (ไม่มีแผนให้ยกเลิก)
            handleBackToConsent();
        } else if (isCbsFullReject || isSystemClosedError) {
            // ทุกบัญชีถูก CBS ปฏิเสธ หรือระบบปิดให้บริการ — ไม่มีสัญญาให้ทำต่อ พากลับไปเริ่มใหม่
            // ที่ consent (handleCancel ยกเลิกแผนที่บันทึกไว้ในระบบเราด้วย ไม่ปล่อยให้ค้าง)
            handleCancel();
        }
    };

    const handleDownloadAndSubmit = async () => {
        setIsDownloading(true);
        setStepStatuses(null);
        setIsEmailFailed(false);
        setDownloadErrorItems([]);
        try {
            const customer = customerInfo || targetInfo || {};

            const encryptedCustomer = {
                cusTargetId: customer.cusTargetId
            };

            // backend ตอบ 2 เวอร์ชัน:
            //   base64Preview  = ไม่มีรหัส สำหรับโชว์บนจอ (เบราว์เซอร์ไม่เด้งถามรหัส)
            //   base64Download = มีรหัสวันเกิด สำหรับดาวน์โหลดเก็บเป็นหลักฐาน
            // (fallback ไป base64 ตัวเดียวเผื่อ backend เวอร์ชันเก่า)
            // ถ้าบางบัญชีถูก CBS ปฏิเสธ (Status: "REJECT") backend จะยังส่ง success: true มา
            // (สร้าง PDF ให้เฉพาะบัญชีที่สำเร็จ) แต่แนบ hasPartialFailure/rejectedAccounts มาด้วย
            // backend ทำตามลำดับ: บันทึกแผน -> สร้าง PDF -> ส่งอีเมล -> ส่ง CBS ใน request เดียว
            // (plans = แผนที่ลูกค้าเลือกจากหน้า SelectPlan ที่ยังไม่ได้บันทึกลง DB) แล้วตอบสถานะแต่ละขั้นใน steps
            const response = await generateContractPdf({
                customerInfo: encryptedCustomer,
                selectedAccounts: selectedAccounts,
                plans: savePlanPayload
            });

            const {
                success, base64, base64Preview, base64Download, fileName, message,
                hasPartialFailure, rejectedAccounts: rejectedFromApi, steps
            } = response || {};
            const previewB64 = base64Preview || base64;
            const downloadB64 = base64Download || base64;

            if (steps) setStepStatuses(steps);

            // บันทึกแผนไม่ผ่านเงื่อนไข (เช่น รายได้ไม่พอ) — ยังไม่ได้ทำขั้นอื่นเลย ไม่มีอะไรให้ยกเลิก
            if (!success && !downloadB64 && steps?.savePlan?.status === "FAILED") {
                setIsSaveFailed(true);
                throw new Error(message || "ไม่สามารถบันทึกแผนได้ กรุณาลองใหม่อีกครั้ง");
            }

            // ทุกบัญชีถูก CBS ปฏิเสธ (หรือไม่พบบัญชีใน CBS) — ไม่มีไฟล์สัญญาให้ดาวน์โหลดเลย
            // ใช้ข้อความรูปแบบเดียวกับ modal partial-fail (ต่อบัญชี) แทนข้อความรวมจาก backend
            if (!success && !downloadB64) {
                // ใช้ message จาก backend ตรงตามบัญชี (สะท้อนสาเหตุจริงจาก CBS เช่น
                // "Account ready in plan..." ถ้าเคยลงทะเบียนสำเร็จไปแล้ว) — เดิม hardcode
                // ข้อความ "ไม่พบข้อมูลบัญชี" ทับทุกกรณี ทำให้ error ที่แสดงไม่ตรงกับสาเหตุจริง
                const perAccountItems = (rejectedFromApi || [])
                    .filter((r) => r.accountNo)
                    .map((r) => ({ accountNo: r.accountNo, message: r.message || "ไม่สามารถลงทะเบียนได้" }));
                // ทุกบัญชีถูก CBS ปฏิเสธ — แผนที่บันทึกไว้ไม่มีทางไปต่อ (ไม่มีสัญญาเลย) ต้องพากลับ
                // ไปเริ่มใหม่ที่ consent ตอนผู้ใช้ปิด modal นี้ ไม่ใช่ปล่อยให้ค้างอยู่หน้านี้
                setIsCbsFullReject(true);
                // แยกเป็นรายการ (modal โชว์เป็นข้อๆ) ไม่ต่อเป็นสตริงเดียวแล้ว — ข้อความหลักเหลือบรรทัดเดียว
                setDownloadErrorItems(perAccountItems);
                throw new Error(
                    perAccountItems.length > 0
                        // ? "ไม่สามารถลงทะเบียนปรับปรุงโครงสร้างหนี้ได้ กรุณาติดต่อสาขา หรือ MyMo Call Center 1143"
                        ? "ไม่สามารถลงทะเบียนปรับปรุงโครงสร้างหนี้ได้ กรุณาติดต่อสาขา หรือ GSB Contact Center 1115"
                        : (message || "ไม่สามารถลงทะเบียนปรับปรุงโครงสร้างหนี้ได้ กรุณาลองใหม่อีกครั้ง")
                );
            }
            if (!downloadB64) {
                throw new Error(message || "เซิร์ฟเวอร์ไม่ได้ส่งไฟล์สัญญากลับมา");
            }

            const now = new Date();
            const timestamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
            const filePrefix = customer.cifNo || customer.citizenId || 'UNKNOWN';
            const filename = fileName || `${filePrefix}_${timestamp}.pdf`;

            // เก็บผลลัพธ์ไว้ก่อน ยังไม่ดาวน์โหลด/โชว์ preview จนกว่าผู้ใช้จะกดปุ่ม "ดาวน์โหลด" ใน modal
            // (ให้ผู้ใช้กดเอง เพราะเบราว์เซอร์บางตัว เช่น iOS Safari อาจบล็อกการดาวน์โหลดที่ไม่ได้เกิดจากการกดปุ่ม)
            setPendingDownloadResult({ previewB64, downloadB64, filename });

            // ส่งอีเมลไม่สำเร็จ (ลูกค้ามีอีเมลแต่ส่งไม่ออก) — backend ลงทะเบียน CBS ต่อให้แล้ว
            // แต่ต้องแจ้งลูกค้าให้ดาวน์โหลดเอกสารเอง (กรณีไม่มีอีเมลจะเป็น SKIPPED ไม่ต้องแจ้ง)
            const emailFailed = steps?.sendEmail?.status === "FAILED";
            const hasRejected = hasPartialFailure && rejectedFromApi?.length > 0;

            // modal เดียวโชว์ผลทุกกรณี (สำเร็จหมด / บางบัญชีถูก CBS ปฏิเสธ / ส่งอีเมลไม่สำเร็จ) พร้อมปุ่ม "ดาวน์โหลด"
            setRejectedAccounts(hasRejected ? rejectedFromApi : []);
            setIsEmailFailed(emailFailed);
            setIsDownloading(false);
            setIsDownloadModalOpen(true);
        } catch (error) {
            // เดิมโค้ดแค่ console.error แล้วเรียก handleSubmit() ต่อทุกกรณี
            // (เพราะ handleSubmit อยู่นอก try/catch) ผลคือถ้าสร้างสัญญาไม่สำเร็จ
            // ผู้ใช้จะไม่ได้ไฟล์ ไม่เห็นข้อความเตือนอะไรเลย แต่ระบบบันทึกว่าทำเสร็จแล้ว
            // ผู้ใช้จะเข้าใจว่ายังไม่เสร็จแล้วกดซ้ำ
            logger.error("สร้างไฟล์สัญญาไม่สำเร็จ", error);
            setIsDownloading(false);
            // backend แนบสถานะแต่ละขั้นมากับ error 5xx ด้วย — โชว์ให้ผู้ใช้เห็นว่าทำถึงขั้นไหนแล้ว
            if (error.response?.data?.steps) setStepStatuses(error.response.data.steps);
            // backend (เช่น checkSystemOpenMiddleware ตอนปิดระบบ) ตอบ error กลับมาที่ key
            // "status_message" ไม่ใช่ "message" — ถ้าอ่านผิด key จะเหลือ error.message ของ axios
            // เอง (เช่น "Request failed with status code 503") ซึ่งไม่ใช่ข้อความจริงจาก backend
            // (error ที่ throw ขึ้นเองในบล็อกด้านบน ใช้ error.message ตรงได้ปกติ เพราะสร้างจาก
            // response.message ของ backend อยู่แล้ว ไม่ใช่ error จาก axios โดยตรง)
            setDownloadError(
                error.response?.data?.status_message || error.response?.data?.message || error.message || "ไม่สามารถดำเนินการได้ กรุณากดยอมรับอีกครั้ง หากยังไม่สำเร็จ กรุณาติดต่อธนาคาร"
            );
            // ระบบปิดให้บริการ — ไม่ใช่ error ที่แก้แล้วลองซ้ำในหน้านี้ได้ ปิด modal แล้วต้องพา
            // กลับไปหน้า consent เหมือนกรณี isCbsFullReject
            setIsSystemClosedError(error.response?.status === 503);
        }
    };

    /**
     * ดาวน์โหลดไฟล์สัญญา + โชว์ preview บนจอ + แจ้งสำเร็จ แล้วเด้งไปหน้าถัดไป
     * เรียกตอนผู้ใช้กดปุ่ม "ดาวน์โหลด" ใน modal ผลลัพธ์
     */
    const finalizeDownload = async ({ previewB64, downloadB64, filename }) => {
        setIsDownloading(true);
        try {
            // โชว์สัญญาจริงบนจอด้วยเวอร์ชันไม่มีรหัส (เนื้อหาตรงกับไฟล์ที่ดาวน์โหลด)
            const previewBlob = await base64ToBlob(previewB64);
            const previewUrl = window.URL.createObjectURL(previewBlob);
            setContractPdfUrl(previewUrl);

            // ดาวน์โหลดด้วยเวอร์ชันมีรหัส
            const downloadBlob = await base64ToBlob(downloadB64);
            const downloadUrl = window.URL.createObjectURL(downloadBlob);
            const downloadLink = document.createElement('a');
            downloadLink.style.display = 'none';
            downloadLink.href = downloadUrl;
            downloadLink.download = filename;
            document.body.appendChild(downloadLink);
            downloadLink.click();

            // ลบ element + คืน url ของตัวดาวน์โหลด หลัง delay เล็กน้อย (สำคัญสำหรับ iOS)
            // url ของ preview ไม่ revoke ที่นี่ เพราะยังใช้โชว์บนจอ (revoke ตอนออกจากหน้า)
            setTimeout(() => {
                document.body.removeChild(downloadLink);
                window.URL.revokeObjectURL(downloadUrl);
            }, 1000);

            setIsDownloaded(true);
        } catch (error) {
            logger.error("ดาวน์โหลดไฟล์สัญญาไม่สำเร็จ", error);
            setIsDownloading(false);
            setDownloadError(
                // มาถึงตรงนี้แปลว่า backend ทำสำเร็จแล้ว (CBS รับลงทะเบียนแล้ว) แต่แปลง/ดาวน์โหลดไฟล์ในเบราว์เซอร์พลาด
                // กดยอมรับซ้ำได้ — backend ไม่ส่ง CBS ซ้ำ แค่สร้างไฟล์สัญญาให้ใหม่
                "ไม่สามารถดาวน์โหลดไฟล์สัญญาได้ กรุณากดยอมรับอีกครั้งเพื่อรับไฟล์ หากยังไม่สำเร็จ กรุณาติดต่อธนาคาร"
            );
            return;
        }

        setIsDownloading(false);
        // สำเร็จแล้ว — โชว์ modal แจ้งสำเร็จพร้อมสถานะแต่ละขั้นตอน แล้วเด้งไปหน้าถัดไปเองใน 2 วิ (ไม่ต้องกดปุ่ม)
        setIsSuccessModalOpen(true);
        setTimeout(() => {
            handleSubmit();
        }, 2000);
    };


    // ข้อมูลลูกค้า
    // const customer = customerInfo || targetInfo || {};

    return (
        <>
            <MKBox sx={{ flexGrow: 1, overflowY: "auto", px: { xs: 1.5, md: 4, lg: 6 }, py: 3, backgroundColor: "#fff" }}>
                <Container maxWidth="md" ref={containerRef} sx={{ backgroundColor: "#fff" }}>

                    {isLoadingHtml ? (
                        <MKBox display="flex" justifyContent="center" alignItems="center" p={5}>
                            <MKTypography variant="body1">กำลังโหลดข้อมูลสัญญา...</MKTypography>
                        </MKBox>
                    ) : (
                        <div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(htmlContent || "", { ADD_TAGS: ["style"], FORCE_BODY: true }) }} />
                    )}

                    <MKBox id="pdf-viewer-section" mt={5} mb={2} sx={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", overflow: "hidden" }}>
                        <Document
                            // ถ้าสร้างสัญญาจริงแล้วโชว์ไบต์ชุดนั้น (ตรงกับไฟล์ที่ดาวน์โหลด)
                            // ถ้ายังไม่ได้กดยอมรับ โชว์เอกสารตัวอย่างเงื่อนไขไปก่อน
                            file={contractPdfUrl || `${process.env.PUBLIC_URL}/contract_preview.pdf`}
                            onLoadSuccess={onDocumentLoadSuccess}
                            loading={
                                <MKTypography variant="body2" color="text">
                                    กำลังโหลดเอกสาร...
                                </MKTypography>
                            }
                            error={
                                <MKTypography variant="body2" color="error">
                                    ไม่สามารถโหลดเอกสารได้
                                </MKTypography>
                            }
                        >
                            {Array.from(new Array(numPages), (el, index) => (
                                <MKBox key={`page_${index + 1}`} mb={2}>
                                    <Page pageNumber={index + 1} renderTextLayer={false} renderAnnotationLayer={false} width={pdfWidth}/>
                                </MKBox>
                            ))}
                        </Document>
                    </MKBox>

                    <MKBox display="flex" alignItems="flex-start" mt={2} mb={2} sx={{ width: "100%" }}>
                        <Checkbox
                            checked={isAgreed}
                            onChange={(e) => setIsAgreed(e.target.checked)}
                            sx={{
                                p: { xs: 0, md: 1 },
                                pt: { xs: 0.2, md: 0.3 },
                                pl: 0,
                                '& .MuiSvgIcon-root': { fontSize: { xs: '18px', md: '24px' } }
                            }}
                            disabled={isLoading || isDownloading || isDownloaded}
                        />
                        <MKTypography
                            variant="body2"
                            color="text"
                            onClick={() => { if (!isDownloaded && !isLoading && !isDownloading) setIsAgreed(!isAgreed); }}
                            sx={{ fontSize: { xs: "12px", md: "14px" }, lineHeight: 1.6, color: "#000", ml: { xs: 1, md: 0 }, cursor: "pointer", textAlign: "left" }}
                        >
                            ข้าพเจ้าได้อ่านและเข้าใจข้อความโดยครบถ้วนแล้ว เห็นว่าถูกต้องตามความประสงค์ จึงได้แสดงเจตนาตกลงผูกพันตามแผนการชำระหนี้ที่ชำระหนี้ที่ข้าพเจ้าเลือกไว้ข้างต้น รวมถึงข้อตกลงนี้ด้วยการกด &quot;ยอมรับ&quot; ด้านล่างนี้
                        </MKTypography>
                    </MKBox>

                </Container>
            </MKBox>

            <MKBox
                sx={({ palette: { grey }, functions: { rgba } }) => ({
                    width: "100%",
                    py: 2.5,
                    px: { xs: 3, md: 6 },
                    backgroundColor: "#ffffff",
                    borderTop: `1px solid ${rgba(grey[400], 0.2)}`,
                    boxShadow: "0 -8px 24px rgba(0, 0, 0, 0.04)",
                    display: "flex",
                    flexDirection: { xs: "column", sm: "row" },
                    justifyContent: "center",
                    alignItems: "center",
                    gap: 2,
                    flexShrink: 0,
                    zIndex: 10,
                })}
            >
                <MKButton
                    variant="outlined"
                    color="secondary"
                    size="large"
                    onClick={handleCancel}
                    disabled={isLoading || isDownloading || isDownloaded}
                    sx={{
                        minWidth: { xs: "100%", sm: "200px" },
                        py: { xs: 1.2, sm: 1.8 },
                        px: 5,
                        borderRadius: "12px",
                        fontSize: { xs: "0.95rem", sm: "1.1rem" },
                        fontWeight: "bold",
                        "&:hover": {
                            transform: "translateY(-2px)",
                        },
                        transition: "all 300ms cubic-bezier(0.34, 1.61, 0.7, 1)",
                    }}
                >
                    ยกเลิก
                </MKButton>
                <MKButton
                    variant="contained"
                    color="primary"
                    size="large"
                    onClick={handleDownloadAndSubmit}
                    disabled={isLoading || isDownloading || isDownloaded || selectedAccounts.length === 0 || !isAgreed}
                    sx={{
                        minWidth: { xs: "100%", sm: "200px" },
                        py: { xs: 1.2, sm: 1.8 },
                        px: 5,
                        borderRadius: "12px",
                        fontSize: { xs: "0.95rem", sm: "1.1rem" },
                        fontWeight: "bold",
                        "&:hover": {
                            transform: "translateY(-2px)",
                        },
                        transition: "all 300ms cubic-bezier(0.34, 1.61, 0.7, 1)",
                    }}
                > ยอมรับ </MKButton>
            </MKBox>

            <LoadingComponent isOpen={isLoading || isDownloading} />

            {/* โหลดข้อมูลสัญญา (HTML) ไม่สำเร็จ เช่น ระบบปิดให้บริการชั่วคราว — ไม่มีสัญญาให้ดูต่อ
                กดปิดแล้วพากลับไปหน้า consent เสมอ (หน้า consent เช็คสถานะระบบใหม่เอง) */}
            <ModalComponent
                isOpen={htmlLoadError !== ""}
                onClose={handleCloseHtmlLoadError}
                onConfirm={handleCloseHtmlLoadError}
                variant="error"
                title="ไม่สามารถโหลดข้อมูลสัญญาได้"
                content={htmlLoadError}
                confirmText="ปิด"
                hideCancel={true}
            />

            <ModalComponent
                isOpen={downloadError !== ""}
                onClose={() => handleCloseDownloadError()}
                onConfirm={() => handleCloseDownloadError()}
                variant="confirm"
                content={
                    <ErrorResultContent
                        message={downloadError}
                        items={downloadErrorItems}
                        steps={stepStatuses}
                    />
                }
                confirmText="ปิด"
                confirmColor="error"
                hideCancel={true}
            />

            {/* modal "ดาวน์โหลดสัญญา" ตัวเดียว — เปิดหลัง backend ทำครบทุกขั้นแล้ว
                โชว์ผลลัพธ์ตามจริง: บัญชีที่ CBS ปฏิเสธ (เตือน), ส่งอีเมลไม่สำเร็จ (เตือน), และสถานะทุกขั้นตอน
                พร้อมปุ่ม "ดาวน์โหลด" — ปิดโดยคลิกนอก modal ไม่ได้ (onClose เป็น no-op) ไม่งั้นผู้ใช้จะไม่มีทางกดดาวน์โหลด */}
            {/* ใช้ variant="confirm" เพื่อวาง layout เอง (ส่วนหัว/กล่องเตือน/การ์ดสถานะ/รหัสผ่าน)
                ไม่ให้ ModalComponent ครอบ content ด้วย <p> และไอคอน emoji แบบ variant อื่น */}
            <ModalComponent
                isOpen={isDownloadModalOpen}
                onClose={() => {}}
                onConfirm={() => {
                    setIsDownloadModalOpen(false);
                    if (pendingDownloadResult) finalizeDownload(pendingDownloadResult);
                }}
                variant="confirm"
                content={
                    <DownloadResultContent
                        rejectedAccounts={rejectedAccounts}
                        isEmailFailed={isEmailFailed}
                        steps={stepStatuses}
                    />
                }
                confirmText="ดาวน์โหลดสัญญา"
                confirmColor="primary"
                hideCancel={true}
            />

            <ModalComponent
                isOpen={isSuccessModalOpen}
                variant="success"
                title="ทำรายการสำเร็จ"
                content={
                    <>
                        ระบบบันทึกการยอมรับแผนการชำระหนี้ของท่านเรียบร้อยแล้ว และดาวน์โหลดไฟล์สัญญาให้ท่านแล้ว
                        <br /><br />
                        <MKTypography component="span" color="text" sx={{ fontSize: { xs: "12px", md: "inherit" } }}>
                            หากไม่พบไฟล์ กรุณาตรวจสอบที่โฟลเดอร์ดาวน์โหลดของอุปกรณ์ท่าน
                        </MKTypography>
                    </>
                }
                showActions={false}
            />
        </>
    );
}

PlanSummaryView.propTypes = {
    state: PropTypes.object.isRequired,
    handlers: PropTypes.object.isRequired,
};

export default PlanSummaryView;
