const form = document.querySelector("#searchForm");
const queryInput = document.querySelector("#query");
const results = document.querySelector("#results");
const statusEl = document.querySelector("#status");
const player = document.querySelector("#player");
const playerTitle = document.querySelector("#playerTitle");
const playerInfo = document.querySelector("#playerInfo");

function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const q = queryInput.value.trim();
  if (!q) return;
  results.innerHTML = "";
  statusEl.textContent = "検索中…";
  try {
    const params = new URLSearchParams({
      q: `(${q}) AND mediatype:(software)`,
      fl: "identifier,title,year,description",
      rows: "30",
      page: "1",
      output: "json"
    });
    const response = await fetch(`https://archive.org/advancedsearch.php?${params}`);
    if (!response.ok) throw new Error("検索サービスに接続できませんでした。");
    const data = await response.json();
    const docs = data.response?.docs ?? [];
    if (!docs.length) {
      statusEl.textContent = "結果がありません。別のキーワードを試してください。";
      return;
    }
    statusEl.textContent = `${data.response.numFound.toLocaleString()} 件中 ${docs.length} 件を表示`;
    docs.forEach(doc => {
      const card = document.createElement("article");
      card.className = "item";
      const title = doc.title || doc.identifier;
      const year = doc.year ? `公開年: ${doc.year}` : "公開年: 不明";
      card.innerHTML = `<h3>${safeText(title)}</h3><div class="meta">${safeText(year)}</div><div class="meta">ID: ${safeText(doc.identifier)}</div><button type="button">詳細を確認して再生</button>`;
      card.querySelector("button").addEventListener("click", () => openItem(doc.identifier, title));
      results.appendChild(card);
    });
  } catch (error) {
    statusEl.textContent = error.message || "検索に失敗しました。";
  }
});

async function openItem(identifier, title) {
  playerTitle.textContent = title;
  playerInfo.textContent = `Internet Archive ID: ${identifier} · ファイル一覧を確認中`;
  player.innerHTML = '<div class="empty">SWFファイルを探しています…</div>';
  try {
    const response = await fetch(`https://archive.org/metadata/${encodeURIComponent(identifier)}`);
    if (!response.ok) throw new Error("アイテム情報を取得できませんでした。");
    const data = await response.json();
    const swfs = (data.files || []).filter(file => file.name && file.name.toLowerCase().endsWith(".swf") && !file.name.includes("__ia_thumb"));
    if (!swfs.length) {
      player.innerHTML = '<div class="empty">このアイテムにはSWFファイルが見つかりませんでした。</div>';
      playerInfo.textContent = `ID: ${identifier}`;
      return;
    }
    const chosen = swfs[0];
    const fileUrl = `https://archive.org/download/${encodeURIComponent(identifier)}/${chosen.name.split("/").map(encodeURIComponent).join("/")}`;
    player.innerHTML = "";
    const ruffle = window.RufflePlayer?.newest?.();
    if (!ruffle) throw new Error("Ruffleを読み込めません。インターネット接続を確認してください。");
    const instance = ruffle.createPlayer();
    instance.style.width = "100%";
    instance.style.height = "min(70vh, 650px)";
    player.appendChild(instance);
    await instance.ruffle().load(fileUrl);
    playerInfo.textContent = `${chosen.name} · ${swfs.length} 個のSWFファイル`;
  } catch (error) {
    player.innerHTML = `<div class="empty">${safeText(error.message || "再生に失敗しました。")}</div>`;
    playerInfo.textContent = `ID: ${identifier}`;
  }
}

document.querySelector("#closePlayer").addEventListener("click", () => {
  player.innerHTML = '<div class="empty">ここにFlash作品が表示されます。</div>';
  playerTitle.textContent = "プレイヤー";
  playerInfo.textContent = "検索結果から「再生」を選んでください。";
});