const DEFAULTS = { userId: "", watch: [], intervalMin: 1 };
const ALARM = "imvu-poll";

// Speech-bubble icon drawn on the fly: shows the number of friends online.
function drawBubble(size, label, c1, c2) {
  const cv = new OffscreenCanvas(size, size);
  const g = cv.getContext("2d");
  const s = size;
  const grad = g.createLinearGradient(0, 0, s, s);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  g.fillStyle = grad;
  g.beginPath();
  g.roundRect(0.03 * s, 0.05 * s, 0.94 * s, 0.7 * s, 0.22 * s);
  g.fill();
  g.beginPath();
  g.moveTo(0.18 * s, 0.68 * s);
  g.lineTo(0.18 * s, 0.97 * s);
  g.lineTo(0.5 * s, 0.7 * s);
  g.closePath();
  g.fill();
  g.fillStyle = "#fff";
  if (label) {
    g.font = `bold ${(label.length > 2 ? 0.38 : label.length > 1 ? 0.5 : 0.6) * s}px sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(label, 0.5 * s, 0.42 * s);
  } else {
    for (const x of [0.28, 0.5, 0.72]) {
      g.beginPath();
      g.arc(x * s, 0.4 * s, 0.07 * s, 0, 7);
      g.fill();
    }
  }
  return g.getImageData(0, 0, s, s);
}

function setBubble(label, kind) {
  const cols = ["#000", "#000"]; // black and white: the number alone conveys the state
  chrome.action.setIcon({ imageData: { 16: drawBubble(16, label, ...cols), 32: drawBubble(32, label, ...cols) } });
}

async function getSettings() {
  const s = await chrome.storage.local.get(["settings"]);
  return { ...DEFAULTS, ...(s.settings || {}) };
}

const norm = (s) => String(s || "").trim().replace(/^@/, "").replace(/^guest_/i, "").toLowerCase();

async function fetchFriends(userId) {
  const base = `https://api.imvu.com/user/user-${userId}/friends`;
  const friends = [];
  let start = 0, total = Infinity;
  while (start < total) {
    const url = `${base}?limit=100&start_index=${start}`;
    const res = await fetch(url, {
      credentials: "include",
      headers: { accept: "application/json; charset=utf-8" },
    });
    if (res.status === 401 || res.status === 403) throw new Error("AUTH");
    if (!res.ok) throw new Error("HTTP " + res.status);
    const json = await res.json();
    const den = json.denormalized || {};
    const list = den[json.id] || Object.values(den).find((v) => v?.data?.items);
    const items = list?.data?.items || [];
    total = list?.data?.total_count ?? items.length;
    if (!items.length) break;
    for (const ref of items) {
      const userUrl = den[ref]?.relations?.ref;
      const u = den[userUrl]?.data;
      if (u) friends.push({ username: u.username, display: u.display_name, online: !!u.online, avatar: u.avatar_portrait_image });
    }
    start += items.length;
  }
  return friends;
}

async function poll() {
  const settings = await getSettings();
  const watch = new Set(settings.watch.map(norm).filter(Boolean));
  try {
    if (!/^\d+$/.test(settings.userId)) throw new Error("NOID");
    const friends = await fetchFriends(settings.userId);
    const prev = (await chrome.storage.local.get("online")).online;
    const nowOnline = [];
    const status = [];
    for (const f of friends) {
      const keys = [norm(f.username), norm(f.display)];
      const hit = keys.find((k) => watch.has(k));
      if (!hit) continue;
      status.push({ name: f.username, display: f.display, online: f.online });
      if (f.online) nowOnline.push(f.username);
      if (f.online && prev && !prev.includes(f.username)) {
        chrome.notifications.create(`on-${f.username}-${Date.now()}`, {
          type: "basic",
          iconUrl: "icon.png",
          title: `@${f.username} is online`,
          message: f.display && f.display !== f.username ? `(${f.display}) just came online on IMVU` : "just came online on IMVU",
          priority: 2,
          requireInteraction: false,
        });
      }
    }
    const notFound = [...watch].filter((w) => !status.some((s) => norm(s.name) === w || norm(s.display) === w));
    await chrome.storage.local.set({ online: nowOnline, status, notFound, lastCheck: Date.now(), error: null });
    setBubble(nowOnline.length ? String(nowOnline.length) : "", nowOnline.length ? "on" : "idle");
  } catch (e) {
    const auth = e.message === "AUTH";
    const noId = e.message === "NOID";
    const { error } = await chrome.storage.local.get("error");
    await chrome.storage.local.set({ error: noId ? "Enter your IMVU user ID in the popup" : auth ? "Session expired: log in to imvu.com" : String(e.message), lastCheck: Date.now() });
    setBubble("!", "err");
    if (auth && !error) {
      chrome.notifications.create("auth", { type: "basic", iconUrl: "icon.png", title: "IMVU Notifier", message: "Session expired: log in to imvu.com again." });
    }
  }
}

async function schedule() {
  const { intervalMin } = await getSettings();
  await chrome.alarms.create(ALARM, { periodInMinutes: Math.max(0.5, Number(intervalMin) || 1) });
}

chrome.runtime.onInstalled.addListener(() => { schedule(); poll(); });
chrome.runtime.onStartup.addListener(() => { schedule(); poll(); });
chrome.alarms.onAlarm.addListener((a) => a.name === ALARM && poll());
chrome.notifications.onClicked.addListener(() => chrome.tabs.create({ url: "https://it.imvu.com/" }));
chrome.runtime.onMessage.addListener((msg) => {
  if (msg === "settings-changed") { chrome.storage.local.remove("online"); schedule(); poll(); }
  if (msg === "poll-now") poll();
});
