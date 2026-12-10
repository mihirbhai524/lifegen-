import * as pdfjsLib from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

export async function extractTextFromFile(file: File): Promise<string> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (file.size > 15 * 1024 * 1024) throw new Error('Please choose a file smaller than 15 MB.');
  if (extension === 'pdf' || file.type === 'application/pdf') {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items.map((item) => ('str' in item ? item.str : '')).join(' ');
      pages.push(`--- Page ${pageNumber} ---\n${text}`);
    }
    return pages.join('\n\n');
  }
  if (['txt', 'md', 'markdown', 'csv', 'json', 'html', 'xml', 'js', 'ts', 'tsx', 'jsx', 'css', 'py', 'java'].includes(extension || '') || file.type.startsWith('text/')) {
    return file.text();
  }
  throw new Error('Supported files: PDF, TXT, Markdown, CSV, JSON, HTML and common code files.');
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}