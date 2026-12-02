import { api } from "./common.js";
import { NIGHT } from "./night-defaults.js";

const form = document.getElementById("createForm");
const status = document.getElementById("createStatus");
const created = document.getElementById("created");
const list = document.getElementById("eventList");

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  status.hidden = false;
  status.textContent = "Opening night…";
  status.className = "status";
  try {
    const data = await api("/api/events", {
      method: "POST",
      body: JSON.stringify({
        name: form.name.value,
        venue: form.venue.value,
        startsAt: NIGHT.startsAt,
        endsAt: NIGHT.endsAt,
      }),
    });
    status.hidden = true;
    created.hidden = false;
    document.getElementById("createdName").textContent = data.event.name;
    document.getElementById("createdVenue").textContent = data.event.venue;
    document.getElementById("joinUrl").textContent = data.joinUrl;
    document.getElementById("hostKey").textContent = data.hostKey;
    document.getElementById("boothLink").href = data.boothUrl;
    document.getElementById("joinLink").href = data.joinUrl;
    localStorage.setItem(`pulsedj-host-${data.event.id}`, data.hostKey);
    created.scrollIntoView({ behavior: "smooth" });
    loadEvents();
  } catch (err) {
    status.textContent = err.message;
  }
});

async function loadEvents() {
  try {
    const data = await api("/api/events");
    if (!data.events?.length) {
      list.innerHTML = `<p class="fog">No nights yet.</p>`;
      return;
    }
    list.innerHTML = data.events
      .map(
        (ev) => `<article class="card">
          <p class="kicker">${ev.status} · ${ev.attendeeCount || 0} in</p>
          <h3>${ev.name}</h3>
          <p class="fog">${ev.venue}</p>
          <div class="cta-row">
            <a class="btn btn-sm" href="/join/${ev.id}">Guest gate</a>
            <a class="btn btn-sm btn-ghost" href="/booth/${ev.id}">Booth</a>
          </div>
        </article>`,
      )
      .join("");
  } catch {
    list.innerHTML = `<p class="status">Could not list events.</p>`;
  }
}

loadEvents();
