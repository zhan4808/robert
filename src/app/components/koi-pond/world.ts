export const TAU = Math.PI * 2;
export const KOI_NODES = 20;
export const RIPPLE_SPEED = 52;

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

export function smoothstep(e0: number, e1: number, x: number) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
}

export function angleDiff(a: number, b: number) {
    let d = (b - a) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
}

// Deterministic integer hash to [0, 1), so textures stay pinned to the body.
export function hash3(x: number, y: number, z: number) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

import { bodyHalfWidth } from "./shape";

export type Box = { left: number; top: number; right: number; bottom: number };

export type Variety = "kohaku" | "sanke" | "tancho";

const VARIETY_WEIGHTS: [Variety, number][] = [
    ["kohaku", 3],
    ["sanke", 2],
    ["tancho", 1],
];
const TOTAL_WEIGHT = VARIETY_WEIGHTS.reduce((sum, [, w]) => sum + w, 0);

function pickVariety(): Variety {
    let r = Math.random() * TOTAL_WEIGHT;
    for (const [variety, weight] of VARIETY_WEIGHTS) {
        r -= weight;
        if (r <= 0) return variety;
    }
    return "kohaku";
}

export interface Koi {
    id: number;
    variety: Variety;
    length: number;
    /** Spine positions, snout first: [x0, y0, x1, y1, ...]. */
    nodes: Float32Array;
    heading: number;
    speed: number;
    phase: number;
    /** Smoothed angular velocity, used to splay the fins into turns. */
    turn: number;
    wander: number;
    /** How strongly this koi swims over to the cursor. */
    curiosity: number;
    /** 0.5 deep and dim to 1 just under the surface. */
    depth: number;
    depthTarget: number;
    depthMax: number;
    nextDive: number;
    nextSurface: number;
    /** When a koi swimming near the surface next sends a small ring off its tail. */
    nextWake: number;
    /** Up to 1 when this koi sets off after food (more the nearer it is), fading: it sprints and turns harder. */
    rush: number;
    /** The pellet this koi is going for. It sticks with it so a burst of clicks doesn't yank it around. */
    food: Pellet | null;
    /** Tail-beat intensity: koi swim in bursts of beats, then coast with the tail still. */
    beat: number;
    burstUntil: number;
    nextBurst: number;
    /** Phase of the pectoral fins, which scull gently while the koi coasts or hovers. */
    finPhase: number;
    /** 1 right after a fright, fading as the koi calms down. */
    startle: number;
    fleeX: number;
    fleeY: number;
    /** How far the mouth is open, as the koi closes in on food. */
    gulp: number;
    /** Seconds this koi takes to react to a splash: some are quick, some are slow. */
    reaction: number;
    /** How much this koi likes company, 0..1. */
    sociability: number;
    /** A fixed offset for this koi's slow mood swings between keeping company and going off alone. */
    temper: number;
    /** When this koi next weighs up the food it knows about. */
    nextThink: number;
    /** Hovering in place, fins sculling, until this time. */
    restUntil: number;
    nextRest: number;
}

export interface Pellet {
    x: number;
    y: number;
    born: number;
    /** Seconds after `born` that it hits the water; until then it's falling and koi can't eat it. */
    landAt: number;
    landed: boolean;
    /** Slow drift once it's floating. */
    vx: number;
    vy: number;
    /** When each koi (by index) notices it; Infinity until it does. A koi only goes for food it knows about. */
    noticed: number[];
}

/** The moment a koi takes a pellet, drawn as a brief flash where it happened. */
export interface Bite {
    x: number;
    y: number;
    born: number;
}

export interface Ripple {
    x: number;
    y: number;
    born: number;
    strength: number;
}

const push = { x: 0, y: 0 };

/** Sum of pushes away from every box within `margin` of (x, y), each scaled 0..1 by closeness. */
function repel(boxes: Box[], x: number, y: number, margin: number, out: { x: number; y: number }) {
    out.x = 0;
    out.y = 0;
    for (const b of boxes) {
        let ox = x - clamp(x, b.left, b.right);
        let oy = y - clamp(y, b.top, b.bottom);
        let d = Math.hypot(ox, oy);
        if (d > margin) continue;
        if (d < 1e-3) {
            // Inside the box: head for the nearest edge.
            const edges = [b.left - x, x - b.right, b.top - y, y - b.bottom];
            const nearest = edges.indexOf(Math.max(...edges));
            ox = nearest === 0 ? -1 : nearest === 1 ? 1 : 0;
            oy = nearest === 2 ? -1 : nearest === 3 ? 1 : 0;
            d = 0;
        }
        const len = Math.hypot(ox, oy) || 1;
        out.x += (ox / len) * (1 - d / margin);
        out.y += (oy / len) * (1 - d / margin);
    }
    return out;
}

export const PELLET_LIFE = 14;
export const BITE_LIFE = 0.45;
/** A splash is felt this far away by a koi with nothing else on its mind; a koi already going for food feels less. */
const SPLASH_RANGE = 650;
/** How fast word of a splash travels to a koi's senses, px/s, on top of its own reaction time. */
const SPLASH_SPEED = 1400;
/** Pellets this close together count as one handful. */
const CLUSTER = 48;
const FEED_CALM = 2;
/** Uneaten pellets start to sink this many seconds in, fading out by PELLET_LIFE. */
export const PELLET_SINK = 9;
/** The spine node at the widest part of the body, where a koi's side would touch the bank first. */
const FLANK_NODE = 6;
const THROW_RADIUS = 34;
const STARTLE_SPEED = 1100;
const MAX_PELLETS = 24;
/** How far inside the bank a koi's side has to stay, in px: about half a shoreline tile, so no part of it is cut off. */
const BANK_PAD = 7;
/** Pellets stay this far inside the bank, so a koi can reach every one without pressing its side into it. */
const PELLET_PAD = 22;
/** Gap kept between two koi's bodies, in px, on top of their half-widths. */
const BODY_GAP = 5;

/**
 * How a pond is stocked: koi size relative to the default, how many, and optionally the pond's outline as a signed
 * distance in px (negative inside, positive outside), which the koi steer by instead of the canvas rectangle.
 */
export type Stocking = {
    scale?: number;
    count?: number;
    /** The grown koi's length as a share of the full size, low to high; 0.6 to 1 if not given. */
    adult?: [number, number];
    outline?: (x: number, y: number) => number;
};

export class World {
    constructor(private stocking: Stocking = {}) {}

    width = 0;
    height = 0;
    time = 0;
    koi: Koi[] = [];
    pellets: Pellet[] = [];
    bites: Bite[] = [];
    /** Moving the mouse to throw food isn't a threat, so swipes don't startle koi for a moment after a throw. */
    private lastFeed = -Infinity;
    ripples: Ripple[] = [];
    pointer = { x: 0, y: 0, speed: 0, active: false };
    /** Page content the koi steer around, in canvas space. */
    avoid: Box[] = [];

    resize(width: number, height: number) {
        const first = this.width === 0;
        this.width = width;
        this.height = height;
        if (first) this.seed();
    }

    private seed() {
        const { width: W, height: H } = this;
        const minSide = Math.min(W, H);
        const baseLength = clamp(minSide * 0.5, 170, 420) * (this.stocking.scale ?? 1);
        const count = this.stocking.count ?? clamp(Math.round((W * H) / 240000), 3, 6);
        // Wide ponds also get a couple of young koi that keep to the deep water, for a sense of depth.
        const young = this.stocking.count !== undefined ? 1 : W >= 1024 ? 2 : 0;

        this.koi = [];
        for (let i = 0; i < count + young; i++) {
            const isYoung = i >= count;
            const [lo, hi] = this.stocking.adult ?? [0.6, 1];
            const length = baseLength * (isYoung ? rand(0.32, 0.45) : rand(lo, hi));
            const depthMax = isYoung ? 0.72 : 1;
            const heading = rand(0, TAU);
            const x = rand(W * 0.25, W * 0.75);
            const y = rand(H * 0.3, H * 0.7);
            const nodes = new Float32Array(KOI_NODES * 2);
            const seg = length / (KOI_NODES - 1);
            for (let n = 0; n < KOI_NODES; n++) {
                nodes[n * 2] = x - Math.cos(heading) * seg * n;
                nodes[n * 2 + 1] = y - Math.sin(heading) * seg * n;
            }
            this.koi.push({
                id: i + 1,
                variety: pickVariety(),
                length,
                nodes,
                heading,
                speed: 20,
                phase: rand(0, TAU),
                turn: 0,
                wander: 0,
                curiosity: rand(0.35, 1),
                depth: rand(0.5, depthMax),
                depthTarget: rand(0.5, depthMax),
                depthMax,
                nextDive: rand(6, 18),
                nextSurface: rand(3, 14),
                nextWake: rand(0, 2),
                beat: 0,
                rush: 0,
                food: null,
                burstUntil: 0,
                nextBurst: rand(0, 3),
                finPhase: rand(0, TAU),
                startle: 0,
                fleeX: 0,
                fleeY: 0,
                gulp: 0,
                reaction: rand(0.08, 0.3),
                sociability: rand(0.3, 1),
                temper: rand(0, TAU),
                nextThink: 0,
                restUntil: 0,
                nextRest: rand(8, 25),
            });
        }
    }

    /** A loose handful thrown at (x, y): each pellet lands a beat apart with its own splash, then drifts and sinks. */
    feed(x: number, y: number) {
        // Food thrown on the bank stays there; food thrown in the shallows is nudged out to where a koi can reach it.
        if (this.stocking.outline && this.bank(x, y).d > 0) return;
        this.lastFeed = this.time;
        this.ripples.push({ x, y, born: this.time, strength: 0.35 });
        // A full pond takes no more food, rather than dropping old pellets out from under koi already going for them.
        const count = Math.min(5 + Math.floor(Math.random() * 3), MAX_PELLETS - this.pellets.length);
        for (let k = 0; k < count; k++) {
            const a = rand(0, TAU);
            const r = Math.sqrt(Math.random()) * THROW_RADIUS;
            const drift = rand(2, 6);
            const p = this.inWater(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r, PELLET_PAD);
            this.pellets.push({
                x: p.x,
                y: p.y,
                born: this.time,
                landAt: rand(0.15, 0.45),
                landed: false,
                vx: Math.cos(a) * drift,
                vy: Math.sin(a) * drift,
                noticed: this.koi.map(() => Infinity),
            });
        }
    }

    step(dt: number) {
        this.time += dt;
        this.pointer.speed *= Math.exp(-dt * 8);
        for (const k of this.koi) this.stepKoi(k, dt);
        const t = this.time;
        this.pellets = this.pellets.filter((p) => t - p.born < PELLET_LIFE);
        for (const p of this.pellets) {
            if (!p.landed) {
                if (t - p.born < p.landAt) continue;
                p.landed = true;
                this.ripples.push({ x: p.x, y: p.y, born: t, strength: 0.1 });
                this.hearSplash(p);
                continue;
            }
            const damp = Math.exp(-dt * 0.2);
            p.vx *= damp;
            p.vy *= damp;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (this.stocking.outline && this.bank(p.x, p.y).d > -PELLET_PAD) {
                // Drifted into the bank: it stops there.
                const q = this.inWater(p.x, p.y, PELLET_PAD);
                p.x = q.x;
                p.y = q.y;
                p.vx = 0;
                p.vy = 0;
            }
        }
        this.ripples = this.ripples.filter((r) => t - r.born < rippleLife(r));
        this.bites = this.bites.filter((b) => t - b.born < BITE_LIFE);
    }

    private stepKoi(k: Koi, dt: number) {
        const { width: W, height: H, pointer, time } = this;
        const L = k.length;
        const nodes = k.nodes;
        const hx = nodes[0];
        const hy = nodes[1];

        let dx = Math.cos(k.heading);
        let dy = Math.sin(k.heading);

        // Each koi keeps its own picture of where the food is and decides for itself what to go for.
        const index = k.id - 1;
        this.look(k, index, hx, hy);
        const food = this.chooseFood(k, index, hx, hy);
        // A resting koi barely wanders; anything worth swimming for ends the rest.
        const resting = time < k.restUntil && !food;

        k.wander = clamp(k.wander + (Math.random() - 0.5) * dt * 2.4, -0.9, 0.9);
        dx += Math.cos(k.heading + k.wander) * (resting ? 0.15 : 0.6);
        dy += Math.sin(k.heading + k.wander) * (resting ? 0.15 : 0.6);

        // A fast swipe close by spooks a koi: it bolts away, then calms down over a couple of seconds.
        // A koi already going for food ignores it; feeding beats fear, and clicking to feed moves the mouse fast.
        const pointerD = Math.hypot(pointer.x - hx, pointer.y - hy);
        const feeding = time - this.lastFeed < FEED_CALM;
        if (!food && !feeding && pointer.active && pointer.speed > STARTLE_SPEED && pointerD < L * 0.9) {
            k.startle = 1;
            k.fleeX = pointer.x;
            k.fleeY = pointer.y;
            k.restUntil = 0;
        }
        k.startle = Math.max(0, k.startle - dt * 0.6);
        const fleeing = k.startle > 0.3 && !food;

        let chasing = false;
        let curious = false;
        let closing = 0;
        let foodD = Infinity;
        if (fleeing) {
            const ox = hx - k.fleeX;
            const oy = hy - k.fleeY;
            const d = Math.hypot(ox, oy) || 1;
            dx += (ox / d) * 4 * k.startle;
            dy += (oy / d) * 4 * k.startle;
        } else if (food) {
            const tx = food.x - hx;
            const ty = food.y - hy;
            const d = Math.hypot(tx, ty) || 1;
            dx += (tx / d) * 3;
            dy += (ty / d) * 3;
            chasing = true;
            foodD = d;
            closing = clamp(1 - d / (L * 1.2), 0, 1);
        } else if (pointer.active) {
            const tx = pointer.x - hx;
            const ty = pointer.y - hy;
            const d = Math.hypot(tx, ty) || 1;
            const range = 300;
            if (d < range) {
                // Swim up to the cursor, then circle under it rather than parking.
                const w = k.curiosity * (1 - d / range) * 2.2;
                const near = clamp(d / (L * 0.6), 0, 1);
                dx += ((tx / d) * near - (ty / d) * (1 - near)) * w;
                dy += ((ty / d) * near + (tx / d) * (1 - near)) * w;
                curious = true;
                k.restUntil = 0;
            }
        }

        let nearest: Koi | null = null;
        let nearestD = Infinity;
        for (const other of this.koi) {
            if (other === k) continue;
            const ohx = other.nodes[0];
            const ohy = other.nodes[1];
            const headD = Math.hypot(ohx - hx, ohy - hy);
            if (headD < nearestD) {
                nearestD = headD;
                nearest = other;
            }

            // See a collision coming and give way a beat early, to the side the other koi isn't, rather than meeting
            // nose to flank. Koi closing on the same food don't bother: they jostle.
            if (closing < 0.4) {
                const rx = ohx - hx;
                const ry = ohy - hy;
                const wx = Math.cos(other.heading) * other.speed - Math.cos(k.heading) * k.speed;
                const wy = Math.sin(other.heading) * other.speed - Math.sin(k.heading) * k.speed;
                const w2 = wx * wx + wy * wy;
                const ahead = rx * Math.cos(k.heading) + ry * Math.sin(k.heading);
                if (w2 > 1 && ahead > 0) {
                    const tca = clamp(-(rx * wx + ry * wy) / w2, 0, 1.6);
                    const cx = rx + wx * tca;
                    const cy = ry + wy * tca;
                    const miss = Math.hypot(cx, cy);
                    const clear = (L + other.length) * 0.38;
                    if (tca > 0 && miss < clear) {
                        const side = Math.cos(k.heading) * cy - Math.sin(k.heading) * cx >= 0 ? -1 : 1;
                        const g = (1 - miss / clear) * (1 - tca / 1.6) * 2.2;
                        dx -= Math.sin(k.heading) * side * g;
                        dy += Math.cos(k.heading) * side * g;
                    }
                }
            }

            if (Math.abs(ohx - hx) > L * 2 || Math.abs(ohy - hy) > L * 2) continue;
            for (let n = 0; n < KOI_NODES; n += 3) {
                const ox = hx - other.nodes[n * 2];
                const oy = hy - other.nodes[n * 2 + 1];
                const d = Math.hypot(ox, oy);
                // Koi going for food jostle in close, so personal space shrinks and never outweighs the pull.
                const range = (L + other.length) * (food ? 0.2 : 0.36);
                if (d < range && d > 1e-3) {
                    const w = (1 - d / range) * 2.4;
                    dx += (ox / d) * w;
                    dy += (oy / d) * w;
                }
            }
            // Loose shoaling: nearby koi drift the same way, the sociable ones more.
            if (!chasing && headD < L * 1.6) {
                const g = 0.08 + 0.16 * k.sociability;
                dx += Math.cos(other.heading) * g;
                dy += Math.sin(other.heading) * g;
            }
        }

        // Koi like loose company: one that has drifted off makes its way back toward the nearest, more so in a
        // sociable mood. Moods swing slowly, so now and then a koi goes off on its own for a while.
        if (nearest && !chasing && !fleeing && nearestD > L * 2.2) {
            const mood = 0.5 + 0.5 * Math.sin(time * 0.06 + k.temper);
            const g = 0.35 * k.sociability * mood * clamp((nearestD - L * 2.2) / (L * 2), 0, 1);
            dx += ((nearest.nodes[0] - hx) / nearestD) * g;
            dy += ((nearest.nodes[1] - hy) / nearestD) * g;
        }

        // Drift around page content rather than under it; food and the cursor can still lure them across.
        repel(this.avoid, hx, hy, L * 0.4, push);
        dx += push.x * (chasing || curious ? 0.5 : 1.8);
        dy += push.y * (chasing || curious ? 0.5 : 1.8);

        if (this.stocking.outline) {
            // A pond has banks: look a little ahead along the heading and turn along the bank before reaching it.
            // A koi closing on food only looks as far as the food, so a pellet near the bank doesn't fend it off.
            const ahead = Math.min(L * 0.5, foodD);
            const e = this.bank(hx + Math.cos(k.heading) * ahead, hy + Math.sin(k.heading) * ahead);
            const over = e.d + L * (0.14 + 0.25) + BANK_PAD;
            if (over > 0) {
                const w = clamp(over / (L * 0.45), 0, 1) * (chasing ? 2.4 : 3.5);
                dx -= e.nx * w;
                dy -= e.ny * w;
            }
            // The flank too: a koi along the bank keeps its whole side off it, not just its nose, so it turns away
            // before its shoulders press in.
            const mid = FLANK_NODE * 2;
            const f = this.bank(nodes[mid], nodes[mid + 1]);
            const flankOver = f.d + bodyHalfWidth(FLANK_NODE / (KOI_NODES - 1)) * L + BANK_PAD + L * 0.08;
            if (flankOver > 0) {
                const w = clamp(flankOver / (L * 0.2), 0, 1) * 2;
                dx -= f.nx * w;
                dy -= f.ny * w;
            }
        } else {
            // Let the body slip off-screen now and then, but always turn back.
            const over = Math.max(-hx, hx - W, -hy, hy - H);
            if (over > -L * 0.25) {
                const w = clamp((over + L * 0.25) / (L * 0.5), 0, 1) * 3.5;
                const toX = W / 2 - hx;
                const toY = H / 2 - hy;
                const d = Math.hypot(toX, toY) || 1;
                dx += (toX / d) * w;
                dy += (toY / d) * w;
            }
        }

        const desired = Math.atan2(dy, dx);
        // Long bodies can't pivot on the spot: the turning circle grows with length.
        const agility =
            (1 + k.rush * 0.6) *
            Math.min(
                fleeing ? 3 : chasing ? 1.9 + closing : curious ? 1.2 : resting ? 0.35 : 0.7,
                (k.speed / L) * (chasing ? 6 : 4)
            );
        const maxTurn = agility * dt;
        // Ease toward the new heading rather than snapping, so competing pulls (food, bank, other koi) don't twitch it.
        const turned = clamp(angleDiff(k.heading, desired) * Math.min(1, 5 * dt), -maxTurn, maxTurn);
        k.heading += turned;
        k.turn += (turned / dt - k.turn) * Math.min(1, dt * 3);

        // Now and then an idle koi stops to hover for a few seconds, fins sculling, before gliding on.
        if (!chasing && !fleeing && !curious && time > k.nextRest && time > k.restUntil) {
            k.restUntil = time + rand(2.5, 6);
            k.nextRest = k.restUntil + rand(12, 30);
        }

        // Burst and coast: a few strong tail beats, then a long glide that bleeds off speed.
        // Chasing or fleeing koi beat without pause.
        if (!resting && time > k.nextBurst && time > k.burstUntil) {
            k.burstUntil = time + rand(0.7, 1.6);
            k.nextBurst = k.burstUntil + rand(1.2, 4);
        }
        const bursting = fleeing || chasing || (!resting && time < k.burstUntil);
        k.beat += ((bursting ? 1 : 0) - k.beat) * Math.min(1, dt * 3);
        // Tail beats near the surface push small rings out behind the koi; gliding or deep koi leave none.
        if (k.beat > 0.6 && k.depth > 0.65 && time > k.nextWake) {
            const tail = (KOI_NODES - 3) * 2;
            this.ripples.push({ x: nodes[tail], y: nodes[tail + 1], born: time, strength: 0.25 + 0.2 * k.depth });
            k.nextWake = time + rand(0.8, 1.6) / k.beat;
        }
        k.rush = Math.max(0, k.rush - dt * 0.7);
        const cruise = 12 + L * 0.05;
        const target =
            (1 + k.rush * 0.8) *
            (fleeing
                ? cruise * 3.2
                : chasing
                  ? cruise * (1.25 + 1.35 * clamp(foodD / (L * 1.5), 0, 1))
                  : bursting
                    ? cruise * (curious ? 1.6 : 1.35)
                    : resting
                      ? cruise * 0.12
                      : cruise * 0.45);
        k.speed += (target - k.speed) * Math.min(1, dt * (bursting ? 1.6 + k.rush * 3 : 0.35));
        k.phase += dt * (0.6 + k.beat * (2.2 + k.speed / 11));
        k.finPhase += dt * 2.4;
        k.gulp += ((chasing && closing > 0.55 ? 1 : 0) - k.gulp) * Math.min(1, dt * 6);

        // Koi drift between the deep and the surface, and rise for food.
        if (time > k.nextDive) {
            k.depthTarget = rand(0.5, k.depthMax);
            k.nextDive = time + rand(8, 20);
        }
        k.depth += ((chasing ? 1 : k.depthTarget) - k.depth) * Math.min(1, dt * (chasing ? 0.8 : 0.15));

        nodes[0] += Math.cos(k.heading) * k.speed * dt;
        nodes[1] += Math.sin(k.heading) * k.speed * dt;
        this.makeRoom(k, dt);

        const seg = L / (KOI_NODES - 1);
        const maxBend = 0.16;
        let prevAngle = k.heading + Math.PI;
        for (let n = 1; n < KOI_NODES; n++) {
            const px = nodes[(n - 1) * 2];
            const py = nodes[(n - 1) * 2 + 1];
            let angle = Math.atan2(nodes[n * 2 + 1] - py, nodes[n * 2] - px);
            angle = prevAngle + clamp(angleDiff(prevAngle, angle), -maxBend, maxBend);
            nodes[n * 2] = px + Math.cos(angle) * seg;
            nodes[n * 2 + 1] = py + Math.sin(angle) * seg;
            prevAngle = angle;
        }

        if (this.stocking.outline) this.keepInWater(k);

        const mouthR = L * 0.08 + 6;
        const before = this.pellets.length;
        this.pellets = this.pellets.filter(
            (p) => !p.landed || (p.x - nodes[0]) ** 2 + (p.y - nodes[1]) ** 2 > mouthR * mouthR
        );
        if (this.pellets.length < before) {
            this.ripples.push({ x: nodes[0], y: nodes[1], born: time, strength: 0.6 });
            this.bites.push({ x: nodes[0], y: nodes[1], born: time });
            k.nextSurface = time + rand(6, 16);
        } else if (time > k.nextSurface) {
            this.ripples.push({ x: nodes[0], y: nodes[1], born: time, strength: 0.3 });
            k.nextSurface = time + rand(8, 20);
        }
    }

    /**
     * The bank at (x, y): signed distance in px (negative in the water) and the outward normal. The outline is a scaled
     * polar distance, not a true one, so its gradient converts it to px and gives the direction to push along.
     */
    private bank(x: number, y: number) {
        const outline = this.stocking.outline!;
        // A wide step: the outline is polar, so its gradient is noisy within a few px of the pond's centre.
        const h = 6;
        const gx = (outline(x + h, y) - outline(x - h, y)) / (2 * h);
        const gy = (outline(x, y + h) - outline(x, y - h)) / (2 * h);
        const g = Math.hypot(gx, gy) || 1;
        return { d: outline(x, y) / g, nx: gx / g, ny: gy / g };
    }

    /** (x, y) moved straight in from the bank until it is at least `pad` px inside the water. */
    private inWater(x: number, y: number, pad: number) {
        for (let i = 0; i < 3; i++) {
            const e = this.bank(x, y);
            if (e.d <= -pad) break;
            x -= e.nx * (e.d + pad);
            y -= e.ny * (e.d + pad);
        }
        return { x, y };
    }

    /**
     * Two koi never swim through each other: where their bodies would overlap, each one's head is eased out of the
     * way, the smaller koi giving more ground, and the body follows its head clear. Koi crowding the same food are
     * allowed closer, since they jostle.
     */
    private makeRoom(k: Koi, dt: number) {
        const nodes = k.nodes;
        const L = k.length;
        let px = 0;
        let py = 0;
        for (const o of this.koi) {
            if (o === k) continue;
            const reach = L + o.length;
            if (Math.abs(o.nodes[0] - nodes[0]) > reach || Math.abs(o.nodes[1] - nodes[1]) > reach) continue;
            const tight = k.food && o.food && Math.hypot(k.food.x - o.food.x, k.food.y - o.food.y) < CLUSTER ? 0.8 : 1;
            const give = o.length / (L + o.length);
            for (let a = 0; a < KOI_NODES; a += 2) {
                const ra = halfWidthAt(a) * L;
                for (let b = 0; b < KOI_NODES; b += 2) {
                    const ox = nodes[a * 2] - o.nodes[b * 2];
                    const oy = nodes[a * 2 + 1] - o.nodes[b * 2 + 1];
                    const need = (ra + halfWidthAt(b) * o.length + BODY_GAP) * tight;
                    const d2 = ox * ox + oy * oy;
                    if (d2 >= need * need || d2 < 1e-6) continue;
                    const d = Math.sqrt(d2);
                    // Overlap near the head counts most: that's the part that can steer the body clear.
                    const w = (need - d) * give * (1 - (a / KOI_NODES) * 0.6);
                    px += (ox / d) * w;
                    py += (oy / d) * w;
                }
            }
        }
        const len = Math.hypot(px, py);
        if (len < 1e-3) return;
        const step = Math.min(len * Math.min(1, dt * 8), L * 0.02);
        nodes[0] += (px / len) * step;
        nodes[1] += (py / len) * step;
    }

    /**
     * Steering keeps koi off the bank, and this makes sure of it: any part of the body that would cross it is moved
     * back in, so a koi's side can touch the bank but never pass under it. A head pressed against it slides along it.
     * After each push the spine is re-chained from the head at its full length, so a koi against the bank bends
     * along it instead of folding up.
     */
    private keepInWater(k: Koi) {
        const nodes = k.nodes;
        const L = k.length;
        const seg = L / (KOI_NODES - 1);
        for (let pass = 0; pass < 2; pass++) {
            let moved = false;
            for (let n = 0; n < KOI_NODES; n++) {
                const need = halfWidthAt(n) * L + BANK_PAD;
                let e = this.bank(nodes[n * 2], nodes[n * 2 + 1]);
                if (e.d <= -need) continue;
                moved = true;
                // The outline isn't a true distance, so one push can land a little short; a second one settles it.
                for (let i = 0; i < 2 && e.d > -need; i++) {
                    nodes[n * 2] -= e.nx * (e.d + need);
                    nodes[n * 2 + 1] -= e.ny * (e.d + need);
                    e = this.bank(nodes[n * 2], nodes[n * 2 + 1]);
                }
                if (n === 0) {
                    const hx = Math.cos(k.heading);
                    const hy = Math.sin(k.heading);
                    const out = hx * e.nx + hy * e.ny;
                    if (out > 0) k.heading = Math.atan2(hy - out * e.ny, hx - out * e.nx);
                }
            }
            if (!moved) return;
            for (let n = 1; n < KOI_NODES; n++) {
                const px = nodes[(n - 1) * 2];
                const py = nodes[(n - 1) * 2 + 1];
                const vx = nodes[n * 2] - px;
                const vy = nodes[n * 2 + 1] - py;
                const d = Math.hypot(vx, vy) || 1;
                nodes[n * 2] = px + (vx / d) * seg;
                nodes[n * 2 + 1] = py + (vy / d) * seg;
            }
        }
    }

    /**
     * A pellet hits the water. Each koi feels the splash on its own: later the farther off it is, a little later still
     * if it's behind, and not at all from across the pond if it's already busy with food. Right on top of a koi, the
     * splash registers almost at once.
     */
    private hearSplash(p: Pellet) {
        const t = this.time;
        this.koi.forEach((k, i) => {
            const x = k.nodes[0];
            const y = k.nodes[1];
            const d = Math.hypot(p.x - x, p.y - y);
            if (d > (k.food ? SPLASH_RANGE * 0.6 : SPLASH_RANGE)) return;
            const behind = Math.abs(angleDiff(k.heading, Math.atan2(p.y - y, p.x - x))) > 2.2;
            let delay = k.reaction + d / SPLASH_SPEED + (behind ? 0.12 : 0) + (k.food ? 0.15 : 0) + rand(0, 0.08);
            if (d < k.length * 1.4) delay = Math.min(delay, k.reaction * 0.6 + 0.05);
            p.noticed[i] = Math.min(p.noticed[i], t + delay);
        });
    }

    /** Pellets a koi swims into view of: it sees nearly all the way round, all but a blind spot straight behind. */
    private look(k: Koi, i: number, x: number, y: number) {
        const range = k.length * 1.5 + 160;
        for (const p of this.pellets) {
            if (!p.landed || p.noticed[i] !== Infinity) continue;
            const d = Math.hypot(p.x - x, p.y - y);
            if (d > range) continue;
            const a = Math.abs(angleDiff(k.heading, Math.atan2(p.y - y, p.x - x)));
            if (a < 2.4 || d < k.length * 0.6) p.noticed[i] = this.time + k.reaction * 0.5 + rand(0.1, 0.3);
        }
    }

    /** A koi with nothing to do that sees a neighbour dash off follows its lead: there must be food that way. */
    private watchOthers(k: Koi, i: number, x: number, y: number) {
        for (const o of this.koi) {
            if (o === k || !o.food || o.food.noticed[i] !== Infinity) continue;
            const d = Math.hypot(o.nodes[0] - x, o.nodes[1] - y);
            if (d > k.length * 3) continue;
            if (Math.abs(angleDiff(k.heading, Math.atan2(o.nodes[1] - y, o.nodes[0] - x))) > 2.4) continue;
            o.food.noticed[i] = this.time + k.reaction + rand(0.15, 0.35);
        }
    }

    /**
     * What this koi goes for, weighed a few times a second rather than every frame. It picks the food it can reach
     * soonest, and once it has picked, it sticks: another pellet in the same handful only has to be a little better,
     * one somewhere else has to be clearly better. That's what lets one koi peel off for food dropped right behind
     * it while the others carry on to where they were going.
     */
    private chooseFood(k: Koi, i: number, x: number, y: number) {
        const t = this.time;
        if (k.food && !this.pellets.includes(k.food)) {
            k.food = null;
            k.nextThink = t;
        }
        if (t < k.nextThink) return k.food;
        // An idle koi is all attention; one already after food reconsiders less often.
        k.nextThink = t + (k.food ? rand(0.18, 0.35) : rand(0.05, 0.12));
        if (!k.food) this.watchOthers(k, i, x, y);

        let best: Pellet | null = null;
        let bestCost = Infinity;
        for (const p of this.pellets) {
            if (!p.landed || p.noticed[i] > t) continue;
            const c = this.foodCost(k, p, x, y);
            if (c < bestCost) {
                bestCost = c;
                best = p;
            }
        }
        if (!best) return (k.food = null);
        if (!k.food) {
            // The nearer the food, the harder the dash.
            k.rush = Math.max(k.rush, clamp(1.2 - bestCost / 6, 0.35, 1));
            k.restUntil = 0;
            return (k.food = best);
        }
        if (best === k.food) return best;
        const current = this.foodCost(k, k.food, x, y);
        const sameHandful = Math.hypot(best.x - k.food.x, best.y - k.food.y) < CLUSTER;
        if (sameHandful ? bestCost < current - 0.15 : bestCost < current * 0.8 - 0.1) {
            if (!sameHandful) k.rush = Math.max(k.rush, 0.6);
            k.food = best;
        }
        return k.food;
    }

    /**
     * How good a pellet looks to this koi, in seconds: how long to turn and swim there, less for a pellet in a
     * handful, more for one another koi is already going for and will get to first.
     */
    private foodCost(k: Koi, p: Pellet, x: number, y: number) {
        const own = this.eta(k, p.x, p.y, x, y);
        let handful = 0;
        for (const q of this.pellets) {
            if (q !== p && q.landed && Math.abs(q.x - p.x) < CLUSTER && Math.abs(q.y - p.y) < CLUSTER) handful++;
        }
        let cost = own / (1 + 0.12 * Math.min(handful, 5));
        // Food right beside a koi is hard to ignore, whatever it was on its way to.
        if (Math.hypot(p.x - x, p.y - y) < k.length * 1.5) cost -= 0.4;
        for (const o of this.koi) {
            if (o !== k && o.food === p && this.eta(o, p.x, p.y, o.nodes[0], o.nodes[1]) < own) cost += 1.2;
        }
        return cost;
    }

    /** Seconds to reach (px, py) from (x, y): the turn to face it, then the swim at a chasing pace. */
    private eta(k: Koi, px: number, py: number, x: number, y: number) {
        const d = Math.hypot(px - x, py - y);
        const turn = Math.abs(angleDiff(k.heading, Math.atan2(py - y, px - x)));
        return d / ((12 + k.length * 0.05) * 2.4) + turn / 2.2;
    }
}

/** Half the body's width at spine node n, as a share of its length; the tail fin past the body counts as thin. */
function halfWidthAt(n: number) {
    const s = n / (KOI_NODES - 1);
    return s <= 0.74 ? bodyHalfWidth(s) : 0.05;
}

export function rippleLife(r: Ripple) {
    return 2.2 + r.strength * 1.6;
}
