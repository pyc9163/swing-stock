const STORAGE_KEY = "swing-stock-simulator-v1";
const RR_RATIO = 2.5;
const TARGET_PROFIT_KRW = 500000;
const DEFAULT_SETTINGS = {
  buyFeeRate: 0.015,
  sellFeeRate: 0.015,
  sellTaxRate: 0.18,
  usdKrwRate: 1350,
};
const DEFAULT_FILTERS = {
  query: "",
  currency: "all",
  status: "all",
  sort: "latest",
};
const DEFAULT_UI = {
  activeView: "register",
};

const state = loadState();

const tradeForm = document.querySelector("#trade-form");
const tradeList = document.querySelector("#trade-list");
const summaryGrid = document.querySelector("#summary-grid");
const tradeCardTemplate = document.querySelector("#trade-card-template");
const filterForm = document.querySelector("#filter-form");
const searchInput = document.querySelector("#search-input");
const currencyFilter = document.querySelector("#currency-filter");
const statusFilter = document.querySelector("#status-filter");
const sortFilter = document.querySelector("#sort-filter");
const resetFilterBtn = document.querySelector("#reset-filter-btn");
const buyFeeRateInput = document.querySelector("#buy-fee-rate");
const sellFeeRateInput = document.querySelector("#sell-fee-rate");
const sellTaxRateInput = document.querySelector("#sell-tax-rate");
const usdKrwRateInput = document.querySelector("#usd-krw-rate");
const resetCostBtn = document.querySelector("#reset-cost-btn");
const exportJsonBtn = document.querySelector("#export-json-btn");
const exportCsvBtn = document.querySelector("#export-csv-btn");
const listCaption = document.querySelector("#list-caption");
const tradeFormCurrency = tradeForm.querySelector('[name="currency"]');
const tradeFormLossAmount = tradeForm.querySelector('[name="lossAmount"]');
const viewTabs = Array.from(document.querySelectorAll(".view-tab"));
const viewPages = Array.from(document.querySelectorAll(".view-page"));

const money = new Intl.NumberFormat("ko-KR", {
  maximumFractionDigits: 0,
});

const price = new Intl.NumberFormat("ko-KR", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

tradeForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(tradeForm);
  const currency = String(formData.get("currency") || "KRW");
  const entry1Price = toNumber(formData.get("entry1Price"));
  const entry1Qty = toNumber(formData.get("entry1Qty"));
  const entry2Qty = toNumber(formData.get("entry2Qty"));
  const entry3Qty = toNumber(formData.get("entry3Qty"));
  const lossAmount = toNumber(formData.get("lossAmount"));

  const trade = buildTrade({
    symbol: String(formData.get("symbol") || "").trim(),
    currency,
    memo: String(formData.get("memo") || "").trim(),
    entry1Price,
    entry1Qty,
    entry2Qty,
    entry3Qty,
    lossAmount,
  });

  state.trades.unshift(trade);
  persist();
  tradeForm.reset();
  applyTradeFormCurrencyDefaults();
  tradeForm.entry2Qty.value = "10";
  tradeForm.entry3Qty.value = "10";
  render();
});

tradeFormCurrency.addEventListener("change", () => {
  applyTradeFormCurrencyDefaults();
});

filterForm.addEventListener("input", () => {
  state.filters.query = searchInput.value.trim();
  state.filters.currency = currencyFilter.value;
  state.filters.status = statusFilter.value;
  state.filters.sort = sortFilter.value;
  persist();
  render();
});

resetFilterBtn.addEventListener("click", () => {
  state.filters = { ...DEFAULT_FILTERS };
  persist();
  render();
});

[buyFeeRateInput, sellFeeRateInput, sellTaxRateInput, usdKrwRateInput].forEach((input) => {
  input.addEventListener("input", () => {
    state.settings.buyFeeRate = toNumber(buyFeeRateInput.value);
    state.settings.sellFeeRate = toNumber(sellFeeRateInput.value);
    state.settings.sellTaxRate = toNumber(sellTaxRateInput.value);
    state.settings.usdKrwRate = toNumber(usdKrwRateInput.value);
    persist();
    render();
  });
});

resetCostBtn.addEventListener("click", () => {
  state.settings = { ...DEFAULT_SETTINGS };
  persist();
  render();
});

exportJsonBtn.addEventListener("click", () => {
  downloadFile(
    "swing-stock-data.json",
    JSON.stringify(state, null, 2),
    "application/json;charset=utf-8",
  );
});

exportCsvBtn.addEventListener("click", () => {
  downloadFile(
    "swing-stock-trades.csv",
    buildTradesCsv(),
    "text/csv;charset=utf-8",
  );
});

viewTabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    const nextView = tab.dataset.view === "manage" ? "manage" : "register";
    if (state.ui.activeView === nextView) {
      return;
    }
    state.ui.activeView = nextView;
    persist();
    render();
  });
});

applyTradeFormCurrencyDefaults();
render();

function buildTrade({ symbol, currency, memo, entry1Price, entry1Qty, entry2Qty, entry3Qty, lossAmount }) {
  const entry2Price = round(entry1Price * 0.97);
  const entry3Price = round(entry1Price * 0.94);
  const normalizedCurrency = normalizeCurrency(currency);
  const fullPlan = computeAverage([
    { price: entry1Price, qty: entry1Qty },
    { price: entry2Price, qty: entry2Qty },
    { price: entry3Price, qty: entry3Qty },
  ]);
  const lossAmountInTradeCurrency = convertKrwToTradeCurrency(lossAmount, normalizedCurrency);
  const stopPrice = computeStopPrice(fullPlan.averagePrice, fullPlan.totalQty, lossAmountInTradeCurrency);
  const sellTargets = buildSellTargets({
    averagePrice: fullPlan.averagePrice,
    totalQty: fullPlan.totalQty,
  });
  const sellQuantities = buildSellQuantities(fullPlan.totalQty);

  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    symbol,
    currency: normalizedCurrency,
    memo,
    lossAmount,
    entries: [
      { label: "1차", price: entry1Price, qty: entry1Qty, filled: true },
      { label: "2차", price: entry2Price, qty: entry2Qty, filled: false },
      { label: "3차", price: entry3Price, qty: entry3Qty, filled: false },
    ],
    sells: [
      { label: "1차", price: sellTargets[0], qty: sellQuantities[0], realized: false, note: "" },
      { label: "2차", price: sellTargets[1], qty: sellQuantities[1], realized: false, note: "" },
      { label: "3차", price: sellTargets[2], qty: sellQuantities[2], realized: false, note: "" },
    ],
    result: {
      status: "open",
      exitPrice: "",
      closedQty: "",
      note: "",
    },
  };
}

function render() {
  syncControlValues();
  syncView();
  renderSummary();
  renderTrades();
}

function syncView() {
  const activeView = state.ui.activeView === "manage" ? "manage" : "register";
  viewTabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.view === activeView);
  });
  viewPages.forEach((page) => {
    page.classList.toggle("active", page.dataset.viewPanel === activeView);
  });
}

function renderSummary() {
  const completed = state.trades.filter((trade) => trade.result.status !== "open");
  const successCount = completed.filter((trade) => trade.result.status === "success").length;
  const failCount = completed.filter((trade) => trade.result.status === "fail").length;
  const totalProfitKrw = completed
    .filter((trade) => normalizeCurrency(trade.currency) === "KRW")
    .reduce((sum, trade) => sum + getSettlement(trade).netProfit, 0);
  const totalProfitUsd = completed
    .filter((trade) => normalizeCurrency(trade.currency) === "USD")
    .reduce((sum, trade) => sum + getSettlement(trade).netProfit, 0);
  const totalProfitConverted = completed.reduce((sum, trade) => sum + convertToKrw(getSettlement(trade).netProfit, normalizeCurrency(trade.currency)), 0);
  const openCount = state.trades.length - completed.length;
  const filteredCount = getFilteredTrades().length;

  const cards = [
    { label: "진행중", value: `${openCount}건` },
    { label: "성공", value: `${successCount}건` },
    { label: "실패", value: `${failCount}건` },
    { label: "원화 누적 손익", value: formatMoney(totalProfitKrw, "KRW") },
    { label: "달러 누적 손익", value: formatMoney(totalProfitUsd, "USD") },
    { label: "원화 환산 손익", value: formatMoney(totalProfitConverted, "KRW") },
    { label: "현재 조회 건수", value: `${filteredCount}건` }
  ];

  summaryGrid.innerHTML = cards
    .map(
      (card) => `
        <article class="summary-card">
          <span>${card.label}</span>
          <strong>${card.value}</strong>
        </article>
      `,
    )
    .join("");
}

function renderTrades() {
  tradeList.innerHTML = "";
  const filteredTrades = getFilteredTrades();
  listCaption.textContent = `총 ${state.trades.length}건 중 ${filteredTrades.length}건 표시 중. 원화/달러 통화 기준으로 보고, 달러 손익은 입력한 환율 ${price.format(state.settings.usdKrwRate)}로 원화 환산됩니다.`;

  if (!state.trades.length) {
    tradeList.innerHTML = `
      <div class="empty-state">
        종목을 추가하면 여기에서 진입 계획, 손절가, 익절가, 결과 기록을 관리할 수 있습니다.
      </div>
    `;
    return;
  }

  if (!filteredTrades.length) {
    tradeList.innerHTML = `
      <div class="empty-state">
        현재 검색/필터 조건에 맞는 기록이 없습니다.
      </div>
    `;
    return;
  }

  for (const trade of filteredTrades) {
    tradeList.append(createTradeCard(trade));
  }
}

function createTradeCard(trade) {
  const fragment = tradeCardTemplate.content.cloneNode(true);
  const card = fragment.querySelector(".trade-card");
  fragment.querySelector(".trade-symbol").textContent = trade.symbol;

  const entryGrid = fragment.querySelector(".entry-grid");
  trade.entries.forEach((entry, index) => {
    const row = document.createElement("div");
    row.className = "entry-row";
    row.innerHTML = `
      <strong>${entry.label}</strong>
      <input data-group="entry" data-field="price" data-index="${index}" type="number" min="0" step="0.01" value="${entry.price}" />
      <input data-group="entry" data-field="qty" data-index="${index}" type="number" min="0" step="1" value="${entry.qty}" />
      <input data-group="entry" data-field="filled" data-index="${index}" type="checkbox" ${entry.filled ? "checked" : ""} />
    `;
    entryGrid.append(row);
  });

  const sellGrid = fragment.querySelector(".sell-grid");

  trade.sells.forEach((sell, index) => {
    const row = document.createElement("div");
    row.className = "sell-row";
    row.innerHTML = `
      <strong>${sell.label}</strong>
      <input data-group="sell" data-field="price" data-index="${index}" type="number" min="0" step="0.01" value="${sell.price}" />
      <input data-group="sell" data-field="qty" data-index="${index}" type="number" min="0" step="1" value="${sell.qty ?? 0}" />
      <label class="plan-check">
        <input data-group="sell" data-field="realized" data-index="${index}" type="checkbox" ${sell.realized ? "checked" : ""} />
      </label>
      <div class="plan-profit"></div>
    `;
    sellGrid.append(row);
  });

  const lossAmountInput = fragment.querySelector(".loss-amount-input");
  lossAmountInput.value = trade.lossAmount;

  const statusInput = fragment.querySelector(".status-input");
  const exitPriceInput = fragment.querySelector(".exit-price-input");
  const closedQtyInput = fragment.querySelector(".closed-qty-input");
  const resultNoteInput = fragment.querySelector(".result-note-input");

  const metrics = getTradeMetrics(trade);
  statusInput.value = trade.result.status;
  const realizedSummary = getRealizedSummary(trade);
  exitPriceInput.value = realizedSummary.averageExitPrice || "";
  closedQtyInput.value = realizedSummary.closedQty || "";
  resultNoteInput.value = trade.result.note;

  renderTradeComputedSections(card, trade);

  const syncTrade = (event, shouldRerender = false) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement)) {
      return;
    }

    if (target.dataset.group === "entry") {
      const item = trade.entries[Number(target.dataset.index)];
      item[target.dataset.field] = target.type === "checkbox" ? target.checked : toNumber(target.value, target.dataset.field === "qty");
    }

    if (target.dataset.group === "sell") {
      const item = trade.sells[Number(target.dataset.index)];

      if (target.dataset.field === "price") {
        item.price = toNumber(target.value);
      }

      if (target.dataset.field === "qty") {
        item.qty = toNumber(target.value, true);
      }

      if (target.dataset.field === "realized" && target instanceof HTMLInputElement) {
        item.realized = target.checked;
      }
    }

    if (target.classList.contains("status-input")) {
      trade.result.status = target.value;
    }

    if (target.classList.contains("loss-amount-input")) {
      trade.lossAmount = toNumber(target.value);
    }

    if (target.classList.contains("result-note-input")) {
      trade.result.note = target.value;
    }

    persist();
    if (shouldRerender) {
      render();
      return;
    }

    renderTradeComputedSections(card, trade);
  };

  card.addEventListener("input", (event) => syncTrade(event, false));
  card.addEventListener("change", (event) => syncTrade(event, true));

  fragment.querySelector(".reset-defaults-btn").addEventListener("click", () => {
    resetTradeDefaults(trade);
    persist();
    render();
  });

  fragment.querySelector(".delete-btn").addEventListener("click", () => {
    state.trades = state.trades.filter((item) => item.id !== trade.id);
    persist();
    render();
  });

  return fragment;
}

function renderTradeComputedSections(card, trade) {
  const metrics = getTradeMetrics(trade);
  const sellPlan = getSellPlan(trade);

  card.querySelector(".trade-meta").textContent = buildMeta(trade, metrics);

  card.querySelector(".stat-strip").innerHTML = [
    { label: "전체 계획 수량", value: `${money.format(metrics.planQty)}주` },
    { label: "계획 평단", value: formatPrice(metrics.planAverage, trade.currency) },
    { label: "자동 손절가", value: formatPrice(metrics.stopPrice, trade.currency) },
    { label: "실체결 평단", value: `${metrics.filledQty ? formatPrice(metrics.filledAverage, trade.currency) : "-"}` },
  ]
    .map(
      (item) => `
        <div class="mini-stat">
          <span>${item.label}</span>
          <strong>${item.value}</strong>
        </div>
      `,
    )
    .join("");

  card.querySelectorAll(".plan-profit").forEach((node, index) => {
    node.textContent = formatPercentFromAverage(trade.sells[index]?.price || 0, metrics.filledQty ? metrics.filledAverage : metrics.planAverage);
  });

  card.querySelector(".calc-grid").innerHTML = [
    { label: "자동 손절가", value: formatPrice(metrics.stopPrice, trade.currency) },
    { label: "자동손절 예상 손실액", value: formatMoney(convertToKrw(-metrics.activeStopLossAmountTradeCurrency, trade.currency), "KRW") },
    { label: "청산 계획 예상 손익", value: formatMoney(sellPlan.totalNetProfit, trade.currency) },
    { label: "원화 환산 계획 손익", value: formatMoney(convertToKrw(sellPlan.totalNetProfit, trade.currency), "KRW") },
    { label: "실현 손익(USD)", value: formatMoney(convertToUsd(sellPlan.realizedNetProfit, trade.currency), "USD") },
    { label: "실현 손익(KRW)", value: formatMoney(convertToKrw(sellPlan.realizedNetProfit, trade.currency), "KRW") },
    { label: "실체결 평단", value: `${metrics.filledQty ? formatPrice(metrics.filledAverage, trade.currency) : formatPrice(metrics.planAverage, trade.currency)}` },
  ]
    .map(
      (item) => `
        <div class="calc-item">
          <span>${item.label}</span>
          <strong>${item.value}</strong>
        </div>
      `,
    )
    .join("");
}

function resetTradeDefaults(trade) {
  const firstEntry = trade.entries[0];
  trade.entries[1].price = round(firstEntry.price * 0.97);
  trade.entries[2].price = round(firstEntry.price * 0.94);

  const metrics = getTradeMetrics(trade);
  const sellTargets = buildSellTargets({
    averagePrice: metrics.planAverage,
    totalQty: metrics.planQty,
  });
  const sellQuantities = buildSellQuantities(metrics.planQty);
  trade.sells[0].price = sellTargets[0];
  trade.sells[1].price = sellTargets[1];
  trade.sells[2].price = sellTargets[2];
  trade.sells[0].qty = sellQuantities[0];
  trade.sells[1].qty = sellQuantities[1];
  trade.sells[2].qty = sellQuantities[2];
  trade.sells[0].realized = false;
  trade.sells[1].realized = false;
  trade.sells[2].realized = false;
  trade.sells[0].note = "";
  trade.sells[1].note = "";
  trade.sells[2].note = "";
}

function getTradeMetrics(trade) {
  const currency = normalizeCurrency(trade.currency);
  const plan = computeAverage(trade.entries);
  const filled = computeAverage(trade.entries.filter((entry) => entry.filled));
  const lossAmountInTradeCurrency = convertKrwToTradeCurrency(trade.lossAmount, currency);
  const stopPrice = computeStopPrice(plan.averagePrice, plan.totalQty, lossAmountInTradeCurrency);
  const riskPerShare = Math.max(plan.averagePrice - stopPrice, 0);
  const targetProfitAmountKrw = TARGET_PROFIT_KRW;
  const targetProfitInTradeCurrency = convertKrwToTradeCurrency(targetProfitAmountKrw, currency);
  const rrTarget = plan.totalQty ? round(plan.averagePrice + targetProfitInTradeCurrency / plan.totalQty) : 0;
  const effectiveQty = filled.totalQty || plan.totalQty;
  const baseAverage = filled.totalQty ? filled.averagePrice : plan.averagePrice;
  const buyAmount = round(baseAverage * effectiveQty);
  const buyFee = computeRateAmount(buyAmount, state.settings.buyFeeRate);
  const estimatedSellAmount = round(rrTarget * effectiveQty);
  const estimatedSellFee = computeRateAmount(estimatedSellAmount, state.settings.sellFeeRate);
  const estimatedSellTax = computeRateAmount(estimatedSellAmount, state.settings.sellTaxRate);
  const activeStopLossAmountTradeCurrency = filled.totalQty ? round((filled.averagePrice - stopPrice) * filled.totalQty) : 0;

  return {
    planQty: plan.totalQty,
    planAverage: plan.averagePrice,
    filledQty: filled.totalQty,
    filledAverage: filled.averagePrice,
    currency,
    lossAmountInTradeCurrency,
    stopPrice,
    riskPerShare,
    rrTarget,
    targetProfitAmountKrw,
    activeStopLossAmountTradeCurrency,
    buyAmount,
    buyFee,
    estimatedSellCosts: estimatedSellFee + estimatedSellTax,
  };
}

function computeAverage(items) {
  const totalQty = items.reduce((sum, item) => sum + toNumber(item.qty, true), 0);
  const totalCost = items.reduce((sum, item) => sum + toNumber(item.price) * toNumber(item.qty, true), 0);
  return {
    totalQty,
    averagePrice: totalQty ? round(totalCost / totalQty) : 0,
  };
}

function computeStopPrice(averagePrice, totalQty, lossAmount) {
  if (!averagePrice || !totalQty) {
    return 0;
  }

  return Math.max(round(averagePrice - lossAmount / totalQty), 0);
}

function getSettlement(trade) {
  const metrics = getTradeMetrics(trade);
  const realizedSummary = getRealizedSummary(trade);
  const exitPrice = realizedSummary.averageExitPrice;
  const closedQty = realizedSummary.closedQty || metrics.filledQty || metrics.planQty;
  const baseAverage = metrics.filledQty ? metrics.filledAverage : metrics.planAverage;
  const buyAmount = round(baseAverage * closedQty);
  const grossSellAmount = round(exitPrice * closedQty);
  const buyFee = computeRateAmount(buyAmount, state.settings.buyFeeRate);
  const sellFee = computeRateAmount(grossSellAmount, state.settings.sellFeeRate);
  const sellTax = computeRateAmount(grossSellAmount, state.settings.sellTaxRate);
  const grossProfit = round((exitPrice - baseAverage) * closedQty);
  const netProfit = trade.result.status === "open" ? 0 : round(grossProfit - buyFee - sellFee - sellTax);

  return {
    buyFee,
    sellFee,
    sellTax,
    grossProfit,
    netProfit,
  };
}

function buildMeta(trade, metrics) {
  const parts = [
    `생성일 ${new Date(trade.createdAt).toLocaleDateString("ko-KR")}`,
    `통화 ${metrics.currency}`,
    trade.memo || "메모 없음",
    metrics.filledQty ? `실체결 ${metrics.filledQty}주` : "실체결 없음",
  ];
  return parts.join(" • ");
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return {
      trades: [],
      settings: { ...DEFAULT_SETTINGS },
      filters: { ...DEFAULT_FILTERS },
      ui: { ...DEFAULT_UI },
    };
  }

  try {
    const parsed = JSON.parse(raw);

    if (Array.isArray(parsed)) {
      return {
        trades: parsed.map(normalizeTrade),
        settings: { ...DEFAULT_SETTINGS },
        filters: { ...DEFAULT_FILTERS },
        ui: { ...DEFAULT_UI },
      };
    }

    return {
      trades: Array.isArray(parsed.trades) ? parsed.trades.map(normalizeTrade) : [],
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      filters: { ...DEFAULT_FILTERS, ...(parsed.filters || {}) },
      ui: { ...DEFAULT_UI, ...(parsed.ui || {}) },
    };
  } catch {
    return {
      trades: [],
      settings: { ...DEFAULT_SETTINGS },
      filters: { ...DEFAULT_FILTERS },
      ui: { ...DEFAULT_UI },
    };
  }
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function toNumber(value, integer = false) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return 0;
  }
  return integer ? Math.max(Math.trunc(parsed), 0) : parsed;
}

function round(value) {
  return Math.round(value * 100) / 100;
}

function computeRateAmount(amount, ratePercent) {
  return round(amount * (ratePercent / 100));
}

function buildSellTargets({ averagePrice, totalQty }) {
  if (!averagePrice || !totalQty) {
    return [0, 0, 0];
  }

  return [1.05, 1.1, 1.15].map((ratio) => round(averagePrice * ratio));
}

function applyTradeFormCurrencyDefaults() {
  tradeFormLossAmount.value = "200000";
}

function buildSellQuantities(totalQty) {
  const base = Math.floor(totalQty / 3);
  const remainder = totalQty - base * 3;
  const first = base + (remainder > 0 ? 1 : 0);
  const second = base + (remainder > 1 ? 1 : 0);
  const third = base;
  return [first, second, third];
}

function getSellPlan(trade) {
  const metrics = getTradeMetrics(trade);
  const baseAverage = metrics.filledQty ? metrics.filledAverage : metrics.planAverage;

  const rows = trade.sells.map((sell) => {
    const qty = toNumber(sell.qty, true);
    const grossSellAmount = round(toNumber(sell.price) * qty);
    const buyAmount = round(baseAverage * qty);
    const buyFee = computeRateAmount(buyAmount, state.settings.buyFeeRate);
    const sellFee = computeRateAmount(grossSellAmount, state.settings.sellFeeRate);
    const sellTax = computeRateAmount(grossSellAmount, state.settings.sellTaxRate);
    const netProfit = round(grossSellAmount - buyAmount - buyFee - sellFee - sellTax);

    return {
      qty,
      realized: Boolean(sell.realized),
      netProfit,
    };
  });

  return {
    rows,
    totalQty: rows.reduce((sum, row) => sum + row.qty, 0),
    totalNetProfit: round(rows.reduce((sum, row) => sum + row.netProfit, 0)),
    realizedNetProfit: round(rows.filter((row) => row.realized).reduce((sum, row) => sum + row.netProfit, 0)),
  };
}

function getRealizedSummary(trade) {
  const realizedRows = trade.sells.filter((sell) => sell.realized && toNumber(sell.qty, true) > 0);
  const closedQty = realizedRows.reduce((sum, sell) => sum + toNumber(sell.qty, true), 0);
  const totalSellAmount = realizedRows.reduce((sum, sell) => sum + toNumber(sell.price) * toNumber(sell.qty, true), 0);

  return {
    closedQty,
    averageExitPrice: closedQty ? round(totalSellAmount / closedQty) : 0,
  };
}

function convertKrwToTradeCurrency(amountKrw, currency) {
  if (normalizeCurrency(currency) === "USD") {
    if (!state.settings.usdKrwRate) {
      return 0;
    }
    return round(amountKrw / state.settings.usdKrwRate);
  }

  return round(amountKrw);
}

function formatSignedMoney(value) {
  const prefix = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${prefix}${money.format(Math.abs(round(value)))}`;
}

function formatPercent(targetPrice, entryPrice) {
  if (!targetPrice || !entryPrice) {
    return "-";
  }

  const change = ((targetPrice - entryPrice) / entryPrice) * 100;
  const prefix = change > 0 ? "+" : "";
  return `${prefix}${change.toFixed(2)}%`;
}

function getFilteredTrades() {
  const query = state.filters.query.trim().toLowerCase();
  const filtered = state.trades.filter((trade) => {
    const currency = normalizeCurrency(trade.currency);
    const matchesQuery =
      !query ||
      trade.symbol.toLowerCase().includes(query) ||
      (trade.memo || "").toLowerCase().includes(query) ||
      (trade.result.note || "").toLowerCase().includes(query);
    const matchesCurrency = state.filters.currency === "all" || currency === state.filters.currency;
    const matchesStatus = state.filters.status === "all" || trade.result.status === state.filters.status;
    return matchesQuery && matchesCurrency && matchesStatus;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (state.filters.sort === "oldest") {
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    }

    if (state.filters.sort === "profit_desc") {
      return getSettlement(b).netProfit - getSettlement(a).netProfit;
    }

    if (state.filters.sort === "profit_asc") {
      return getSettlement(a).netProfit - getSettlement(b).netProfit;
    }

    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return sorted;
}

function syncControlValues() {
  searchInput.value = state.filters.query;
  currencyFilter.value = state.filters.currency;
  statusFilter.value = state.filters.status;
  sortFilter.value = state.filters.sort;
  buyFeeRateInput.value = state.settings.buyFeeRate;
  sellFeeRateInput.value = state.settings.sellFeeRate;
  sellTaxRateInput.value = state.settings.sellTaxRate;
  usdKrwRateInput.value = state.settings.usdKrwRate;
}

function normalizeTrade(trade) {
  const normalizedEntries = Array.isArray(trade.entries) ? trade.entries : [];
  const totalQty = normalizedEntries.reduce((sum, entry) => sum + toNumber(entry.qty, true), 0);
  const defaultSellQty = buildSellQuantities(totalQty);
  const normalizedSells = Array.isArray(trade.sells)
    ? trade.sells.map((sell, index) => ({
        ...sell,
        qty: toNumber(sell.qty, true) || defaultSellQty[index] || 0,
        realized: Boolean(sell.realized),
      }))
    : [];

  return {
    ...trade,
    currency: normalizeCurrency(trade.currency),
    sells: normalizedSells,
  };
}

function normalizeCurrency(currency) {
  return currency === "USD" ? "USD" : "KRW";
}

function convertToKrw(amount, currency) {
  if (normalizeCurrency(currency) === "USD") {
    return round(amount * state.settings.usdKrwRate);
  }
  return round(amount);
}

function convertToUsd(amount, currency) {
  if (!state.settings.usdKrwRate) {
    return 0;
  }

  if (normalizeCurrency(currency) === "USD") {
    return round(amount);
  }

  return round(amount / state.settings.usdKrwRate);
}

function downloadFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function buildTradesCsv() {
  const headers = [
    "created_at",
    "symbol",
    "currency",
    "memo",
    "status",
    "loss_amount_krw",
    "entry1_price",
    "entry1_qty",
    "entry2_price",
    "entry2_qty",
    "entry3_price",
    "entry3_qty",
    "sell1_price",
    "sell1_qty",
    "sell1_realized",
    "sell2_price",
    "sell2_qty",
    "sell2_realized",
    "sell3_price",
    "sell3_qty",
    "sell3_realized",
    "avg_exit_price",
    "closed_qty",
    "realized_profit_usd",
    "realized_profit_krw",
    "result_note",
  ];

  const lines = [headers.join(",")];

  for (const trade of state.trades) {
    const realized = getRealizedSummary(trade);
    const sellPlan = getSellPlan(trade);
    const row = [
      trade.createdAt,
      trade.symbol,
      trade.currency,
      trade.memo || "",
      trade.result.status,
      trade.lossAmount,
      trade.entries[0]?.price ?? "",
      trade.entries[0]?.qty ?? "",
      trade.entries[1]?.price ?? "",
      trade.entries[1]?.qty ?? "",
      trade.entries[2]?.price ?? "",
      trade.entries[2]?.qty ?? "",
      trade.sells[0]?.price ?? "",
      trade.sells[0]?.qty ?? "",
      trade.sells[0]?.realized ? "true" : "false",
      trade.sells[1]?.price ?? "",
      trade.sells[1]?.qty ?? "",
      trade.sells[1]?.realized ? "true" : "false",
      trade.sells[2]?.price ?? "",
      trade.sells[2]?.qty ?? "",
      trade.sells[2]?.realized ? "true" : "false",
      realized.averageExitPrice || "",
      realized.closedQty || "",
      convertToUsd(sellPlan.realizedNetProfit, trade.currency),
      convertToKrw(sellPlan.realizedNetProfit, trade.currency),
      trade.result.note || "",
    ].map(csvEscape);

    lines.push(row.join(","));
  }

  return lines.join("\n");
}

function csvEscape(value) {
  const stringValue = String(value ?? "");
  if (/[",\n]/.test(stringValue)) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

function formatPrice(value, currency) {
  return `${price.format(value)} ${normalizeCurrency(currency)}`;
}

function formatMoney(value, currency) {
  return `${formatSignedMoney(value)} ${normalizeCurrency(currency)}`;
}

function formatSignedQty(value) {
  const rounded = Math.trunc(value);
  const prefix = rounded > 0 ? "+" : "";
  return `${prefix}${money.format(rounded)}`;
}

function formatPercentFromAverage(targetPrice, averagePrice) {
  if (!targetPrice || !averagePrice) {
    return "-";
  }

  const change = ((targetPrice - averagePrice) / averagePrice) * 100;
  const prefix = change > 0 ? "+" : "";
  return `${prefix}${change.toFixed(2)}%`;
}
