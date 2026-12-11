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
                    I just finished up six months at <Cited source="astera">Astera Labs</Cited>, measuring how PCIe and
                    Ethernet scale-up fabrics hold up under LLM inference and building agents for chip design. I wrote
                    up what I learned in{" "}
                    <Link href="/blog/tp-without-nvlink" className="ink-link">
                        a four-part series
                    </Link>
                    .
                </p>
                <p>
                    Now I&apos;m wrapping up electrical engineering at <Cited source="purdue">Purdue</Cited> and
                    researching at <Cited source="socet">Purdue SoCET</Cited>. Before that I was at{" "}
                    <Cited source="sandisk">SanDisk</Cited>, in <Cited source="labs">a couple of research labs</Cited>,
                    and a fellow at <Cited source="comma">Comma Capital</Cited>.
                </p>
                <p>
                    Away from a terminal I&apos;m usually hiking somewhere with a big view or watching too much sports,
                    from Liverpool to F1 to golf. I keep{" "}
                    <Link href="/gallery" className="ink-link">
                        a few photos
                    </Link>{" "}
                    here too.
                </p>
            </div>
        </section>
    );
}
