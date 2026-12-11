"use client";

import Link from "next/link";
import Cited from "./citation";

/**
 * The introduction under the banner. Each @-mention opens a small card about the place on hover (and links straight
 * to it on touch, where there is no hover).
 */
export default function FrontPage() {
    return (
        <section className="flex flex-col gap-4">
            <h1 className="font-serif text-display font-normal">Robert Zhang</h1>
            <div className="cited-prose flex flex-col gap-4 text-body leading-body text-prose [text-wrap:pretty]">
                <p>
                    I&apos;m finishing electrical engineering at <Cited source="purdue">Purdue</Cited>. I spent the past
                    six months at <Cited source="astera">Astera Labs</Cited> working on scale-up fabrics for MoE
                    inference and agents for physical design, and{" "}
                    <Link href="/blog/tp-without-nvlink" className="ink-link">
                        wrote about
                    </Link>{" "}
                    some of it.
                </p>
                <p>
                    My past work includes ML-driven memory optimization at <Cited source="sandisk">SanDisk</Cited>,{" "}
                    <Link href="/projects/atalla-kernels" className="ink-link">
                        FlashAttention kernels
                    </Link>{" "}
                    for a custom AI accelerator at <Cited source="socet">SoCET</Cited>,{" "}
                    <Link href="/projects/mla-profiling" className="ink-link">
                        profiling MLA
                    </Link>{" "}
                    on H100s, taping out a small chip at <Cited source="stars">STARS</Cited>, and research at{" "}
                    <Cited source="labs">Stanford and IBM</Cited> in high school. I was also a fellow at{" "}
                    <Cited source="comma">Comma Capital</Cited>.
                </p>
                <p>
                    Outside of that I&apos;m usually on a road bike or a trail, food crawling, or watching too much
                    football (Liverpool, and Madrid over Barça). I also play tennis and{" "}
                    <Link href="/gallery" className="ink-link">
                        take photos
                    </Link>{" "}
                    sometimes.
                </p>
            </div>
        </section>
    );
}
