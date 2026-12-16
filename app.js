(function () {
  "use strict";

  const DEFAULT_PRODUCTS = [
    { id: "mont-blanc", name: "モンブラン", boxSize: 8, weekdayNeed: 16, weekendNeed: 24, thawHours: 8, usableHours: 48 },
    { id: "gateau-chocolat", name: "ガトーショコラ", boxSize: 8, weekdayNeed: 24, weekendNeed: 24, thawHours: 8, usableHours: 48 },
    { id: "sweet-potato", name: "スイートポテト", boxSize: 8, weekdayNeed: 24, weekendNeed: 24, thawHours: 8, usableHours: 48 },
    { id: "apple-pie", name: "アップルパイ", boxSize: 8, weekdayNeed: 24, weekendNeed: 24, thawHours: 8, usableHours: 72 },
    { id: "mille-crepe", name: "ミルクレープ", boxSize: 7, weekdayNeed: 35, weekendNeed: 42, thawHours: 8, usableHours: 48 },
    { id: "ny-cheesecake", name: "NYチーズケーキ", boxSize: 8, weekdayNeed: 40, weekendNeed: 48, thawHours: 8, usableHours: 72 },
    { id: "canele", name: "カヌレ", boxSize: 10, weekdayNeed: 20, weekendNeed: 40, thawHours: 8, usableHours: 120 }
  ];

  const $ = (selector) => document.querySelector(selector);
  const startInput = $("#start-datetime");
  const useDateInput = $("#use-date");
  const holidayToggle = $("#holiday-toggle");
  const inventoryList = $("#carryover-list");
  const resultsList = $("#results-list");
  const resultsPlaceholder = $("#results-placeholder");
  const tableScrollHint = $("#table-scroll-hint");
  const dayTypeLabel = $("#day-type-label");
  const settingsList = $("#settings-list");
  const settingsStatus = $("#settings-status");
  let products = loadProducts();
  let useDateTouched = false;
  let settingsDraftInvalid = false;

  function loadProducts() {
    try {
      const saved = localStorage.getItem("cake-thaw-products");
      if (saved === null) return DEFAULT_PRODUCTS.map((product) => ({ ...product }));
      const parsed = JSON.parse(saved);
      const expectedIds = DEFAULT_PRODUCTS.map((product) => product.id);
      if (
        !CakeCalculator.isValidProductSettings(parsed) ||
        parsed.length !== expectedIds.length ||
        !expectedIds.every((id) => parsed.some((product) => product.id === id))
      ) throw new Error("保存された商品設定の形式が正しくありません。");
      return parsed;
    } catch (error) {
      settingsStatus.textContent = `商品設定を読み込めませんでした。初期設定を表示しています。(${error.message})`;
      return DEFAULT_PRODUCTS.map((product) => ({ ...product }));
    }
  }

  function currentJstDateTime() {
    const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
    const pad = (value) => String(value).padStart(2, "0");
    return `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(now.getUTCDate())}T${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}`;
  }

  function renderInputs() {
    inventoryList.innerHTML = products.map((product) => `
      <div class="inventory-row">
        <span class="carryover-name" data-carryover-name="${product.id}">${escapeHtml(product.name)}</span>
        <label class="inventory-field">
          <span>ショーケース</span>
          <span class="inventory-input">
            <input type="number" min="0" step="1" inputmode="numeric" placeholder="未入力" aria-label="${escapeHtml(product.name)}のショーケース内の個数" data-showcase="${product.id}">
            <span class="unit">個</span>
          </span>
        </label>
        <label class="inventory-field">
          <span>解凍済み</span>
          <span class="inventory-input">
            <input type="number" min="0" step="1" inputmode="numeric" placeholder="未入力" aria-label="${escapeHtml(product.name)}の解凍済み箱数" data-thawed-boxes="${product.id}">
            <span class="unit">箱</span>
          </span>
        </label>
      </div>
    `).join("");
    settingsList.innerHTML = products.map((product) => `
      <section class="setting-card" aria-label="${escapeHtml(product.name)}の商品設定">
        <h3 data-product-heading="${product.id}">${escapeHtml(product.name)}</h3>
        <div class="setting-fields">
          <label class="name-field">商品名
            <input type="text" required value="${escapeHtml(product.name)}" data-setting="${product.id}" data-key="name">
          </label>
          <label>1箱の個数
            <input type="number" min="1" step="1" inputmode="numeric" required value="${product.boxSize}" data-setting="${product.id}" data-key="boxSize">
          </label>
          <label>平日の必要数
            <input type="number" min="1" step="1" inputmode="numeric" required value="${product.weekdayNeed}" data-setting="${product.id}" data-key="weekdayNeed">
          </label>
          <label>土日祝の必要数
            <input type="number" min="1" step="1" inputmode="numeric" required value="${product.weekendNeed}" data-setting="${product.id}" data-key="weekendNeed">
          </label>
          <label>解凍時間（時間）
            <input type="number" min="1" step="1" inputmode="numeric" required value="${product.thawHours}" data-setting="${product.id}" data-key="thawHours">
          </label>
          <label>使用可能時間（時間）
            <input type="number" min="1" step="1" inputmode="numeric" required value="${product.usableHours}" data-setting="${product.id}" data-key="usableHours">
          </label>
        </div>
      </section>
    `).join("");
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function getDayType() {
    const weekend = CakeCalculator.isWeekend(useDateInput.value);
    return weekend || holidayToggle.checked ? "weekend" : "weekday";
  }

  function updateDayTypeLabel() {
    if (!useDateInput.value) {
      dayTypeLabel.textContent = "使う日を選択してください";
      return;
    }
    const weekend = CakeCalculator.isWeekend(useDateInput.value);
    dayTypeLabel.textContent = getDayType() === "weekend"
      ? `土日祝の必要数${weekend ? "（土日）" : "（祝日）"}`
      : "平日の必要数";
  }

  function parseCount(input) {
    if (input.value.trim() === "") return null;
    const value = Number(input.value);
    return Number.isSafeInteger(value) && value >= 0 ? value : NaN;
  }

  function formatCount(value) {
    return new Intl.NumberFormat("ja-JP").format(value);
  }

  function formatDisplayDateTime(timestamp) {
    const date = new Date(timestamp + 9 * 60 * 60 * 1000);
    return `${date.getUTCMonth() + 1}月${date.getUTCDate()}日 ${date.getUTCHours()}時`;
  }

  function renderResults() {
    updateDayTypeLabel();
    const startTimestamp = CakeCalculator.parseJstDateTime(startInput.value);
    const useDateValid = /^\d{4}-\d{2}-\d{2}$/.test(useDateInput.value);
    const showcaseCounts = [...inventoryList.querySelectorAll("[data-showcase]")].map(parseCount);
    const thawedBoxCounts = [...inventoryList.querySelectorAll("[data-thawed-boxes]")].map(parseCount);
    const carryoverTotals = products.map((product, index) =>
      showcaseCounts[index] + thawedBoxCounts[index] * product.boxSize
    );
    const settingsValid = CakeCalculator.isValidProductSettings(products);
    const countValuesValid = [...showcaseCounts, ...thawedBoxCounts].every((value) =>
      value === null || (Number.isSafeInteger(value) && value >= 0)
    );
    const allCountsEntered = [...showcaseCounts, ...thawedBoxCounts].every((value) => value !== null);
    const carryoverTotalsValid = !allCountsEntered || carryoverTotals.every(Number.isSafeInteger);
    const ready = Number.isFinite(startTimestamp) && useDateValid && settingsValid && !settingsDraftInvalid &&
      showcaseCounts.length === products.length &&
      thawedBoxCounts.length === products.length &&
      countValuesValid && allCountsEntered && carryoverTotalsValid;

    if (!ready) {
      resultsList.replaceChildren();
      tableScrollHint.hidden = true;
      resultsPlaceholder.textContent = settingsValid && !settingsDraftInvalid && countValuesValid && carryoverTotalsValid
        ? "各商品のショーケース内の個数と解凍済み箱数を入力すると結果が表示されます。"
        : "商品設定または個数を確認してください。個数は0以上の整数で入力してください。";
      resultsPlaceholder.hidden = false;
      return;
    }

    const dayType = getDayType();
    const openingTimestamp = CakeCalculator.parseJstDateTime(`${useDateInput.value}T06:00`);
    resultsPlaceholder.hidden = true;
    tableScrollHint.hidden = false;
    resultsList.innerHTML = `
      <table class="results-table">
        <thead>
          <tr>
            <th scope="col">商品名</th>
            <th scope="col">解凍開始日時</th>
            <th scope="col">解凍完了予定</th>
            <th scope="col">実際の使用期限</th>
            <th scope="col">追加で解凍</th>
            <th scope="col">必要数</th>
            <th scope="col">ショーケース内の個数</th>
            <th scope="col">解凍済みの箱数</th>
            <th scope="col">持ち越し合計</th>
            <th scope="col">解凍後の合計</th>
            <th scope="col">必要数との差</th>
            <th scope="col">確認事項</th>
          </tr>
        </thead>
        <tbody>
          ${products.map((product, index) => {
      const showcaseCount = showcaseCounts[index];
      const thawedBoxes = thawedBoxCounts[index];
      const result = CakeCalculator.calculateProduct(product, carryoverTotals[index], dayType, startTimestamp);
      const differenceClass = result.difference < 0 ? "shortage" : "surplus";
      const differenceText = result.difference < 0
        ? `${formatCount(Math.abs(result.difference))}個不足`
        : `${formatCount(result.difference)}個余り`;
      const noThaw = result.boxes === 0;
      const completion = noThaw ? "解凍不要" : formatDisplayDateTime(result.completionTimestamp);
      const expiry = noThaw ? "解凍不要" : formatDisplayDateTime(result.expiryTimestamp);
      const late = !noThaw && result.completionTimestamp > openingTimestamp;
      return `
        <tr>
          <th scope="row">${escapeHtml(product.name)}</th>
          <td class="table-date table-date-start">${formatDisplayDateTime(startTimestamp)}</td>
          <td class="table-date">${completion}</td>
          <td class="table-date">${expiry}</td>
          <td class="table-boxes">${noThaw ? "解凍不要" : `${result.boxes}箱（${formatCount(result.thawedCount)}個）`}</td>
          <td>${formatCount(result.need)}個</td>
          <td>${formatCount(showcaseCount)}個</td>
          <td>${formatCount(thawedBoxes)}箱</td>
          <td>${formatCount(result.carryover)}個</td>
          <td>${formatCount(result.totalAfterThaw)}個</td>
          <td class="table-difference ${differenceClass}">${differenceText}</td>
          <td>${late ? '<span class="table-warning">使う日の営業開始（6:00）までに解凍が完了しません</span>' : '<span class="table-ok">—</span>'}</td>
        </tr>
      `;
          }).join("")}
        </tbody>
      </table>
    `;
  }

  function updateProductSettings() {
    const updated = products.map((product) => ({ ...product }));
    for (const input of settingsList.querySelectorAll("[data-setting]")) {
      const target = updated.find((product) => product.id === input.dataset.setting);
      const key = input.dataset.key;
      const value = key === "name" ? input.value.trim() : input.valueAsNumber;
      if (!target || (key === "name" ? value.length === 0 : !Number.isSafeInteger(value) || value <= 0)) {
        settingsDraftInvalid = true;
        settingsStatus.textContent = "商品名と個数・時間を確認してください。数値は1以上の整数です。";
        renderResults();
        return;
      }
      target[key] = value;
    }
    if (!CakeCalculator.isValidProductSettings(updated)) {
      settingsDraftInvalid = true;
      settingsStatus.textContent = "商品名と個数・時間を確認してください。数値は1以上の整数です。";
      renderResults();
      return;
    }

    products = updated;
    settingsDraftInvalid = false;
    settingsStatus.textContent = "";
    for (const product of products) {
      const carryoverName = carryoverList.querySelector(`[data-carryover-name="${product.id}"]`);
      const heading = settingsList.querySelector(`[data-product-heading="${product.id}"]`);
      if (carryoverName) carryoverName.textContent = product.name;
      if (heading) heading.textContent = product.name;
    }
    try {
      localStorage.setItem("cake-thaw-products", JSON.stringify(products));
    } catch (error) {
      settingsStatus.textContent = `商品設定を保存できませんでした。(${error.message})`;
    }
    renderResults();
  }

  startInput.value = currentJstDateTime();
  useDateInput.value = CakeCalculator.addDaysToDate(startInput.value.slice(0, 10), 1);
  renderInputs();
  renderResults();

  startInput.addEventListener("input", () => {
    if (!useDateTouched && /^\d{4}-\d{2}-\d{2}T/.test(startInput.value)) {
      useDateInput.value = CakeCalculator.addDaysToDate(startInput.value.slice(0, 10), 1);
    }
    renderResults();
  });
  useDateInput.addEventListener("input", () => {
    useDateTouched = true;
    renderResults();
  });
  holidayToggle.addEventListener("change", renderResults);
  inventoryList.addEventListener("input", renderResults);
  settingsList.addEventListener("input", (event) => {
    if (event.target.closest("[data-setting]")) updateProductSettings();
  });
})();
