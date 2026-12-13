"use client";

import Link from "next/link";
import { AUTHOR } from "../../lib/site";
import Cited from "./citation";

/** Where else to find me, in one quiet row under the introduction. */
const ELSEWHERE = [
    { label: "x", href: AUTHOR.x },
    { label: "substack", href: AUTHOR.substack },
    { label: "github", href: AUTHOR.github },
    { label: "linkedin", href: AUTHOR.linkedin },
    { label: "email", href: `mailto:${AUTHOR.email}` },
];

/**
 * The introduction under the banner. Each @-mention opens a small card about the place on hover (and links straight
 * to it on touch, where there is no hover).
 */
export default function FrontPage() {
    return (
        <section className="flex flex-col gap-5">
            <h1 className="font-serif text-display font-normal">Robert Zhang</h1>
            <div className="flex flex-col gap-4 text-ui leading-intro text-prose [text-wrap:pretty]">
                <p>
                    I just wrapped up six months at <Cited source="astera">Astera Labs</Cited> working on scale-up
                    fabrics for MoE inference and agents for physical design, and{" "}
                    <Link href="/blog/tp-without-nvlink" className="ink-link">
                        wrote about
                    </Link>{" "}
                    some of it. Now I&apos;m finishing up electrical engineering at{" "}
                    <Cited source="purdue">Purdue</Cited>.
                </p>
                <p>
                    My past work includes systems software for our AI accelerator at <Cited source="socet">SoCET</Cited>
                    , ML trim optimization at <Cited source="sandisk">SanDisk</Cited>, doing{" "}
                    <Link href="/projects/mla-profiling" className="ink-link">
                        MLA
                    </Link>{" "}
                    and{" "}
                    <Link href="/blog/quantizing-can-make-it-slower" className="ink-link">
                        quantization
                    </Link>{" "}
                    experiments, and <Cited source="labs">a couple research labs</Cited>. I was also a fellow at{" "}
                    <Cited source="comma">Comma Capital</Cited>.
                </p>
                <p>
                    Outside of that I&apos;m usually out and about in nature, food crawling, or watching too many
                    sports. I try to slow down and{" "}
                    <Link href="/gallery" className="ink-link">
                        take photos
                    </Link>{" "}
                    sometimes.
                </p>
            </div>
            <ul className="flex flex-wrap gap-x-5 gap-y-1 text-meta">
                {ELSEWHERE.map(({ label, href }) => (
                    <li key={label}>
                        <a
                            href={href}
                            {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                            className="ink-link"
                        >
                            {label}
                        </a>
                    </li>
                ))}
            </ul>
        </section>
    );
}
