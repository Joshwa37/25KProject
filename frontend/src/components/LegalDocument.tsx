import Link from "next/link";
import { TERMS_SECTIONS } from "@/lib/legal-terms";
import type { LegalBlock, LegalSection } from "@/lib/legal-terms";
import { SITE } from "@/lib/site";
import ComposeEmailLink from "./ComposeEmailLink";

/** Stable anchor id for a heading, so sections can be linked to directly. */
export function sectionSlug(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Link to a Terms section, resolved from the section list rather than typed out.
 *
 * The footer used to hardcode fragments like "/terms#refunds-and-cancellations".
 * No such id exists — the section is actually headed "Refunds, Disputes and
 * Chargebacks" — so both of those links silently dumped the reader at the top of
 * a 56-section document instead of the clause they asked for. A wrong fragment
 * fails quietly in the browser, which is why it went unnoticed.
 *
 * Resolving the slug from TERMS_SECTIONS means the link cannot drift from the
 * heading, and an unmatched lookup degrades to /terms rather than a dead anchor.
 *
 * `match` is matched case-insensitively against the start of a heading.
 */
export function termsAnchor(match: string): string {
  const needle = match.toLowerCase();
  const section = TERMS_SECTIONS.find((s) =>
    s.heading.toLowerCase().startsWith(needle)
  );
  return section ? `/terms#${sectionSlug(section.heading)}` : "/terms";
}

/** Turn a bare email address in legal copy into a usable mailto link. */
function withEmailLink(text: string) {
  const idx = text.indexOf(SITE.email);
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <a href={`mailto:${SITE.email}`} className="text-primary hover:underline break-all">
        {SITE.email}
      </a>
      {text.slice(idx + SITE.email.length)}
    </>
  );
}

function Blocks({ blocks }: { blocks: LegalBlock[] }) {
  return (
    <>
      {blocks.map((block, i) =>
        block.type === "p" ? (
          <p key={i} className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
            {withEmailLink(block.text)}
          </p>
        ) : (
          <ul key={i} className="flex flex-col gap-2 pl-1">
            {block.items.map((item, j) => (
              <li
                key={j}
                className="font-body-md text-body-md text-on-surface-variant leading-relaxed flex gap-3"
              >
                <span
                  aria-hidden="true"
                  className="mt-[0.6em] h-1 w-1 rounded-full bg-primary/60 shrink-0"
                />
                <span>{withEmailLink(item)}</span>
              </li>
            ))}
          </ul>
        )
      )}
    </>
  );
}

interface LegalDocumentProps {
  eyebrow: string;
  title: string;
  intro: LegalBlock[];
  sections: LegalSection[];
  /** Shown under the title so readers know which version they are looking at. */
  lastUpdated: string;
  /** Cross-link to the sibling legal document. */
  related: { label: string; href: string };
}

export default function LegalDocument({
  eyebrow,
  title,
  intro,
  sections,
  lastUpdated,
  related,
}: LegalDocumentProps) {
  return (
    <div className="flex-grow pt-6 sm:pt-8 md:pt-10 pb-12 sm:pb-16 px-margin-mobile md:px-margin-desktop max-w-container-max mx-auto w-full relative z-10">
      {/* Header */}
      <div className="max-w-3xl mb-8 sm:mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 mb-4 rounded-md border border-white/10 bg-white/[0.04] text-primary font-mono text-[11px] tracking-[0.18em] uppercase font-semibold">
          <span className="w-1.5 h-1.5 rounded-full bg-primary" />
          {eyebrow}
        </div>
        <h1 className="font-serif text-3xl sm:text-5xl text-on-surface font-normal tracking-tight mb-4 text-balance">
          {title}
        </h1>
        <p className="font-mono text-xs text-text-muted tracking-wider">
          {SITE.legalName} &middot; Company No. {SITE.companyNumber} &middot; Last updated {lastUpdated}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Contents rail */}
        <aside className="lg:col-span-4 xl:col-span-3 lg:sticky lg:top-24 lg:self-start lg:max-h-[calc(100vh-8rem)] lg:overflow-y-auto">
          <nav aria-label="Contents" className="bg-[#0E1014] rounded-xl p-5 border border-white/[0.08]">
            <h2 className="font-mono text-xs text-on-surface uppercase tracking-wider mb-4 font-semibold">
              Contents
            </h2>
            <ol className="flex flex-col gap-1.5">
              {sections.map((s, i) => (
                <li key={s.heading} className="flex gap-2.5 text-xs leading-snug">
                  <span className="font-mono text-text-muted tabular-nums shrink-0 pt-px">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <a
                    href={`#${sectionSlug(s.heading)}`}
                    className="text-text-secondary hover:text-primary transition-colors font-sans"
                  >
                    {s.heading}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        {/* Document body */}
        <article className="lg:col-span-8 xl:col-span-9 flex flex-col gap-10">
          <div className="bg-[#0E1014] rounded-xl p-6 md:p-8 border-l-2 border-l-primary/80 border border-white/[0.08] flex flex-col gap-4">
            <Blocks blocks={intro} />
          </div>

          {sections.map((section, i) => (
            <section
              key={section.heading}
              id={sectionSlug(section.heading)}
              className="scroll-mt-28 flex flex-col gap-4"
            >
              <h2 className="font-serif text-xl sm:text-2xl text-on-surface font-normal flex items-baseline gap-3">
                <span className="font-mono text-xs text-primary/80 tabular-nums shrink-0 font-semibold">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {section.heading}
              </h2>
              <div className="flex flex-col gap-4 border-l border-white/[0.06] pl-4 md:pl-6">
                <Blocks blocks={section.blocks} />
              </div>
            </section>
          ))}

          {/* Footer actions */}
          <div className="bg-[#0E1014] rounded-xl p-6 md:p-8 border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-4">
            <div>
              <p className="font-serif text-base text-on-surface mb-1">Questions about this document?</p>
              <ComposeEmailLink
                subject={`Question about the ${title}`}
                className="font-mono text-xs text-primary hover:underline break-all"
              >
                {SITE.email}
              </ComposeEmailLink>
            </div>
            <Link
              href={related.href}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md border border-white/15 bg-white/[0.02] hover:bg-white/[0.06] text-on-surface hover:text-primary transition-all font-mono text-xs uppercase tracking-wider font-semibold shrink-0"
            >
              {related.label}
              <span className="material-symbols-outlined text-sm" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </article>
      </div>
    </div>
  );
}
