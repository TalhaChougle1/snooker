export type InvoiceFormat = "80MM" | "A4";

export function buildInvoiceHtml(params: {
  format: InvoiceFormat;
  clubName: string;
  billNumber: string;
  tableName: string;
  date: Date;
  lines: Array<{ description: string; amountPaise: number }>;
  subtotalPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  totalPaise: number;
  minimumBillApplied: boolean;
}) {
  const money = (paise: number) => `₹${(paise / 100).toFixed(2)}`;
  const width = params.format === "80MM" ? "80mm" : "210mm";
  const lineRows = params.lines.map(l =>
    `<tr><td>${l.description}</td><td style="text-align:right">${money(l.amountPaise)}</td></tr>`
  ).join("");
  return `<!doctype html><html><head><title>${params.billNumber}</title><style>
    @page{size:${width} auto;margin:${params.format === "80MM" ? "4mm" : "12mm"}}
    body{font-family:Arial,sans-serif;color:#111;font-size:${params.format === "80MM" ? "12px" : "14px"}}
    table{width:100%;border-collapse:collapse}td{padding:4px 0;border-bottom:1px solid #ddd}
  </style></head><body><h2>${params.clubName}</h2><strong>${params.billNumber}</strong>
  <p>${params.tableName} · ${params.date.toLocaleString("en-IN")}</p>
  ${params.minimumBillApplied ? "<p><strong>Minimum bill applied</strong></p>" : ""}
  <table>${lineRows}<tr><td>Subtotal</td><td style="text-align:right">${money(params.subtotalPaise)}</td></tr>
  <tr><td>CGST</td><td style="text-align:right">${money(params.cgstPaise)}</td></tr>
  <tr><td>SGST</td><td style="text-align:right">${money(params.sgstPaise)}</td></tr>
  <tr><td><strong>Total</strong></td><td style="text-align:right"><strong>${money(params.totalPaise)}</strong></td></tr></table></body></html>`;
}

export function printInvoice(html: string) {
  if (typeof window === "undefined") return;
  const frame = window.document.createElement("iframe");
  frame.style.position = "fixed";
  frame.style.right = "-10000px";
  frame.srcdoc = html;
  window.document.body.appendChild(frame);
  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
  };
}

export function whatsappShareText(params: { clubName: string; billNumber: string; tableName: string; totalPaise: number }) {
  return `The Ace Lounge invoice ${params.billNumber}\n${params.clubName}\n${params.tableName}\nTotal: ₹${(params.totalPaise / 100).toFixed(2)}`;
}
