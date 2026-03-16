let money = 0, workerLv = 1, cannonCharge = 0, gameActive = false, gameTime = 0;
let playerHP = 2000, enemyHP = 2000, currentStage = null;
const playerUnits = [], enemyUnits = [], cooldowns = {};
let nekokan = 1000, ownedCats = { 'normal': 1 }, currentDeck = [];
const isTouchDevice = window.matchMedia('(hover: none) and (pointer: coarse)').matches || ('ontouchstart' in window);

function loadGameData() {
    const savedN = localStorage.getItem('nekokan');
    nekokan = savedN ? parseInt(savedN) : 1000;
    const savedC = localStorage.getItem('ownedCats');
    ownedCats = savedC ? JSON.parse(savedC) : { 'normal': 1 };
    const savedD = localStorage.getItem('currentDeck');
    currentDeck = savedD ? JSON.parse(savedD) : DEFAULT_DECK.slice();
    document.getElementById('nekokan-val').innerText = nekokan;
}

function saveDeck() {
    localStorage.setItem('currentDeck', JSON.stringify(currentDeck));
}

function resizeApp() {
    const app = document.getElementById('app');
    const isMobile = window.innerWidth <= 768;
    
    if (isMobile) {
        // スマホ版: スケーリングなし（100%で画面全体使用）
        app.style.transform = 'scale(1)';
    } else {
        // PC版: 既存のスケーリングロジック
        const scale = Math.min(window.innerWidth / 1000, window.innerHeight / 720, 1);
        app.style.transform = `scale(${scale})`;
    }
}

function showStageSelect() {
    document.getElementById('common-header').style.display = 'block';
    document.getElementById('home-menu').style.display = 'none';
    document.getElementById('stage-menu').style.display = 'flex';
    const container = document.getElementById('stage-list-container');
    container.innerHTML = '';
    STAGE_DATA.forEach(stage => {
        const btn = document.createElement('div');
        btn.className = 'w-full bg-gray-700 hover:bg-gray-800 text-white font-bold py-3 px-4 rounded border-b-4 border-gray-900 active:border-b-0 active:translate-y-1 mb-2 cursor-pointer flex justify-between items-center transition-all';
        btn.onclick = () => initBattle(stage.id);
        btn.innerHTML = `<span>${stage.name}</span><span class="text-yellow-400 font-bold">出撃 ▶</span>`;
        container.appendChild(btn);
    });
}

function showHome() {
    document.getElementById('common-header').style.display = 'block';
    document.getElementById('home-menu').style.display = 'flex';
    document.getElementById('stage-menu').style.display = 'none';
    document.getElementById('deck-menu').style.display = 'none';
}

function showDeckEdit() {
    // ガチャ後の最新所持状況を編成画面に反映
    loadGameData();
    document.getElementById('common-header').style.display = 'block';
    document.getElementById('home-menu').style.display = 'none';
    document.getElementById('deck-menu').style.display = 'flex';
    
    // グローバルな編成配列を毎回再構築して表示を同期
    window.deck = new Array(10).fill(null);
    const ownedDeck = currentDeck.filter(catId => ownedCats[catId]);
    ownedDeck.forEach((catId, idx) => {
        if (idx < 10) window.deck[idx] = catId;
    });
    selectedSlotIndex = null;
    selectedCatId = null;
    
    renderDeck();
    renderCats();
}

function hideDeckEdit() {
    showHome();
}

// ===== ドラッグ&ドロップ機能 =====

let draggedCatId = null;
let draggedSlotIndex = null;
let selectedSlotIndex = null;
let selectedCatId = null;

function placeCatInSlot(catId, targetSlotIndex) {
    const prevIndex = window.deck.indexOf(catId);
    if (prevIndex === targetSlotIndex) return;
    if (prevIndex !== -1) window.deck[prevIndex] = null;
    window.deck[targetSlotIndex] = catId;
}

function handleSlotTap(slotIndex) {
    if (!isTouchDevice) return;

    if (selectedCatId) {
        placeCatInSlot(selectedCatId, slotIndex);
        selectedCatId = null;
        selectedSlotIndex = null;
        renderDeck();
        renderCats();
        return;
    }

    if (selectedSlotIndex === null) {
        selectedSlotIndex = slotIndex;
    } else {
        const temp = window.deck[selectedSlotIndex];
        window.deck[selectedSlotIndex] = window.deck[slotIndex];
        window.deck[slotIndex] = temp;
        selectedSlotIndex = null;
    }

    renderDeck();
}

function handleCatTap(catId) {
    if (!isTouchDevice) return;

    if (selectedSlotIndex !== null) {
        placeCatInSlot(catId, selectedSlotIndex);
        selectedSlotIndex = null;
        selectedCatId = null;
        renderDeck();
        renderCats();
        return;
    }

    const emptyIdx = window.deck.indexOf(null);
    if (emptyIdx !== -1) {
        placeCatInSlot(catId, emptyIdx);
        selectedCatId = null;
        renderDeck();
        renderCats();
        return;
    }

    selectedCatId = (selectedCatId === catId) ? null : catId;
    renderCats();
}

function renderDeck() {
    const deckEl = document.getElementById('deck');
    deckEl.innerHTML = '';
    
    for (let i = 0; i < 10; i++) {
        const slot = document.createElement('div');
        slot.className = 'slot';
        slot.id = `slot-${i}`;
        slot.draggable = !isTouchDevice;
        
        const catId = window.deck[i];
        if (catId) {
            const cat = CATS.find(c => c.id === catId);
            if (cat) {
                slot.innerHTML = `<img src="${cat.img}" alt="${cat.name}">`;
                slot.dataset.catId = catId;
                slot.dataset.slotIndex = i;
            }
        } else {
            slot.classList.add('empty');
            slot.textContent = '';
            slot.dataset.slotIndex = i;
        }

        if (selectedSlotIndex === i) {
            slot.classList.add('selected');
        }
        
        // ドラッグイベント
        slot.addEventListener('dragstart', handleDragStart);
        slot.addEventListener('dragover', handleDragOver);
        slot.addEventListener('drop', handleDrop);
        slot.addEventListener('dragleave', handleDragLeave);
        slot.addEventListener('dragend', handleDragEnd);
        slot.addEventListener('click', () => handleSlotTap(i));
        
        deckEl.appendChild(slot);
    }
}

function renderCats() {
    const catListEl = document.getElementById('cat-list');
    catListEl.innerHTML = '';
    
    CATS.forEach(cat => {
        if (!ownedCats[cat.id]) return;
        
        const card = document.createElement('div');
        card.className = 'cat-card';
        card.draggable = !isTouchDevice;
        card.innerHTML = `<img src="${cat.img}" alt="${cat.name}">`;
        card.dataset.catId = cat.id;
        if (selectedCatId === cat.id) card.classList.add('selected');
        
        // ドラッグイベント
        card.addEventListener('dragstart', handleDragStart);
        card.addEventListener('dragend', handleDragEnd);
        card.addEventListener('click', () => handleCatTap(cat.id));
        
        catListEl.appendChild(card);
    });
}

function handleDragStart(e) {
    draggedCatId = this.dataset.catId;
    draggedSlotIndex = this.dataset.slotIndex;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', this.innerHTML);
    this.style.opacity = '0.5';
}

function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    this.classList.add('drag-over');
}

function handleDragLeave(e) {
    this.classList.remove('drag-over');
}

function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    this.classList.remove('drag-over');
    
    const targetSlotIndex = parseInt(this.dataset.slotIndex);
    
    if (draggedSlotIndex !== undefined) {
        // スロット → スロット: 入れ替え
        const fromIndex = parseInt(draggedSlotIndex, 10);
        const temp = window.deck[fromIndex];
        window.deck[fromIndex] = window.deck[targetSlotIndex];
        window.deck[targetSlotIndex] = temp;
    } else if (draggedCatId) {
        // キャラ一覧 → スロット: 配置
        placeCatInSlot(draggedCatId, targetSlotIndex);
    }
    
    renderDeck();
}

function handleDragEnd(e) {
    this.style.opacity = '1';
    draggedCatId = null;
    draggedSlotIndex = null;
    document.querySelectorAll('.slot').forEach(slot => slot.classList.remove('drag-over'));
}

function confirmDeck() {
    // window.deck配列からnullを除いてcurrentDeckに保存
    currentDeck = window.deck.filter(id => id !== null);
    
    if (currentDeck.length === 0) {
        alert('最低1体は編成してください');
        return;
    }
    
    saveDeck();
    alert(`${currentDeck.length}体の編成を保存しました`);
    hideDeckEdit();
}

function initBattle(stageId) {
    loadGameData();
    currentStage = JSON.parse(JSON.stringify(STAGE_DATA[stageId]));
    document.getElementById('common-header').style.display = 'none';
    document.getElementById('start-overlay').style.display = 'none';
    document.getElementById('battle-ui').style.display = 'flex';
    document.getElementById('game-container').style.background = currentStage.bg;
    enemyHP = currentStage.enemyBaseHp; playerHP = 2000; money = 0; workerLv = 1; gameTime = 0;
    playerUnits.length = 0; enemyUnits.length = 0;
    
    // バトルのたびにクールタイムをリセット
    CATS.forEach(cat => cooldowns[cat.id] = 0);

    document.getElementById('p-hp-text').innerText = `${playerHP} / 2000`;
    document.getElementById('e-hp-text').innerText = `${enemyHP} / ${currentStage.enemyBaseHp}`;
    
    document.querySelectorAll('.unit, .damage-pop').forEach(el => el.remove());
    gameActive = true;
    initDeckUI();
    updateLoop();
}

function updateLoop() {
    if (!gameActive) return;
    gameTime += 16;
    let maxM = 1000 + (workerLv * 1000);
    money = Math.min(maxM, money + (0.2 + workerLv * 0.3));
    document.getElementById('money').innerText = Math.floor(money);
    document.getElementById('max-m').innerText = maxM;
    const lvEl = document.getElementById('w-lv');
    if (lvEl) lvEl.innerText = workerLv;
    const costEl = document.getElementById('w-cost');
    if (costEl) costEl.innerText = workerLv < 8 ? `¥${workerLv * 250}` : "MAX";

    cannonCharge = Math.min(100, cannonCharge + 0.05);
    document.getElementById('cannon-fill').style.height = cannonCharge + "%";

    currentStage.schedule.forEach((task, i) => {
        if (task[0] === Math.floor(gameTime / 1000)) { createUnit(ENEMIES[task[1]], 'enemy'); currentStage.schedule.splice(i, 1); }
    });
    if (gameTime % 5000 < 16) {
        const p = currentStage.repeatSpawn;
        createUnit(ENEMIES[p[Math.floor(Math.random() * p.length)]], 'enemy');
    }

    // ★重要：ボタンの状態更新とクールタイムの減算
    CATS.forEach(cat => {
        if (!ownedCats[cat.id]) return;
        const btn = document.getElementById(`slot-${cat.id}`);
        const mask = document.getElementById(`mask-${cat.id}`);
        
        if (cooldowns[cat.id] > 0) {
            // 0以下にならないように制限して減算
            cooldowns[cat.id] = Math.max(0, cooldowns[cat.id] - 16);
            if (mask) mask.style.height = (cooldowns[cat.id] / cat.cd * 100) + "%";
        }
        
        if (btn) {
            // クールタイムが0以下、かつお金があれば有効化
            btn.disabled = (money < cat.cost || cooldowns[cat.id] > 0);
        }
    });

    moveAndAttack(playerUnits, enemyUnits, 'player');
    moveAndAttack(enemyUnits, playerUnits, 'enemy');

    document.getElementById('p-hp-bar').style.width = (playerHP / 2000 * 100) + "%";
    document.getElementById('e-hp-bar').style.width = Math.max(0, (enemyHP / currentStage.enemyBaseHp * 100)) + "%";
    document.getElementById('p-hp-text').innerText = `${Math.max(0, Math.floor(playerHP))} / 2000`;
    document.getElementById('e-hp-text').innerText = `${Math.max(0, Math.floor(enemyHP))} / ${currentStage.enemyBaseHp}`;

    if (enemyHP <= 0) endGame("勝利！ネコ缶+150", 150);
    else if (playerHP <= 0) endGame("敗北...", 0);
    else requestAnimationFrame(updateLoop);
}

function moveAndAttack(units, targets, side) {
    const enemyBase = document.getElementById('enemy-base');
    const playerBase = document.getElementById('player-base');
    const enemyBaseRight = enemyBase.offsetLeft + enemyBase.offsetWidth;
    const playerBaseLeft = playerBase.offsetLeft;
    const unitWidth = 80;

    for (let i = units.length - 1; i >= 0; i--) {
        const u = units[i];
        if (u.hp <= 0) { if (side === 'enemy') money += u.data.reward; u.el.remove(); units.splice(i, 1); continue; }
        if (u.kb > 0) { u.kb--; u.x += (side === 'player' ? 3 : -3); u.el.style.left = u.x + 'px'; continue; }
        let target = null;
        // すり抜け防止: 敵ユニットはユニットの右端(u.x+unitWidth)で城との距離を判定する
        if (side === 'player' && u.x <= enemyBaseRight + u.data.range) target = 'base';
        else if (side === 'enemy' && (u.x + unitWidth) >= playerBaseLeft - u.data.range) target = 'base';
        if (!target) target = targets.find(t => side === 'player' ? (u.x - t.x <= u.data.range && u.x > t.x) : (t.x - u.x <= u.data.range && t.x > u.x));
        
        if (target) {
            u.atkFrame = (u.atkFrame || 0) + 1;
            if (u.atkFrame >= 60) {
                if (target === 'base') { if (side === 'player') enemyHP -= u.atk; else playerHP -= u.atk; screenShake(side === 'player' ? 'enemy-base' : 'player-base'); }
                else { if (u.data.area) targets.forEach(t => { if (Math.abs(t.x - u.x) <= u.data.range + 50) applyDamage(t, u.atk); }); else applyDamage(target, u.atk); }
                u.atkFrame = 0;
            }
        } else {
            u.x += u.data.speed * (side === 'player' ? -1 : 1);
            // すり抜け防止: 城の境界を越えないようにクランプ
            if (side === 'player') u.x = Math.max(u.x, enemyBaseRight);
            else u.x = Math.min(u.x, playerBaseLeft - unitWidth);
            u.el.style.left = u.x + 'px';
        }
    }
}

function applyDamage(target, dmg) {
    target.hp -= dmg; popText(target.x, target.el.offsetTop, Math.floor(dmg));
    if (dmg > target.maxHp * 0.15) target.kb = 10;
}

function createUnit(data, side) {
    const el = document.createElement('div');
    el.className = 'unit';
    el.style.backgroundImage = `url('${data.img}')`;
    el.style.setProperty('--unit-scale', data.scale);
    el.style.transform = 'scale(var(--unit-scale))';
    el.style.bottom = (data.bottom || 40) + 'px';
    
    const unitWidth = 80;
    const enemyBase = document.getElementById('enemy-base');
    const playerBase = document.getElementById('player-base');
    // 城の中央付近からスポーン（城z-index=20 > ユニットz-index=15 のため城の裏に隠れて出てくる演出になる）
    const startX = side === 'player'
        ? playerBase.offsetLeft + Math.floor(playerBase.offsetWidth / 2) - Math.floor(unitWidth / 2)
        : enemyBase.offsetLeft + Math.floor(enemyBase.offsetWidth / 2) - Math.floor(unitWidth / 2);
    const lv = side === 'player' ? (ownedCats[data.id] || 1) : 1;
    const mult = 1 + (lv - 1) * 0.1;
    const obj = { el, data, side, hp: data.hp * mult, maxHp: data.hp * mult, atk: data.atk * mult, x: startX, kb: 0 };
    el.style.left = startX + 'px';
    document.getElementById('game-container').appendChild(el);
    (side === 'player' ? playerUnits : enemyUnits).push(obj);
}

function upgradeWorker() { let c = workerLv * 250; if (money >= c && workerLv < 8) { money -= c; workerLv++; } }
function fireCannon() { if (cannonCharge < 100) return; cannonCharge = 0; screenShake('game-container'); enemyUnits.forEach(u => { applyDamage(u, 500); u.kb = 30; }); }
function popText(x, y, txt) { const t = document.createElement('div'); t.className = 'damage-pop'; t.innerText = txt; t.style.left = x + 'px'; t.style.top = y + 'px'; document.getElementById('game-container').appendChild(t); setTimeout(() => t.remove(), 600); }
function screenShake(id) { const el = document.getElementById(id); if (el) { el.classList.add('shake'); setTimeout(() => el.classList.remove('shake'), 200); } }
function endGame(msg, reward) { gameActive = false; if (reward > 0) { nekokan += reward; localStorage.setItem('nekokan', nekokan); } alert(msg); location.reload(); }

// ===== 戦闘画面のデッキUI =====

function initDeckUI() {
    const grid = document.getElementById('deck-grid');
    grid.innerHTML = '';
    currentDeck.forEach(catId => {
        const cat = CATS.find(c => c.id === catId);
        if (!cat || !ownedCats[cat.id]) return;
        const btn = document.createElement('button');
        btn.className = 'relative bg-gray-700 border-2 border-gray-500 hover:border-yellow-400 rounded w-full h-full cursor-pointer overflow-hidden text-white transition-colors'; 
        btn.id = `slot-${cat.id}`;
        btn.onclick = () => { 
            // クールタイムが完全に0以下の場合のみ出撃
            if (money >= cat.cost && cooldowns[cat.id] <= 0) { 
                money -= cat.cost; 
                cooldowns[cat.id] = cat.cd; 
                createUnit(cat, 'player'); 
            } 
        };
        btn.innerHTML = `
            <div class="unit-level-tag absolute top-1 left-1 bg-yellow-400 text-black text-xs font-bold px-2 py-0.5 rounded z-10">Lv.${ownedCats[cat.id]}</div>
            <div class="w-full h-4/5 flex items-center justify-center" style="background:url('${cat.img}') center/contain no-repeat;transform:scale(${cat.scale});"></div>
            <div class="unit-cost-tag absolute bottom-0 w-full bg-black bg-opacity-80 text-xs md:text-sm font-bold text-center py-0.5">¥${cat.cost}</div>
            <div class="cd-mask absolute bottom-0 w-full bg-black bg-opacity-60 pointer-events-none" id="mask-${cat.id}" style="height:0%;"></div>
        `;
        grid.appendChild(btn);
    });
}

window.onload = () => { loadGameData(); resizeApp(); window.addEventListener('resize', resizeApp); };