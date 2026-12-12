// Pager Quest System (Car Jack, Syndicate Hit, Neon Courier, Downtown Mayhem)
class PagerQuestManager {
  constructor() {
    this.availableContract = null;
    this.activeQuest = null;
    this.completedCount = 0;

    this.titleEl = document.getElementById('pager-title');
    this.bodyEl = document.getElementById('pager-body');
    this.metaEl = document.getElementById('pager-meta');
    this.ledEl = document.getElementById('pager-led');

    this.generateContract();
  }

  reset() {
    this.activeQuest = null;
    this.completedCount = 0;
    this.generateContract();
  }

  generateContract() {
    const templates = [
      {
        type: 'hit',
        title: 'ZAIBATSU HIT',
        desc: 'Eliminate the rival Syndicate Lieutenant marked on radar.',
        reward: 1200,
        timeLimit: 90
      },
      {
        type: 'carjack',
        title: 'HOT EXPORT',
        desc: 'Steal the marked sports coupe and deliver it to the drop-off pad.',
        reward: 1500,
        timeLimit: 95
      },
      {
        type: 'courier',
        title: 'NEON COURIER',
        desc: 'Race to the encrypted drop zone before the timer hits zero.',
        reward: 900,
        timeLimit: 65
      },
      {
        type: 'mayhem',
        title: 'TURF MAYHEM',
        desc: 'Wreck 3 vehicles or take down 5 hostiles across the district.',
        reward: 1800,
        timeLimit: 110,
        goal: 5
      }
    ];

    const pick = templates[(this.completedCount + Math.floor(Math.random() * templates.length)) % templates.length];
    this.availableContract = { ...pick };
    this.ledEl.classList.add('blink');
    this.updatePagerUI();
  }

  acceptContract(game) {
    if (this.activeQuest || !this.availableContract) return;

    const q = { ...this.availableContract, progress: 0 };
    this.availableContract = null;
    this.activeQuest = q;
    this.ledEl.classList.remove('blink');
    window.SFX.playPagerBeep();

    // Clear previous quest flags
    game.vehicles.forEach(v => (v.questTarget = false));
    game.peds = game.peds.filter(p => p.role !== 'target');

    if (q.type === 'hit') {
      const pt = game.world.getRandomSidewalkPoint();
      const target = new Pedestrian(pt.x, pt.y, 'target');
      game.peds.push(target);
      q.targetPed = target;
      game.setTicker('PAGER CONTRACT: Track down and eliminate the Syndicate Target!');
    } else if (q.type === 'carjack') {
      const spawn = game.world.getRandomRoadPoint();
      const drop = game.world.getRandomRoadPoint();
      const car = new Vehicle(spawn.x, spawn.y, spawn.angle, 0);
      car.questTarget = true;
      car.hp = 220;
      car.maxHp = 220;
      game.vehicles.push(car);
      q.targetVehicle = car;
      q.dropZone = { x: drop.x, y: drop.y, radius: 55 };
      game.setTicker('PAGER CONTRACT: Boost the green-ringed Zaibatsu GT and deliver it!');
    } else if (q.type === 'courier') {
      const drop = game.world.getRandomRoadPoint();
      q.dropZone = { x: drop.x, y: drop.y, radius: 55 };
      game.setTicker('PAGER CONTRACT: Reach the neon drop-off zone before time runs out!');
    } else if (q.type === 'mayhem') {
      game.setTicker('PAGER CONTRACT: Cause chaos! Destroy cars or eliminate targets (0/5).');
    }

    this.updatePagerUI();
  }

  skipContract() {
    if (this.activeQuest) {
      this.failQuest('Contract aborted.');
      return;
    }
    window.SFX.playPagerBeep();
    this.generateContract();
  }

  registerMayhemPoint(game) {
    if (this.activeQuest && this.activeQuest.type === 'mayhem') {
      this.activeQuest.progress += 1;
      if (this.activeQuest.progress >= this.activeQuest.goal) {
        this.completeQuest(game);
      } else {
        this.updatePagerUI();
      }
    }
  }

  update(dt, game) {
    if (!this.activeQuest) return;

    const q = this.activeQuest;
    q.timeLimit -= dt;
    if (q.timeLimit <= 0) {
      this.failQuest('Pager contract expired!');
      return;
    }

    if (q.type === 'hit') {
      if (!q.targetPed || !q.targetPed.alive) {
        this.completeQuest(game);
      }
    } else if (q.type === 'carjack') {
      if (!q.targetVehicle || q.targetVehicle.destroyed) {
        this.failQuest('Target vehicle was wrecked!');
        return;
      }
      if (game.player.inVehicle === q.targetVehicle) {
        const d = Math.hypot(q.targetVehicle.x - q.dropZone.x, q.targetVehicle.y - q.dropZone.y);
        if (d < q.dropZone.radius) {
          q.targetVehicle.questTarget = false;
          this.completeQuest(game);
        }
      }
    } else if (q.type === 'courier') {
      const d = Math.hypot(game.player.x - q.dropZone.x, game.player.y - q.dropZone.y);
      if (d < q.dropZone.radius) {
        this.completeQuest(game);
      }
    }

    this.updatePagerUI();
  }

  getObjectiveCoords(player) {
    if (!this.activeQuest) return null;
    const q = this.activeQuest;
    if (q.type === 'hit' && q.targetPed && q.targetPed.alive) {
      return { x: q.targetPed.x, y: q.targetPed.y, color: '#ff0055' };
    }
    if (q.type === 'carjack') {
      if (player.inVehicle !== q.targetVehicle && q.targetVehicle) {
        return { x: q.targetVehicle.x, y: q.targetVehicle.y, color: '#39ff14' };
      }
      return { x: q.dropZone.x, y: q.dropZone.y, color: '#05d9e8' };
    }
    if (q.type === 'courier') {
      return { x: q.dropZone.x, y: q.dropZone.y, color: '#05d9e8' };
    }
    return null;
  }

  completeQuest(game) {
    const reward = this.activeQuest.reward;
    game.player.cash += reward;
    this.completedCount += 1;
    this.activeQuest = null;
    window.SFX.playCash();
    game.setTicker(`CONTRACT COMPLETE! +$${reward} wired to your account. New page incoming...`);
    this.generateContract();
  }

  failQuest(reason) {
    this.activeQuest = null;
    this.titleEl.textContent = 'CONTRACT FAILED';
    this.bodyEl.textContent = reason;
    this.metaEl.textContent = 'STANDBY FOR NEW PAGE...';
    setTimeout(() => this.generateContract(), 2200);
  }

  updatePagerUI() {
    if (this.activeQuest) {
      const q = this.activeQuest;
      this.titleEl.textContent = `ACTIVE: ${q.title}`;
      this.bodyEl.textContent =
        q.type === 'mayhem' ? `${q.desc} (${q.progress}/${q.goal})` : q.desc;
      this.metaEl.textContent = `PAYOUT: $${q.reward} | ${Math.ceil(q.timeLimit)}s`;
    } else if (this.availableContract) {
      const c = this.availableContract;
      this.titleEl.textContent = `INCOMING: ${c.title}`;
      this.bodyEl.textContent = c.desc;
      this.metaEl.textContent = `PAYOUT: $${c.reward} | PRESS [P]`;
    }
  }
}

window.PagerQuestManager = PagerQuestManager;
