(function () {
  "use strict";

  const canvas = document.querySelector("#game");
  const ctx = canvas.getContext("2d");
  const overlay = document.querySelector("#overlay");
  const overlayTitle = document.querySelector("#overlayTitle");
  const overlayText = document.querySelector("#overlayText");
  const startButton = document.querySelector("#startButton");
  const piLogin = document.querySelector("#piLogin");
  const piStatus = document.querySelector("#piStatus");
  const scoreEl = document.querySelector("#score");
  const comboEl = document.querySelector("#combo");
  const timerEl = document.querySelector("#timer");
  const highScoreEl = document.querySelector("#highScore");
  const livesEl = document.querySelector("#lives");
  const adReviveButton = document.querySelector("#adReviveButton");
  const soundToggle = document.querySelector("#soundToggle");
  const powerStatus = document.querySelector("#powerStatus");
  const powerText = document.querySelector("#powerText");
  const challenge1 = document.querySelector("#challenge1");
  const challenge2 = document.querySelector("#challenge2");
  const challenge3 = document.querySelector("#challenge3");

  const STORAGE_KEY = "piOrbitHighScoreV1";
  let highScore = Number(localStorage.getItem(STORAGE_KEY) || 0);
  highScoreEl.textContent = highScore;

  let running = false;
  let score = 0;
  let combo = 1;
  let comboTimer = 0;
  let timeLeft = 45;
  let lastFrame = 0;
  let spawnTimer = 0;
  let crystalTimer = 0;
  let enemyTimer = 5;
  let playerFireTimer = 0;
  let invulnerable = 0;
  let lives = 3;
  let playerHull = 3;
  let audioContext = null;
  let muted = false;
  let piInitialized = false;
  let piUser = null;

  const keys = {};
  const player = { x: 450, y: 470, r: 18, targetX: 450, targetY: 470 };
  let meteors = [];
  let crystals = [];
  let particles = [];
  let enemyShips = [];
  let enemyShots = [];
  let playerShots = [];
  let firing = false;
  let boss = null;
  let bossActive = false;
  let bossesTriggered = 0;
  let adInProgress = false;
  let powerups = [];
  let powerSpawnTimer = 8;
  let rapidTimer = 0;
  let spreadTimer = 0;
  let shieldTimer = 0;
  let magnetTimer = 0;
  let multiplierTimer = 0;
  let crystalsCollected = 0;
  let enemiesDestroyed = 0;
  let noHitTime = 0;
  let challengeBonusAwarded = false;
  let challengeComplete = [false, false, false];

  function setStatus(message) {
    piStatus.textContent = message;
  }

  function initPi() {
    if (typeof window.Pi !== "undefined") {
      const sandboxParam = new URLSearchParams(location.search).get("sandbox");
      const sandbox = sandboxParam === "true" ||
        (sandboxParam !== "false" && ["localhost", "127.0.0.1"].includes(location.hostname));
      window.Pi.init({ version: "2.0", sandbox });
      piInitialized = true;
      setStatus(sandbox ? "Pi SDK ready (Sandbox test mode)" : "Pi SDK ready (Mainnet mode)");
    } else {
      setStatus("Pi SDK not found. Open in Pi Browser or a registered app.");
    }
  }

  initPi();

  async function authenticate() {
    if (!piInitialized) {
      setStatus("Pi SDK unavailable. Arcade mode works in a normal browser.");
      return;
    }
    try {
      piUser = await window.Pi.authenticate(
        ["username", "payments"],
        function (payment) {
          setStatus("Incomplete payment found: " + payment.identifier + " — verify it on the server.");
        }
      );
      piLogin.textContent = piUser.user.username || "Pi 사용자";
      setStatus(piUser.user.username + " 로그인 성공");
    } catch (error) {
      setStatus("Pi login cancelled or failed: " + (error.message || "Unknown error"));
    }
  }

  piLogin.addEventListener("click", authenticate);

  function resetGame() {
    score = 0;
    combo = 1;
    comboTimer = 0;
    timeLeft = 45;
    spawnTimer = 0;
    crystalTimer = 0;
    enemyTimer = 5;
    playerFireTimer = 0;
    invulnerable = 0;
    lives = 3;
    playerHull = 3;
    meteors = [];
    crystals = [];
    particles = [];
    enemyShips = [];
    enemyShots = [];
    playerShots = [];
    firing = false;
    boss = null;
    bossActive = false;
    bossesTriggered = 0;
    adInProgress = false;
    powerups = [];
    powerSpawnTimer = 8;
    rapidTimer = 0;
    spreadTimer = 0;
    shieldTimer = 0;
    magnetTimer = 0;
    multiplierTimer = 0;
    crystalsCollected = 0;
    enemiesDestroyed = 0;
    noHitTime = 0;
    challengeBonusAwarded = false;
    challengeComplete = [false, false, false];
    [challenge1, challenge2, challenge3].forEach(card => card.classList.remove("complete"));
    player.x = 450;
    player.y = 470;
    player.targetX = 450;
    player.targetY = 470;
    updateChallenges();
    updateHud();
  }

  function startGame() {
    ensureAudio();
    resetGame();
    running = true;
    adReviveButton.hidden = true;
    startButton.hidden = false;
    overlay.classList.add("hidden");
    lastFrame = performance.now();
    requestAnimationFrame(loop);
  }

  startButton.addEventListener("click", startGame);

  function finishGame(reason) {
    running = false;
    if (score > highScore) {
      highScore = score;
      localStorage.setItem(STORAGE_KEY, String(highScore));
      highScoreEl.textContent = highScore;
    }
    overlayTitle.textContent = reason === "gameover" ? "Game Over" : "Mission Complete";
    overlayText.textContent = reason === "gameover"
      ? "All lives lost. Score: " + score + ". Launch again and conquer the void."
      : "Score: " + score + ". Challenge the mission again or connect Pi.";
    startButton.textContent = reason === "gameover" ? "Restart Mission" : "Retry";
    adReviveButton.hidden = reason !== "gameover";
    startButton.hidden = false;
    overlay.classList.remove("hidden");
  }

  async function watchAdAndRevive() {
    if (adInProgress) return;
    adInProgress = true;
    adReviveButton.disabled = true;

    let adCompleted = false;
    try {
      if (window.Pi && window.Pi.Ads && typeof window.Pi.Ads.showAd === "function") {
        const adResult = await window.Pi.Ads.showAd("interstitial");
        adCompleted = adResult && (adResult.result === "AD_CLOSED" || adResult.result === "SUCCESS");
      } else {
        let seconds = 5;
        adReviveButton.textContent = "Ad demo " + seconds + "s";
        const countdown = setInterval(function () {
          seconds -= 1;
          adReviveButton.textContent = seconds > 0 ? "Ad demo " + seconds + "s" : "Ready to restart";
        }, 1000);
        await new Promise(resolve => setTimeout(function () {
          clearInterval(countdown);
          resolve();
        }, 5000));
        adCompleted = true;
      }
    } catch (error) {
      setStatus("Ad viewing failed: " + (error.message || ""));
    }

    adInProgress = false;
    adReviveButton.disabled = false;
    adReviveButton.textContent = "Watch Ad & Restart";
    if (!adCompleted) return;

    lives = 3;
    playerHull = 3;
    invulnerable = 2.5;
    enemyShots = [];
    playerShots = [];
    meteors = [];
    crystals = [];
    player.x = 450;
    player.y = 470;
    player.targetX = 450;
    player.targetY = 470;
    updateHud();
    overlay.classList.add("hidden");
    startButton.hidden = false;
    adReviveButton.hidden = true;
    running = true;
    lastFrame = performance.now();
    requestAnimationFrame(loop);
  }

  adReviveButton.addEventListener("click", watchAdAndRevive);

  function ensureAudio() {
    if (!audioContext) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioCtor) audioContext = new AudioCtor();
    }
    if (audioContext && audioContext.state === "suspended") audioContext.resume();
  }

  function tone(frequency, duration, volume, type, delay, destination, endFrequency) {
    if (!audioContext) return;
    const start = audioContext.currentTime + (delay || 0);
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();
    oscillator.type = type || "sine";
    oscillator.frequency.setValueAtTime(frequency, start);
    if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(4200, start);
    filter.Q.value = 1.2;
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(destination || audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + .03);
  }

  function noise(duration, volume, delay) {
    if (!audioContext) return;
    const length = Math.floor(audioContext.sampleRate * duration);
    const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = audioContext.createBufferSource();
    const gain = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();
    const start = audioContext.currentTime + (delay || 0);
    source.buffer = buffer;
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1200, start);
    filter.frequency.exponentialRampToValueAtTime(180, start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audioContext.destination);
    source.start(start);
  }

  function playSound(type) {
    if (muted) return;
    ensureAudio();
    if (!audioContext) return;
    if (type === "shoot") {
      tone(520, .075, .028, "triangle", 0, null, 980);
      tone(1040, .05, .012, "sine", .018, null, 760);
    } else if (type === "hit") {
      tone(170, .22, .065, "sawtooth", 0, null, 48);
      noise(.16, .025, 0);
    } else if (type === "explosion") {
      tone(92, .58, .10, "sawtooth", 0, null, 24);
      tone(47, .72, .065, "triangle", .03, null, 18);
      noise(.62, .09, 0);
    } else if (type === "crystal") {
      tone(880, .18, .035, "sine", 0, null, 1320);
      tone(1320, .22, .022, "triangle", .065, null, 1760);
      tone(1760, .16, .014, "sine", .13, null, 2200);
    } else if (type === "enemyHit") {
      tone(290, .09, .032, "square", 0, null, 120);
      tone(580, .06, .012, "triangle", .02, null, 260);
    } else if (type === "boss") {
      [55, 82, 110].forEach((frequency, i) => tone(frequency, .8, .07 - i * .012, "sawtooth", i * .08, null, frequency * .45));
      noise(.7, .07, .1);
    } else if (type === "challenge") {
      [523.25, 659.25, 783.99, 1046.5].forEach((frequency, i) =>
        tone(frequency, .42, .045, i % 2 ? "triangle" : "sine", i * .12, null, frequency * 1.02)
      );
    } else {
      tone(130, .18, .05, "sawtooth", 0, null, 55);
    }
  }

  soundToggle.addEventListener("click", function () {
    muted = !muted;
    soundToggle.textContent = muted ? "🔇 Sound OFF" : "🔊 Sound ON";
    soundToggle.setAttribute("aria-pressed", String(!muted));
    if (!muted) {
      ensureAudio();
      playSound("crystal");
    }
  });

  function destroyPlayer() {
    lives -= 1;
    playSound("explosion");
    burst(player.x, player.y, "#ff6d8d");
    if (lives <= 0) {
      updateHud();
      finishGame("gameover");
      return;
    }
    playerHull = 3;
    player.x = 450;
    player.y = 470;
    player.targetX = 450;
    player.targetY = 470;
    invulnerable = 2.5;
    enemyShots = [];
    updateHud();
  }

  function damagePlayer() {
    if (invulnerable > 0 || !running) return;
    noHitTime = 0;
    if (shieldTimer > 0) {
      shieldTimer = 0;
      invulnerable = 1.2;
      playSound("hit");
      burst(player.x, player.y, "#72f1ff");
      return;
    }
    playerHull -= 1;
    invulnerable = 1.1;
    playSound(playerHull <= 0 ? "explosion" : "hit");
    burst(player.x, player.y, "#ff6d8d");
    if (playerHull <= 0) destroyPlayer();
  }

  function spawnMeteor() {
    const r = 14 + Math.random() * 22;
    meteors.push({
      x: r + Math.random() * (canvas.width - r * 2),
      y: -40,
      r,
      vy: 150 + Math.random() * 130 + (45 - timeLeft) * 2,
      vx: (Math.random() - .5) * 50,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - .5) * 2
    });
  }

  function spawnCrystal() {
    crystals.push({
      x: 25 + Math.random() * (canvas.width - 50),
      y: -30,
      r: 12,
      vy: 105 + Math.random() * 70
    });
  }

  function spawnEnemyShip() {
    const types = ["striker", "scatter", "sniper", "pulsar"];
    const type = types[Math.floor(Math.random() * types.length)];
    const entry = Math.random() < .18 ? "top" : (Math.random() < .5 ? "left" : "right");
    const fromLeft = entry === "left";
    const x = entry === "top"
      ? 70 + Math.random() * (canvas.width - 140)
      : (fromLeft ? -35 : canvas.width + 35);
    const y = entry === "top" ? -35 : 45 + Math.random() * 210;
    enemyShips.push({
      x,
      y,
      r: type === "pulsar" ? 26 : 21,
      vx: entry === "top" ? (Math.random() - .5) * 35 : (fromLeft ? 70 + Math.random() * 45 : -(70 + Math.random() * 45)),
      vy: entry === "top" ? 38 + Math.random() * 20 : 0,
      shootTimer: 1 + Math.random() * 1.2,
      ttl: 12 + Math.random() * 4,
      hp: type === "pulsar" ? 4 : (type === "sniper" ? 2 : 3),
      type,
      phase: Math.random() * Math.PI * 2,
      hitFlash: 0
    });
  }

  function spawnBoss(tier) {
    const types = ["eclipse", "hydra", "leviathan"];
    boss = {
      type: types[(tier - 1) % types.length],
      tier,
      x: canvas.width / 2,
      y: 95,
      r: 82,
      vx: 75 + tier * 8,
      hp: 70 + tier * 35,
      maxHp: 70 + tier * 35,
      shootTimer: 1.2,
      phase: 0,
      hitFlash: 0
    };
    bossActive = true;
    enemyShips = [];
    enemyShots = [];
  }

  function checkBossProgress() {
    if (bossActive) return;
    const nextTier = bossesTriggered + 1;
    if (score >= nextTier * 10000) {
      spawnBoss(nextTier);
      playSound("boss");
    }
  }

  function bossAttack() {
    if (!boss) return;
    const dx = player.x - boss.x;
    const dy = player.y - boss.y;
    const baseAngle = Math.atan2(dy, dx);
    if (boss.type === "eclipse") {
      [-0.22, 0, 0.22].forEach(offset => addEnemyShot(boss, baseAngle + offset, 250, "sniper", 8));
    } else if (boss.type === "hydra") {
      [-0.55, -0.28, 0, 0.28, 0.55].forEach(offset => addEnemyShot(boss, baseAngle + offset, 210, "scatter", 7));
    } else {
      for (let i = 0; i < 16; i++) addEnemyShot(boss, i / 16 * Math.PI * 2 + boss.phase, 170, "pulse", 8);
    }
  }

  function addEnemyShot(enemy, angle, speed, kind, r) {
    enemyShots.push({
      x: enemy.x,
      y: enemy.y + 18,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: r || 5,
      kind: kind || "bolt",
      ttl: 7
    });
  }

  function enemyAttack(enemy) {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const length = Math.max(1, Math.hypot(dx, dy));
    const baseAngle = Math.atan2(dy, dx);
    if (enemy.type === "scatter") {
      [-0.34, 0, 0.34].forEach(offset => addEnemyShot(enemy, baseAngle + offset, 210, "scatter", 6));
    } else if (enemy.type === "sniper") {
      addEnemyShot(enemy, baseAngle, 360, "sniper", 4);
    } else if (enemy.type === "pulsar") {
      for (let i = 0; i < 10; i++) addEnemyShot(enemy, i / 10 * Math.PI * 2, 155 + (i % 2) * 18, "pulse", 7);
    } else {
      addEnemyShot(enemy, baseAngle, 230, "bolt", 5);
      if (Math.random() < .25) addEnemyShot(enemy, baseAngle + (Math.random() - .5) * .18, 230, "bolt", 5);
    }
  }

  function firePlayerShot() {
    playSound("shoot");
    if (spreadTimer > 0) {
      [-0.18, 0, 0.18].forEach(angle => playerShots.push({
        x: player.x, y: player.y - 22,
        vx: Math.sin(angle) * 620, vy: -Math.cos(angle) * 620,
        r: 4, ttl: 2
      }));
    } else {
      playerShots.push(
        { x: player.x - 10, y: player.y - 22, vx: 0, vy: -620, r: 4, ttl: 2 },
        { x: player.x + 10, y: player.y - 22, vx: 0, vy: -620, r: 4, ttl: 2 }
      );
    }
    burst(player.x, player.y - 26, "#b9a7ff");
  }

  function spawnPowerup() {
    const types = ["rapid", "spread", "shield", "magnet", "score"];
    powerups.push({
      x: 35 + Math.random() * (canvas.width - 70),
      y: -25,
      r: 16,
      vy: 85 + Math.random() * 35,
      type: types[Math.floor(Math.random() * types.length)],
      phase: Math.random() * Math.PI * 2
    });
  }

  function update(dt) {
    timeLeft -= dt;
    noHitTime += dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      updateHud();
      finishGame();
      return;
    }

    let dx = 0;
    let dy = 0;
    if (keys.ArrowLeft || keys.a) dx -= 1;
    if (keys.ArrowRight || keys.d) dx += 1;
    if (keys.ArrowUp || keys.w) dy -= 1;
    if (keys.ArrowDown || keys.s) dy += 1;
    if (dx || dy) {
      const length = Math.hypot(dx, dy);
      player.targetX += dx / length * 330 * dt;
      player.targetY += dy / length * 330 * dt;
    }
    player.targetX = Math.max(22, Math.min(canvas.width - 22, player.targetX));
    player.targetY = Math.max(22, Math.min(canvas.height - 22, player.targetY));
    player.x += (player.targetX - player.x) * Math.min(1, dt * 12);
    player.y += (player.targetY - player.y) * Math.min(1, dt * 12);

    spawnTimer -= dt;
    crystalTimer -= dt;
    enemyTimer -= dt;
    playerFireTimer -= dt;
    comboTimer -= dt;
    invulnerable -= dt;
    rapidTimer -= dt;
    spreadTimer -= dt;
    shieldTimer -= dt;
    magnetTimer -= dt;
    multiplierTimer -= dt;
    powerSpawnTimer -= dt;
    if ((firing || keys[" "] || keys.Space) && playerFireTimer <= 0) {
      firePlayerShot();
      playerFireTimer = rapidTimer > 0 ? .075 : .16;
    }
    if (powerSpawnTimer <= 0) {
      spawnPowerup();
      powerSpawnTimer = 9 + Math.random() * 7;
    }
    if (spawnTimer <= 0) {
      spawnMeteor();
      spawnTimer = Math.max(.28, .78 - (45 - timeLeft) * .006) * (.75 + Math.random() * .5);
    }
    if (crystalTimer <= 0) {
      spawnCrystal();
      crystalTimer = .7 + Math.random() * .75;
    }
    if (!bossActive && enemyTimer <= 0) {
      const count = 2 + Math.floor((45 - timeLeft) / 18) + (Math.random() < .28 ? 1 : 0);
      for (let i = 0; i < count; i++) spawnEnemyShip();
      enemyTimer = Math.max(2.2, 5 - (45 - timeLeft) * .035) + Math.random() * 1.8;
    }
    if (bossActive && boss) {
      boss.phase += dt;
      boss.x += boss.vx * dt;
      if (boss.x < boss.r + 20 || boss.x > canvas.width - boss.r - 20) boss.vx *= -1;
      boss.y = 95 + Math.sin(boss.phase * 1.3) * 24;
      boss.hitFlash -= dt;
      boss.shootTimer -= dt;
      if (boss.shootTimer <= 0) {
        bossAttack();
        boss.shootTimer = boss.type === "leviathan" ? 1.7 : (boss.type === "hydra" ? 1.15 : 1.45);
      }
    }
    if (comboTimer <= 0) combo = 1;

    meteors.forEach(m => { m.y += m.vy * dt; m.x += m.vx * dt; m.rotation += m.spin * dt; });
    crystals.forEach(c => { c.y += c.vy * dt; });
    powerups.forEach(item => {
      item.y += item.vy * dt;
      item.phase += dt * 3;
      if (magnetTimer > 0) {
        const dx = player.x - item.x;
        const dy = player.y - item.y;
        if (Math.hypot(dx, dy) < 220) {
          item.x += dx * dt * 2.4;
          item.y += dy * dt * 2.4;
        }
      }
    });
    enemyShips.forEach(enemy => {
      enemy.x += enemy.vx * dt;
      enemy.y += enemy.vy * dt;
      enemy.y += Math.sin(performance.now() / 500 + enemy.phase) * 18 * dt;
      enemy.shootTimer -= dt;
      enemy.ttl -= dt;
      enemy.hitFlash -= dt;
      if (enemy.shootTimer <= 0) {
        enemyAttack(enemy);
        enemy.shootTimer = enemy.type === "pulsar" ? 2.8 : (enemy.type === "sniper" ? 2.0 : 1.25 + Math.random() * .7);
      }
    });
    enemyShots.forEach(shot => {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.ttl -= dt;
    });
    playerShots.forEach(shot => {
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.ttl -= dt;
    });
    meteors = meteors.filter(m => m.y < canvas.height + 50);
    crystals = crystals.filter(c => c.y < canvas.height + 40);
    powerups = powerups.filter(item => item.y < canvas.height + 40);
    enemyShips = enemyShips.filter(enemy =>
      enemy.hp > 0 &&
      enemy.ttl > 0 &&
      enemy.x > -90 &&
      enemy.x < canvas.width + 90
    );
    enemyShots = enemyShots.filter(shot =>
      shot.ttl > 0 &&
      shot.x > -30 &&
      shot.x < canvas.width + 30 &&
      shot.y > -30 &&
      shot.y < canvas.height + 30
    );
    playerShots = playerShots.filter(shot => shot.ttl > 0 && shot.y > -30);

    for (let i = playerShots.length - 1; i >= 0; i--) {
      const shot = playerShots[i];
      let hit = false;
      if (bossActive && boss && Math.hypot(shot.x - boss.x, shot.y - boss.y) < shot.r + boss.r) {
        boss.hp -= 1;
        boss.hitFlash = .12;
        hit = true;
        burst(shot.x, shot.y, "#d8ccff");
        playSound("enemyHit");
        if (boss.hp <= 0) {
          score += 2500;
          playSound("explosion");
          burst(boss.x, boss.y, "#ff9abd");
          bossesTriggered += 1;
          bossActive = false;
          boss = null;
          checkBossProgress();
        }
      }
      for (const enemy of enemyShips) {
        if (hit) break;
        if (Math.hypot(shot.x - enemy.x, shot.y - enemy.y) < shot.r + enemy.r) {
          enemy.hp -= 1;
          enemy.hitFlash = .12;
          hit = true;
          burst(shot.x, shot.y, "#d8ccff");
          playSound("enemyHit");
          if (enemy.hp <= 0) {
            score += (enemy.type === "pulsar" ? 600 : 350) * (multiplierTimer > 0 ? 2 : 1);
            enemiesDestroyed += 1;
            playSound("explosion");
            burst(enemy.x, enemy.y, "#ff9abd");
          }
          break;
        }
      }
      if (hit) playerShots.splice(i, 1);
    }

    for (let i = crystals.length - 1; i >= 0; i--) {
      if (Math.hypot(crystals[i].x - player.x, crystals[i].y - player.y) < crystals[i].r + player.r) {
        crystals.splice(i, 1);
        combo = comboTimer > 0 ? Math.min(5, combo + 1) : 1;
        comboTimer = 1.8;
        score += 100 * combo * (multiplierTimer > 0 ? 2 : 1);
        crystalsCollected += 1;
        playSound("crystal");
        burst(player.x, player.y, "#63d8ff");
      }
    }

    for (let i = powerups.length - 1; i >= 0; i--) {
      const item = powerups[i];
      if (Math.hypot(item.x - player.x, item.y - player.y) < item.r + player.r) {
        powerups.splice(i, 1);
        if (item.type === "rapid") rapidTimer = 10;
        if (item.type === "spread") spreadTimer = 10;
        if (item.type === "shield") { shieldTimer = 12; invulnerable = Math.max(invulnerable, 12); }
        if (item.type === "magnet") magnetTimer = 12;
        if (item.type === "score") { score += 1500; multiplierTimer = 8; playSound("crystal"); }
        if (item.type !== "score") playSound("crystal");
        burst(item.x, item.y, "#f4d76a");
      }
    }

    const activePowers = [
      rapidTimer > 0 ? "Rapid " + rapidTimer.toFixed(1) + "s" : "",
      spreadTimer > 0 ? "Spread " + spreadTimer.toFixed(1) + "s" : "",
      shieldTimer > 0 ? "Shield " + shieldTimer.toFixed(1) + "s" : "",
      magnetTimer > 0 ? "Magnet " + magnetTimer.toFixed(1) + "s" : "",
      multiplierTimer > 0 ? "Score×2 " + multiplierTimer.toFixed(1) + "s" : ""
    ].filter(Boolean);
    powerStatus.hidden = activePowers.length === 0;
    powerText.textContent = activePowers.join(" · ") || "None";

    if (invulnerable <= 0) {
      for (const meteor of meteors) {
        if (Math.hypot(meteor.x - player.x, meteor.y - player.y) < meteor.r + player.r - 5) {
          score = Math.max(0, score - 250);
          combo = 1;
          damagePlayer();
          break;
        }
      }
      for (const enemy of enemyShips) {
        if (Math.hypot(enemy.x - player.x, enemy.y - player.y) < enemy.r + player.r - 4) {
          score = Math.max(0, score - 250);
          combo = 1;
          enemy.hp = 0;
          damagePlayer();
          break;
        }
      }
      if (bossActive && boss && Math.hypot(boss.x - player.x, boss.y - player.y) < boss.r + player.r - 18) {
        score = Math.max(0, score - 500);
        combo = 1;
        damagePlayer();
      }
      for (let i = enemyShots.length - 1; i >= 0; i--) {
        const shot = enemyShots[i];
        if (Math.hypot(shot.x - player.x, shot.y - player.y) < shot.r + player.r - 5) {
          enemyShots.splice(i, 1);
          score = Math.max(0, score - 250);
          combo = 1;
          damagePlayer();
          break;
        }
      }
    }
    particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
    particles = particles.filter(p => p.life > 0);
    checkBossProgress();
    updateChallenges();
    updateHud();
  }

  function burst(x, y, color) {
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 35 + Math.random() * 95;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: .55, color });
    }
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const space = ctx.createRadialGradient(680, 120, 20, 680, 120, 760);
    space.addColorStop(0, "#27216b");
    space.addColorStop(.28, "#11183d");
    space.addColorStop(.68, "#070a20");
    space.addColorStop(1, "#02040d");
    ctx.fillStyle = space;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const nebulae = [
      [170, 175, 210, "rgba(90, 78, 220, .16)", "rgba(238, 90, 190, .05)"],
      [760, 390, 260, "rgba(42, 181, 220, .13)", "rgba(88, 70, 220, .04)"],
      [470, 70, 170, "rgba(225, 95, 170, .11)", "rgba(87, 138, 245, .03)"]
    ];
    for (const [x, y, r, inner, outer] of nebulae) {
      const cloud = ctx.createRadialGradient(x, y, 5, x, y, r);
      cloud.addColorStop(0, inner);
      cloud.addColorStop(.45, outer);
      cloud.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = cloud;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.25, r * .48, -.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    const starDrift = performance.now() * .006;
    for (let i = 0; i < 115; i++) {
      const seed = i * 47.73;
      const x = (seed * 7.1) % canvas.width;
      const y = (seed * 3.7 + starDrift * (i % 3 + 1)) % canvas.height;
      const twinkle = .45 + Math.abs(Math.sin(performance.now() / (900 + i * 13) + i)) * .55;
      ctx.globalAlpha = twinkle;
      ctx.fillStyle = i % 17 === 0 ? "#8edcff" : (i % 11 === 0 ? "#ffd6ef" : "#ffffff");
      const size = i % 19 === 0 ? 2 : (i % 7 === 0 ? 1.35 : .75);
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
      if (i % 23 === 0) {
        ctx.fillRect(x - 4, y, 8, .5);
        ctx.fillRect(x, y - 4, .5, 8);
      }
    }
    ctx.globalAlpha = 1;

    for (const c of crystals) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(performance.now() / 600);
      ctx.fillStyle = "#63d8ff";
      ctx.shadowColor = "#63d8ff";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(0, -14); ctx.lineTo(10, 0); ctx.lineTo(0, 14); ctx.lineTo(-10, 0); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    const powerColors = {
      rapid: "#ffcf5a", spread: "#ff78d1", shield: "#72f1ff",
      magnet: "#a78cff", score: "#fff36b"
    };
    const powerGlyphs = { rapid: "R", spread: "W", shield: "S", magnet: "M", score: "★" };
    for (const item of powerups) {
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(Math.sin(item.phase) * .18);
      ctx.fillStyle = powerColors[item.type];
      ctx.shadowColor = powerColors[item.type];
      ctx.shadowBlur = 18;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = i / 6 * Math.PI * 2;
        const x = Math.cos(angle) * item.r;
        const y = Math.sin(angle) * item.r;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#15152f";
      ctx.font = "800 13px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(powerGlyphs[item.type], 0, 1);
      ctx.restore();
    }

    for (const m of meteors) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.rotation);

      ctx.save();
      ctx.translate(-m.r * .55, -m.r * .7);
      ctx.rotate(-.5);
      const trail = ctx.createLinearGradient(0, 0, -m.r * 2.8, -m.r * 1.7);
      trail.addColorStop(0, "rgba(255, 188, 96, .58)");
      trail.addColorStop(.35, "rgba(255, 95, 82, .18)");
      trail.addColorStop(1, "rgba(255, 95, 82, 0)");
      ctx.fillStyle = trail;
      ctx.beginPath();
      ctx.moveTo(0, -m.r * .3);
      ctx.lineTo(-m.r * 3.4, -m.r * 2.1);
      ctx.lineTo(-m.r * 2.8, m.r * .8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const rock = ctx.createRadialGradient(-m.r * .32, -m.r * .38, m.r * .08, 0, 0, m.r * 1.12);
      rock.addColorStop(0, "#ddd0bd");
      rock.addColorStop(.16, "#918b83");
      rock.addColorStop(.58, "#514d51");
      rock.addColorStop(.82, "#302f38");
      rock.addColorStop(1, "#171823");
      ctx.fillStyle = rock;
      ctx.strokeStyle = "#77717a";
      ctx.lineWidth = 2;
      ctx.shadowColor = "rgba(255, 150, 90, .3)";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      for (let i = 0; i < 11; i++) {
        const a = i / 11 * Math.PI * 2;
        const rr = m.r * (.72 + ((i * 37 + m.r * 5) % 23) / 100);
        const x = Math.cos(a) * rr;
        const y = Math.sin(a) * rr;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = "rgba(24, 21, 29, .72)";
      ctx.beginPath();
      ctx.ellipse(-m.r * .18, m.r * .12, m.r * .19, m.r * .13, .5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(m.r * .28, -m.r * .22, m.r * .12, m.r * .09, -.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(214, 194, 174, .25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-m.r * .5, -m.r * .1);
      ctx.quadraticCurveTo(-m.r * .1, m.r * .25, m.r * .42, m.r * .05);
      ctx.stroke();
      ctx.restore();
    }

    if (bossActive && boss) {
      ctx.save();
      ctx.translate(boss.x, boss.y);
      const bossColors = boss.type === "eclipse"
        ? ["#3b1d68", "#d78cff", "#ff66bd"]
        : (boss.type === "hydra" ? ["#733124", "#ff9d45", "#ff3c52"] : ["#123f50", "#57e6da", "#4f72ff"]);
      ctx.fillStyle = boss.hitFlash > 0 ? "#ffffff" : bossColors[0];
      ctx.strokeStyle = bossColors[1];
      ctx.lineWidth = 5;
      ctx.shadowColor = bossColors[2];
      ctx.shadowBlur = 28;
      ctx.beginPath();
      ctx.moveTo(0, -72);
      ctx.lineTo(58, -40);
      ctx.lineTo(88, 5);
      ctx.lineTo(58, 48);
      ctx.lineTo(18, 31);
      ctx.lineTo(0, 72);
      ctx.lineTo(-18, 31);
      ctx.lineTo(-58, 48);
      ctx.lineTo(-88, 5);
      ctx.lineTo(-58, -40);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#090b20";
      ctx.beginPath();
      ctx.ellipse(0, 2, 31, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bossColors[1];
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(0, 0, 10 + Math.sin(performance.now() / 180) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "rgba(3, 5, 18, .82)";
      ctx.fillRect(canvas.width / 2 - 180, 18, 360, 12);
      ctx.fillStyle = bossColors[1];
      ctx.fillRect(canvas.width / 2 - 178, 20, 356 * Math.max(0, boss.hp / boss.maxHp), 8);
      ctx.fillStyle = "#fff";
      ctx.font = "700 12px system-ui";
      ctx.textAlign = "center";
      ctx.fillText("보스 " + boss.tier + " · " + boss.type.toUpperCase(), canvas.width / 2, 13);
      ctx.textAlign = "start";
    }

    for (const enemy of enemyShips) {
      ctx.save();
      ctx.translate(enemy.x, enemy.y);
      ctx.scale(enemy.vx > 0 ? 1 : -1, 1);
      const enemyColors = {
        striker: ["#ff5f78", "#ffb1bd", "#ff3b67"],
        scatter: ["#ff9d45", "#ffd28a", "#ff7626"],
        sniper: ["#bd67ff", "#dfafff", "#8b34ff"],
        pulsar: ["#39d7bd", "#a2ffe9", "#20a98e"]
      };
      const colors = enemyColors[enemy.type] || enemyColors.striker;
      ctx.fillStyle = enemy.hitFlash > 0 ? "#ffffff" : colors[0];
      ctx.strokeStyle = colors[1];
      ctx.lineWidth = 2.5;
      ctx.shadowColor = colors[2];
      ctx.shadowBlur = 12;
      if (enemy.type === "pulsar") {
        ctx.beginPath();
        ctx.arc(0, 0, 23, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-31, 0); ctx.lineTo(-10, 0);
        ctx.moveTo(31, 0); ctx.lineTo(10, 0);
        ctx.moveTo(0, -31); ctx.lineTo(0, -10);
        ctx.moveTo(0, 31); ctx.lineTo(0, 10);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(enemy.type === "sniper" ? 32 : 25, 0);
        ctx.lineTo(enemy.type === "scatter" ? -8 : -18, enemy.type === "scatter" ? 24 : 18);
        ctx.lineTo(-8, 5);
        ctx.lineTo(-20, 0);
        ctx.lineTo(-8, -5);
        ctx.lineTo(enemy.type === "scatter" ? -8 : -18, enemy.type === "scatter" ? -24 : -18);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = "#6ef0ff";
      ctx.beginPath();
      ctx.arc(enemy.type === "pulsar" ? 0 : 3, 0, enemy.type === "pulsar" ? 8 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const shot of enemyShots) {
      const shotColors = { bolt: "#ffcf5a", scatter: "#ff9d45", sniper: "#d68cff", pulse: "#58f0d2" };
      ctx.fillStyle = shotColors[shot.kind] || "#ffcf5a";
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = shot.kind === "sniper" ? 16 : 10;
      ctx.beginPath();
      ctx.ellipse(shot.x, shot.y, shot.r * (shot.kind === "sniper" ? 1.8 : 1), shot.r,
        Math.atan2(shot.vy, shot.vx), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    ctx.fillStyle = "#eff1ff";
    ctx.shadowColor = "#b9a7ff";
    ctx.shadowBlur = 12;
    for (const shot of playerShots) {
      ctx.beginPath();
      ctx.ellipse(shot.x, shot.y, 3, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, 3, 3);
    }
    ctx.globalAlpha = 1;

    if (invulnerable > 0 && Math.floor(invulnerable * 12) % 2 === 0) ctx.globalAlpha = .35;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.shadowColor = "#8f83ff";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#dfe4ff";
    ctx.strokeStyle = "#9b8cff";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -30); ctx.lineTo(9, -10); ctx.lineTo(27, 12); ctx.lineTo(12, 8);
    ctx.lineTo(7, 21); ctx.lineTo(0, 13); ctx.lineTo(-7, 21); ctx.lineTo(-12, 8);
    ctx.lineTo(-27, 12); ctx.lineTo(-9, -10); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#181d46";
    ctx.beginPath();
    ctx.moveTo(0, -20); ctx.lineTo(7, 4); ctx.lineTo(0, 9); ctx.lineTo(-7, 4); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#63d8ff";
    ctx.shadowColor = "#63d8ff";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(0, -16); ctx.lineTo(4, 1); ctx.lineTo(0, 6); ctx.lineTo(-4, 1); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#54d7ff";
    ctx.beginPath();
    ctx.moveTo(-6, 14); ctx.lineTo(0, 34 + Math.random() * 10); ctx.lineTo(6, 14); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.strokeStyle = "rgba(122, 225, 255, .7)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -2, 31 + Math.sin(performance.now() / 180) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  function loop(now) {
    if (!running) {
      draw();
      return;
    }
    const dt = Math.min(.033, (now - lastFrame) / 1000 || 0);
    lastFrame = now;
    update(dt);
    draw();
    if (running) requestAnimationFrame(loop);
  }

  function updateHud() {
    scoreEl.textContent = score;
    comboEl.textContent = "×" + combo;
    timerEl.textContent = timeLeft.toFixed(1);
    livesEl.textContent = lives;
  }

  function updateChallenges() {
    const values = [
      [Math.min(crystalsCollected, 12), 12],
      [Math.min(enemiesDestroyed, 10), 10],
      [Math.min(noHitTime, 20), 20]
    ];
    const cards = [challenge1, challenge2, challenge3];
    values.forEach((value, index) => {
      const complete = value[0] >= value[1];
      challengeComplete[index] = complete;
      cards[index].classList.toggle("complete", complete);
      cards[index].querySelector("strong").textContent = index === 2
        ? value[0].toFixed(1) + " / " + value[1] + "s"
        : value[0] + " / " + value[1];
    });
    if (challengeComplete.every(Boolean) && !challengeBonusAwarded) {
      challengeBonusAwarded = true;
      score += 3000;
      playSound("challenge");
      burst(player.x, player.y, "#fff36b");
    }
  }

  window.addEventListener("keydown", function (event) {
    keys[event.key] = true;
    keys[event.key.toLowerCase()] = true;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) event.preventDefault();
  });
  window.addEventListener("keyup", function (event) {
    keys[event.key] = false;
    keys[event.key.toLowerCase()] = false;
  });

  document.querySelectorAll("[data-control]").forEach(function (button) {
    const control = button.dataset.control;
    function press(event) {
      event.preventPreventDefault?.();
      event.preventDefault();
      keys[control] = true;
      if (control === " ") firing = true;
      button.classList.add("active");
    }
    function release(event) {
      event?.preventDefault();
      keys[control] = false;
      if (control === " ") firing = false;
      button.classList.remove("active");
    }
    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("pointerleave", release);
  });

  function pointerMove(event) {
    const rect = canvas.getBoundingClientRect();
    const source = event.touches ? event.touches[0] : event;
    if (!source) return;
    player.targetX = (source.clientX - rect.left) * (canvas.width / rect.width);
    player.targetY = (source.clientY - rect.top) * (canvas.height / rect.height);
  }
  canvas.addEventListener("mousemove", pointerMove);
  canvas.addEventListener("touchmove", function (event) { event.preventDefault(); pointerMove(event); }, { passive: false });
  canvas.addEventListener("mousedown", function () { firing = true; });
  window.addEventListener("mouseup", function () { firing = false; });
  canvas.addEventListener("touchstart", function (event) { firing = true; pointerMove(event); }, { passive: true });
  canvas.addEventListener("touchend", function () { firing = false; });

  async function callPaymentServer(action, paymentId, body) {
    const apiBase = (window.PI_ORBIT_API_BASE || "").replace(/\/$/, "");
    const response = await fetch(apiBase + "/api/payments/" + encodeURIComponent(paymentId) + "/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {})
    });
    const data = await response.json().catch(function () { return {}; });
    if (!response.ok) throw new Error(data.error || "Payment server rejected the request (" + response.status + ")");
    return data;
  }

  document.querySelector("#shieldButton").addEventListener("click", function () {
    if (!piInitialized) {
      setStatus("결제 SDK를 사용할 수 없습니다. Pi Browser에서 앱을 열거나 ?sandbox=true로 샌드박스 테스트를 확인하세요.");
      return;
    }
    try {
      window.Pi.createPayment({
        amount: 0.01,
        memo: "Pi Orbit shield demo",
        metadata: { game: "pi-orbit", item: "shield-demo" }
      }, {
        onReadyForServerApproval: async function (paymentId) {
          setStatus("결제 서버 승인 요청 중: " + paymentId);
          try {
            await callPaymentServer("approve", paymentId);
            setStatus("결제가 서버에서 승인되었습니다: " + paymentId);
          } catch (error) {
            setStatus("결제 승인 실패: " + error.message);
          }
        },
        onReadyForServerCompletion: async function (paymentId, txid) {
          setStatus("결제 완료 확인 중: " + paymentId);
          try {
            await callPaymentServer("complete", paymentId, { txid: txid });
            setStatus("결제가 완료되었습니다. Shield Demo가 활성화됩니다.");
          } catch (error) {
            setStatus("결제 완료 실패: " + error.message);
          }
        },
        onCancel: function (paymentId) {
          setStatus("결제가 취소되었습니다: " + paymentId);
        },
        onError: function (error, payment) {
          setStatus("결제 오류: " + (error && error.message ? error.message : "알 수 없는 오류") + (payment ? " (" + payment.identifier + ")" : ""));
        }
      });
    } catch (error) {
      setStatus("결제 생성 실패: " + (error.message || "알 수 없는 오류"));
    }
  });

  document.querySelector("#howButton").addEventListener("click", function () {
    document.querySelector("#infoDialog").showModal();
  });
  document.querySelector("#closeDialog").addEventListener("click", function () {
    document.querySelector("#infoDialog").close();
  });

  draw();
})();
