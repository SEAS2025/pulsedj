import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";

const siteUrl = (process.env.SITE_URL || "https://pulsedj.southeastaerialsystems.workers.dev").replace(/\/$/, "");
const outDir = path.resolve(process.cwd(), "deploy");

await fs.promises.mkdir(outDir, { recursive: true });

const qrSvg = await QRCode.toString(siteUrl, {
  type: "svg",
  margin: 2,
  width: 512,
  color: { dark: "#1a0a12", light: "#ff7518" },
});

const qrPng = await QRCode.toBuffer(siteUrl, {
  type: "png",
  margin: 2,
  width: 1024,
  color: { dark: "#1a0a12", light: "#ff7518" },
});

await fs.promises.writeFile(path.join(outDir, "join-site-qr.svg"), qrSvg);
await fs.promises.writeFile(path.join(outDir, "join-site-qr.png"), qrPng);

const flyerHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>PulseDJ — Halloween School Bus · Columbia</title>
  <link href="https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Sans:wght@400;600&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1080px; height: 1920px;
      font-family: "DM Sans", system-ui, sans-serif;
      color: #f5eef2;
      background:
        radial-gradient(circle at 20% 10%, rgba(255,117,24,.35), transparent 45%),
        radial-gradient(circle at 90% 30%, rgba(199,125,255,.25), transparent 40%),
        linear-gradient(165deg, #0a0508 0%, #160a12 45%, #1f1020 100%);
      padding: 72px 64px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .kicker { font-size: 22px; letter-spacing: .28em; text-transform: uppercase; color: #c77dff; }
    h1 {
      font-family: Syne, sans-serif;
      font-size: 92px;
      line-height: .92;
      margin-top: 28px;
      max-width: 900px;
    }
    .bus {
      margin: 48px 0;
      padding: 36px 40px;
      border: 3px solid #ff7518;
      border-radius: 28px;
      background: rgba(255,117,24,.08);
      font-size: 34px;
      line-height: 1.35;
    }
    .bus strong { color: #ff7518; }
    .details { font-size: 30px; line-height: 1.5; color: #cbbfd0; max-width: 820px; }
    .details li { margin: 12px 0; list-style: none; }
    .details li::before { content: "◆ "; color: #ff7518; }
    .footer {
      display: flex;
      align-items: flex-end;
      justify-content: space-between;
      gap: 32px;
    }
    .cta {
      font-family: Syne, sans-serif;
      font-size: 38px;
      color: #0a0508;
      background: linear-gradient(90deg, #ff7518, #ffb347);
      padding: 22px 36px;
      border-radius: 999px;
      display: inline-block;
    }
    .url { font-size: 26px; color: #ff7518; word-break: break-all; margin-top: 16px; }
    .qr img { width: 280px; height: 280px; border-radius: 20px; background: #ff7518; padding: 12px; }
    .fine { font-size: 20px; color: #8b7d92; margin-top: 24px; max-width: 640px; }
  </style>
</head>
<body>
  <div>
    <p class="kicker">PulseDJ · Halloween · Downtown Columbia SC</p>
    <h1>DJ NIGHT<br/>ON THE<br/>SCHOOL BUS</h1>
    <div class="bus">
      <strong>Mobile dance floor.</strong> Crowd picks the crate. Booth runs BPM. $5 Bitcoin door — scan to board.
    </div>
    <ul class="details">
      <li>Fri Oct 31, 2026 · 8 PM – 2 AM Eastern</li>
      <li>School bus · downtown Columbia</li>
      <li>Scan QR · pay exact sats · pick 3+ songs</li>
    </ul>
  </div>
  <div class="footer">
    <div>
      <span class="cta">Scan · Pay · Dance</span>
      <p class="url">${siteUrl}</p>
      <p class="fine">Not a medical device. Heart-rate vibe is optional. Save your order key — no email recovery.</p>
    </div>
    <div class="qr">
      <img src="data:image/png;base64,${qrPng.toString("base64")}" alt="QR to PulseDJ" />
    </div>
  </div>
</body>
</html>`;

await fs.promises.writeFile(path.join(outDir, "halloween-bus-flyer.html"), flyerHtml);
console.log(JSON.stringify({ siteUrl, outDir, files: ["join-site-qr.svg", "join-site-qr.png", "halloween-bus-flyer.html"] }, null, 2));
