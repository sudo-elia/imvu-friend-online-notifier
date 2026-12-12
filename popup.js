const $ = (id) => document.getElementById(id);
async function load() {
  const { settings = {} } = await chrome.storage.local.get("settings");
  $("watch").value = (settings.watch || []).map((w) => "@" + w.replace(/^@/, "")).join("\n");
  $("userId").value = settings.userId || "";
  $("interval").value = settings.intervalMin || 1;
  render();
}
async function render() {
  const { status = [], notFound = [], error } = await chrome.storage.local.get(["status", "notFound", "error"]);
  $("err").textContent = error || "";
  $("status").innerHTML = status.map((s) => `<li class="${s.online ? "on" : "off"}">@${s.name} — ${s.online ? "online" : "offline"}</li>`).join("");
  $("nf").textContent = notFound.length ? "Not found among your friends: " + notFound.map((n) => "@" + n).join(", ") : "";
}
$("save").onclick = async () => {
  const watch = $("watch").value.split(/[\n,]+/).map((s) => s.trim().replace(/^@/, "")).filter(Boolean);
  await chrome.storage.local.set({ settings: { watch, userId: $("userId").value.trim(), intervalMin: Number($("interval").value) || 1 } });
  chrome.runtime.sendMessage("settings-changed");
};
$("now").onclick = () => chrome.runtime.sendMessage("poll-now");
chrome.storage.onChanged.addListener(render);
load();
