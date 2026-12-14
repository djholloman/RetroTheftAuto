// City Grid, Roads, Buildings, Neon Signs, and Pay-N-Spray Garages
const CITY_CONFIG = {
  gridSize: 7,
  blockSize: 420,
  roadWidth: 160,
  get cellSpan() {
    return this.blockSize + this.roadWidth;
  },
  get worldSize() {
    return this.gridSize * this.cellSpan + this.roadWidth;
  }
};

class CityWorld {
  constructor() {
    this.blocks = [];
    this.garages = [];
    this.pickups = [];
    this.generateCity();
  }

  generateCity() {
    const { gridSize, blockSize, roadWidth, cellSpan } = CITY_CONFIG;
    const neonColors = ['#ff2a6d', '#05d9e8', '#39ff14', '#ffbe0b', '#b5179e'];
    const buildingNames = [
      'ZAIBATSU CORP', 'LOONY DINER', 'CYBER PAWN', 'YAKUZA CLUB',
      'SYNTH ARCADE', 'METRO BANK', 'NEON MOTEL', 'NOODLE BAR',
      'TECH LABS', 'OMNI TOWER', 'DISCO 99', 'REDLIGHT INN'
    ];

    for (let gx = 0; gx < gridSize; gx++) {
      for (let gy = 0; gy < gridSize; gy++) {
        const bx = roadWidth + gx * cellSpan;
        const by = roadWidth + gy * cellSpan;
        const isPark = (gx === 3 && gy === 3) || (gx === 1 && gy === 5);

        if (isPark) {
          this.blocks.push({
            x: bx,
            y: by,
            w: blockSize,
            h: blockSize,
            type: 'park',
            color: '#132a1e'
          });
        } else {
          const splitX = gx % 2 === 0;
          const subBlocks = splitX
            ? [
                { x: bx + 16, y: by + 16, w: blockSize / 2 - 24, h: blockSize - 32 },
                { x: bx + blockSize / 2 + 8, y: by + 16, w: blockSize / 2 - 24, h: blockSize - 32 }
              ]
            : [
                { x: bx + 16, y: by + 16, w: blockSize - 32, h: blockSize / 2 - 24 },
                { x: bx + 16, y: by + blockSize / 2 + 8, w: blockSize - 32, h: blockSize / 2 - 24 }
              ];

          subBlocks.forEach((sb, idx) => {
            const heightFactor = 1.08 + ((gx + gy + idx) % 4) * 0.045;
            const neon = neonColors[(gx * 3 + gy + idx) % neonColors.length];
            const label = buildingNames[(gx * 5 + gy * 2 + idx) % buildingNames.length];
            this.blocks.push({
              ...sb,
              sidewalkX: bx,
              sidewalkY: by,
              sidewalkW: blockSize,
              sidewalkH: blockSize,
              type: 'building',
              heightFactor,
              neon,
              label,
              roofColor: (gx + gy + idx) % 2 === 0 ? '#1b2030' : '#22283a'
            });
          });
        }
      }
    }

    // Pay-N-Spray Garages (Clear Wanted Stars & Repair Vehicle)
    this.garages = [
      { x: roadWidth + cellSpan * 1 + 80, y: roadWidth + cellSpan * 1 + 80, radius: 56, name: 'PAY-N-SPRAY NORTH' },
      { x: roadWidth + cellSpan * 5 + 80, y: roadWidth + cellSpan * 4 + 80, radius: 56, name: 'PAY-N-SPRAY SOUTH' }
    ];

    this.spawnPickups();
  }

  spawnPickups() {
    const { roadWidth, cellSpan, gridSize } = CITY_CONFIG;
    const types = ['health', 'armor', 'uzi', 'shotgun', 'rpg', 'cash', 'life'];
    this.pickups = [];
    for (let i = 0; i < 28; i++) {
      const gx = Math.floor(Math.random() * gridSize);
      const gy = Math.floor(Math.random() * gridSize);
      const onVerticalRoad = Math.random() > 0.5;
      const x = onVerticalRoad
        ? roadWidth * 0.5 + gx * cellSpan
        : roadWidth + gx * cellSpan + 120;
      const y = onVerticalRoad
        ? roadWidth + gy * cellSpan + 120
        : roadWidth * 0.5 + gy * cellSpan;
      this.pickups.push({
        x,
        y,
        type: types[i % types.length],
        active: true,
        respawnTimer: 0
      });
    }
  }

  getRandomRoadPoint() {
    const { gridSize, roadWidth, cellSpan } = CITY_CONFIG;
    const isHorizontal = Math.random() > 0.5;
    if (isHorizontal) {
      const roadIdx = Math.floor(Math.random() * (gridSize + 1));
      const y = roadIdx * cellSpan + roadWidth * (Math.random() > 0.5 ? 0.3 : 0.7);
      const x = roadWidth + Math.random() * (gridSize * cellSpan - roadWidth);
      return { x, y, angle: y % cellSpan < roadWidth * 0.5 ? Math.PI : 0 };
    } else {
      const roadIdx = Math.floor(Math.random() * (gridSize + 1));
      const x = roadIdx * cellSpan + roadWidth * (Math.random() > 0.5 ? 0.3 : 0.7);
      const y = roadWidth + Math.random() * (gridSize * cellSpan - roadWidth);
      return { x, y, angle: x % cellSpan < roadWidth * 0.5 ? Math.PI / 2 : -Math.PI / 2 };
    }
  }

  getRandomSidewalkPoint() {
    const { gridSize, roadWidth, cellSpan, blockSize } = CITY_CONFIG;
    for (let attempt = 0; attempt < 80; attempt++) {
      const gx = Math.floor(Math.random() * gridSize);
      const gy = Math.floor(Math.random() * gridSize);
      const bx = roadWidth + gx * cellSpan;
      const by = roadWidth + gy * cellSpan;
      const side = Math.floor(Math.random() * 4);
      let pt;
      if (side === 0) pt = { x: bx + 16 + Math.random() * (blockSize - 32), y: by + 6 };
      else if (side === 1) pt = { x: bx + 16 + Math.random() * (blockSize - 32), y: by + blockSize - 6 };
      else if (side === 2) pt = { x: bx + 6, y: by + 16 + Math.random() * (blockSize - 32) };
      else pt = { x: bx + blockSize - 6, y: by + 16 + Math.random() * (blockSize - 32) };

      if (!this.collidesWithBuilding(pt.x, pt.y, 16)) {
        return pt;
      }
    }
    return { x: roadWidth * 0.5, y: roadWidth * 0.5 };
  }

  collidesWithBuilding(x, y, radius) {
    if (x - radius < 16 || y - radius < 16 || x + radius > CITY_CONFIG.worldSize - 16 || y + radius > CITY_CONFIG.worldSize - 16) {
      return true;
    }
    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      if (b.type !== 'building') continue;
      if (
        x + radius > b.x &&
        x - radius < b.x + b.w &&
        y + radius > b.y &&
        y - radius < b.y + b.h
      ) {
        return true;
      }
    }
    return false;
  }

  // Smooth circle-vs-AABB resolution with rounded corners and automatic depenetration
  resolveCircleWallCollision(x, y, radius) {
    let rx = x;
    let ry = y;
    let collided = false;
    const minBound = 16 + radius;
    const maxBound = CITY_CONFIG.worldSize - 16 - radius;

    for (let iter = 0; iter < 3; iter++) {
      let adjusted = false;

      if (rx < minBound) { rx = minBound; collided = true; adjusted = true; }
      else if (rx > maxBound) { rx = maxBound; collided = true; adjusted = true; }

      if (ry < minBound) { ry = minBound; collided = true; adjusted = true; }
      else if (ry > maxBound) { ry = maxBound; collided = true; adjusted = true; }

      for (let i = 0; i < this.blocks.length; i++) {
        const b = this.blocks[i];
        if (b.type !== 'building') continue;

        const closestX = Math.max(b.x, Math.min(rx, b.x + b.w));
        const closestY = Math.max(b.y, Math.min(ry, b.y + b.h));
        const dx = rx - closestX;
        const dy = ry - closestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < radius * radius) {
          collided = true;
          adjusted = true;
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = radius - dist + 0.05;
            rx += (dx / dist) * push;
            ry += (dy / dist) * push;
          } else {
            // Center is inside the building AABB: eject via shortest exit face
            const leftDist = Math.abs(rx - b.x);
            const rightDist = Math.abs(b.x + b.w - rx);
            const topDist = Math.abs(ry - b.y);
            const bottomDist = Math.abs(b.y + b.h - ry);
            const minExit = Math.min(leftDist, rightDist, topDist, bottomDist);
            if (minExit === leftDist) rx = b.x - radius - 0.5;
            else if (minExit === rightDist) rx = b.x + b.w + radius + 0.5;
            else if (minExit === topDist) ry = b.y - radius - 0.5;
            else ry = b.y + b.h + radius + 0.5;
          }
        }
      }

      if (!adjusted) break;
    }

    return { x: rx, y: ry, collided };
  }

  // Finds the nearest open road/sidewalk position around (x, y)
  findNearestClearPoint(x, y, radius = 22) {
    const clampedX = Math.max(40, Math.min(CITY_CONFIG.worldSize - 40, x));
    const clampedY = Math.max(40, Math.min(CITY_CONFIG.worldSize - 40, y));

    if (!this.collidesWithBuilding(clampedX, clampedY, radius)) {
      return { x: clampedX, y: clampedY };
    }

    // Expanding radial ring search for the nearest open spot
    for (let r = 16; r <= 420; r += 16) {
      const steps = Math.max(16, Math.floor((2 * Math.PI * r) / 24));
      for (let s = 0; s < steps; s++) {
        const ang = (s / steps) * Math.PI * 2;
        const tx = clampedX + Math.cos(ang) * r;
        const ty = clampedY + Math.sin(ang) * r;
        if (!this.collidesWithBuilding(tx, ty, radius)) {
          return { x: tx, y: ty };
        }
      }
    }

    // Guaranteed fallback to nearest road center intersection
    const { roadWidth, cellSpan, gridSize } = CITY_CONFIG;
    const roadIdxX = Math.max(0, Math.min(gridSize, Math.round((clampedX - roadWidth * 0.5) / cellSpan)));
    const roadIdxY = Math.max(0, Math.min(gridSize, Math.round((clampedY - roadWidth * 0.5) / cellSpan)));
    return {
      x: roadIdxX * cellSpan + roadWidth * 0.5,
      y: roadIdxY * cellSpan + roadWidth * 0.5
    };
  }

  renderGround(ctx, cam) {
    const { gridSize, blockSize, roadWidth, cellSpan, worldSize } = CITY_CONFIG;

    // Asphalt base
    ctx.fillStyle = '#181b24';
    ctx.fillRect(0, 0, worldSize, worldSize);

    // Road lane markings
    ctx.strokeStyle = 'rgba(255, 190, 11, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([18, 18]);

    for (let i = 0; i <= gridSize; i++) {
      const pos = i * cellSpan + roadWidth / 2;
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(worldSize, pos);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, worldSize);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Sidewalks & Parks
    for (let gx = 0; gx < gridSize; gx++) {
      for (let gy = 0; gy < gridSize; gy++) {
        const bx = roadWidth + gx * cellSpan;
        const by = roadWidth + gy * cellSpan;

        // Crosswalk stripes around block
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        for (let s = 12; s < roadWidth - 12; s += 18) {
          ctx.fillRect(bx - roadWidth + s, by - 14, 10, 10);
          ctx.fillRect(bx - 14, by - roadWidth + s, 10, 10);
        }

        // Sidewalk slab
        ctx.fillStyle = '#2c3242';
        ctx.fillRect(bx, by, blockSize, blockSize);
        ctx.strokeStyle = '#3f475e';
        ctx.lineWidth = 2;
        ctx.strokeRect(bx + 1, by + 1, blockSize - 2, blockSize - 2);
      }
    }

    // Parks
    for (const b of this.blocks) {
      if (b.type === 'park') {
        ctx.fillStyle = '#153224';
        ctx.fillRect(b.x + 12, b.y + 12, b.w - 24, b.h - 24);
        ctx.strokeStyle = '#2d6a4f';
        ctx.lineWidth = 3;
        ctx.strokeRect(b.x + 12, b.y + 12, b.w - 24, b.h - 24);

        // Stylized trees
        ctx.fillStyle = '#1b4332';
        for (let tx = b.x + 55; tx < b.x + b.w - 40; tx += 85) {
          for (let ty = b.y + 55; ty < b.y + b.h - 40; ty += 85) {
            ctx.beginPath();
            ctx.arc(tx, ty, 24, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2d6a4f';
            ctx.beginPath();
            ctx.arc(tx - 5, ty - 5, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#1b4332';
          }
        }
      }
    }

    // Pay-N-Spray Pads
    for (const g of this.garages) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(5, 217, 232, 0.14)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#05d9e8';
      ctx.stroke();

      ctx.fillStyle = '#05d9e8';
      ctx.font = 'bold 11px Courier New';
      ctx.textAlign = 'center';
      ctx.fillText('PAY-N-SPRAY', g.x, g.y - 4);
      ctx.fillStyle = '#ffffff';
      ctx.font = '10px Courier New';
      ctx.fillText('$200 / CLEAR HEAT', g.x, g.y + 10);
      ctx.restore();
    }

    // Pickups
    const pulse = Math.sin(performance.now() * 0.006) * 3;
    for (const p of this.pickups) {
      if (!p.active) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.beginPath();
      ctx.arc(0, 0, 12 + pulse * 0.4, 0, Math.PI * 2);
      const colors = {
        health: '#ff2a6d',
        armor: '#05d9e8',
        uzi: '#ffbe0b',
        shotgun: '#fb5607',
        rpg: '#ff006e',
        cash: '#39ff14',
        life: '#f43f5e'
      };
      ctx.fillStyle = colors[p.type] || '#fff';
      ctx.fill();
      ctx.fillStyle = '#090b10';
      ctx.font = 'bold 10px Courier New';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const icons = { health: '+', armor: 'A', uzi: 'U', shotgun: 'S', rpg: 'R', cash: '$', life: '♥' };
      ctx.fillText(icons[p.type] || '?', 0, 1);
      ctx.restore();
    }
  }

  renderRoofs(ctx, cam) {
    // 2.5D Parallax Roof Extrusion inspired by classic GTA2
    const centerX = cam.x + cam.width / 2;
    const centerY = cam.y + cam.height / 2;

    for (const b of this.blocks) {
      if (b.type !== 'building') continue;

      if (
        b.x + b.w < cam.x - 120 ||
        b.x > cam.x + cam.width + 120 ||
        b.y + b.h < cam.y - 120 ||
        b.y > cam.y + cam.height + 120
      ) {
        continue;
      }

      const factor = b.heightFactor - 1;
      const rx = b.x + (b.x - centerX) * factor;
      const ry = b.y + (b.y - centerY) * factor;
      const rw = b.w * b.heightFactor;
      const rh = b.h * b.heightFactor;

      // Building walls connecting base to roof
      ctx.fillStyle = '#121622';
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(rx, ry);
      ctx.lineTo(rx + rw, ry);
      ctx.lineTo(b.x + b.w, b.y);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(b.x, b.y + b.h);
      ctx.lineTo(rx, ry + rh);
      ctx.lineTo(rx + rw, ry + rh);
      ctx.lineTo(b.x + b.w, b.y + b.h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0e111b';
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(rx, ry);
      ctx.lineTo(rx, ry + rh);
      ctx.lineTo(b.x, b.y + b.h);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(b.x + b.w, b.y);
      ctx.lineTo(rx + rw, ry);
      ctx.lineTo(rx + rw, ry + rh);
      ctx.lineTo(b.x + b.w, b.y + b.h);
      ctx.closePath();
      ctx.fill();

      // Roof deck
      ctx.fillStyle = b.roofColor;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = b.neon;
      ctx.lineWidth = 2;
      ctx.strokeRect(rx + 2, ry + 2, rw - 4, rh - 4);

      // Rooftop HVAC & Neon Sign
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(rx + 18, ry + 18, 28, 20);

      ctx.fillStyle = b.neon;
      ctx.font = 'bold 12px Courier New';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, rx + rw / 2, ry + rh / 2);
    }
  }
}

window.CityWorld = CityWorld;
window.CITY_CONFIG = CITY_CONFIG;
