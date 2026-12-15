const STORAGE_KEY = "appleForestStateV1";
const WITHDRAW_FEE_RATE = 0.01;
const MAX_POOL_SHARE = 0.50;

const defaultState = {
  coinBalance: 0,
  tickets: 1,
  growth: 0,
  resources: { rain: 0, sun: 0, fertilizer: 0 },
  adRevenue: 0,
  monthlyActivity: 0,
  totalMonthlyActivity: 100,
  month: new Date().toISOString().slice(0, 7),
  activities: []
};

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved) return structuredClone(defaultState);

    // 앱을 새 달에 열면 이전 달의 누적 활동과 광고 수익을 분리해 월간 풀을 초기화한다.
    const currentMonth = new Date().toISOString().slice(0, 7);
    if (saved.month !== currentMonth) {
      saved.month = currentMonth;
      saved.adRevenue = 0;
      saved.monthlyActivity = 0;
    }
    return saved;
  } catch (error) {
    console.warn("저장 상태를 읽지 못했습니다. 초기 상태를 사용합니다.", error);
    return structuredClone(defaultState);
  }
}

let state = loadState();

const elements = {
  coinBalance: document.querySelector("#coinBalance"),
  ticketCount: document.querySelector("#ticketCount"),
  growthText: document.querySelector("#growthText"),
  growthBar: document.querySelector("#growthBar"),
  rainCount: document.querySelector("#rainCount"),
  sunCount: document.querySelector("#sunCount"),
  fertCount: document.querySelector("#fertCount"),
  stageBadge: document.querySelector("#stageBadge"),
  tree: document.querySelector("#tree"),
  apples: document.querySelector("#apples"),
  spinButton: document.querySelector("#spinButton"),
  slotWindow: document.querySelector("#slotWindow"),
  slotItem: document.querySelector("#slotItem"),
  slotName: document.querySelector("#slotName"),
  poolMonth: document.querySelector("#poolMonth"),
  poolAmount: document.querySelector("#poolAmount"),
  adRevenue: document.querySelector("#adRevenue"),
  poolRatio: document.querySelector("#poolRatio"),
  myShare: document.querySelector("#myShare"),
  activityList: document.querySelector("#activityList"),
  adDialog: document.querySelector("#adDialog"),
  adCountdown: document.querySelector("#adCountdown"),
  closeAd: document.querySelector("#closeAd"),
  walletDialog: document.querySelector("#walletDialog"),
  walletForm: document.querySelector("#walletForm"),
  walletTitle: document.querySelector("#walletTitle"),
  walletAmount: document.querySelector("#walletAmount"),
  feePreview: document.querySelector("#feePreview"),
  walletConfirm: document.querySelector("#walletConfirm")
};

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function addActivity(message) {
  state.activities.unshift({
    message,
    time: new Date().toLocaleString("en-US", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })
  });
  state.activities = state.activities.slice(0, 8);
}

function getStage() {
  if (state.growth >= 400) return { name: "Fruit-bearing Tree", badge: "Mature", className: "mature" };
  if (state.growth >= 250) return { name: "Growing Tree", badge: "Growing", className: "growing" };
  if (state.growth >= 100) return { name: "Small Sapling", badge: "Sapling", className: "sapling" };
  return { name: "Apple Seed", badge: "Seed", className: "seedling" };
}

function formatPi(value) {
  return Number(value).toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

function render() {
  elements.coinBalance.textContent = formatPi(state.coinBalance);
  elements.ticketCount.textContent = state.tickets;
  elements.growthText.textContent = `${Math.round(state.growth)} / 400`;
  elements.growthBar.style.width = `${Math.min(100, state.growth / 400 * 100)}%`;
  elements.rainCount.textContent = state.resources.rain;
  elements.sunCount.textContent = state.resources.sun;
  elements.fertCount.textContent = state.resources.fertilizer;

  const stage = getStage();
  elements.stageBadge.textContent = stage.badge;
  elements.treeName = document.querySelector("#treeName");
  elements.treeName.textContent = stage.name;
  elements.tree.className = `tree ${stage.className}`;

  // 성장도가 높아질수록 나무에 열매를 더 많이 표시한다.
  const appleCount = state.growth >= 400 ? 7 : state.growth >= 250 ? 5 : state.growth >= 100 ? 3 : 0;
  elements.apples.innerHTML = "";
  const applePositions = [
    [42, 70], [98, 65], [66, 38], [120, 100], [28, 112], [82, 118], [130, 54]
  ];
  for (let index = 0; index < appleCount; index++) {
    const apple = document.createElement("span");
    apple.style.left = `${applePositions[index][0]}px`;
    apple.style.top = `${applePositions[index][1]}px`;
    elements.apples.appendChild(apple);
  }

  elements.spinButton.disabled = state.tickets < 1;
  elements.spinButton.innerHTML = state.tickets > 0
    ? "<span>▶</span> Watch Ad &amp; Spin"
    : "<span>•</span> No tickets remaining";

  // 개인 배분액은 광고 수익의 최대 50%에 내 월간 활동 점유율을 곱해 계산한다.
  const distributablePool = state.adRevenue * MAX_POOL_SHARE;
  const userShareRatio = state.totalMonthlyActivity > 0
    ? state.monthlyActivity / state.totalMonthlyActivity
    : 0;
  const personalDistribution = distributablePool * userShareRatio;

  const [year, month] = state.month.split("-");
  elements.poolMonth.textContent = `${month}/${year} Distribution`;
  elements.poolAmount.textContent = `${personalDistribution.toLocaleString("en-US", { maximumFractionDigits: 2 })} π`;
  elements.adRevenue.textContent = `$${state.adRevenue.toLocaleString("en-US")}`;
  elements.poolRatio.textContent = "50%";
  elements.myShare.textContent = `${(userShareRatio * 100).toFixed(4)}%`;

  elements.activityList.innerHTML = state.activities.length
    ? state.activities.map(activity => `<div class="activity-row"><span>${activity.message}</span><time>${activity.time}</time></div>`).join("")
    : `<div class="activity-row"><span>No activity recorded yet.</span></div>`;
}

function watchAd(onComplete) {
  elements.adDialog.showModal();
  elements.closeAd.disabled = true;
  let seconds = 3;
  elements.adCountdown.textContent = `Watch ad: ${seconds} seconds`;

  const timer = setInterval(() => {
    seconds -= 1;
    elements.adCountdown.textContent = seconds > 0
      ? `Watch ad: ${seconds} seconds`
      : "Preparing reward...";

    if (seconds <= 0) {
      clearInterval(timer);
      elements.closeAd.disabled = false;
      elements.closeAd.onclick = () => {
        elements.adDialog.close();
        onComplete();
      };
    }
  }, 1000);
}

const rewards = [
  { key: "rain", emoji: "💧", name: "Rain", growth: 18 },
  { key: "sun", emoji: "☀️", name: "Sunlight", growth: 12 },
  { key: "fertilizer", emoji: "🌱", name: "Fertilizer", growth: 25 },
  { key: "bonus", emoji: "🍎", name: "Apple Harvest", growth: 35 }
];

function spinSlot() {
  if (state.tickets < 1) return;

  watchAd(() => {
    state.tickets -= 1;
    state.monthlyActivity += 1;
    elements.slotWindow.classList.add("spinning");

    let index = 0;
    const animation = setInterval(() => {
      index = (index + 1) % rewards.length;
      elements.slotItem.textContent = rewards[index].emoji;
      elements.slotName.textContent = rewards[index].name;
    }, 110);

    setTimeout(() => {
      clearInterval(animation);
      elements.slotWindow.classList.remove("spinning");

      const selected = rewards[Math.floor(Math.random() * rewards.length)];
      elements.slotItem.textContent = selected.emoji;
      elements.slotName.textContent = selected.name;

      state.growth = Math.min(400, state.growth + selected.growth);
      if (selected.key !== "bonus") {
        state.resources[selected.key] += 1;
      } else {
        state.coinBalance += 0.25;
      }

      addActivity(`${selected.name} obtained · Growth +${selected.growth}`);
      saveState();
      render();
    }, 1100);
  });
}

let walletMode = "deposit";

function openWallet(mode) {
  walletMode = mode;
  elements.walletTitle.textContent = mode === "deposit" ? "Pi Coin Deposit" : "Pi Coin Withdrawal";
  elements.walletConfirm.textContent = mode === "deposit" ? "Deposit" : "Withdraw";
  updateFeePreview();
  elements.walletDialog.showModal();
}

function updateFeePreview() {
  const amount = Math.max(0, Number(elements.walletAmount.value) || 0);
  // 입금과 출금은 거래 금액을 기준으로 고정 1% 수수료를 적용한다.
  elements.feePreview.textContent = `${(amount * WITHDRAW_FEE_RATE).toFixed(4)} π`;
}

function handleWalletSubmit(event) {
  event.preventDefault();
  const amount = Number(elements.walletAmount.value);
  if (!Number.isFinite(amount) || amount <= 0) return;

  const fee = amount * WITHDRAW_FEE_RATE;
  if (walletMode === "withdraw" && amount > state.coinBalance) {
    alert("Insufficient withdrawable balance.");
    return;
  }

  if (walletMode === "deposit") {
    state.coinBalance += amount - fee;
  } else {
    state.coinBalance -= amount;
  }

  addActivity(`${walletMode === "deposit" ? "Deposit" : "Withdrawal"} · ${amount.toFixed(4)} π · Fee ${fee.toFixed(4)} π`);
  saveState();
  elements.walletDialog.close();
  render();
}

function addDemoAdRevenue() {
  const revenue = 100000;
  state.adRevenue += revenue;
  state.tickets += 1;
  state.totalMonthlyActivity = Math.max(state.totalMonthlyActivity, state.monthlyActivity + 10);
  addActivity(`Demo ad revenue +$${revenue.toLocaleString("en-US")} · Ticket +1`);
  saveState();
  render();
}

elements.spinButton.addEventListener("click", spinSlot);
document.querySelector("#depositButton").addEventListener("click", () => openWallet("deposit"));
document.querySelector("#withdrawButton").addEventListener("click", () => openWallet("withdraw"));
document.querySelector("#simulateRevenueButton").addEventListener("click", addDemoAdRevenue);
elements.walletAmount.addEventListener("input", updateFeePreview);
elements.walletForm.addEventListener("submit", handleWalletSubmit);

render();
