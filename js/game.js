// Main Game Loop, Physics, Camera, Radar Minimap, and Combat
class RetroTheftAutoGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.miniCanvas = document.getElementById('minimapCanvas');
    this.miniCtx = this.miniCanvas.getContext('2d');

    this.resize();
    window.addEventListener('resize', () => this.resize());

    this.world = new CityWorld();
    this.pager = new PagerQuestManager();

    this.input = {
      keys: {},
      mouseX: this.canvas.width / 2,
      mouseY: this.canvas.height / 2,
      mouseDown: false
    };

    this.bullets = [];
    this.particles = [];
    this.vehicles = [];
    this.peds = [];
    this.running = false;
    this.gameOver = false;
    this.lastTime = 0;

    this.initPlayer();
    this.populateTrafficAndPeds();
    this.bindEvents();
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  initPlayer() {
    const startPt = this.world.getRandomSidewalkPoint();
    this.player = {
      x: startPt.x,
      y: startPt.y,
      angle: 0,
      hp: 100,
      maxHp: 100,
      armor: 50,
      maxArmor: 100,
      lives: 3,
      cash: 500,
      wanted: 0,
      wantedTimer: 0,
      weaponIndex: 0,
      fireCooldown: 0,
      invulnTimer: 0.35,
      hurtFlash: 0,
      knockbackVx: 0,
      knockbackVy: 0,
      inVehicle: null
    };
  }

  populateTrafficAndPeds() {
    this.vehicles = [];
    this.peds = [];

    for (let i = 0; i < 26; i++) {
      const pt = this.world.getRandomRoadPoint();
      const modelIdx = i % (VEHICLE_MODELS.length - 1); // Non-police ambient cars
      const v = new Vehicle(pt.x, pt.y, pt.angle, modelIdx);
      v.driver = 'ai';
      this.vehicles.push(v);
    }

    for (let i = 0; i < 42; i++) {
      const pt = this.world.getRandomSidewalkPoint();
      const role = i % 9 === 0 ? 'gang' : 'civilian';
      this.peds.push(new Pedestrian(pt.x, pt.y, role));
    }
  }

  resetFullGame() {
    this.gameOver = false;
    this.bullets = [];
    this.particles = [];
    this.world.spawnPickups();
    this.initPlayer();
    this.populateTrafficAndPeds();
    this.pager.reset();
    this.setTicker('Welcome back to Anywhere City. Three lives on the clock—make them count.');
  }

  setKeyState(e, isDown) {
    if (e.code) {
      this.input.keys[e.code] = isDown;
    }
    const k = (e.key || '').toLowerCase();
    if (k === 'w') this.input.keys['KeyW'] = isDown;
    else if (k === 'a') this.input.keys['KeyA'] = isDown;
    else if (k === 's') this.input.keys['KeyS'] = isDown;
    else if (k === 'd') this.input.keys['KeyD'] = isDown;
    else if (k === 'f') this.input.keys['KeyF'] = isDown;
    else if (k === 'p') this.input.keys['KeyP'] = isDown;
    else if (k === 'h') this.input.keys['KeyH'] = isDown;
    else if (k === ' ') this.input.keys['Space'] = isDown;
    else if (k === 'arrowup') this.input.keys['ArrowUp'] = isDown;
    else if (k === 'arrowdown') this.input.keys['ArrowDown'] = isDown;
    else if (k === 'arrowleft') this.input.keys['ArrowLeft'] = isDown;
    else if (k === 'arrowright') this.input.keys['ArrowRight'] = isDown;
  }

  bindEvents() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      const keyLower = (e.key || '').toLowerCase();
      if (
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) ||
        ['w', 'a', 's', 'd', ' '].includes(keyLower)
      ) {
        e.preventDefault();
      }

      this.setKeyState(e, true);

      if (!this.running) return;

      if (code === 'KeyF' || keyLower === 'f' || code === 'Enter') {
        this.toggleVehicle();
      } else if (code === 'KeyP' || keyLower === 'p') {
        this.pager.acceptContract(this);
      } else if (code === 'Digit1' || e.key === '1') {
        this.player.weaponIndex = 0;
      } else if (code === 'Digit2' || e.key === '2') {
        this.player.weaponIndex = 1;
      } else if (code === 'Digit3' || e.key === '3') {
        this.player.weaponIndex = 2;
      } else if (code === 'Digit4' || e.key === '4') {
        this.player.weaponIndex = 3;
      } else if ((code === 'KeyH' || keyLower === 'h') && this.player.inVehicle) {
        window.SFX.playHorn();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.setKeyState(e, false);
    });

    window.addEventListener('blur', () => {
      this.input.keys = {};
      this.input.mouseDown = false;
    });

    window.addEventListener('mousemove', (e) => {
      this.input.mouseX = e.clientX;
      this.input.mouseY = e.clientY;
    });

    window.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.input.mouseDown = true;
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.input.mouseDown = false;
    });

    window.addEventListener('wheel', (e) => {
      if (!this.running) return;
      const dir = e.deltaY > 0 ? 1 : -1;
      this.player.weaponIndex = (this.player.weaponIndex + dir + WEAPONS.length) % WEAPONS.length;
    });

    document.getElementById('btn-accept-quest').addEventListener('click', () => {
      window.SFX.init();
      this.pager.acceptContract(this);
    });

    document.getElementById('btn-skip-quest').addEventListener('click', () => {
      window.SFX.init();
      this.pager.skipContract();
    });

    document.getElementById('btn-mute').addEventListener('click', (e) => {
      const on = window.SFX.toggleMute();
      e.target.textContent = on ? 'SFX: ON' : 'SFX: OFF';
    });

    document.getElementById('btn-start-game').addEventListener('click', () => {
      window.SFX.init();
      window.SFX.playPagerBeep();
      if (this.gameOver) {
        this.resetFullGame();
      }
      document.getElementById('start-overlay').classList.add('hidden');
      if (!this.running) {
        this.running = true;
        this.lastTime = performance.now();
        requestAnimationFrame((t) => this.loop(t));
      }
    });
  }

  setTicker(text) {
    document.getElementById('status-ticker').textContent = text;
  }

  addWanted(stars) {
    this.player.wanted = Math.min(5, this.player.wanted + stars);
    this.player.wantedTimer = 22;
    this.ensurePolicePresence();
  }

  ensurePolicePresence() {
    const activeCops = this.vehicles.filter(v => v.isPolice && !v.destroyed).length;
    const desired = this.player.wanted * 2;
    for (let i = activeCops; i < desired; i++) {
      const angle = Math.random() * Math.PI * 2;
      const sx = Math.max(80, Math.min(CITY_CONFIG.worldSize - 80, this.player.x + Math.cos(angle) * 680));
      const sy = Math.max(80, Math.min(CITY_CONFIG.worldSize - 80, this.player.y + Math.sin(angle) * 680));
      if (!this.world.collidesWithBuilding(sx, sy, 24)) {
        const cruiser = new Vehicle(sx, sy, angle + Math.PI, VEHICLE_MODELS.length - 1);
        cruiser.driver = 'ai';
        this.vehicles.push(cruiser);
      }
    }
  }

  toggleVehicle() {
    if (this.player.inVehicle) {
      const car = this.player.inVehicle;
      car.driver = null;
      this.player.inVehicle = null;
      const exitX = car.x + Math.cos(car.angle - Math.PI / 2) * 34;
      const exitY = car.y + Math.sin(car.angle - Math.PI / 2) * 34;
      if (!this.world.collidesWithBuilding(exitX, exitY, 12)) {
        this.player.x = exitX;
        this.player.y = exitY;
      } else {
        this.player.x = car.x - Math.cos(car.angle - Math.PI / 2) * 34;
        this.player.y = car.y - Math.sin(car.angle - Math.PI / 2) * 34;
      }
      this.player.invulnTimer = 0.65;
      return;
    }

    // Find nearest vehicle within hijack radius
    let nearest = null;
    let bestDist = 66;
    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      const d = Math.hypot(v.x - this.player.x, v.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        nearest = v;
      }
    }

    if (nearest) {
      if (nearest.driver === 'ai') {
        const ejected = new Pedestrian(
          nearest.x + Math.cos(nearest.angle + Math.PI / 2) * 28,
          nearest.y + Math.sin(nearest.angle + Math.PI / 2) * 28,
          nearest.isPolice ? 'cop' : 'civilian'
        );
        this.peds.push(ejected);
        this.addWanted(nearest.isPolice ? 2 : 1);
      }
      nearest.driver = 'player';
      nearest.speed = 0;
      this.player.inVehicle = nearest;
      window.SFX.playHorn();
      this.setTicker(`Hijacked ${nearest.name}! Press [SPACE] to drift, [F] to exit.`);
    }
  }

  fireWeapon(aimAngle) {
    const weapon = WEAPONS[this.player.weaponIndex];
    if (this.player.fireCooldown > 0) return;

    this.player.fireCooldown = weapon.cooldown;
    window.SFX.playGunshot(weapon.id);

    const originX = this.player.x + Math.cos(aimAngle) * 18;
    const originY = this.player.y + Math.sin(aimAngle) * 18;

    for (let i = 0; i < weapon.count; i++) {
      const offset = (Math.random() - 0.5) * weapon.spread;
      this.bullets.push(new Bullet(originX, originY, aimAngle + offset, weapon, 'player'));
    }

    if (this.player.wanted === 0 && Math.random() < 0.25) {
      this.addWanted(1);
    }
  }

  spawnExplosion(x, y, radius = 95) {
    window.SFX.playExplosion();
    for (let i = 0; i < 28; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 260;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color: i % 2 === 0 ? '#ffbe0b' : '#ff2a6d',
        size: 4 + Math.random() * 6
      });
    }

    // Blast damage to player if on foot nearby
    if (!this.player.inVehicle && Math.hypot(this.player.x - x, this.player.y - y) < radius) {
      this.damagePlayer(65, 'Caught in an explosion!');
    }

    // Blast damage to peds and vehicles
    for (const p of this.peds) {
      if (p.alive && Math.hypot(p.x - x, p.y - y) < radius) {
        p.alive = false;
        this.pager.registerMayhemPoint(this);
      }
    }
    for (const v of this.vehicles) {
      if (!v.destroyed && Math.hypot(v.x - x, v.y - y) < radius) {
        if (v.takeDamage(95)) {
          this.pager.registerMayhemPoint(this);
        }
      }
    }
  }

  damagePlayer(amount, reason = '') {
    if (this.player.invulnTimer > 0 || this.gameOver) return;

    window.SFX.playHit();
    this.player.hurtFlash = 0.35;

    if (this.player.armor > 0) {
      const absorbed = Math.min(this.player.armor, amount);
      this.player.armor -= absorbed;
      amount -= absorbed;
    }
    this.player.hp = Math.max(0, this.player.hp - amount);

    if (reason && this.player.hp > 0) {
      this.setTicker(reason);
    }

    if (this.player.hp <= 0) {
      this.respawnPlayer();
    }
  }

  respawnPlayer() {
    window.SFX.playWasted();
    if (this.player.inVehicle) {
      this.player.inVehicle.driver = null;
      this.player.inVehicle = null;
    }

    this.player.lives -= 1;

    if (this.player.lives <= 0) {
      this.player.lives = 0;
      this.running = false;
      this.gameOver = true;
      this.updateHUD();
      document.getElementById('modal-badge').textContent = 'OUT OF LIVES';
      document.getElementById('modal-title').textContent = 'WASTED — GAME OVER';
      document.getElementById('modal-subtitle').textContent = `FINAL CASH: $${this.player.cash.toLocaleString()} | JOBS: ${this.pager.completedCount}`;
      document.getElementById('modal-desc').textContent = 'You ran out of lives in Anywhere City. Hit the streets again to settle the score.';
      document.getElementById('btn-start-game').textContent = 'PLAY AGAIN';
      document.getElementById('start-overlay').classList.remove('hidden');
      return;
    }

    this.setTicker(`WASTED! ${this.player.lives} ${this.player.lives === 1 ? 'life' : 'lives'} remaining (-$250 hospital fee).`);
    const pt = this.world.getRandomSidewalkPoint();
    this.player.x = pt.x;
    this.player.y = pt.y;
    this.player.hp = 100;
    this.player.armor = 25;
    this.player.wanted = 0;
    this.player.invulnTimer = 2.0;
    this.player.hurtFlash = 0.5;
    this.player.knockbackVx = 0;
    this.player.knockbackVy = 0;
    this.player.cash = Math.max(0, this.player.cash - 250);
  }

  resolvePlayerVehicleCollisions() {
    if (this.player.inVehicle) return;

    const playerRadius = 12;
    for (const v of this.vehicles) {
      const hit = v.collideCircle(this.player.x, this.player.y, playerRadius);
      if (!hit) continue;

      const absSpeed = Math.abs(v.speed);
      const sepX = this.player.x + hit.nx * (hit.penetration + 2);
      const sepY = this.player.y + hit.ny * (hit.penetration + 2);

      if (!this.world.collidesWithBuilding(sepX, sepY, playerRadius)) {
        this.player.x = sepX;
        this.player.y = sepY;
      } else {
        // Push the vehicle back when the player is backed against a building so it cannot clip through
        v.x -= hit.nx * (hit.penetration + 2);
        v.y -= hit.ny * (hit.penetration + 2);
      }

      if (absSpeed > 25) {
        const impactDamage = absSpeed > 240 ? 100 : Math.max(25, Math.round(25 + (absSpeed - 25) * 0.35));
        const dirAngle = v.speed >= 0 ? v.angle : v.angle + Math.PI;
        this.player.knockbackVx = Math.cos(dirAngle) * Math.min(540, 220 + absSpeed * 0.7);
        this.player.knockbackVy = Math.sin(dirAngle) * Math.min(540, 220 + absSpeed * 0.7);
        if (this.player.invulnTimer <= 0) {
          this.damagePlayer(impactDamage, `RUN OVER by ${v.name}! (-${impactDamage} DMG)`);
          this.player.invulnTimer = 0.65;
        }
        v.speed *= 0.75;
      }
    }
  }

  update(dt) {
    const camX = this.player.x - this.canvas.width / 2;
    const camY = this.player.y - this.canvas.height / 2;

    const worldMouseX = camX + this.input.mouseX;
    const worldMouseY = camY + this.input.mouseY;
    const aimAngle = Math.atan2(worldMouseY - this.player.y, worldMouseX - this.player.x);

    this.player.fireCooldown = Math.max(0, this.player.fireCooldown - dt);
    this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    this.player.hurtFlash = Math.max(0, this.player.hurtFlash - dt);

    // Wanted star decay
    if (this.player.wanted > 0) {
      this.player.wantedTimer -= dt;
      if (this.player.wantedTimer <= 0) {
        this.player.wanted -= 1;
        this.player.wantedTimer = 18;
      }
    }

    // Player movement (on foot vs driving)
    if (this.player.inVehicle) {
      const car = this.player.inVehicle;
      if (car.destroyed) {
        this.toggleVehicle();
        this.damagePlayer(45, 'Your vehicle exploded!');
      } else {
        this.player.x = car.x;
        this.player.y = car.y;
        this.player.angle = car.angle;
      }
    } else {
      this.player.angle = aimAngle;
      let mx = (this.input.keys['KeyD'] || this.input.keys['ArrowRight'] ? 1 : 0) -
               (this.input.keys['KeyA'] || this.input.keys['ArrowLeft'] ? 1 : 0);
      let my = (this.input.keys['KeyS'] || this.input.keys['ArrowDown'] ? 1 : 0) -
               (this.input.keys['KeyW'] || this.input.keys['ArrowUp'] ? 1 : 0);
      const len = Math.hypot(mx, my);
      if (len > 0) {
        mx /= len;
        my /= len;
      }
      const speed = 210;
      const vx = mx * speed + this.player.knockbackVx;
      const vy = my * speed + this.player.knockbackVy;
      const nx = this.player.x + vx * dt;
      const ny = this.player.y + vy * dt;

      if (!this.world.collidesWithBuilding(nx, this.player.y, 12)) this.player.x = nx;
      if (!this.world.collidesWithBuilding(this.player.x, ny, 12)) this.player.y = ny;

      this.player.knockbackVx *= Math.pow(0.002, dt);
      this.player.knockbackVy *= Math.pow(0.002, dt);
    }

    // Drive-by or on-foot shooting
    if (this.input.mouseDown) {
      this.fireWeapon(aimAngle);
    }

    // Resolve before moving vehicles so cars cannot step across the player on a single frame
    this.resolvePlayerVehicleCollisions();

    // Update Vehicles & Check Pedestrian Run-Over Collisions
    for (const v of this.vehicles) {
      v.update(dt, this.world, this.input, this.player, this.vehicles);

      const absSpeed = Math.abs(v.speed);

      // Run over NPC pedestrians at high speed
      if (absSpeed > 155) {
        for (const p of this.peds) {
          if (p.alive && v.containsPoint(p.x, p.y, 10)) {
            p.alive = false;
            if (v.driver === 'player') {
              this.player.cash += 25;
              this.addWanted(p.role === 'cop' ? 2 : 1);
              this.pager.registerMayhemPoint(this);
            }
          }
        }
      }
    }

    // Resolve after moving vehicles as well so incoming vehicles push and damage the player immediately
    this.resolvePlayerVehicleCollisions();

    // Update Pedestrians
    for (const p of this.peds) {
      p.update(dt, this.world, this.player, this.bullets);
    }

    // Update Bullets
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.update(dt);

      let hit = b.life <= 0 || this.world.collidesWithBuilding(b.x, b.y, b.radius);

      if (!hit && b.ownerType === 'player') {
        for (const p of this.peds) {
          if (p.alive && Math.hypot(p.x - b.x, p.y - b.y) < 14) {
            p.hp -= b.damage;
            hit = true;
            if (p.hp <= 0) {
              p.alive = false;
              this.player.cash += p.role === 'target' ? 250 : 40;
              this.addWanted(p.role === 'cop' ? 2 : 1);
              this.pager.registerMayhemPoint(this);
            }
            break;
          }
        }
      }

      if (!hit && b.ownerType === 'player') {
        for (const v of this.vehicles) {
          if (v === this.player.inVehicle || v.destroyed) continue;
          if (v.containsPoint(b.x, b.y, b.radius + 4)) {
            hit = true;
            const exploded = v.takeDamage(b.damage);
            if (exploded) {
              this.spawnExplosion(v.x, v.y);
              this.addWanted(2);
              this.pager.registerMayhemPoint(this);
            }
            break;
          }
        }
      }

      if (!hit && b.ownerType === 'enemy') {
        if (Math.hypot(this.player.x - b.x, this.player.y - b.y) < 16) {
          hit = true;
          if (this.player.inVehicle) {
            this.player.inVehicle.takeDamage(b.damage * 0.7);
          } else {
            this.damagePlayer(b.damage);
          }
        }
      }

      if (hit) {
        if (b.explosive) {
          this.spawnExplosion(b.x, b.y, 115);
        }
        this.bullets.splice(i, 1);
      }
    }

    // Pickups & Pay-N-Spray Garages
    for (const p of this.world.pickups) {
      if (!p.active) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) p.active = true;
        continue;
      }
      if (Math.hypot(p.x - this.player.x, p.y - this.player.y) < 26) {
        p.active = false;
        p.respawnTimer = 25;
        window.SFX.playCash();
        if (p.type === 'health') this.player.hp = Math.min(100, this.player.hp + 40);
        if (p.type === 'armor') this.player.armor = Math.min(100, this.player.armor + 50);
        if (p.type === 'uzi') this.player.weaponIndex = 1;
        if (p.type === 'shotgun') this.player.weaponIndex = 2;
        if (p.type === 'rpg') this.player.weaponIndex = 3;
        if (p.type === 'cash') this.player.cash += 250;
        if (p.type === 'life') {
          this.player.lives = Math.min(9, this.player.lives + 1);
          this.setTicker('1-UP! Extra life collected!');
        }
      }
    }

    for (const g of this.world.garages) {
      if (Math.hypot(g.x - this.player.x, g.y - this.player.y) < g.radius) {
        if ((this.player.wanted > 0 || (this.player.inVehicle && this.player.inVehicle.hp < this.player.inVehicle.maxHp)) && this.player.cash >= 200) {
          this.player.cash -= 200;
          this.player.wanted = 0;
          if (this.player.inVehicle) {
            this.player.inVehicle.hp = this.player.inVehicle.maxHp;
            const colors = ['#05d9e8', '#ff2a6d', '#39ff14', '#ffbe0b', '#a855f7'];
            this.player.inVehicle.color = colors[Math.floor(Math.random() * colors.length)];
          }
          window.SFX.playCash();
          this.setTicker(`${g.name}: Fresh respray applied! Wanted level cleared.`);
        }
      }
    }

    // Update Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    // Update Pager Quests & HUD
    this.pager.update(dt, this);
    this.updateHUD();
  }

  updateHUD() {
    document.getElementById('lives-display').textContent = `♥ x${this.player.lives}`;
    document.getElementById('cash-display').textContent = `$${String(this.player.cash).padStart(6, '0')}`;
    document.getElementById('health-bar').style.width = `${this.player.hp}%`;
    document.getElementById('armor-bar').style.width = `${this.player.armor}%`;

    const w = WEAPONS[this.player.weaponIndex];
    document.getElementById('weapon-name').textContent = w.name;

    const stars = document.querySelectorAll('#wanted-stars .star');
    stars.forEach((el) => {
      const level = Number(el.dataset.star);
      el.classList.toggle('active', level <= this.player.wanted);
    });
  }

  render() {
    const ctx = this.ctx;
    const cam = {
      x: this.player.x - this.canvas.width / 2,
      y: this.player.y - this.canvas.height / 2,
      width: this.canvas.width,
      height: this.canvas.height
    };

    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);

    // 1. Ground, roads, sidewalks, parks, pickups
    this.world.renderGround(ctx, cam);

    // 2. Active Quest Drop Zone Ring
    if (this.pager.activeQuest && this.pager.activeQuest.dropZone) {
      const dz = this.pager.activeQuest.dropZone;
      ctx.save();
      ctx.beginPath();
      ctx.arc(dz.x, dz.y, dz.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(57, 255, 20, 0.16)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#39ff14';
      ctx.stroke();
      ctx.restore();
    }

    // 3. Pedestrians
    for (const p of this.peds) {
      p.render(ctx);
    }

    // 4. Player on foot (with invulnerability blink after hit/respawn)
    if (!this.player.inVehicle) {
      const blinkSkip = this.player.invulnTimer > 0 && Math.floor(performance.now() / 80) % 2 === 0;
      if (!blinkSkip) {
        ctx.save();
        ctx.translate(this.player.x, this.player.y);
        ctx.rotate(this.player.angle);
        ctx.fillStyle = '#05d9e8';
        ctx.beginPath();
        drawRoundedRect(ctx, -7, -10, 14, 20, 4);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(2, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(6, 3, 11, 3);
        ctx.restore();
      }
    }

    // 5. Vehicles
    for (const v of this.vehicles) {
      v.render(ctx);
    }

    // 6. Glowing Dot Bullets
    for (const b of this.bullets) {
      b.render(ctx);
    }

    // 7. Particles
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. 2.5D Parallax Building Roofs
    this.world.renderRoofs(ctx, cam);

    ctx.restore();

    // 9. Red damage vignette flash
    if (this.player.hurtFlash > 0) {
      ctx.save();
      ctx.fillStyle = `rgba(255, 0, 60, ${Math.min(0.45, this.player.hurtFlash)})`;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.restore();
    }

    // 10. Screen-space Directional Pager Arrow
    const obj = this.pager.getObjectiveCoords(this.player);
    if (obj) {
      const dx = obj.x - this.player.x;
      const dy = obj.y - this.player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 140) {
        const ang = Math.atan2(dy, dx);
        const cx = this.canvas.width / 2 + Math.cos(ang) * 95;
        const cy = this.canvas.height / 2 + Math.sin(ang) * 95;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        ctx.fillStyle = obj.color;
        ctx.shadowColor = obj.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-8, -8);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-8, 8);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // 11. Radar Minimap
    this.renderMinimap();
  }

  renderMinimap() {
    const mctx = this.miniCtx;
    const size = this.miniCanvas.width;
    const scale = size / CITY_CONFIG.worldSize;

    mctx.fillStyle = '#0b0f17';
    mctx.fillRect(0, 0, size, size);

    mctx.fillStyle = '#252c3d';
    for (const b of this.world.blocks) {
      mctx.fillRect(b.x * scale, b.y * scale, b.w * scale, b.h * scale);
    }

    mctx.fillStyle = '#05d9e8';
    for (const g of this.world.garages) {
      mctx.beginPath();
      mctx.arc(g.x * scale, g.y * scale, 3, 0, Math.PI * 2);
      mctx.fill();
    }

    for (const v of this.vehicles) {
      if (v.destroyed) continue;
      mctx.fillStyle = v.isPolice ? '#3b82f6' : '#94a3b8';
      mctx.fillRect(v.x * scale - 1.5, v.y * scale - 1.5, 3, 3);
    }

    const obj = this.pager.getObjectiveCoords(this.player);
    if (obj) {
      mctx.fillStyle = obj.color;
      mctx.beginPath();
      mctx.arc(obj.x * scale, obj.y * scale, 4, 0, Math.PI * 2);
      mctx.fill();
    }

    mctx.fillStyle = '#39ff14';
    mctx.beginPath();
    mctx.arc(this.player.x * scale, this.player.y * scale, 3.5, 0, Math.PI * 2);
    mctx.fill();
  }

  loop(timestamp) {
    if (!this.running) return;
    const dt = Math.min(0.05, (timestamp - this.lastTime) / 1000);
    this.lastTime = timestamp;

    this.update(dt);
    this.render();

    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.game = new RetroTheftAutoGame();
});
