// Vehicles, Pedestrians, Police, and Glowing Dot Projectiles
const VEHICLE_MODELS = [
  { name: 'ZAIBATSU GT', color: '#ff2a6d', accent: '#ffffff', w: 46, h: 24, maxSpeed: 540, accel: 460, turn: 3.4, hp: 130 },
  { name: 'LOONY VAN', color: '#39ff14', accent: '#111111', w: 54, h: 26, maxSpeed: 390, accel: 330, turn: 2.6, hp: 190 },
  { name: 'TAXI CAB', color: '#ffbe0b', accent: '#111111', w: 46, h: 23, maxSpeed: 460, accel: 390, turn: 3.1, hp: 140 },
  { name: 'YAKUZA COUPE', color: '#05d9e8', accent: '#0b132b', w: 46, h: 23, maxSpeed: 520, accel: 440, turn: 3.3, hp: 135 },
  { name: 'METRO SEDAN', color: '#94a3b8', accent: '#1e293b', w: 46, h: 23, maxSpeed: 430, accel: 360, turn: 2.9, hp: 145 },
  { name: 'PRECINCT CRUISER', color: '#1e293b', accent: '#ffffff', w: 48, h: 24, maxSpeed: 530, accel: 450, turn: 3.3, hp: 165, isPolice: true }
];

const WEAPONS = [
  { id: 'pistol', name: '9MM PISTOL', cooldown: 0.24, speed: 920, damage: 34, spread: 0.04, count: 1, color: '#fffb96', radius: 3.2 },
  { id: 'uzi', name: 'MICRO UZI', cooldown: 0.085, speed: 980, damage: 22, spread: 0.14, count: 1, color: '#05d9e8', radius: 3.0 },
  { id: 'shotgun', name: 'COMBAT SHOTGUN', cooldown: 0.65, speed: 840, damage: 26, spread: 0.28, count: 6, color: '#ffbe0b', radius: 3.4 },
  { id: 'rpg', name: 'RPG LAUNCHER', cooldown: 1.1, speed: 680, damage: 150, spread: 0.02, count: 1, color: '#ff2a6d', radius: 5.5, explosive: true }
];

function drawRoundedRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.rect(x, y, w, h);
  }
}

class Bullet {
  constructor(x, y, angle, weapon, ownerType) {
    this.x = x;
    this.y = y;
    this.prevX = x;
    this.prevY = y;
    this.vx = Math.cos(angle) * weapon.speed;
    this.vy = Math.sin(angle) * weapon.speed;
    this.damage = weapon.damage;
    this.color = weapon.color;
    this.radius = weapon.radius;
    this.explosive = !!weapon.explosive;
    this.ownerType = ownerType; // 'player' | 'enemy'
    this.life = 1.15;
  }

  update(dt) {
    this.prevX = this.x;
    this.prevY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
  }

  render(ctx) {
    ctx.save();
    ctx.strokeStyle = this.color;
    ctx.lineWidth = this.radius * 1.4;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(this.prevX, this.prevY);
    ctx.lineTo(this.x, this.y);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

class Vehicle {
  constructor(x, y, angle, modelIndex = 0) {
    const model = VEHICLE_MODELS[modelIndex % VEHICLE_MODELS.length];
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.speed = 0;
    this.model = model;
    this.name = model.name;
    this.color = model.color;
    this.accent = model.accent;
    this.w = model.w;
    this.h = model.h;
    this.maxSpeed = model.maxSpeed;
    this.accel = model.accel;
    this.turnRate = model.turn;
    this.hp = model.hp;
    this.maxHp = model.hp;
    this.isPolice = !!model.isPolice;
    this.driver = null; // 'player' | 'ai' | null
    this.destroyed = false;
    this.aiTurnTimer = 1 + Math.random() * 2;
    this.questTarget = false;
  }

  // Exact circle-vs-oriented-box contact normal & penetration depth
  collideCircle(px, py, radius = 12) {
    const dx = px - this.x;
    const dy = py - this.y;
    const cos = Math.cos(-this.angle);
    const sin = Math.sin(-this.angle);
    const localX = dx * cos - dy * sin;
    const localY = dx * sin + dy * cos;

    const halfW = this.w * 0.5;
    const halfH = this.h * 0.5;
    const clampedX = Math.max(-halfW, Math.min(halfW, localX));
    const clampedY = Math.max(-halfH, Math.min(halfH, localY));
    const diffX = localX - clampedX;
    const diffY = localY - clampedY;
    const distSq = diffX * diffX + diffY * diffY;

    if (distSq >= radius * radius) {
      return null;
    }

    let nLocalX = 0;
    let nLocalY = 0;
    let penetration = 0;
    const dist = Math.sqrt(distSq);

    if (dist > 0.0001) {
      nLocalX = diffX / dist;
      nLocalY = diffY / dist;
      penetration = radius - dist;
    } else {
      const penX = halfW - Math.abs(localX);
      const penY = halfH - Math.abs(localY);
      if (penX < penY) {
        nLocalX = localX >= 0 ? 1 : -1;
        penetration = penX + radius;
      } else {
        nLocalY = localY >= 0 ? 1 : -1;
        penetration = penY + radius;
      }
    }

    const wCos = Math.cos(this.angle);
    const wSin = Math.sin(this.angle);
    return {
      nx: nLocalX * wCos - nLocalY * wSin,
      ny: nLocalX * wSin + nLocalY * wCos,
      penetration
    };
  }

  // Oriented bounding-box distance check so vehicle length & width both register hits accurately
  containsPoint(px, py, padding = 10) {
    const dx = px - this.x;
    const dy = py - this.y;
    const cos = Math.cos(-this.angle);
    const sin = Math.sin(-this.angle);
    const localX = dx * cos - dy * sin;
    const localY = dx * sin + dy * cos;
    return (
      Math.abs(localX) <= this.w * 0.5 + padding &&
      Math.abs(localY) <= this.h * 0.5 + padding
    );
  }

  update(dt, world, input, player, allVehicles) {
    if (this.destroyed) {
      this.speed *= 0.92;
      return;
    }

    if (this.driver === 'player') {
      const forward = (input.keys['KeyW'] || input.keys['ArrowUp'] ? 1 : 0) -
                      (input.keys['KeyS'] || input.keys['ArrowDown'] ? 1 : 0);
      const steer = (input.keys['KeyD'] || input.keys['ArrowRight'] ? 1 : 0) -
                    (input.keys['KeyA'] || input.keys['ArrowLeft'] ? 1 : 0);
      const handbrake = !!input.keys['Space'];

      if (forward !== 0) {
        this.speed += forward * this.accel * dt;
      } else {
        this.speed *= Math.pow(0.22, dt);
      }

      if (handbrake) {
        this.speed *= Math.pow(0.08, dt);
      }

      const maxRev = -this.maxSpeed * 0.42;
      this.speed = Math.max(maxRev, Math.min(this.maxSpeed, this.speed));

      if (Math.abs(this.speed) > 12) {
        const dirSign = this.speed >= 0 ? 1 : -1;
        const driftBoost = handbrake ? 1.38 : 1.0;
        this.angle += steer * this.turnRate * driftBoost * dirSign * dt;
      }
    } else if (this.driver === 'ai') {
      if (this.isPolice && player && player.wanted > 0) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const targetAngle = Math.atan2(dy, dx);
        let diff = targetAngle - this.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.angle += Math.sign(diff) * Math.min(Math.abs(diff), this.turnRate * 1.15 * dt);
        this.speed = Math.min(this.maxSpeed * 0.92, this.speed + this.accel * dt);
      } else {
        this.speed = Math.min(185, this.speed + 220 * dt);
        this.aiTurnTimer -= dt;
        const lookAheadX = this.x + Math.cos(this.angle) * 58;
        const lookAheadY = this.y + Math.sin(this.angle) * 58;
        if (world.collidesWithBuilding(lookAheadX, lookAheadY, 22)) {
          this.angle += Math.PI / 2;
          this.speed *= 0.4;
        } else if (this.aiTurnTimer <= 0) {
          this.aiTurnTimer = 2 + Math.random() * 3;
          const { roadWidth, cellSpan } = CITY_CONFIG;
          const modX = this.x % cellSpan;
          const modY = this.y % cellSpan;
          if (modX < roadWidth && modY < roadWidth && Math.random() < 0.45) {
            this.angle += (Math.random() > 0.5 ? 1 : -1) * (Math.PI / 2);
          }
        }
      }
    } else {
      this.speed *= Math.pow(0.05, dt);
    }

    const nextX = this.x + Math.cos(this.angle) * this.speed * dt;
    const nextY = this.y + Math.sin(this.angle) * this.speed * dt;

    if (!world.collidesWithBuilding(nextX, nextY, 19)) {
      this.x = nextX;
      this.y = nextY;
    } else {
      this.speed = -this.speed * 0.35;
      if (this.driver === 'ai') {
        this.angle += Math.PI / 2;
      }
    }

    // Vehicle-to-vehicle bump
    for (let i = 0; i < allVehicles.length; i++) {
      const other = allVehicles[i];
      if (other === this) continue;
      const dx = other.x - this.x;
      const dy = other.y - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 34 && dist > 0.01) {
        const push = (34 - dist) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;
        this.x -= nx * push;
        this.y -= ny * push;
        other.x += nx * push;
        other.y += ny * push;
        if (Math.abs(this.speed) > 150) {
          other.takeDamage(8);
          this.speed *= 0.7;
        }
      }
    }
  }

  takeDamage(amount) {
    if (this.destroyed) return false;
    this.hp -= amount;
    if (this.hp <= 0) {
      this.hp = 0;
      this.destroyed = true;
      this.driver = null;
      return true;
    }
    return false;
  }

  render(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(-this.w / 2 + 4, -this.h / 2 + 5, this.w, this.h);

    // Body
    ctx.fillStyle = this.destroyed ? '#222428' : this.color;
    ctx.beginPath();
    drawRoundedRect(ctx, -this.w / 2, -this.h / 2, this.w, this.h, 5);
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#090b10';
    ctx.stroke();

    // Windshield & Rear Window
    ctx.fillStyle = this.destroyed ? '#111' : '#0f172a';
    ctx.fillRect(4, -this.h / 2 + 3, 10, this.h - 6);
    ctx.fillRect(-this.w / 2 + 4, -this.h / 2 + 4, 6, this.h - 8);

    // Roof stripe / Police lightbar
    if (this.isPolice && !this.destroyed) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-6, -this.h / 2 + 2, 10, this.h - 4);
      const flash = Math.floor(performance.now() / 140) % 2 === 0;
      ctx.fillStyle = flash ? '#ff003c' : '#00b4d8';
      ctx.fillRect(-3, -this.h / 2 + 2, 4, (this.h - 4) / 2);
      ctx.fillStyle = flash ? '#00b4d8' : '#ff003c';
      ctx.fillRect(-3, 0, 4, (this.h - 4) / 2);
    } else if (!this.destroyed) {
      ctx.fillStyle = this.accent;
      ctx.fillRect(-this.w / 2 + 12, -2, this.w - 22, 4);
    }

    // Headlights
    if (!this.destroyed) {
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(this.w / 2 - 2, -this.h / 2 + 3, 3, 4);
      ctx.fillRect(this.w / 2 - 2, this.h / 2 - 7, 3, 4);
    }

    ctx.restore();

    // Quest target ring
    if (this.questTarget && !this.destroyed) {
      ctx.save();
      ctx.strokeStyle = '#39ff14';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 34 + Math.sin(performance.now() * 0.01) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}

class Pedestrian {
  constructor(x, y, role = 'civilian') {
    this.x = x;
    this.y = y;
    this.angle = Math.random() * Math.PI * 2;
    this.role = role; // 'civilian' | 'cop' | 'target' | 'gang'
    this.hp = role === 'target' ? 140 : role === 'cop' ? 85 : 50;
    this.maxHp = this.hp;
    this.speed = role === 'civilian' ? 68 : 115;
    this.alive = true;
    this.wanderTimer = 1 + Math.random() * 3;
    this.shootCooldown = 0.6 + Math.random();
    const shirts = ['#e2e8f0', '#f472b6', '#38bdf8', '#fbbf24', '#a78bfa', '#34d399'];
    this.color =
      role === 'cop' ? '#1d4ed8' :
      role === 'target' ? '#ff0055' :
      role === 'gang' ? '#9333ea' :
      shirts[Math.floor(Math.random() * shirts.length)];
  }

  update(dt, world, player, bullets) {
    if (!this.alive) return;

    const distToPlayer = Math.hypot(player.x - this.x, player.y - this.y);
    const isHostile = this.role === 'target' || this.role === 'gang' || (this.role === 'cop' && player.wanted > 0);

    if (isHostile && distToPlayer < 460) {
      const targetAngle = Math.atan2(player.y - this.y, player.x - this.x);
      this.angle = targetAngle;
      if (distToPlayer > 175) {
        const nx = this.x + Math.cos(this.angle) * this.speed * dt;
        const ny = this.y + Math.sin(this.angle) * this.speed * dt;
        if (!world.collidesWithBuilding(nx, ny, 10)) {
          this.x = nx;
          this.y = ny;
        }
      }
      this.shootCooldown -= dt;
      if (this.shootCooldown <= 0) {
        this.shootCooldown = this.role === 'target' ? 0.65 : 0.95;
        const spread = (Math.random() - 0.5) * 0.18;
        bullets.push(
          new Bullet(
            this.x + Math.cos(this.angle) * 14,
            this.y + Math.sin(this.angle) * 14,
            this.angle + spread,
            { speed: 620, damage: 11, color: '#ff2a6d', radius: 3 },
            'enemy'
          )
        );
      }
    } else {
      this.wanderTimer -= dt;
      if (this.wanderTimer <= 0) {
        this.wanderTimer = 1.5 + Math.random() * 3;
        this.angle += (Math.random() - 0.5) * 2.2;
      }
      const nx = this.x + Math.cos(this.angle) * this.speed * dt;
      const ny = this.y + Math.sin(this.angle) * this.speed * dt;
      if (!world.collidesWithBuilding(nx, ny, 10)) {
        this.x = nx;
        this.y = ny;
      } else {
        this.angle += Math.PI * 0.75;
      }
    }
  }

  render(ctx) {
    if (!this.alive) return;
    ctx.save();
    ctx.translate(this.x, this.y);

    if (this.role === 'target') {
      ctx.strokeStyle = '#ff0055';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18 + Math.sin(performance.now() * 0.01) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.rotate(this.angle);
    ctx.fillStyle = this.color;
    ctx.beginPath();
    drawRoundedRect(ctx, -6, -9, 12, 18, 4);
    ctx.fill();

    ctx.fillStyle = '#f1c27d';
    ctx.beginPath();
    ctx.arc(2, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();

    if (this.role === 'cop' || this.role === 'target' || this.role === 'gang') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(5, 3, 9, 3);
    }

    ctx.restore();
  }
}

window.VEHICLE_MODELS = VEHICLE_MODELS;
window.WEAPONS = WEAPONS;
window.drawRoundedRect = drawRoundedRect;
window.Bullet = Bullet;
window.Vehicle = Vehicle;
window.Pedestrian = Pedestrian;
