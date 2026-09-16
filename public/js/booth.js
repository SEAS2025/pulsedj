import { api, pathId } from "./common.js";

const eventId = pathId();

async function refresh() {
  const data = await api(`/api/events/${eventId}`);
  document.getElementById("eventName").textContent = data.event.name;
  document.getElementById("eventVenue").textContent = `${data.event.venue} · ${data.event.status} · $${data.event.entryUsd} BTC door`;
  document.getElementById("statusLine").textContent = `${data.attendees.length} in · ${data.playlist.length} tracks`;

  const origin = location.origin;
  const joinUrl = `${origin}/join/${eventId}`;
  document.getElementById("joinUrl").textContent = joinUrl;
  document.getElementById("joinQr").innerHTML = `<img alt="Join QR" src="/api/qr?text=${encodeURIComponent(joinUrl)}">`;

  const vibe = data.vibe || {};
  document.getElementById("vibeBpm").textContent = vibe.bpm ?? "—";
  document.getElementById("vibeMeta").textContent = vibe.count
    ? `${vibe.count} samples · last ${vibe.samples.slice(-1)[0]?.bpm || "—"} bpm`
    : "Waiting for watch samples";

  document.getElementById("guests").innerHTML = data.attendees.length
    ? data.attendees.map((a) => `<div>${a.displayName} · ${a.trackCount} songs</div>`).join("")
    : "Nobody through the door yet.";

  const pl = document.getElementById("playlist");
  if (!data.playlist.length) {
    pl.innerHTML = `<article><span class="bpm">—</span><div><strong>Empty crate</strong><p class="fog">Share the QR. First paid guest fills this list.</p></div><span class="fog">0</span></article>`;
    return;
  }
  pl.innerHTML = data.playlist
    .map(
      (t) => `<article>
        <span class="bpm">${t.bpm}<br>BPM</span>
        <div><strong>${t.name}</strong><p class="fog">${t.artists}</p></div>
        <span class="fog">${t.voteCount} vote${t.voteCount === 1 ? "" : "s"}</span>
      </article>`,
    )
    .join("");
}

refresh().catch((err) => {
  document.getElementById("eventName").textContent = "Booth offline";
  document.getElementById("eventVenue").textContent = err.message;
});
setInterval(() => refresh().catch(() => {}), 5000);
