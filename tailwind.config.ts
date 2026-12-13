import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

/** The foreground at a share of its strength, which is how every secondary colour on the site is made. */
const ink = (percent: number) => `color-mix(in srgb, var(--foreground-color) ${percent}%, transparent)`;

export default {
    // next-themes puts `dark` or `light` on <html>.
    darkMode: "selector",
    // Content files name gradient stops (<Gradient className="from-orange-300 ...">), so they are scanned too.
    content: ["./src/**/*.{js,jsx,ts,tsx}", "./content/**/*.mdx"],
    theme: {
        extend: {
            colors: {
                "light-foreground": "#25221d",
                "light-background": "#f6f3ec",
                "dark-foreground": "#f3eee6",
                "dark-background": "#171614",
                background: "var(--background-color)",
                foreground: "var(--foreground-color)",
                // Secondary text: dates, captions, labels, descriptions. Set per theme in the plugin below.
                muted: "var(--muted-color)",
                // The koi's red-orange: link hovers, active marks, the one warm note on the page.
                koi: "var(--koi-color)",
                // The index's kind colours beside the koi (Research): an olive for projects, a slate blue for life.
                // Each holds at least 4.5:1 on the light paper and 7:1 on the dark one, so the labels can be tinted.
                "kind-project": "var(--project-color)",
                "kind-life": "var(--life-color)",
                // Experiments in ochre and opinion in plum, held to the same contrast.
                "kind-opinion": "var(--opinion-color)",
                // Running prose, a step quieter than the foreground so headings and emphasis stand out from it.
                prose: ink(72),
                // Underlines at rest, before hover firms them up.
                faint: ink(35),
                // Borders and rules.
                hairline: ink(10),
                // Quiet surfaces: thumbnail tiles, inline code, hovered rows.
                tile: ink(6),
            },
            // The type scale, in pixels, so it doesn't drift with the browser's font size the way the layout does.
            fontSize: {
                label: "11px", // the smallest mono: footnote marks, sub-entries in the contents, card hints
                caption: "12px", // mono labels: dates, captions, the contents rail, code titles
                meta: "13px", // the nav, code, lists' years, the mobile tagline
                small: "14px", // secondary sans: descriptions, subtitles, the desktop tagline
                ui: "15px", // names and titles in lists and cards
                body: "16px", // prose and the page intro
                lede: "17px", // the phone project list's text
                heading: "21px", // the phone project list's titles, the home page's list headings
                subtitle: ["20px", { lineHeight: "1.375" }], // the italic serif line under a page title
                "title-sm": ["28px", { lineHeight: "1.15" }], // page titles on phones, set in the serif
                title: ["34px", { lineHeight: "1.15", letterSpacing: "-0.01em" }], // page titles, set in the serif
                display: ["28px", { lineHeight: "1.2", letterSpacing: "-0.01em" }], // the name on the home page
            },
            lineHeight: {
                body: "1.7", // prose
                compact: "1.6", // headings, intros, and the phone's front page
                intro: "1.75", // the home page's few paragraphs, set a size down from prose with more air
            },
            letterSpacing: {
                tagline: "0.02em", // the lowercase mono one-liners
            },
            borderRadius: {
                chip: "4px", // inline code, small media, thumbnails in cards
                card: "6px", // panels, figures, code blocks
                panel: "8px", // floating cards
            },
            maxWidth: {
                column: "42rem", // the reading column: every page sits in it
            },
            spacing: {
                gutter: "20vw", // the desktop page gutter
            },
            keyframes: {
                blink: {
                    "0%, 49%": { opacity: "1" },
                    "50%, 100%": { opacity: "0" },
                },
                "page-in": {
                    from: { opacity: "0", transform: "translateY(4px)" },
                    to: { opacity: "1", transform: "none" },
                },
            },
            animation: {
                blink: "blink 1.1s step-end infinite",
                // Backwards fill only: once it ends the page holds no transform, so fixed children (the lightbox) stay
                // fixed to the window rather than to <main>.
                "page-in": "page-in 0.42s cubic-bezier(0.22, 1, 0.36, 1) backwards",
            },
            fontFamily: {
                // Everything you read, on every page: Tailwind's preflight puts `sans` on <html>.
                sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
                geistMono: "var(--font-geist-mono)",
                serif: "var(--font-newsreader)",
            },
        },
    },
    plugins: [
        plugin(({ addBase, theme }) => {
            addBase({
                // Dark text on a light page needs a heavier mix to read as clearly (both land near 4.5:1).
                ":root": {
                    "--background-color": theme("colors.light-background"),
                    "--foreground-color": theme("colors.light-foreground"),
                    "--muted-color": ink(62),
                    "--koi-color": "#c4512a",
                    "--project-color": "#6b7530",
                    "--life-color": "#4a6a96",
                    "--opinion-color": "#85456f",
                },
                ".dark": {
                    "--background-color": theme("colors.dark-background"),
                    "--foreground-color": theme("colors.dark-foreground"),
                    "--muted-color": ink(52),
                    "--koi-color": "#ec8457",
                    "--project-color": "#a8b35e",
                    "--life-color": "#8ea9d6",
                    "--opinion-color": "#cf9cc2",
                },
            });
        }),
    ],
} satisfies Config;
