/**
 * Saves the resume preview as a real PDF file (A4, multi-page) instead of
 * opening the browser's print dialog. The preview is captured as an image with
 * html-to-image (which copes with the oklch colours that html2canvas cannot
 * read) and laid out page by page with jsPDF.
 */
export async function downloadResumePdf(node: HTMLElement, fileName: string) {
    const [{ toPng }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);

    const width = node.scrollWidth;
    const height = node.scrollHeight;
    const dataUrl = await toPng(node, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: "#ffffff",
        width,
        height,
        style: { margin: "0", transform: "none", boxShadow: "none" },
    });

    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const imageHeight = (height * pageWidth) / width;

    // Draw the same tall image on every page, shifted up one page height each time.
    const pages = Math.max(1, Math.ceil(imageHeight / pageHeight - 0.02));
    for (let page = 0; page < pages; page++) {
        if (page > 0) pdf.addPage();
        pdf.addImage(dataUrl, "PNG", 0, -page * pageHeight, pageWidth, imageHeight, undefined, "FAST");
    }

    const safeName = (fileName || "Resume").replace(/[\\/:*?"<>|]+/g, "").trim() || "Resume";
    pdf.save(`${safeName}.pdf`);
}
