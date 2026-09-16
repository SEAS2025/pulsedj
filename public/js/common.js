export async function api(path, opts = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
    ...opts,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}

export function qs(sel, root = document) {
  return root.querySelector(sel);
}

export function param(name) {
  return new URLSearchParams(location.search).get(name);
}

export function pathId() {
  const parts = location.pathname.split("/").filter(Boolean);
  return parts[1] || "";
}

export async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
    if (btn) {
      const prev = btn.textContent;
      btn.textContent = "Copied";
      setTimeout(() => (btn.textContent = prev), 1200);
    }
  } catch {
    /* ignore */
  }
}
