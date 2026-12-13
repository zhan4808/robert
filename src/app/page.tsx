import Link from "next/link";
import { getEntries } from "../lib/content";
import { EntryRow, ListHeading } from "./components/entries";
import FrontPage from "./components/front-page";
import KoiBanner from "./components/koi-banner";
import SiteFooter from "./components/site-footer";
import TopNav from "./components/top-nav";

const RECENT = 5;

const MORE = "ink-link text-muted";

export default function Home() {
    const entries = getEntries().slice(0, RECENT);

    return (
        <div className="min-h-screen w-full bg-background text-foreground">
            <TopNav />
            <main
                id="main"
                tabIndex={-1}
                className="mx-auto flex w-full max-w-column animate-page-in flex-col gap-16 px-6 pt-8 outline-none motion-reduce:animate-none sm:pt-12"
            >
                <div className="flex flex-col gap-8">
                    <KoiBanner />
                    <FrontPage />
                </div>
                <section>
                    <ListHeading
                        action={
                            <Link href="/blog" className={MORE}>
                                all writing
                            </Link>
                        }
                    >
                        writing
                    </ListHeading>
                    <ul>
                        {entries.map((entry) => (
                            <EntryRow key={entry.href} entry={entry} latestYear={entries[0]?.year} compact />
                        ))}
                    </ul>
                </section>
            </main>
            <SiteFooter />
        </div>
    );
}
