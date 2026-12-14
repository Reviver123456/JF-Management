declare module "html2pdf.js" {
  type Html2PdfWorker = {
    from: (source: HTMLElement) => Html2PdfWorker;
    outputPdf: (type: "blob") => Promise<Blob>;
    set: (options: Record<string, unknown>) => Html2PdfWorker;
  };

  export default function html2pdf(): Html2PdfWorker;
}