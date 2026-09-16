import { api, param, pathId } from "./common.js";

const eventId = pathId();
const guestId = param("guest");
let lastBpm = 72 + Math.floor(Math.random() * 40);

function nextInterval() {
  return (45 + Math.floor(Math.random() * 136)) * 1000;
}

async function sendHr(bpm) {
  lastBpm = bpm;
  document.getElementById("hrNow").textContent = String(bpm);
  await api(`/api/events/${eventId}/hr`, {
    method: "POST",
    body: JSON.stringify({ guestId, bpm }),
  });
}

function schedule() {
  setTimeout(async () => {
    const drift = lastBpm + Math.round((Math.random() - 0.45) * 8);
    const bpm = Math.min(180, Math.max(55, drift));
    try {
      await sendHr(bpm);
    } catch {
      /* still on the floor */
    }
    schedule();
  }, nextInterval());
}

async function refresh() {
  const data = await api(`/api/events/${eventId}`);
  const me = data.attendees.find((a) => a.id === guestId);
  document.getElementById("hello").textContent = me ? `You're in, ${me.displayName}.` : "You're on the floor.";
  document.getElementById("meta").textContent = `${data.event.name} · ${data.event.venue} · door paid`;
  const pl = document.getElementById("playlist");
  pl.innerHTML = (data.playlist || [])
    .slice(0, 12)
    .map(
      (t) => `<article>
        <span class="bpm">${t.bpm}</span>
        <div><strong>${t.name}</strong><p class="fog">${t.artists}</p></div>
        <span class="fog">${t.voteCount}</span>
      </article>`,
    )
    .join("") || `<p class="fog">Crate is warming up.</p>`;
}

document.getElementById("simHr").addEventListener("click", async () => {
  const bpm = lastBpm + Math.round((Math.random() - 0.4) * 10);
  try {
    await sendHr(Math.min(180, Math.max(55, bpm)));
  } catch (err) {
    document.getElementById("hrHint").textContent = err.message;
  }
});

if (!guestId) {
  document.getElementById("hello").textContent = "Missing guest ticket";
} else {
  refresh().catch((err) => {
    document.getElementById("hello").textContent = err.message;
  });
  schedule();
  setInterval(() => refresh().catch(() => {}), 6000);
}
