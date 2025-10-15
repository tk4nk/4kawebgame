class GameEngine {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.baseWidth = 800;
        this.baseHeight = 500;
        this.scale = 1;
        this.dpr = window.devicePixelRatio || 1;

        this.products = [
            { type: 'baguet', name: 'Батон', price: 45, ageCheck: false },
            { type: 'bread', name: 'Хлеб', price: 35, ageCheck: false },
            { type: 'cheese', name: 'Сыр', price: 120, ageCheck: false },
            { type: 'milk', name: 'Молоко', price: 85, ageCheck: false },
            { type: 'sausage', name: 'Сосиски', price: 150, ageCheck: false },
            { type: 'apple', name: 'Яблоки', price: 80, ageCheck: false },
            { type: 'banana', name: 'Бананы', price: 70, ageCheck: false },
            { type: 'cola', name: 'Кола', price: 90, ageCheck: false },
            { type: 'energy', name: 'Энергетик', price: 110, ageCheck: true },
            { type: 'egg', name: 'Яйца', price: 95, ageCheck: false },
            { type: 'sprats', name: 'Консервы', price: 130, ageCheck: false },
            { type: 'oil', name: 'Масло', price: 140, ageCheck: false },
            { type: 'rice', name: 'Крупа', price: 60, ageCheck: false },
            { type: 'potato', name: 'Картофель', price: 40, ageCheck: false },
            { type: 'chips', name: 'Чипсы', price: 120, ageCheck: false },
            { type: 'beer', name: 'Пиво', price: 100, ageCheck: true },
            { type: 'cigarettes', name: 'Сигареты', price: 180, ageCheck: true },
            { type: 'chicken', name: 'Курица', price: 200, ageCheck: false },
            { type: 'chocolate', name: 'Шоколад', price: 65, ageCheck: false },
            { type: 'juice', name: 'Сок', price: 75, ageCheck: false }
        ];

        this.images = {};
        this.sounds = {};
        this.draggingItem = null;
        this.dragOffset = { x: 0, y: 0 };
        this.currentMode = null;
        this.score = 0;
        this.timeLeft = 60;
        this.gameRunning = false;
        this.ageVerificationActive = false;
        this.currentRestrictedProduct = null;

        this.backgroundMusic = document.getElementById('backgroundMusic');
        this.backgroundMusic.volume = 0.5;

        this.resizeCanvas();
        window.addEventListener('resize', this.resizeCanvas.bind(this));
        window.addEventListener('orientationchange', this.resizeCanvas.bind(this));

        this.loadAssets();
        this.initEvents();
    }

    loadAssets() {
        const imageList = [
            'baguet', 'bread', 'cheese', 'milk', 'sausage', 'apple', 'banana', 'cola', 'energy', 'egg',
            'sprats', 'oil', 'rice', 'potato', 'chips', 'beer', 'cigarettes', 'chicken', 'chocolate', 'juice', 'scanner', 'cart'
        ];

        imageList.forEach(name => {
            const img = new Image();
            img.src = `assets/images/products/${name}.png` || `assets/images/env/${name}.png`;
            img.onload = () => this.images[name] = img;
            img.onerror = () => {
                const fallback = document.createElement('canvas');
                fallback.width = 60;
                fallback.height = 60;
                const ctx = fallback.getContext('2d');
                ctx.fillStyle = '#e74c3c';
                ctx.fillRect(0, 0, 60, 60);
                ctx.fillStyle = 'white';
                ctx.font = '10px Arial';
                ctx.fillText(name, 5, 30);
                this.images[name] = fallback;
            };
        });

        const soundList = ['peekSuccess', 'peekFail'];
        soundList.forEach(name => {
            const audio = new Audio(`assets/audio/${name}.mp3`);
            this.sounds[name] = audio;
        });
    }

    initEvents() {
        document.getElementById('startBtn').addEventListener('click', this.startShift.bind(this));
        document.getElementById('restartBtn').addEventListener('click', this.restartShift.bind(this));
        document.getElementById('musicToggle').addEventListener('click', this.toggleMusic.bind(this));

        this.canvas.addEventListener('mousedown', e => this.handleDragStart(e.clientX, e.clientY));
        this.canvas.addEventListener('mousemove', e => this.handleDragMove(e.clientX, e.clientY));
        this.canvas.addEventListener('mouseup', e => this.handleDragEnd());

        this.canvas.addEventListener('touchstart', e => {
            e.preventDefault();
            const touch = e.touches[0];
            this.handleDragStart(touch.clientX, touch.clientY);
        }, { passive: false });

        this.canvas.addEventListener('touchmove', e => {
            e.preventDefault();
            const touch = e.touches[0];
            this.handleDragMove(touch.clientX, touch.clientY);
        }, { passive: false });

        this.canvas.addEventListener('touchend', e => {
            e.preventDefault();
            this.handleDragEnd();
        }, { passive: false });

        document.addEventListener('click', () => this.backgroundMusic.play().catch(() => {}), { once: true });
    }

    resizeCanvas() {
        const container = this.canvas.parentElement;
        if (!container) return; // Если контейнер не найден, выходим
        
        const availWidth = container.clientWidth;
        const availHeight = container.clientHeight;
        
        if (availWidth === 0 || availHeight === 0) {
            // Если размеры нулевые, планируем повторный вызов
            requestAnimationFrame(this.resizeCanvas.bind(this));
            return;
        }
        
        this.scale = Math.min(availWidth / this.baseWidth, availHeight / this.baseHeight);
        
        this.canvas.style.width = `${this.baseWidth * this.scale}px`;
        this.canvas.style.height = `${this.baseHeight * this.scale}px`;
        
        this.canvas.width = this.baseWidth * this.dpr;
        this.canvas.height = this.baseHeight * this.dpr;
        
        this.ctx.scale(this.dpr, this.dpr);
        
        if (this.gameRunning) this.renderScene();
    }

    toggleMusic() {
        if (this.backgroundMusic.paused) {
            this.backgroundMusic.play();
            document.getElementById('musicToggle').innerHTML = '<span class="btn-icon">🔇</span>ВЫКЛЮЧИТЬ МУЗЫКУ';
        } else {
            this.backgroundMusic.pause();
            document.getElementById('musicToggle').innerHTML = '<span class="btn-icon">🔊</span>ВКЛЮЧИТЬ МУЗЫКУ';
        }
    }

    startShift() {
        const modes = ['cashier', 'picker'];
        this.currentMode = modes[Math.floor(Math.random() * modes.length)];
        this.score = 0;
        this.timeLeft = 60;
        this.gameRunning = true;

        this.showScreen('gameScreen');
        // Вызываем ресайз после показа экрана
        setTimeout(() => this.resizeCanvas(), 0);
        
        document.getElementById('jobTitle').textContent = this.getModeTitle(this.currentMode);
        this.updateUI();

        this.initMode();
        this.startTimer();
    }

    showScreen(id) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(id).classList.add('active');
    }

    getModeTitle(mode) {
        return mode === 'cashier' ? '💻 Продавец-кассир' : '🛒 Сборщик заказов';
    }

    updateUI() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('timer').textContent = this.timeLeft;
    }

    startTimer() {
        this.timerId = setInterval(() => {
            this.timeLeft--;
            this.updateUI();
            if (this.timeLeft <= 0) {
                clearInterval(this.timerId);
                this.endShift();
            }
        }, 1000);
    }

    endShift() {
        this.gameRunning = false;
        this.showScreen('resultScreen');
        document.getElementById('finalJob').textContent = this.getModeTitle(this.currentMode);
        document.getElementById('finalScore').textContent = `${this.score} ₽`;
    }

    restartShift() {
        this.showScreen('startScreen');
    }

    initMode() {
        document.getElementById('gameUI').innerHTML = '';
        if (this.currentMode === 'cashier') {
            this.initCashier();
        } else {
            this.initPicker();
        }
        this.renderScene();
    }

    initCashier() {
        this.currentCustomer = this.generateCustomer();
    }

    generateCustomer() {
        const basket = [];
        const count = Math.floor(Math.random() * 3) + 3;
        for (let i = 0; i < count; i++) {
            const prod = {...this.products[Math.floor(Math.random() * this.products.length)]};
            prod.scanned = false;
            basket.push(prod);
        }
        return {
            basket,
            total: 0,
            ageChecked: false,
            hasRestricted: basket.some(p => p.ageCheck),
            age: Math.floor(Math.random() * 30) + 16
        };
    }

    updateCustomerTotal() {
        this.currentCustomer.total = this.currentCustomer.basket
            .filter(p => p.scanned)
            .reduce((sum, p) => sum + p.price, 0);
    }

    initPicker() {
        this.pickerOrder = this.generateOrder();
        this.shelfItems = this.generateShelfItems();
        this.cartItems = [];
        this.cartPos = { x: 650, y: 300, w: 100, h: 120 };
    }

    generateOrder() {
        const order = [];
        const count = Math.floor(Math.random() * 3) + 3;
        const used = new Set();
        while (order.length < count) {
            const prod = this.products[Math.floor(Math.random() * this.products.length)].type;
            if (!used.has(prod)) {
                used.add(prod);
                order.push({ type: prod, collected: false });
            }
        }
        return order;
    }

    generateShelfItems() {
        const items = this.pickerOrder.map((item, idx) => ({
            type: item.type,
            x: 100 + (idx % 3) * 180,
            y: 150 + Math.floor(idx / 3) * 120,
            w: 60, h: 60,
            collected: false,
            needed: true,
            origX: 100 + (idx % 3) * 180,
            origY: 150 + Math.floor(idx / 3) * 120
        }));

        const wrongCount = Math.floor(Math.random() * 3) + 6;
        const allTypes = this.products.map(p => p.type);
        const neededTypes = new Set(this.pickerOrder.map(o => o.type));
        const wrongTypes = allTypes.filter(t => !neededTypes.has(t));

        for (let i = 0; i < wrongCount; i++) {
            const type = wrongTypes[Math.floor(Math.random() * wrongTypes.length)] || allTypes[Math.floor(Math.random() * allTypes.length)];
            items.push({
                type,
                x: 100 + ((i + this.pickerOrder.length) % 3) * 180,
                y: 150 + Math.floor((i + this.pickerOrder.length) / 3) * 120,
                w: 60, h: 60,
                collected: false,
                needed: false,
                origX: 100 + ((i + this.pickerOrder.length) % 3) * 180,
                origY: 150 + Math.floor((i + this.pickerOrder.length) / 3) * 120
            });
        }

        return items;
    }

    getLogicalPos(clientX, clientY) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: (clientX - rect.left) / this.scale,
            y: (clientY - rect.top) / this.scale
        };
    }

    handleDragStart(clientX, clientY) {
        if (!this.gameRunning || this.ageVerificationActive) return;
        const { x, y } = this.getLogicalPos(clientX, clientY);

        if (this.currentMode === 'cashier') {
            const unscanned = this.currentCustomer.basket.filter(p => !p.scanned);
            if (unscanned.length > 0) {
                const prodRect = { x: 300, y: 250, w: 80, h: 80 };
                if (this.isInside(x, y, prodRect)) {
                    this.draggingItem = {
                        type: 'product',
                        product: unscanned[0],
                        x: 300, y: 250, w: 80, h: 80,
                        origX: 300, origY: 250
                    };
                    this.dragOffset.x = x - 300;
                    this.dragOffset.y = y - 250;
                }
            }
        } else if (this.currentMode === 'picker') {
            for (const item of this.shelfItems) {
                if (!item.collected && this.isInside(x, y, item)) {
                    this.draggingItem = item;
                    this.dragOffset.x = x - item.x;
                    this.dragOffset.y = y - item.y;
                    break;
                }
            }
        }

        this.renderScene();
    }

    handleDragMove(clientX, clientY) {
        if (!this.draggingItem) return;
        const { x, y } = this.getLogicalPos(clientX, clientY);
        this.draggingItem.x = x - this.dragOffset.x;
        this.draggingItem.y = y - this.dragOffset.y;
        this.renderScene();
    }

    handleDragEnd() {
        if (!this.draggingItem) return;

        if (this.currentMode === 'cashier') {
            const scanner = { x: 600, y: 250, w: 150, h: 100 };
            if (this.overlaps(this.draggingItem, scanner)) {
                this.processScan();
            } else {
                this.draggingItem.x = this.draggingItem.origX;
                this.draggingItem.y = this.draggingItem.origY;
            }
        } else if (this.currentMode === 'picker') {
            if (this.overlaps(this.draggingItem, this.cartPos)) {
                this.processCollection();
            } else {
                this.draggingItem.x = this.draggingItem.origX;
                this.draggingItem.y = this.draggingItem.origY;
            }
        }

        this.draggingItem = null;
        this.renderScene();
    }

    isInside(px, py, rect) {
        return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
    }

    overlaps(r1, r2) {
        return !(r1.x + r1.w < r2.x || r1.x > r2.x + r2.w || r1.y + r1.h < r2.y || r1.y > r2.y + r2.h);
    }

    processScan() {
        const prod = this.draggingItem.product;
        if (prod.ageCheck && !this.currentCustomer.ageChecked && this.currentCustomer.hasRestricted) {
            this.startAgeVerification(prod);
            return;
        }
        prod.scanned = true;
        this.updateCustomerTotal();
        this.sounds.peekSuccess.play().catch(() => {});
        if (this.currentCustomer.basket.every(p => p.scanned)) {
            this.score += this.currentCustomer.total;
            this.updateUI();
            setTimeout(() => this.initCashier(), 1100);
        }
    }

    startAgeVerification(prod) {
        this.ageVerificationActive = true;
        this.currentRestrictedProduct = prod;

        const birth = this.randomBirthDate();
        const today = new Date();
        const age = today.getFullYear() - birth.getFullYear();

        document.getElementById('gameUI').innerHTML = `
            <div class="modal-overlay">
                <div class="passport-modal">
                    <div class="modal-header">
                        <h3>ПРОВЕРКА ДОКУМЕНТА</h3>
                        <div class="product-info">Товар: <strong>${prod.name}</strong></div>
                    </div>
                    <div class="passport-document">
                        <div class="passport-header">
                            <div class="passport-title">ПАСПОРТ</div>
                        </div>
                        <div class="passport-photo">
                            <div class="photo-placeholder">📷</div>
                        </div>
                        <div class="passport-data">
                            <div class="data-row">
                                <span class="data-label">Фамилия:</span>
                                <span class="data-value">${this.randomLastName()}</span>
                            </div>
                            <div class="data-row">
                                <span class="data-label">Имя:</span>
                                <span class="data-value">${this.randomFirstName()}</span>
                            </div>
                            <div class="data-row">
                                <span class="data-label">Отчество:</span>
                                <span class="data-value">${this.randomMiddleName()}</span>
                            </div>
                            <div class="data-row">
                                <span class="data-label">Дата рождения:</span>
                                <span class="data-value">${this.formatDate(birth)}</span>
                            </div>
                        </div>
                        <div class="passport-footer">
                            <div class="footer-note">Сегодня: ${this.formatDate(today)}</div>
                            <div class="footer-note">Возраст: ${age} лет</div>
                        </div>
                    </div>
                    <div class="action-buttons">
                        <button onclick="engine.handleAgeDecision(true)" class="modern-btn success">
                            <span class="btn-icon">✅</span> ПРОДАТЬ
                        </button>
                        <button onclick="engine.handleAgeDecision(false)" class="modern-btn danger">
                            <span class="btn-icon">❌</span> ОТКАЗАТЬ
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    randomBirthDate() {
        const today = new Date();
        const age = Math.floor(Math.random() * 22) + 14;
        const year = today.getFullYear() - age;
        const month = Math.floor(Math.random() * 12);
        const day = Math.floor(Math.random() * 28) + 1;
        return new Date(year, month, day);
    }

    randomLastName() {
        const names = ['Иванов', 'Петров', 'Сидоров', 'Кузнецов', 'Смирнов', 'Попов', 'Васильев', 'Фёдоров'];
        return names[Math.floor(Math.random() * names.length)];
    }

    randomFirstName() {
        const names = ['Александр', 'Дмитрий', 'Максим', 'Сергей', 'Андрей', 'Алексей', 'Артём', 'Иван'];
        return names[Math.floor(Math.random() * names.length)];
    }

    randomMiddleName() {
        const names = ['Александрович', 'Дмитриевич', 'Сергеевич', 'Андреевич', 'Алексеевич', 'Иванович'];
        return names[Math.floor(Math.random() * names.length)];
    }

    formatDate(date) {
        return `${date.getDate().toString().padStart(2, '0')}.${(date.getMonth() + 1).toString().padStart(2, '0')}.${date.getFullYear()}`;
    }

    handleAgeDecision(allow) {
        const ageElem = document.querySelector('.passport-footer .footer-note:last-child');
        const ageText = ageElem ? ageElem.textContent.match(/Возраст: (\d+) лет/) : null;
        const age = ageText ? parseInt(ageText[1]) : 18;
        const adult = age >= 18;

        if ((allow && !adult) || (!allow && adult)) {
            this.score -= allow ? 1000 : 30;
            this.sounds.peekFail.play().catch(() => {});
        } else {
            this.sounds.peekSuccess.play().catch(() => {});
        }

        this.currentRestrictedProduct.scanned = true;
        this.currentCustomer.ageChecked = true;
        this.updateCustomerTotal();

        this.ageVerificationActive = false;
        this.currentRestrictedProduct = null;
        document.getElementById('gameUI').innerHTML = '';
        this.updateUI();

        if (this.currentCustomer.basket.every(p => p.scanned)) {
            this.score += this.currentCustomer.total;
            this.updateUI();
            setTimeout(() => this.initCashier(), 1500);
        }

        this.renderScene();
    }

    processCollection() {
        const item = this.draggingItem;
        const orderItem = this.pickerOrder.find(o => o.type === item.type && !o.collected);
        item.collected = true;

        if (orderItem) {
            orderItem.collected = true;
            this.score += 75;
            this.sounds.peekSuccess.play().catch(() => {});
        } else {
            this.score -= 25;
            this.sounds.peekFail.play().catch(() => {});
        }

        this.updateUI();

        if (this.pickerOrder.every(o => o.collected)) {
            setTimeout(() => this.initPicker(), 1500);
        }
    }

    renderScene() {
        this.ctx.clearRect(0, 0, this.baseWidth, this.baseHeight);
        if (this.currentMode === 'cashier') {
            this.renderCashier();
        } else {
            this.renderPicker();
        }
    }

    renderCashier() {
        this.ctx.fillStyle = '#ecf0f1';
        this.ctx.fillRect(0, 0, this.baseWidth, this.baseHeight);

        // Conveyor
        this.ctx.fillStyle = '#95a5a6';
        this.ctx.fillRect(50, 300, 700, 80);

        // Basket
        const basketX = 100, basketY = 250;
        if (this.images.cart) {
            this.ctx.drawImage(this.images.cart, basketX, basketY, 120, 100);
        }
        const unscannedCount = this.currentCustomer.basket.filter(p => !p.scanned).length;
        this.ctx.fillStyle = '#2c3e50';
        this.ctx.font = 'bold 16px Arial';
        this.ctx.fillText(`🛒 Товаров: ${unscannedCount}`, basketX, basketY - 10);

        // Scanner
        const scannerX = 600, scannerY = 250;
        if (this.images.scanner) {
            this.ctx.drawImage(this.images.scanner, scannerX, scannerY, 150, 100);
        }
        this.ctx.strokeStyle = '#27ae60';
        this.ctx.lineWidth = 3;
        this.ctx.strokeRect(scannerX, scannerY, 150, 100);

        // Current product
        const unscanned = this.currentCustomer.basket.filter(p => !p.scanned);
        if (unscanned.length > 0 && (!this.draggingItem || this.draggingItem.type !== 'product')) {
            const prod = unscanned[0];
            if (this.images[prod.type]) {
                this.ctx.drawImage(this.images[prod.type], 300, 250, 80, 80);
            }
        } else if (unscanned.length === 0) {
            this.ctx.fillStyle = '#27ae60';
            this.ctx.fillText('✅ Все отсканировано!', 300, 290);
        }

        // Dragging product
        if (this.draggingItem && this.draggingItem.type === 'product') {
            const prod = this.draggingItem.product;
            if (this.images[prod.type]) {
                this.ctx.drawImage(this.images[prod.type], this.draggingItem.x, this.draggingItem.y, 80, 80);
            }
        }

        // Receipt
        this.ctx.fillStyle = 'white';
        this.ctx.fillRect(400, 50, 350, 180);
        this.ctx.fillStyle = 'black';
        this.ctx.font = 'bold 18px Arial';
        this.ctx.fillText('ЧЕК ПОКУПКИ', 420, 80);

        let yPos = 110;
        let total = 0;
        const scanned = this.currentCustomer.basket.filter(p => p.scanned);
        if (scanned.length === 0) {
            this.ctx.fillStyle = '#95a5a6';
            this.ctx.fillText('Чек пуст', 420, yPos);
        } else {
            scanned.forEach(p => {
                this.ctx.fillStyle = 'black';
                this.ctx.fillText(`✅ ${p.name} - ${p.price}₽`, 420, yPos);
                yPos += 25;
                total += p.price;
            });
            this.ctx.fillText(`💰 ИТОГО: ${total}₽`, 420, yPos + 10);
        }
    }

    renderPicker() {
        this.ctx.fillStyle = '#ecf0f1';
        this.ctx.fillRect(0, 0, this.baseWidth, this.baseHeight);

        // Order title
        this.ctx.fillStyle = '#2c3e50';
        this.ctx.font = 'bold 22px Arial';
        this.ctx.fillText('📱 ТСД - ЗАКАЗ НА СБОРКУ', 50, 40);

        // Order list
        this.ctx.fillStyle = 'white';
        this.ctx.fillRect(565, 60, 200, 180);
        let listY = 100;
        this.pickerOrder.forEach(item => {
            this.ctx.fillStyle = item.collected ? '#27ae60' : '#2c3e50';
            this.ctx.fillText(`${item.collected ? '✅' : '⭕'} ${this.getProductName(item.type)}`, 580, listY);
            listY += 30;
        });

        // Cart
        if (this.images.cart) {
            this.ctx.drawImage(this.images.cart, this.cartPos.x, this.cartPos.y, this.cartPos.w, this.cartPos.h);
        }

        // Shelf items
        this.shelfItems.forEach(item => {
            if (!item.collected && this.images[item.type]) {
                this.ctx.drawImage(this.images[item.type], item.x, item.y, item.w, item.h);
            }
        });

        // Dragging item
        if (this.draggingItem && this.images[this.draggingItem.type]) {
            this.ctx.drawImage(this.images[this.draggingItem.type], this.draggingItem.x, this.draggingItem.y, this.draggingItem.w, this.draggingItem.h);
        }
    }

    getProductName(type) {
        return this.products.find(p => p.type === type)?.name || type;
    }
}

const engine = new GameEngine();
window.engine = engine; // Для доступа к handleAgeDecision из DOM