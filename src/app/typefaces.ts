import { Inter, Newsreader } from "next/font/google";
import localFont from "next/font/local";

/**
 * The site's type, as CSS variables on <body>. Shared by the root layout and global-error, which has to be its own
 * document. One sans for everything you read (Inter), one serif for names and titles (Newsreader), and a mono for code.
 */

export const inter = Inter({
    subsets: ["latin"],
    variable: "--font-inter",
    display: "swap",
});

/** Titles and the odd italic line: a text serif with optical sizes, so it holds up at both 40px and 17px. */
export const fontNewsreader = Newsreader({
    subsets: ["latin"],
    variable: "--font-newsreader",
    weight: ["400", "500"],
    style: ["normal", "italic"],
    display: "swap",
});

export const fontGeistMono = localFont({
    src: "./fonts/geist-mono-latin-400-normal.woff2",
    variable: "--font-geist-mono",
});

export const typefaceClassNames = `${inter.variable} ${fontGeistMono.variable} ${fontNewsreader.variable} font-sans antialiased`;
