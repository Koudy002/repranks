// Počítání opakování z bodů těla (MediaPipe Pose, 33 bodů).
export const EXERCISES = {
  squat:  { name: 'Dřepy',     xp: 10, tip: 'Postav se bokem nebo šikmo ke kameře tak, aby bylo vidět boky, kolena i kotníky.' },
  pushup: { name: 'Kliky',     xp: 15, tip: 'Polož zařízení na zem a buď ke kameře bokem. Musí být vidět rameno, loket, zápěstí a bok.' },
  situp:  { name: 'Sedy-lehy', xp: 10, tip: 'Lehni si bokem ke kameře, ať je vidět rameno, bok a koleno.' },
  jack:   { name: 'Panáci',    xp: 5,  tip: 'Postav se čelem ke kameře, celé tělo v záběru i se zvednutýma rukama.' }
};

const SIDES = {
  left:  { sh: 11, el: 13, wr: 15, hip: 23, knee: 25, ank: 27 },
  right: { sh: 12, el: 14, wr: 16, hip: 24, knee: 26, ank: 28 }
};

export function angle(a, b, c) {
  const v = [a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)];
  const w = [c.x - b.x, c.y - b.y, (c.z || 0) - (b.z || 0)];
  const d = v[0]*w[0] + v[1]*w[1] + v[2]*w[2];
  const n = Math.hypot(...v) * Math.hypot(...w);
  return n ? Math.acos(Math.max(-1, Math.min(1, d / n))) * 180 / Math.PI : 0;
}

// Sklon úsečky od vodorovné roviny ve stupních (0 = leží, 90 = stojí).
function tilt(a, b) {
  return Math.atan2(Math.abs(b.y - a.y), Math.abs(b.x - a.x)) * 180 / Math.PI;
}

const visible = (lm, ids) => ids.every(i => lm[i] && (lm[i].visibility ?? 1) > 0.55);

export class RepCounter {
  constructor(type) { this.type = type; this.reset(); }

  reset() {
    this.count = 0;
    this.lost();
    this.lastRep = -Infinity;
  }

  // Tělo zmizelo ze záběru: rozdělané opakování se zahodí.
  lost() {
    this.state = null;
    this.pending = null;
    this.frames = 0;
    this.smooth = null;
  }

  // lm = body v pixelech obrazu, world = body v metrech (přesnější úhly), t = čas v ms
  update(lm, world, t) {
    const m = this.measure(lm, world || lm);
    if (m.error) { this.lost(); return { counted: false, hint: m.error, progress: 0 }; }

    this.smooth = this.smooth === null ? m.value : this.smooth * 0.5 + m.value * 0.5;
    // Fáze: "start" (výchozí poloha) a "end" (plný rozsah pohybu).
    const value = this.type === 'jack' ? m.value : this.smooth;
    const phase = this.type === 'jack' ? m.phase
      : this.type === 'situp' ? (value > 120 ? 'start' : value < 80 ? 'end' : null)
      : (value > 155 ? 'start' : value < (this.type === 'squat' ? 105 : 95) ? 'end' : null);

    let counted = false;
    if (phase && phase !== this.state) {
      // Změna fáze musí vydržet 3 snímky, aby šum nepřidával opakování.
      this.frames = phase === this.pending ? this.frames + 1 : 1;
      this.pending = phase;
      if (this.frames >= 3) {
        if (phase === 'start' && this.state === 'end' && t - this.lastRep > 500) {
          this.count++;
          this.lastRep = t;
          counted = true;
        }
        // Začíná se vždy z výchozí polohy.
        if (this.state !== null || phase === 'start') this.state = phase;
        this.pending = null;
        this.frames = 0;
      }
    } else {
      this.pending = null;
      this.frames = 0;
    }

    const hint = this.state === null ? 'Zaujmi výchozí polohu'
      : this.state === 'start' ? { squat: 'Dolů!', pushup: 'Dolů!', situp: 'Nahoru!', jack: 'Vyskoč!' }[this.type]
      : { squat: 'Nahoru!', pushup: 'Nahoru!', situp: 'Zpátky dolů', jack: 'Zpátky' }[this.type];
    return { counted, hint, progress: m.progress ?? this.progressFor(value) };
  }

  progressFor(v) {
    const [from, to] = this.type === 'squat' ? [155, 105] : this.type === 'pushup' ? [155, 95] : [120, 80];
    return Math.max(0, Math.min(1, (from - v) / (from - to)));
  }

  measure(lm, world) {
    if (this.type === 'jack') {
      if (!visible(lm, [11, 12, 15, 16, 27, 28])) return { error: 'Ukaž celé tělo, ruce i nohy' };
      const shoulders = Math.abs(lm[11].x - lm[12].x) || 1;
      const feet = Math.abs(lm[27].x - lm[28].x) / shoulders;
      const shY = (lm[11].y + lm[12].y) / 2;
      const up = lm[15].y < shY && lm[16].y < shY;
      const down = lm[15].y > shY && lm[16].y > shY;
      const phase = up && feet > 1.5 ? 'end' : down && feet < 1.2 ? 'start' : null;
      return { value: 0, phase, progress: phase === 'end' ? 1 : up || feet > 1.5 ? 0.5 : 0 };
    }

    const need = { squat: ['sh', 'hip', 'knee', 'ank'], pushup: ['sh', 'el', 'wr', 'hip'], situp: ['sh', 'hip', 'knee'] }[this.type];
    // Vyber lépe viditelnou stranu těla.
    const score = s => need.reduce((sum, k) => sum + (lm[s[k]]?.visibility ?? 1), 0);
    const s = score(SIDES.left) >= score(SIDES.right) ? SIDES.left : SIDES.right;
    if (!visible(lm, need.map(k => s[k]))) return { error: 'Nevidím tě celého, uprav pozici' };

    if (this.type === 'squat') {
      if (tilt(lm[s.sh], lm[s.hip]) < 35) return { error: 'Na dřepy se postav' };
      return { value: angle(world[s.hip], world[s.knee], world[s.ank]) };
    }
    if (this.type === 'pushup') {
      if (tilt(lm[s.sh], lm[s.hip]) > 45) return { error: 'Zaujmi polohu na klik' };
      return { value: angle(world[s.sh], world[s.el], world[s.wr]) };
    }
    // sed-leh: začíná se vleže
    if (this.state === null && tilt(lm[s.sh], lm[s.hip]) > 35) return { error: 'Lehni si na záda' };
    return { value: angle(world[s.sh], world[s.hip], world[s.knee]) };
  }
}
