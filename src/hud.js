// HUD binding — scoreboard, clocks, shot meter, announcements.
export class HUD {
  constructor() {
    this.scoreHome = document.getElementById('score-home');
    this.scoreAway = document.getElementById('score-away');
    this.gameClock = document.getElementById('game-clock');
    this.shotClock = document.getElementById('shot-clock');
    this.quarter = document.getElementById('quarter');
    this.meter = document.getElementById('shot-meter');
    this.meterFill = document.getElementById('meter-fill');
    this.announce = document.getElementById('announce');
    this.camMode = document.getElementById('cam-mode');
  }

  setScore(home, away) {
    this.scoreHome.textContent = home;
    this.scoreAway.textContent = away;
  }

  setClock(gameSeconds) {
    const m = Math.floor(gameSeconds / 60);
    const s = Math.floor(gameSeconds % 60);
    this.gameClock.textContent = `${m}:${s.toString().padStart(2, '0')}`;
  }

  setQuarter(q) { this.quarter.textContent = q; }

  setShotClock(sec) {
    const v = Math.ceil(sec);
    this.shotClock.textContent = v;
    this.shotClock.classList.toggle('warn', v <= 5);
  }

  showMeter(power) {
    this.meter.classList.remove('hidden');
    this.meterFill.style.width = `${Math.min(100, power * 100)}%`;
  }

  hideMeter() {
    this.meter.classList.add('hidden');
    this.meterFill.style.width = '0%';
  }

  announceText(text, color = '#ffffff') {
    this.announce.textContent = text;
    this.announce.style.color = color;
    this.announce.classList.remove('show');
    // Force reflow to restart animation
    void this.announce.offsetWidth;
    this.announce.classList.add('show');
  }

  setCamMode(label) {
    if (this.camMode) this.camMode.textContent = `CAM: ${label}`;
  }
}
