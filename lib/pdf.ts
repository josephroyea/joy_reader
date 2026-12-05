import * as pdfjs from "pdfjs-dist";
import type { Sentence } from "@/types";

let configured = false;
export function configurePdfWorker() {
  if (configured || typeof window === "undefined") return;
  pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;
  configured = true;
}
export async function extractPdf(file: File, onProgress?: (p:number)=>void) {
  configurePdfWorker();
  const data = await file.arrayBuffer();
  const task = pdfjs.getDocument({ data });
  task.onProgress = ({ loaded, total }: { loaded: number; total: number }) => onProgress?.(total ? Math.round(loaded/total*100) : 0);
  const pdf = await task.promise;
  const pages: { page:number; text:string }[] = [];
  for (let n=1; n<=pdf.numPages; n++) {
    const p = await pdf.getPage(n);
    const content = await p.getTextContent();
    const text = content.items.map((item: any) => "str" in item ? item.str : "").join(" ").replace(/\s+/g," ").trim();
    if (text) pages.push({ page:n, text });
  }
  const sentences: Sentence[] = [];
  let offset = 0;
  for (const p of pages) {
    const chunks = p.text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [p.text];
    for (const chunk of chunks) {
      const clean = chunk.trim();
      if (clean.length > 2) sentences.push({ text:clean, page:p.page, start:offset, end:offset+clean.length });
      offset += chunk.length + 1;
    }
  }
  return { pdf, pageCount:pdf.numPages, pages, sentences };
}
