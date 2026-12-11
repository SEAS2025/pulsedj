import { api, copyText, param, pathId } from "./common.js";
import {
  connectBluetoothHeartRate,
  parsePastedBpm,
  startManualStream,
} from "./hr-stream.js";

const eventId = pathId();
const guestId = param("guest");

let lastSentAt = 0;
let bleDevice = null;
let manualTimer = null;

async function postHr(bpm, source) {
  if (!guestId) return;
  lastSentAt = Date.now();
  document.getElementById("hrNow").textContent = String(bpm);
  const res = await api(`/api/events/${eventId}/hr`, {
    method: "POST",
    body: JSON.stringify({ guestId, bpm, source }),
  });
  if (res.tempo) {
    const t = res.tempo;
    document.getElementById("tempoLine").textContent = t.flowing
      ? `Crowd ~${t.crowdHeartBpm} BPM · target song ~${t.targetSongBpm} · Synergy: ${t.synergyActiveTrackName || "ramp"}`
      : `${t.sampleCount} sample(s) — need a few more for ramp`;
  }
}

function currentBpm() {
  const pasted = parsePastedBpm(document.getElementById("hrPaste").value);
  if (pasted) return pasted;
  return Number(document.getElementById("hrSlider").value);
}

function setupAutoSend() {
  if (manualTimer) clearInterval(manualTimer);
  manualTimer = startManualStream(
    () => {
      if (!document.getElementById("hrAuto").checked) return NaN;
      return currentBpm();
    },
    (bpm, source) => {
      postHr(bpm, source).catch((err) => {
        document.getElementById("hrHint").textContent = err.message;
      });
    },
    8000,
  );
}

async function refresh() {
  const data = await api(`/api/events/${eventId}`);
  const me = data.attendees.find((a) => a.id === guestId);
  document.getElementById("hello").textContent = me ? `You're in, ${me.displayName}.` : "You're on the floor.";
  document.getElementById("meta").textContent = `${data.event.name} · ${data.event.venue} · door paid`;
  if (data.tempo) {
    const t = data.tempo;
    document.getElementById("tempoLine").textContent = t.flowing
      ? `Room pulse ~${t.crowdHeartBpm} BPM · ${t.phaseHint} · DJ target ~${t.targetSongBpm} BPM`
      : `Share your watch BPM to unlock the Synergy ramp (${t.sampleCount} room samples so far)`;
  }
  const pl = document.getElementById("playlist");
  const show = (data.playlist || []).slice(0, 16);
  pl.innerHTML = show.length
    ? show
        .map(
          (t) => `<article>
        <span class="bpm">${t.bpm}</span>
        <div><strong>${t.name}</strong><p class="fog">${t.artists}${t.phase ? ` · ${t.phase}` : ""}${t.rampRecommended ? " · now" : ""}</p></div>
        <span class="fog">${t.voteCount ?? 0}</span>
      </article>`,
        )
        .join("")
    : `<p class="fog">Crate is warming up.</p>`;
  loadReferral().catch(() => {});
}

async function loadReferral() {
  if (!guestId) return;
  const data = await api(`/api/events/${eventId}/referral?guest=${encodeURIComponent(guestId)}`);
  const codeEl = document.getElementById("refCode");
  const linkEl = document.getElementById("refLink");
  const stats = document.getElementById("refStats");
  const list = document.getElementById("refInvitees");
  if (codeEl) codeEl.textContent = data.code || "—";
  if (linkEl) linkEl.textContent = data.link || "";
  if (stats) {
    stats.textContent = `${data.successfulReferrals || 0} successful referral${data.successfulReferrals === 1 ? "" : "s"} · ${data.coverAvailable || 0} cover${data.coverAvailable === 1 ? "" : "s"} available`;
  }
  if (list) {
    list.innerHTML = (data.invitees || [])
      .map((p) => `<li>${p.displayName} joined</li>`)
      .join("");
  }
}

document.getElementById("sendHr").addEventListener("click", () => {
  const bpm = currentBpm();
  postHr(bpm, "manual").catch((err) => {
    document.getElementById("hrHint").textContent = err.message;
  });
});

document.getElementById("hrSlider").addEventListener("input", (e) => {
  document.getElementById("hrNow").textContent = e.target.value;
});

document.getElementById("hrPaste").addEventListener("change", () => {
  const bpm = parsePastedBpm(document.getElementById("hrPaste").value);
  if (bpm) document.getElementById("hrNow").textContent = String(bpm);
});

document.getElementById("bleConnect").addEventListener("click", async () => {
  document.getElementById("hrHint").textContent = "Searching for BLE heart-rate device…";
  try {
    bleDevice = await connectBluetoothHeartRate((bpm, kind) => {
      if (kind === "ble-disconnected") {
        document.getElementById("hrHint").textContent = "BLE disconnected — reconnect or use manual BPM.";
        return;
      }
      document.getElementById("hrSlider").value = String(bpm);
      document.getElementById("hrHint").textContent = "Live BLE heart rate — sending to the booth.";
      if (Date.now() - lastSentAt > 2500) {
        postHr(bpm, "ble").catch(() => {});
      }
    });
    document.getElementById("hrHint").textContent = `Connected: ${bleDevice.name || "heart rate monitor"}`;
  } catch (err) {
    document.getElementById("hrHint").textContent = err.message;
  }
});

document.getElementById("hrAuto").addEventListener("change", setupAutoSend);
document.getElementById("copyRefLink")?.addEventListener("click", (e) => {
  const link = document.getElementById("refLink")?.textContent?.trim();
  if (link) copyText(link, e.currentTarget);
});
document.getElementById("copyRefCode")?.addEventListener("click", (e) => {
  const code = document.getElementById("refCode")?.textContent?.trim();
  if (code && code !== "—") copyText(code, e.currentTarget);
});

if (!guestId) {
  document.getElementById("hello").textContent = "Missing guest ticket — scan the door QR and check in first.";
} else {
  setupAutoSend();
  refresh().catch((err) => {
    document.getElementById("hello").textContent = err.message;
  });
  setInterval(() => refresh().catch(() => {}), 8000);
}
