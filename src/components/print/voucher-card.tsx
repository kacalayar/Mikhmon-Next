"use client";

import QRCode from "react-qr-code";
import { renderToStaticMarkup } from "react-dom/server";
import { escapeHtml } from "@/lib/utils";

export interface VoucherData {
  username: string;
  password?: string;
  profile: string;
  validity?: string;
  timeLimit?: string;
  dataLimit?: string;
  price?: string;
  server?: string;
  loginUrl?: string;
}

export interface PrintOptions {
  routerName?: string;
  dnsName?: string;
  showQr?: boolean;
  templateKey?: "default" | "thermal" | "small";
}

interface VoucherCardProps {
  voucher: VoucherData;
  showQr?: boolean;
  className?: string;
}

export function VoucherCard({
  voucher,
  showQr = false,
  className = "",
}: VoucherCardProps) {
  const loginUrl =
    voucher.loginUrl ||
    `http://hotspot.local/login?username=${voucher.username}&password=${voucher.password || ""}`;

  return (
    <div
      className={`voucher-card border border-dashed border-gray-400 rounded p-2 bg-white text-black ${className}`}
    >
      <div className="flex gap-2">
        {/* QR Code Section */}
        {showQr && (
          <div className="shrink-0">
            <QRCode value={loginUrl} size={40} level="L" className="bg-white" />
          </div>
        )}

        {/* Info Section */}
        <div className="flex-1">
          <div className="text-center border-b border-gray-300 pb-1 mb-1">
            <h3 className="font-bold text-xs">{voucher.profile}</h3>
          </div>

          <div className="space-y-0.5 text-[10px]">
            <div className="flex justify-between">
              <span>User:</span>
              <span className="font-bold">{voucher.username}</span>
            </div>

            {voucher.password && (
              <div className="flex justify-between">
                <span>Pass:</span>
                <span className="font-bold">{voucher.password}</span>
              </div>
            )}

            {voucher.price && (
              <div className="flex justify-between">
                <span>Price:</span>
                <span className="font-bold">{voucher.price}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Generate filename for PDF: RouterName_YYYY-MM-DD_HH-mm-ss
 */
function generateFileName(routerName?: string): string {
  const now = new Date();
  const date = now.toISOString().split("T")[0]; // YYYY-MM-DD
  const time = now.toTimeString().split(" ")[0].replace(/:/g, "-"); // HH-mm-ss
  const router = routerName?.replace(/[^a-zA-Z0-9]/g, "_") || "Voucher";
  return `${router}_${date}_${time}`;
}

function getSavedCustomTemplate(
  templateKey: string,
): string | null {
  try {
    const raw = localStorage.getItem("mikhmon_voucher_templates");
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed[templateKey] || null;
  } catch {
    return null;
  }
}

function getSavedLogoUrl(): string {
  try {
    const raw = localStorage.getItem("mikhmon_logos");
    if (!raw) return "";
    const logos = JSON.parse(raw) as { name: string; url: string }[];
    const first = logos[0]?.url || "";
    return first.startsWith("data:image/") ? first : "";
  } catch {
    return "";
  }
}

function waitForImages(doc: Document, timeoutMs = 1500): Promise<void> {
  const images = Array.from(doc.images || []).filter((img) => !img.complete);
  if (images.length === 0) return Promise.resolve();

  return new Promise((resolve) => {
    let settled = false;
    const done = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };
    const timer = window.setTimeout(done, timeoutMs);
    let remaining = images.length;
    const onOne = () => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearTimeout(timer);
        done();
      }
    };
    images.forEach((img) => {
      img.addEventListener("load", onOne, { once: true });
      img.addEventListener("error", onOne, { once: true });
    });
  });
}

/**
 * Print an HTML document using a hidden iframe (avoids browser popup blockers
 * even when called after async operations like fetch).
 */
export function printHtmlDocument(html: string, title?: string) {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.visibility = "hidden";
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = iframe.contentDocument || win?.document;

  if (!win || !doc) {
    iframe.remove();
    const fallbackWin = window.open("", "_blank");
    if (!fallbackWin) {
      alert("Please allow popups for printing");
      return;
    }
    fallbackWin.document.write(html);
    fallbackWin.document.close();
    fallbackWin.focus();
    fallbackWin.print();
    return;
  }

  let printed = false;
  const prevTitle = document.title;
  const cleanup = () => {
    document.title = prevTitle;
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    void waitForImages(doc).then(() => {
      if (title) {
        document.title = title;
      }
      win.onafterprint = cleanup;
      win.focus();
      win.print();
      window.setTimeout(cleanup, 60000);
    });
  };

  iframe.onload = triggerPrint;
  doc.open();
  doc.write(html);
  doc.close();

  window.setTimeout(triggerPrint, 150);
}

/**
 * Print vouchers directly using browser print dialog
 * Layout: 5 columns x 8 rows = 40 vouchers per A4 page (or saved custom template)
 */
export function printVouchers(
  vouchers: VoucherData[],
  options: PrintOptions = {},
) {
  const { routerName, dnsName = "", showQr = false, templateKey = "default" } =
    options;
  const fileName = generateFileName(routerName);

  const customTemplate = getSavedCustomTemplate(templateKey);
  const logoUrl = getSavedLogoUrl();

  const vouchersHtml = vouchers
    .map((voucher, idx) => {
      const loginUrl =
        voucher.loginUrl ||
        `http://${dnsName || "hotspot.local"}/login?username=${encodeURIComponent(voucher.username)}&password=${encodeURIComponent(voucher.password || "")}`;
      const qrSvg = showQr
        ? renderToStaticMarkup(
            <QRCode value={loginUrl} size={80} level="L" bgColor="#ffffff" fgColor="#000000" />,
          )
        : "";
      const qrImg = showQr ? `<div class="qrcode">${qrSvg}</div>` : "";

      if (customTemplate) {
        return customTemplate
          .replace(/\{\{logo\}\}/g, logoUrl)
          .replace(/\{\{hotspotname\}\}/g, escapeHtml(routerName || "Hotspot"))
          .replace(/\{\{username\}\}/g, escapeHtml(voucher.username))
          .replace(/\{\{password\}\}/g, escapeHtml(voucher.password || ""))
          .replace(/\{\{validity\}\}/g, escapeHtml(voucher.validity || ""))
          .replace(/\{\{timelimit\}\}/g, escapeHtml(voucher.timeLimit || ""))
          .replace(/\{\{datalimit\}\}/g, escapeHtml(voucher.dataLimit || ""))
          .replace(/\{\{price\}\}/g, escapeHtml(voucher.price || ""))
          .replace(/\{\{profile\}\}/g, escapeHtml(voucher.profile))
          .replace(/\{\{dnsname\}\}/g, escapeHtml(dnsName || "hotspot.local"))
          .replace(/\{\{qrcode\}\}/g, qrImg)
          .replace(/\{\{num\}\}/g, String(idx + 1));
      }

      return `
      <div class="voucher-card">
        ${
          showQr
            ? `
          <div class="qr-section">
            ${qrSvg}
          </div>
        `
            : ""
        }
        <div class="info-section">
          <div class="header">${escapeHtml(voucher.profile)}</div>
          <div class="row"><span>User:</span><b>${escapeHtml(voucher.username)}</b></div>
          ${voucher.password ? `<div class="row"><span>Pass:</span><b>${escapeHtml(voucher.password)}</b></div>` : ""}
          ${voucher.validity ? `<div class="row"><span>Valid:</span><b>${escapeHtml(voucher.validity)}</b></div>` : ""}
          ${voucher.timeLimit ? `<div class="row"><span>Limit:</span><b>${escapeHtml(voucher.timeLimit)}</b></div>` : ""}
          ${voucher.price ? `<div class="row"><span>Price:</span><b>${escapeHtml(voucher.price)}</b></div>` : ""}
        </div>
      </div>
    `;
    })
    .join("");

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>${escapeHtml(fileName)}</title>
      <style>
        @page {
          size: A4;
          margin: 5mm;
        }
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        body {
          font-family: Arial, sans-serif;
          background: white;
        }
        .vouchers-grid {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: 2mm;
          padding: 2mm;
        }
        .voucher-card {
          border: 1px dashed #666;
          border-radius: 3px;
          padding: 2mm;
          background: white;
          color: black;
          font-size: 8px;
          display: flex;
          gap: 2mm;
          break-inside: avoid;
          page-break-inside: avoid;
          min-height: 28mm;
        }
        .voucher-card .qr-section {
          flex-shrink: 0;
        }
        .voucher-card .qr-section img,
        .voucher-card .qr-section svg {
          width: 12mm;
          height: 12mm;
          display: block;
        }
        .qrcode svg {
          width: 100%;
          height: 100%;
          display: block;
        }
        .voucher-card .info-section {
          flex: 1;
          display: flex;
          flex-direction: column;
        }
        .voucher-card .header {
          text-align: center;
          font-weight: bold;
          font-size: 9px;
          border-bottom: 1px solid #ccc;
          padding-bottom: 1mm;
          margin-bottom: 1mm;
        }
        .voucher-card .row {
          display: flex;
          justify-content: space-between;
          margin-bottom: 0.5mm;
        }
        .voucher-card .row b {
          font-weight: bold;
        }
        @media print {
          body { 
            padding: 0;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .vouchers-grid {
            padding: 0;
          }
        }
      </style>
    </head>
    <body>
      <div class="vouchers-grid">
        ${vouchersHtml}
      </div>
    </body>
    </html>
  `;
  printHtmlDocument(html, fileName);
}

/**
 * Print vouchers via Android Bluetooth Print app (my.bluetoothprint.scheme://)
 */
export function printVouchersBluetooth(
  vouchers: VoucherData[],
  options: PrintOptions = {},
) {
  const { routerName = "Hotspot", dnsName = "hotspot.local" } = options;
  const payload = vouchers.map((v) => ({
    type: 0,
    content: [
      `=== ${routerName} ===`,
      `Profile : ${v.profile}`,
      `User    : ${v.username}`,
      v.password ? `Pass    : ${v.password}` : null,
      v.validity ? `Valid   : ${v.validity}` : null,
      v.timeLimit ? `Limit   : ${v.timeLimit}` : null,
      v.dataLimit ? `Data    : ${v.dataLimit}` : null,
      v.price ? `Price   : ${v.price}` : null,
      `Login   : http://${dnsName}`,
      "------------------------",
    ]
      .filter(Boolean)
      .join("\n"),
    bold: 0,
    align: 0,
    format: 0,
  }));

  const url = `my.bluetoothprint.scheme://${encodeURIComponent(JSON.stringify(payload))}`;
  window.location.href = url;
}

/**
 * Share a voucher directly via WhatsApp (wa.me)
 */
export function shareVoucherWhatsApp(
  voucher: VoucherData,
  options: PrintOptions = {},
) {
  const { routerName = "Hotspot", dnsName = "hotspot.local" } = options;
  const lines = [
    `*${routerName}*`,
    `Profile: ${voucher.profile}`,
    `Username: *${voucher.username}*`,
    voucher.password ? `Password: *${voucher.password}*` : null,
    voucher.validity ? `Validity: ${voucher.validity}` : null,
    voucher.timeLimit ? `Time Limit: ${voucher.timeLimit}` : null,
    voucher.dataLimit ? `Data Limit: ${voucher.dataLimit}` : null,
    voucher.price ? `Price: ${voucher.price}` : null,
    `Login: http://${dnsName}/login?username=${encodeURIComponent(voucher.username)}&password=${encodeURIComponent(voucher.password || "")}`,
  ].filter(Boolean);

  window.open(
    `https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`,
    "_blank",
    "noopener,noreferrer",
  );
}
