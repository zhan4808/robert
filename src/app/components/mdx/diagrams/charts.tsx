import type { ReactNode } from "react";
import { Canvas, TONE, wash, type Tone } from "./kit";
import traced from "./traced.json";

/*
 * The series' measured charts, redrawn as themed SVG. Values are normalised shapes traced from the original
 * figures: axes carry no absolute numbers, by design.
 */

const W = 720;
const AXIS = "color-mix(in srgb, currentColor 22%, transparent)";

function Txt({
    x,
    y,
    children,
    anchor = "start",
    tone = "muted",
    size = 11,
    weight = 400,
    rotate,
}: {
    x: number;
    y: number;
    children: ReactNode;
    anchor?: "start" | "middle" | "end";
    tone?: Tone;
    size?: number;
    weight?: number;
    rotate?: boolean;
}) {
    return (
        <text
            x={x}
            y={y}
            fontSize={size * 1.14}
            fill={TONE[tone]}
            textAnchor={anchor}
            fontWeight={weight}
            transform={rotate ? `rotate(-90 ${x} ${y})` : undefined}
        >
            {children}
        </text>
    );
}

type Box = { x0: number; x1: number; y0: number; y1: number };
const px = (b: Box, fx: number) => b.x0 + fx * (b.x1 - b.x0);
const py = (b: Box, fy: number) => b.y1 - fy * (b.y1 - b.y0);

function Axes({ b, xlabel, ylabel }: { b: Box; xlabel: string; ylabel: string }) {
    return (
        <g>
            <line x1={b.x0} y1={b.y1} x2={b.x1} y2={b.y1} stroke={AXIS} />
            <line x1={b.x0} y1={b.y0} x2={b.x0} y2={b.y1} stroke={AXIS} />
            <Txt x={(b.x0 + b.x1) / 2} y={b.y1 + 38} anchor="middle">
                {xlabel}
            </Txt>
            <Txt x={b.x0 - 14} y={(b.y0 + b.y1) / 2} anchor="middle" rotate>
                {ylabel}
            </Txt>
        </g>
    );
}

function Series({
    b,
    pts,
    tone,
    dashed,
    width = 2.2,
}: {
    b: Box;
    pts: number[][];
    tone: Tone | "ink";
    dashed?: boolean;
    width?: number;
}) {
    const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${px(b, x).toFixed(1)},${py(b, y).toFixed(1)}`).join(" ");
    return (
        <path
            d={d}
            fill="none"
            stroke={TONE[tone]}
            strokeWidth={width}
            strokeLinejoin="round"
            strokeLinecap="round"
            strokeDasharray={dashed ? "7 5" : undefined}
        />
    );
}

/*
 * Qualitative size labels for the two message-size charts. Byte-valued ticks would let a reader recover the
 * measured crossover sizes from the traced curves, so the axes only say where small, decode-sized and large
 * messages sit. "decode range" is centred on the shaded decode band.
 */
const SIZE_TICKS = {
    small: 0.1,
    "decode range": (traced.latency_shade[0] + traced.latency_shade[1]) / 2,
    large: 0.9,
};

function Ticks({ b, ticks }: { b: Box; ticks: Record<string, number> }) {
    return (
        <g>
            {Object.entries(ticks).map(([lab, f]) => (
                <g key={lab}>
                    <line x1={px(b, f)} y1={b.y1} x2={px(b, f)} y2={b.y1 + 5} stroke={AXIS} />
                    <Txt x={px(b, f)} y={b.y1 + 19} anchor="middle">
                        {lab}
                    </Txt>
                </g>
            ))}
        </g>
    );
}

/** Part 1: share of all-reduce time split into startup, transfer and residual wait. */
export function BreakdownChart() {
    const panels = [
        ["8 GPUs, one PCIe box", traced.breakdown.oneBox],
        ["16 GPUs, two boxes over RoCE", traced.breakdown.twoBoxes],
    ] as const;
    const parts: [keyof (typeof traced.breakdown.oneBox)[number], Tone, string][] = [
        ["s", "blue", "startup"],
        ["t", "green", "transfer"],
        ["r", "orange", "residual wait"],
    ];
    return (
        <Canvas
            w={W}
            h={300}
            title="Share of all-reduce time by concurrency, split into startup, transfer and residual wait"
        >
            {parts.map(([, t, lab], i) => (
                <g key={lab}>
                    <rect x={200 + i * 120} y={8} width={12} height={12} rx={2} fill={TONE[t]} />
                    <Txt x={218 + i * 120} y={18} tone="ink" size={12}>
                        {lab}
                    </Txt>
                </g>
            ))}
            {panels.map(([title, bars], p) => {
                const b: Box = { x0: 40 + p * 350, x1: 350 + p * 350, y0: 54, y1: 246 };
                const bw = 30;
                return (
                    <g key={title}>
                        <Txt x={b.x0} y={44} tone="ink" size={12} weight={600}>
                            {title}
                        </Txt>
                        <line x1={b.x0} y1={b.y1} x2={b.x1} y2={b.y1} stroke={AXIS} />
                        {bars.map((bar, i) => {
                            const cx = b.x0 + 26 + i * 50;
                            let acc = 0;
                            return (
                                <g key={i}>
                                    {parts.map(([k, t]) => {
                                        const v = bar[k];
                                        const y = py(b, acc + v);
                                        const h = v * (b.y1 - b.y0);
                                        acc += v;
                                        return h > 0.5 ? (
                                            <rect
                                                key={k}
                                                x={cx - bw / 2}
                                                y={y}
                                                width={bw}
                                                height={Math.max(h - 1.5, 0.5)}
                                                rx={2}
                                                fill={TONE[t]}
                                                opacity={0.9}
                                            />
                                        ) : null;
                                    })}
                                    <Txt x={cx} y={b.y1 + 17} anchor="middle">
                                        {traced.breakdown.labels[i]}
                                    </Txt>
                                </g>
                            );
                        })}
                        <Txt x={(b.x0 + b.x1) / 2} y={b.y1 + 38} anchor="middle">
                            concurrent requests
                        </Txt>
                    </g>
                );
            })}
        </Canvas>
    );
}

/** Part 1: time per all-reduce against message size, one box vs two over Ethernet. */
export function LatencyChart() {
    const b: Box = { x0: 50, x1: 700, y0: 20, y1: 230 };
    const [s0, s1] = traced.latency_shade;
    return (
        <Canvas
            w={W}
            h={286}
            title="Time per all-reduce against message size, one PCIe box against two boxes over Ethernet"
        >
            <rect x={px(b, s0)} y={b.y0} width={px(b, s1) - px(b, s0)} height={b.y1 - b.y0} fill={wash("blue", 6)} />
            <Txt x={(px(b, s0) + px(b, s1)) / 2} y={b.y0 + 16} anchor="middle" tone="blue" weight={600}>
                decode sizes
            </Txt>
            <Axes b={b} xlabel="all-reduce message size (log)" ylabel="time per call (log)" />
            <Ticks b={b} ticks={SIZE_TICKS} />
            <Series b={b} pts={traced.latency.one_box} tone="blue" />
            <Series b={b} pts={traced.latency.two_boxes} tone="orange" />
            {/* Under the blue curve's climb, right of the band: at the left edge the two curves sit too close for a label. */}
            <Txt x={px(b, 0.745)} y={py(b, 0.25)} tone="blue" size={12} weight={600}>
                8 GPUs, one box
            </Txt>
            <Txt x={px(b, 0.04)} y={py(b, 0.47)} tone="orange" size={12} weight={600}>
                16 GPUs, two boxes over Ethernet
            </Txt>
        </Canvas>
    );
}

/** Part 1: communication share of a decode step at TP4, TP8, TP16. */
export function ShareChart() {
    // x1 leaves room on the right for the longest end label ("TP16, two boxes over Ethernet") inside the 720 canvas.
    const b: Box = { x0: 50, x1: 480, y0: 20, y1: 230 };
    const xs = traced.share_labels.map((_, i) => 0.04 + i * 0.184);
    const series: [keyof typeof traced.share, Tone, string][] = [
        ["tp16", "green", "TP16, two boxes over Ethernet"],
        ["tp8", "orange", "TP8, one box"],
        ["tp4", "blue", "TP4, one box"],
    ];
    return (
        <Canvas w={W} h={286} title="Communication share of a decode step at TP4, TP8 and TP16">
            {/* No gridlines or y ticks: the curves are traced from rig runs, so only their order and shape show. */}
            <Axes b={b} xlabel="concurrent requests" ylabel="communication share of step" />
            {traced.share_labels.map((l, i) => (
                <Txt key={l} x={px(b, xs[i])} y={b.y1 + 19} anchor="middle">
                    {l}
                </Txt>
            ))}
            {series.map(([k, t, lab]) => {
                const pts = traced.share[k].map((y, i) => [xs[i], y]);
                const last = pts[pts.length - 1];
                return (
                    <g key={k}>
                        <Series b={b} pts={pts} tone={t} />
                        {pts.map(([x, y], i) => (
                            <circle key={i} cx={px(b, x)} cy={py(b, y)} r={3.5} fill={TONE[t]} />
                        ))}
                        <Txt x={px(b, last[0]) + 12} y={py(b, last[1]) + 4} tone={t} size={12} weight={600}>
                            {lab}
                        </Txt>
                    </g>
                );
            })}
        </Canvas>
    );
}

/** Part 2: each algorithm and protocol forced on 16 GPUs over Ethernet, NCCL's default dashed. */
export function ForcedChart() {
    const b: Box = { x0: 50, x1: 600, y0: 14, y1: 240 };
    const series: [keyof typeof traced.forced, Tone | "ink", string, boolean][] = [
        ["ring_ll", "blue", "Ring / LL", false],
        ["ring_ll128", "orange", "Ring / LL128", false],
        ["ring_simple", "green", "Ring / Simple", false],
        ["tree_ll", "purple", "Tree / LL", false],
        ["default", "ink", "NCCL default", true],
    ];
    return (
        <Canvas
            w={W}
            h={296}
            title="Each NCCL algorithm and protocol forced on 16 GPUs over Ethernet, with the default dashed"
        >
            <Axes b={b} xlabel="all-reduce message size (log)" ylabel="time per call (log), lower is better" />
            <Ticks b={b} ticks={SIZE_TICKS} />
            {series.map(([k, t, , dashed]) => (
                <Series key={k} b={b} pts={traced.forced[k]} tone={t} dashed={dashed} width={dashed ? 2 : 2.2} />
            ))}
            {series.map(([k, t, lab, dashed], i) => (
                <g key={`l-${k}`}>
                    <line
                        x1={620}
                        x2={642}
                        y1={40 + i * 22}
                        y2={40 + i * 22}
                        stroke={TONE[t]}
                        strokeWidth={2.4}
                        strokeDasharray={dashed ? "6 4" : undefined}
                    />
                    <Txt x={648} y={44 + i * 22} tone="ink" size={11}>
                        {lab}
                    </Txt>
                </g>
            ))}
        </Canvas>
    );
}

/*
 * Part 3's trend figures. These are not traced from measurements: they draw the measured ordering (which layout is
 * ahead, where one overtakes another, where one flattens) with smooth curves on unlabeled axes, so the shape reads
 * and no value does.
 *
 * The rules they encode, all stated in the post:
 * - One 8-GPU box flattens once its KV cache is full.
 * - Two independent TP8 replicas are each a box at half the load, so their curve is the one box's, shifted right
 *   by a factor of two in concurrency and doubled. They never cross the network, so it's the same on both fabrics.
 * - Over Ethernet, TP16 trails one box until that box runs out of KV cache, then passes it; tuning NCCL lifts it a
 *   lot at high load and not at all at low load; it stays below two replicas everywhere.
 * - Over the PCIe fabric, TP16 pulls ahead of one box from medium concurrency. TP16 against two replicas wasn't
 *   measured on that rack, so that pairing isn't drawn there.
 */

// Concurrency runs from 1 to 512 requests; the x axis is its log, the curves are functions of the real value.
const conc = (x: number) => 2 ** (9 * x);
/** Throughput that grows with load and flattens at a layout's KV-cache cap: cap · (1 − e^(−c/c0)). */
const flattening = (c: number, cap: number, c0: number) => cap * (1 - Math.exp(-c / c0));
const oneBoxAt = (c: number) => flattening(c, 0.42, 40);
const oneBox = (x: number) => oneBoxAt(conc(x));
/** Two replicas each serve half the requests: 2 · T(c / 2). Same slope as one box at low load, twice the cap. */
const twoReplicas = (x: number) => 2 * oneBoxAt(conc(x) / 2);
/** TP16 over Ethernet: a lower slope (every step pays the crossing), but twice the KV pool, so a higher, later cap. */
const tp16Ethernet = (x: number) => flattening(conc(x), 0.6, 110);
/** Tuning NCCL helps only where messages are large, i.e. at high load. */
const tp16EthernetTuned = (x: number) => tp16Ethernet(x) + 0.16 * (1 - Math.exp(-conc(x) / 300)) ** 2;
/** TP16 over the PCIe fabric: the crossing is cheap, so it keeps one box's slope and adds the bigger pool. */
const tp16Pcie = (x: number) => flattening(conc(x), 0.8, 76);
const Y_TOP = 0.95;

const sample = (f: (x: number) => number) =>
    Array.from({ length: 91 }, (_, i) => [i / 90, Math.max(0, f(i / 90)) / Y_TOP]);

function RegionBand({ b, from, to, tone, label }: { b: Box; from: number; to: number; tone: Tone; label: string }) {
    return (
        <g>
            <rect x={px(b, from)} y={b.y0} width={px(b, to) - px(b, from)} height={b.y1 - b.y0} fill={wash(tone, 7)} />
            <Txt x={px(b, from) + 8} y={b.y0 + 16} tone={tone} weight={600}>
                {label}
            </Txt>
        </g>
    );
}

function LineLabel({
    b,
    x,
    y,
    tone,
    children,
}: {
    b: Box;
    x: number;
    y: number;
    tone: Tone | "ink";
    children: ReactNode;
}) {
    return (
        // A halo in the page colour keeps the label legible where a neighbouring curve runs through it.
        <text
            x={px(b, x)}
            y={py(b, y / Y_TOP)}
            fontSize={12.5}
            fill={TONE[tone]}
            fontWeight={600}
            textAnchor="end"
            stroke="var(--background-color)"
            strokeWidth={7}
            strokeLinejoin="round"
            paintOrder="stroke"
        >
            {children}
        </text>
    );
}

/** Part 3: throughput against concurrency for each layout, one panel per fabric, with the winner shaded. */
export function ScaleUpTrends() {
    const eth: Box = { x0: 44, x1: 344, y0: 40, y1: 250 };
    const pcie: Box = { x0: 404, x1: 704, y0: 40, y1: 250 };
    const ticks = { low: 2 / 9, medium: 5 / 9, high: 0.96 } as const;
    const panel = (b: Box, title: string) => (
        <g>
            <Txt x={b.x0} y={24} tone="ink" size={12} weight={600}>
                {title}
            </Txt>
            <line x1={b.x0} y1={b.y1} x2={b.x1} y2={b.y1} stroke={AXIS} />
            <line x1={b.x0} y1={b.y0} x2={b.x0} y2={b.y1} stroke={AXIS} />
            {Object.entries(ticks).map(([lab, f]) => (
                <Txt key={lab} x={px(b, f)} y={b.y1 + 18} anchor="middle">
                    {lab}
                </Txt>
            ))}
            <Txt x={(b.x0 + b.x1) / 2} y={b.y1 + 38} anchor="middle">
                concurrent requests (log)
            </Txt>
        </g>
    );
    return (
        <Canvas
            w={W}
            h={300}
            title="Throughput against concurrency for each layout over Ethernet and over a PCIe fabric"
        >
            <Txt x={30} y={145} anchor="middle" rotate>
                throughput →
            </Txt>
            <RegionBand b={eth} from={0} to={1} tone="green" label="two replicas win throughout" />
            <RegionBand b={pcie} from={0} to={0.47} tone="blue" label="one box is enough" />
            <RegionBand b={pcie} from={0.47} to={1} tone="orange" label="TP16 pulls ahead" />
            {panel(eth, "RoCE Ethernet")}
            {panel(pcie, "PCIe switch fabric")}

            <Series b={eth} pts={sample(twoReplicas)} tone="green" />
            <Series b={eth} pts={sample(oneBox)} tone="blue" />
            <Series b={eth} pts={sample(tp16Ethernet)} tone="orange" dashed />
            <Series b={eth} pts={sample(tp16EthernetTuned)} tone="orange" />
            <LineLabel b={eth} x={0.99} y={twoReplicas(1) + 0.04} tone="green">
                2 × TP8
            </LineLabel>
            <LineLabel b={eth} x={0.99} y={tp16EthernetTuned(1) + 0.035} tone="orange">
                TP16, tuned NCCL
            </LineLabel>
            <LineLabel b={eth} x={0.99} y={tp16Ethernet(1) - 0.115} tone="orange">
                TP16, stock
            </LineLabel>
            <LineLabel b={eth} x={0.99} y={oneBox(1) - 0.05} tone="blue">
                one box (TP8)
            </LineLabel>

            <Series b={pcie} pts={sample(oneBox)} tone="blue" />
            <Series b={pcie} pts={sample(tp16Pcie)} tone="orange" />
            <LineLabel b={pcie} x={0.99} y={tp16Pcie(1) - 0.06} tone="orange">
                TP16 across both boxes
            </LineLabel>
            <LineLabel b={pcie} x={0.99} y={oneBox(1) - 0.05} tone="blue">
                one box (TP8)
            </LineLabel>
        </Canvas>
    );
}

/** Part 3: which layout to run, by fabric and load, as one map. */
export function LayoutMap() {
    const cols = ["low concurrency", "medium", "high concurrency"];
    const rows: { label: string; sub: string; cells: [string, Tone][] }[] = [
        {
            label: "RoCE Ethernet",
            sub: "16 GPUs, two boxes",
            cells: [
                ["2 × TP8 replicas", "green"],
                ["2 × TP8 replicas", "green"],
                ["2 × TP8 replicas", "green"],
            ],
        },
        {
            label: "PCIe switch fabric",
            sub: "16 GPUs, two boxes",
            cells: [
                ["one box, TP8", "blue"],
                ["TP16", "orange"],
                ["TP16", "orange"],
            ],
        },
        {
            label: "Long-context MLA",
            sub: "KV-bound, either fabric",
            cells: [
                ["PP2 × TP8", "purple"],
                ["PP2 × TP8", "purple"],
                ["PP2 × TP8", "purple"],
            ],
        },
    ];
    const x0 = 170;
    const cw = (W - x0 - 10) / 3;
    const rh = 58;
    const y0 = 34;
    return (
        <Canvas w={W} h={y0 + rh * rows.length + 8} title="Which layout to run by fabric and load">
            {cols.map((c, i) => (
                <Txt key={c} x={x0 + cw * i + cw / 2} y={20} anchor="middle">
                    {c}
                </Txt>
            ))}
            {rows.map((row, r) => {
                const y = y0 + r * rh;
                return (
                    <g key={row.label}>
                        <Txt x={10} y={y + 25} tone="ink" size={12} weight={600}>
                            {row.label}
                        </Txt>
                        <Txt x={10} y={y + 42} size={10.5}>
                            {row.sub}
                        </Txt>
                        {row.cells.map(([text, tone], c) => {
                            // Merge runs of the same answer into one cell, so the map reads as regions.
                            if (c > 0 && row.cells[c - 1][0] === text) return null;
                            let span = 1;
                            while (c + span < 3 && row.cells[c + span][0] === text) span++;
                            const x = x0 + cw * c + 3;
                            return (
                                <g key={c}>
                                    <rect
                                        x={x}
                                        y={y + 4}
                                        width={cw * span - 6}
                                        height={rh - 10}
                                        rx={7}
                                        fill={wash(tone, 16)}
                                        stroke={wash(tone, 45)}
                                    />
                                    <Txt
                                        x={x + (cw * span - 6) / 2}
                                        y={y + rh / 2 + 4}
                                        anchor="middle"
                                        tone="ink"
                                        size={12.5}
                                        weight={500}
                                    >
                                        {text}
                                    </Txt>
                                </g>
                            );
                        })}
                    </g>
                );
            })}
        </Canvas>
    );
}

/**
 * Public latency figures for each layer of a scale-up path, on one log axis: what the hardware costs per hop
 * against what a collective or all-to-all costs end to end. Values are cited in the post that uses it.
 */
export function LatencyLadder() {
    const rows: { label: string; ns: number; value: string; tone: Tone }[] = [
        { label: "FEC, one 200G hop", ns: 55, value: "~55 ns", tone: "blue" },
        { label: "Broadcom PCIe Gen6 switch hop (claim)", ns: 90, value: "90 ns", tone: "blue" },
        { label: "Broadcom Tomahawk Ultra hop (claim)", ns: 250, value: "250 ns", tone: "blue" },
        { label: "GB200 remote store, one way", ns: 792, value: "0.79 µs", tone: "blue" },
        { label: "best small all-reduce, 4 GPUs", ns: 2370, value: "2.4 µs", tone: "orange" },
        { label: "NCCL ring all-reduce, one NVLink domain", ns: 11000, value: "11 µs", tone: "orange" },
        { label: "MoE round trip, 1 token, NVL72, best kernel", ns: 17500, value: "17.5 µs", tone: "orange" },
        { label: "small all-reduce across InfiniBand nodes", ns: 32000, value: "32 µs+", tone: "orange" },
        { label: "fiber, 10 km, one way", ns: 50000, value: "~50 µs", tone: "purple" },
    ];
    const x0 = 300;
    const x1 = W - 70;
    const lo = Math.log10(10);
    const hi = Math.log10(200000);
    const X = (ns: number) => x0 + ((Math.log10(ns) - lo) / (hi - lo)) * (x1 - x0);
    const rh = 25;
    const y0 = 16;
    const h = y0 + rows.length * rh + 40;
    const ticks: [number, string][] = [
        [10, "10 ns"],
        [100, "100 ns"],
        [1000, "1 µs"],
        [10000, "10 µs"],
        [100000, "100 µs"],
    ];
    return (
        <Canvas w={W} h={h} title="Latency of each layer of a scale-up path, log scale">
            {ticks.map(([ns, label]) => (
                <g key={label}>
                    <line x1={X(ns)} x2={X(ns)} y1={y0 - 4} y2={y0 + rows.length * rh} stroke={AXIS} />
                    <Txt x={X(ns)} y={y0 + rows.length * rh + 18} anchor="middle">
                        {label}
                    </Txt>
                </g>
            ))}
            {rows.map((r, i) => {
                const y = y0 + i * rh;
                return (
                    <g key={r.label}>
                        <Txt x={x0 - 12} y={y + 15} anchor="end" tone="ink" size={11}>
                            {r.label}
                        </Txt>
                        <rect
                            x={x0}
                            y={y + 4}
                            width={X(r.ns) - x0}
                            height={rh - 9}
                            rx={4}
                            fill={wash(r.tone, 30)}
                            stroke={wash(r.tone, 70)}
                        />
                        <Txt x={X(r.ns) + 6} y={y + 15} tone={r.tone} size={10.5} weight={600}>
                            {r.value}
                        </Txt>
                    </g>
                );
            })}
            <Txt x={W / 2} y={h - 2} anchor="middle" size={10.5}>
                blue: hardware (per hop, or one remote store) · orange: end to end, mostly synchronization and software
                · purple: distance
            </Txt>
        </Canvas>
    );
}

/** Share of each GPU's expert-parallel bytes that must leave its scale-up domain, (N − S)/N under uniform routing. */
export function EpOffDomain() {
    const widths = [8, 16, 32, 64, 128, 256];
    const series: { label: string; s: number; tone: Tone }[] = [
        { label: "8-GPU node", s: 8, tone: "orange" },
        { label: "72-GPU NVL72", s: 72, tone: "blue" },
    ];
    const x0 = 70;
    const x1 = W - 150;
    const y0 = 24;
    const y1 = 214;
    const X = (i: number) => x0 + (i / (widths.length - 1)) * (x1 - x0);
    const Y = (pct: number) => y1 - (pct / 100) * (y1 - y0);
    return (
        <Canvas w={W} h={272} title="Share of expert-parallel traffic that leaves the scale-up domain">
            {[0, 25, 50, 75, 100].map((p) => (
                <g key={p}>
                    <line x1={x0} x2={x1} y1={Y(p)} y2={Y(p)} stroke={AXIS} />
                    <Txt x={x0 - 8} y={Y(p) + 4} anchor="end">
                        {`${p}%`}
                    </Txt>
                </g>
            ))}
            {widths.map((n, i) => (
                <Txt key={n} x={X(i)} y={y1 + 20} anchor="middle">
                    {String(n)}
                </Txt>
            ))}
            <Txt x={(x0 + x1) / 2} y={y1 + 42} anchor="middle">
                expert-parallel width (GPUs)
            </Txt>
            {series.map(({ label, s, tone }) => {
                const pts = widths.map((n, i) => [X(i), Y((Math.max(0, n - s) / n) * 100)] as const);
                const last = pts[pts.length - 1];
                return (
                    <g key={label}>
                        <polyline
                            points={pts.map(([x, y]) => `${x},${y}`).join(" ")}
                            fill="none"
                            stroke={TONE[tone]}
                            strokeWidth={2.4}
                        />
                        {pts.map(([x, y], i) => (
                            <circle key={i} cx={x} cy={y} r={3.5} fill={TONE[tone]} />
                        ))}
                        <Txt x={last[0] + 10} y={last[1] + 4} tone={tone} size={11.5} weight={600}>
                            {`${label} domain`}
                        </Txt>
                    </g>
                );
            })}
            <Txt x={x0 + 4} y={y0 - 8} size={10.5}>
                inside the domain: 900 GB/s per GPU each way on NVLink 5 · outside: about 50 GB/s per 400G NIC
            </Txt>
        </Canvas>
    );
}

/** GB200 NVL72 against B200 HGX per GPU on DeepSeek-R1, by interactivity (SemiAnalysis InferenceX, May 2026). */
export function InteractivityBand() {
    const pts: [number, number][] = [
        [25, 1.15],
        [100, 2.23],
        [125, 4.39],
        [150, 3.3],
        [250, 0.97],
    ];
    const x0 = 70;
    const x1 = W - 40;
    const y0 = 20;
    const y1 = 210;
    const X = (v: number) => x0 + ((v - 0) / 275) * (x1 - x0);
    const Y = (r: number) => y1 - (r / 5) * (y1 - y0);
    return (
        <Canvas w={W} h={262} title="GB200 NVL72 versus B200 HGX per GPU, by tokens per second per user">
            <rect x={X(100)} y={y0} width={X(150) - X(100)} height={y1 - y0} fill={wash("blue", 12)} />
            <Txt x={(X(100) + X(150)) / 2} y={y1 - 8} anchor="middle" tone="blue" size={10.5} weight={600}>
                interactive band
            </Txt>
            {[0, 1, 2, 3, 4, 5].map((r) => (
                <g key={r}>
                    <line
                        x1={x0}
                        x2={x1}
                        y1={Y(r)}
                        y2={Y(r)}
                        stroke={AXIS}
                        strokeDasharray={r === 1 ? "5 4" : undefined}
                    />
                    <Txt x={x0 - 8} y={Y(r) + 4} anchor="end">
                        {`${r}x`}
                    </Txt>
                </g>
            ))}
            <Txt x={x0 + 6} y={Y(1) - 6} size={10.5}>
                parity
            </Txt>
            {[25, 50, 100, 150, 200, 250].map((v) => (
                <Txt key={v} x={X(v)} y={y1 + 20} anchor="middle">
                    {String(v)}
                </Txt>
            ))}
            <Txt x={(x0 + x1) / 2} y={y1 + 42} anchor="middle">
                tokens/s per user
            </Txt>
            <polyline
                points={pts.map(([v, r]) => `${X(v)},${Y(r)}`).join(" ")}
                fill="none"
                stroke={TONE.orange}
                strokeWidth={2.4}
            />
            {pts.map(([v, r]) => (
                <g key={v}>
                    <circle cx={X(v)} cy={Y(r)} r={4} fill={TONE.orange} />
                    <Txt
                        x={v === 25 ? X(v) : v === 100 || v === 250 ? X(v) - 8 : X(v) + 8}
                        y={v === 25 || v === 250 ? Y(r) + 22 : Y(r) - 7}
                        anchor={v === 25 ? "middle" : v === 100 || v === 250 ? "end" : "start"}
                        tone="orange"
                        size={11}
                        weight={600}
                    >
                        {`${r}x`}
                    </Txt>
                </g>
            ))}
        </Canvas>
    );
}

/** W8A8 over FP16 at batch 1 as the weight matrix grows through H100's L2 (mla-profiling, graph-timed warm loop). */
export function L2Flip() {
    const rows: [number, number][] = [
        [8, 0.7],
        [16, 0.7],
        [32, 0.73],
        [48, 1.52],
        [64, 1.53],
        [96, 1.37],
        [128, 1.43],
    ];
    const x0 = 70;
    const x1 = W - 30;
    const y0 = 24;
    const y1 = 200;
    const cw = (x1 - x0) / rows.length;
    const Y = (r: number) => y1 - (r / 2) * (y1 - y0);
    const lineX = x0 + cw * 3;
    return (
        <Canvas w={W} h={252} title="W8A8 speedup over FP16 by weight size">
            {[0, 0.5, 1, 1.5, 2].map((r) => (
                <g key={r}>
                    <line
                        x1={x0}
                        x2={x1}
                        y1={Y(r)}
                        y2={Y(r)}
                        stroke={AXIS}
                        strokeDasharray={r === 1 ? "5 4" : undefined}
                    />
                    <Txt x={x0 - 8} y={Y(r) + 4} anchor="end">
                        {`${r}x`}
                    </Txt>
                </g>
            ))}
            {rows.map(([mib, r], i) => {
                const tone: Tone = r < 1 ? "orange" : "green";
                const x = x0 + cw * i + 12;
                return (
                    <g key={mib}>
                        <rect
                            x={x}
                            y={Y(r)}
                            width={cw - 24}
                            height={y1 - Y(r)}
                            rx={4}
                            fill={wash(tone, 35)}
                            stroke={wash(tone, 75)}
                        />
                        <Txt x={x + (cw - 24) / 2} y={Y(r) - 6} anchor="middle" tone={tone} size={11} weight={600}>
                            {`${r.toFixed(2)}x`}
                        </Txt>
                        <Txt x={x + (cw - 24) / 2} y={y1 + 18} anchor="middle">
                            {String(mib)}
                        </Txt>
                    </g>
                );
            })}
            <line x1={lineX} x2={lineX} y1={y0} y2={y1} stroke={TONE.blue} strokeWidth={1.6} strokeDasharray="4 3" />
            <Txt x={lineX - 6} y={y0 + 10} anchor="end" tone="blue" size={10.5} weight={600}>
                fits in L2: FP16 wins
            </Txt>
            <Txt x={lineX + 6} y={y0 + 10} tone="blue" size={10.5} weight={600}>
                streams from HBM: INT8 wins
            </Txt>
            <Txt x={(x0 + x1) / 2} y={y1 + 40} anchor="middle">
                weight matrix size (MiB), effective L2 about 36 MiB
            </Txt>
        </Canvas>
    );
}

/** Marlin fp8 W8A16 speedup against two bf16 baselines, by token count (CUDA-graph timing). */
export function BaselineSpeedup() {
    const tokens = [16, 256, 512, 1024, 2048];
    const series: { label: string; vals: number[]; tone: Tone }[] = [
        { label: "vs the original bf16 baseline", vals: [1.93, 1.23, 2.97, 2.64, 2.62], tone: "orange" },
        { label: "vs vLLM's bf16 fused_experts", vals: [1.9, 1.37, 1.23, 0.78, 0.59], tone: "blue" },
    ];
    const x0 = 70;
    const x1 = W - 200;
    const y0 = 20;
    const y1 = 200;
    const X = (i: number) => x0 + (i / (tokens.length - 1)) * (x1 - x0);
    const Y = (r: number) => y1 - (r / 3.5) * (y1 - y0);
    return (
        <Canvas w={W} h={252} title="Quantized speedup against two bf16 baselines by token count">
            {[0, 1, 2, 3].map((r) => (
                <g key={r}>
                    <line
                        x1={x0}
                        x2={x1}
                        y1={Y(r)}
                        y2={Y(r)}
                        stroke={AXIS}
                        strokeDasharray={r === 1 ? "5 4" : undefined}
                    />
                    <Txt x={x0 - 8} y={Y(r) + 4} anchor="end">
                        {`${r}x`}
                    </Txt>
                </g>
            ))}
            <Txt x={x0 + 6} y={Y(1) - 6} size={10.5}>
                parity
            </Txt>
            {tokens.map((t, i) => (
                <Txt key={t} x={X(i)} y={y1 + 20} anchor="middle">
                    {t.toLocaleString("en-US")}
                </Txt>
            ))}
            <Txt x={(x0 + x1) / 2} y={y1 + 42} anchor="middle">
                tokens
            </Txt>
            {series.map(({ label, vals, tone }) => {
                const pts = vals.map((v, i) => [X(i), Y(v)] as const);
                const last = pts[pts.length - 1];
                return (
                    <g key={label}>
                        <polyline
                            points={pts.map(([x, y]) => `${x},${y}`).join(" ")}
                            fill="none"
                            stroke={TONE[tone]}
                            strokeWidth={2.4}
                        />
                        {pts.map(([x, y], i) => (
                            <circle key={i} cx={x} cy={y} r={3.5} fill={TONE[tone]} />
                        ))}
                        <Txt x={last[0] + 10} y={last[1] + 4} tone={tone} size={11} weight={600}>
                            {label}
                        </Txt>
                    </g>
                );
            })}
        </Canvas>
    );
}

/** Rack-scale cost per token relative to 8-GPU nodes across interactivity, at three price premiums (InferenceX, May 2026). */
export function RackCost() {
    const pts: [number, number][] = [
        [25, 1.15],
        [45, 1.15],
        [60, 1.2],
        [75, 1.35],
        [90, 1.73],
        [100, 2.23],
        [125, 4.39],
        [150, 3.3],
        [175, 1.93],
        [200, 1.3],
        [225, 1.09],
        [250, 0.97],
        [275, 0.82],
    ];
    const premiums: [number, string, Tone][] = [
        [2.21 / 1.95, "13% premium", "blue"],
        [1.3, "30%", "orange"],
        [1.5, "50%", "purple"],
    ];
    const x0 = 64;
    const x1 = W - 96;
    const y0 = 20;
    const y1 = 214;
    const X = (v: number) => x0 + (v / 300) * (x1 - x0);
    const Y = (c: number) => y1 - (c / 2) * (y1 - y0);
    return (
        <Canvas
            w={W}
            h={266}
            title="Rack-scale cost per token relative to 8-GPU nodes, by interactivity and price premium"
        >
            <rect x={x0} y={Y(1)} width={x1 - x0} height={y1 - Y(1)} fill={wash("green", 8)} />
            <Txt x={x0 + 6} y={y1 - 8} tone="green" size={10.5} weight={600}>
                below the line, the rack is cheaper per token
            </Txt>
            {[0, 0.5, 1, 1.5, 2].map((c) => (
                <g key={c}>
                    <line
                        x1={x0}
                        x2={x1}
                        y1={Y(c)}
                        y2={Y(c)}
                        stroke={c === 1 ? TONE.ink : AXIS}
                        strokeDasharray={c === 1 ? "5 4" : undefined}
                    />
                    <Txt x={x0 - 8} y={Y(c) + 4} anchor="end">
                        {`${c}x`}
                    </Txt>
                </g>
            ))}
            {[0, 50, 100, 150, 200, 250, 300].map((v) => (
                <Txt key={v} x={X(v)} y={y1 + 20} anchor="middle">
                    {String(v)}
                </Txt>
            ))}
            <Txt x={(x0 + x1) / 2} y={y1 + 42} anchor="middle">
                tokens/s per user
            </Txt>
            {premiums.map(([p, label, tone]) => {
                const line = pts.map(([v, r]) => [X(v), Y(Math.min(2, p / r))] as const);
                const last = line[line.length - 1];
                return (
                    <g key={label}>
                        <polyline
                            points={line.map(([x, y]) => `${x},${y}`).join(" ")}
                            fill="none"
                            stroke={TONE[tone]}
                            strokeWidth={2.2}
                        />
                        {line.map(([x, y], k) => (
                            <circle key={k} cx={x} cy={y} r={2.8} fill={TONE[tone]} />
                        ))}
                        <Txt x={last[0] + 8} y={last[1] + 4} tone={tone} size={11} weight={600}>
                            {label}
                        </Txt>
                    </g>
                );
            })}
        </Canvas>
    );
}

/**
 * Tokens per step and running requests across a fixed-count benchmark run: ramp, plateau, drain. Simple model of
 * 512 requests of 3,584 prompt and 512 output tokens under an 8,192-token budget. Illustrative.
 */
export function RunPhases() {
    const budget = 8192;
    const n = 512;
    const ramp = Math.round((n * 3584) / budget);
    const plateauEnd = n;
    const end = plateauEnd + ramp;
    const x0 = 64;
    const x1 = W - 64;
    const y0 = 30;
    const y1 = 210;
    const X = (t: number) => x0 + (t / end) * (x1 - x0);
    const Yt = (tok: number) => y1 - (tok / budget) * (y1 - y0);
    const Yr = (r: number) => y1 - (r / n) * (y1 - y0);
    const steps = Array.from({ length: 61 }, (_, i) => (i / 60) * end);
    const decode = (t: number) =>
        t < ramp ? (n * t) / ramp : t < plateauEnd ? n : Math.max(0, (n * (end - t)) / ramp);
    const total = (t: number) => (t < ramp ? budget : decode(t));
    const area = (f: (t: number) => number) =>
        [`${X(0)},${y1}`, ...steps.map((t) => `${X(t)},${Yt(f(t))}`), `${X(end)},${y1}`].join(" ");
    const phases: [number, number, string][] = [
        [0, ramp, "ramp: steps full of prefill"],
        [ramp, plateauEnd, "plateau: decode only"],
        [plateauEnd, end, "drain"],
    ];
    return (
        <Canvas w={W} h={262} title="Tokens per step and running requests across a benchmark run">
            {phases.map(([a, b, label], i) => (
                <g key={label}>
                    {i > 0 && <line x1={X(a)} x2={X(a)} y1={y0 - 6} y2={y1} stroke={AXIS} strokeDasharray="4 3" />}
                    <Txt x={(X(a) + X(b)) / 2} y={y0 - 10} anchor="middle" size={11} weight={600} tone="ink">
                        {label}
                    </Txt>
                </g>
            ))}
            <polygon points={area(total)} fill={wash("purple", 28)} stroke={wash("purple", 70)} />
            <polygon points={area(decode)} fill={wash("blue", 45)} stroke={TONE.blue} />
            <polyline
                points={steps.map((t) => `${X(t)},${Yr(decode(t))}`).join(" ")}
                fill="none"
                stroke={TONE.ink}
                strokeWidth={2}
                strokeDasharray="6 4"
            />
            <line x1={x0} x2={x1} y1={y1} y2={y1} stroke={AXIS} />
            {[0, 4096, 8192].map((v) => (
                <Txt key={v} x={x0 - 8} y={Yt(v) + 4} anchor="end">
                    {v.toLocaleString("en-US")}
                </Txt>
            ))}
            {[0, 256, 512].map((v) => (
                <Txt key={v} x={x1 + 8} y={Yr(v) + 4}>
                    {String(v)}
                </Txt>
            ))}
            <Txt x={x0} y={y1 + 22} size={10.5}>
                <tspan fill={TONE.purple}>■</tspan> prefill tokens per step <tspan fill={TONE.blue}>■</tspan> decode
                tokens per step (left axis) - - running requests (right axis)
            </Txt>
            <Txt x={(x0 + x1) / 2} y={y1 + 44} anchor="middle">
                engine steps
            </Txt>
        </Canvas>
    );
}

/** MLA's two absorbed projection BMMs against the attention kernel: share of per-layer time by batch size (eager). */
export function MlaTimeSplit() {
    const rows: [number, number, number][] = [
        [1, 35.6, 23.0],
        [4, 35.4, 27.2],
        [16, 34.2, 40.4],
        [64, 34.1, 83.6],
        [128, 38.4, 154.4],
        [256, 66.9, 293.6],
        [512, 109.4, 584.5],
    ];
    const x0 = 70;
    const x1 = W - 30;
    const y0 = 52;
    const y1 = 230;
    const cw = (x1 - x0) / rows.length;
    const Y = (f: number) => y1 - f * (y1 - y0);
    const legend: [Tone, string][] = [
        ["orange", "two projection BMMs"],
        ["blue", "attention kernel"],
    ];
    return (
        <Canvas
            w={W}
            h={282}
            title="Share of MLA per-layer time in the projection BMMs and the attention kernel by batch size"
        >
            {legend.map(([t, lab], i) => (
                <g key={lab}>
                    <rect x={x0 + i * 190} y={6} width={12} height={12} rx={2} fill={wash(t, 45)} stroke={TONE[t]} />
                    <Txt x={x0 + 18 + i * 190} y={16} tone="ink" size={12}>
                        {lab}
                    </Txt>
                </g>
            ))}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => (
                <g key={f}>
                    <line x1={x0} x2={x1} y1={Y(f)} y2={Y(f)} stroke={AXIS} />
                    <Txt x={x0 - 8} y={Y(f) + 4} anchor="end">
                        {`${f * 100}%`}
                    </Txt>
                </g>
            ))}
            {rows.map(([bs, bmm, attn], i) => {
                const share = bmm / (bmm + attn);
                const x = x0 + cw * i + 14;
                const w = cw - 28;
                return (
                    <g key={bs}>
                        <rect
                            x={x}
                            y={Y(share)}
                            width={w}
                            height={y1 - Y(share)}
                            fill={wash("orange", 35)}
                            stroke={wash("orange", 80)}
                        />
                        <rect
                            x={x}
                            y={Y(1)}
                            width={w}
                            height={Y(share) - Y(1)}
                            fill={wash("blue", 22)}
                            stroke={wash("blue", 60)}
                        />
                        <Txt x={x + w / 2} y={Y(share) + 17} anchor="middle" tone="orange" size={11.5} weight={600}>
                            {`${Math.round(share * 100)}%`}
                        </Txt>
                        <Txt x={x + w / 2} y={Y(1) - 7} anchor="middle" size={10.5}>
                            {`${Math.round(bmm + attn)} µs`}
                        </Txt>
                        <Txt x={x + w / 2} y={y1 + 18} anchor="middle">
                            {String(bs)}
                        </Txt>
                    </g>
                );
            })}
            <Txt x={(x0 + x1) / 2} y={y1 + 40} anchor="middle">
                batch size (total per-layer time above each bar)
            </Txt>
        </Canvas>
    );
}

/** FP16, W4A16 and W8A8 time per BMM at batch 1 as the weight grows through H100's L2 (graph-timed warm loop). */
export function MlaSizeSweep() {
    const sizes = [8, 16, 32, 48, 64, 96, 128];
    const series: { label: string; vals: number[]; tone: Tone }[] = [
        { label: "W4A16", vals: [5.5, 9.0, 15.6, 22.5, 29.0, 41.8, 55.7], tone: "orange" },
        { label: "FP16 (cuBLAS)", vals: [3.6, 4.9, 7.6, 21.7, 27.5, 38.6, 49.1], tone: "blue" },
        { label: "W8A8", vals: [5.1, 6.9, 10.4, 14.3, 17.9, 28.2, 34.4], tone: "green" },
    ];
    const x0 = 70;
    const x1 = W - 140;
    const y0 = 20;
    const y1 = 220;
    const X = (mb: number) => x0 + (mb / 132) * (x1 - x0);
    const Y = (us: number) => y1 - (us / 60) * (y1 - y0);
    return (
        <Canvas
            w={W}
            h={272}
            title="Time per BMM for FP16, W4A16 and W8A8 by weight size, through the point where L2 runs out"
        >
            <rect x={X(32)} y={y0} width={X(40) - X(32)} height={y1 - y0} fill={wash("purple", 16)} />
            <Txt x={X(36)} y={y0 - 6} anchor="middle" tone="purple" size={10.5} weight={600}>
                L2 runs out
            </Txt>
            {[0, 20, 40, 60].map((us) => (
                <g key={us}>
                    <line x1={x0} x2={x1} y1={Y(us)} y2={Y(us)} stroke={AXIS} />
                    <Txt x={x0 - 8} y={Y(us) + 4} anchor="end">
                        {us === 60 ? "60 µs" : String(us)}
                    </Txt>
                </g>
            ))}
            <line x1={X(16)} x2={X(16)} y1={y1} y2={Y(24)} stroke={AXIS} strokeDasharray="4 3" />
            <Txt x={X(16)} y={Y(24) - 6} anchor="middle" size={10.5}>
                MLA shape
            </Txt>
            {sizes.map((mb) => (
                <Txt key={mb} x={X(mb)} y={y1 + 18} anchor="middle">
                    {String(mb)}
                </Txt>
            ))}
            <Txt x={(x0 + x1) / 2} y={y1 + 40} anchor="middle">
                weight size per BMM (MB)
            </Txt>
            {series.map(({ label, vals, tone }) => {
                const pts = vals.map((v, i) => [X(sizes[i]), Y(v)] as const);
                const last = pts[pts.length - 1];
                return (
                    <g key={label}>
                        <polyline
                            points={pts.map(([x, y]) => `${x},${y}`).join(" ")}
                            fill="none"
                            stroke={TONE[tone]}
                            strokeWidth={2.4}
                        />
                        {pts.map(([x, y], i) => (
                            <circle key={i} cx={x} cy={y} r={3.5} fill={TONE[tone]} />
                        ))}
                        <Txt x={last[0] + 10} y={last[1] + 4} tone={tone} size={11} weight={600}>
                            {label}
                        </Txt>
                    </g>
                );
            })}
        </Canvas>
    );
}
