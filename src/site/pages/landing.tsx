import { Critter, GuideCard, Section, isCritterId } from "../components";
import { GUIDES } from "../content/guides";
import { SITE } from "../entity";
import { CrewStage, HeroSea, HeroSky, Icon, Isle } from "../hero";
import { JOURNEYS, MORE_LIBRARIES, SOON, isleArt, type Journey } from "../journeys";
import { PlayLink } from "../layout";
import type { SiteLibrary } from "../catalog";

const age = (a: readonly [number, number]) => `${a[0]}–${a[1]}`;

/** Game links as small chips: every published game stays one link away from the home page. */
function GameChips({ lib }: { lib: SiteLibrary }) {
  return (
    <ul className="chips">
      {lib.games.map((g) => (
        <li key={g.id}><a href={`/games/${g.id}`}>{g.title}</a></li>
      ))}
    </ul>
  );
}

function JourneyCard({ j }: { j: Journey }) {
  const host = isCritterId(j.lib.host) ? j.lib.host : "bobbo";
  return (
    <article className={`journey tint-${host}`} id={`journey-${j.lib.id}`}>
      <div className="journey-art">
        <Isle art={j.art} />
        <Critter c={host} size={88} className="journey-host" />
      </div>
      <div className="journey-body">
        <h3><a href={`/libraries/${j.lib.id}`}>{j.lib.kidTitle}</a></h3>
        <p className="journey-title">{j.title}</p>
        <p className="meta">{j.lib.title} · ages {age(j.ages)} · {j.lib.games.length} {j.lib.games.length === 1 ? "game" : "games"}</p>
        <GameChips lib={j.lib} />
      </div>
    </article>
  );
}

const FACT_ICONS = ["noads", "guest", "device", "voice", "hands", "hint"] as const;

export function Landing({ agePaths, subjectPaths }: { agePaths: readonly { path: string; label: string }[]; subjectPaths: readonly { path: string; label: string }[] }) {
  const isles = [...JOURNEYS.map((j) => ({ art: j.art, name: j.lib.kidTitle, href: `#journey-${j.lib.id}` })), ...(SOON ? [{ art: isleArt(SOON.id), name: "Coming soon" }] : [])];
  const allAges = `${SITE.agesNow.min}–${SITE.agesNow.max}`;
  return (
    <>
      <section className="hero" data-hero="" aria-labelledby="hero-title">
        <HeroSky />
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <h1 id="hero-title">Story-based learning <span className="hl">games</span> for kids</h1>
            <p className="lead">Count, rhyme, code, fly and explore with the Critter Crew. Every instruction is spoken, hints are gentle, and there are no ads.</p>
            <PlayLink hero label="Play now" sub={SITE.billing ? "Free to try" : "It's free"} />
            <p className="hero-note">
              <span>No account needed · Ages {allAges}</span>
              <a className="tap-link grownups" href="#grown-ups">For grown-ups</a>
            </p>
          </div>
          <CrewStage />
        </div>
        <HeroSea isles={isles} />
      </section>

      <Section title="What is BrainZippy?" id="grown-ups" className="intro">
        <p className="lead-sm">{SITE.definition} Each game is a short adventure with one clear learning goal, a character who explains the idea, and feedback that helps rather than punishes.</p>
        <ul className="facts">
          {SITE.facts.map((f, i) => (
            <li key={f}><Icon id={FACT_ICONS[i] ?? "star"} /><span>{f}</span></li>
          ))}
        </ul>
      </Section>

      <Section title={`Journeys for ages ${allAges}`} className="tinted sea-tint">
        <p className="lead-sm">Each journey is an island on the BrainZippy map. Children sail there with their own monster and follow a trail of games that steps up as they do. Every game names its ages, and the whole collection runs from {SITE.agesNow.min} to {SITE.agesNow.max}.</p>
        <div className="journeys">
          {JOURNEYS.map((j) => <JourneyCard key={j.lib.id} j={j} />)}
        </div>
        {MORE_LIBRARIES.length > 0 && (
          <>
            <h3>More games to explore</h3>
            <div className="more-libs">
              {MORE_LIBRARIES.map((l) => (
                <article key={l.id} className={`card lib-card tint-${l.host}`}>
                  <div>
                    <h4><a href={`/libraries/${l.id}`}>{l.kidTitle}</a></h4>
                    <p className="meta">{l.title} · {l.games.length} {l.games.length === 1 ? "game" : "games"}</p>
                    <GameChips lib={l} />
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
        <p><a className="text-link tap-link" href="/games">Compare all games by age and skill</a></p>
      </Section>

      <Section title="How a game works">
        <ol className="how">
          <li><Icon id="book" /><div><strong>A story sets up a problem.</strong> Bobbo has lost his breakfast; Hoot's lanterns won't glow. The problem gives the learning a reason.</div></li>
          <li><Icon id="hand" /><div><strong>Your child learns by doing.</strong> They touch, slide, drag and share objects on screen, not just pick from a list.</div></li>
          <li><Icon id="chat" /><div><strong>A helper explains the idea.</strong> “The last number you say tells how many.” “Rhyming words sound the same at the end.”</div></li>
          <li><Icon id="hint" /><div><strong>Mistakes lead to help.</strong> A hint first, then a worked example, then your child finishes the problem.</div></li>
          <li><Icon id="star" /><div><strong>Progress you can see.</strong> Every finished round brings back a Brain Spark, and the next puzzles step up only when your child is ready.</div></li>
        </ol>
        <p><a className="text-link tap-link" href="/how-it-works">How BrainZippy works, including the exact difficulty rules</a></p>
      </Section>

      <Section title="Safe, calm and ad-free" className="tinted">
        <ul className="safe">
          <li><Icon id="noads" /><div><strong>No ads, no trackers.</strong> Nothing on BrainZippy is selling to your child.</div></li>
          <li><Icon id="nochat" /><div><strong>No chat.</strong> Children can't contact or be contacted by anyone.</div></li>
          <li><Icon id="device" /><div><strong>Your child's name stays on the device.</strong> In guest play, their name, monster and progress are stored only in this browser.</div></li>
          <li><Icon id="lock" /><div><strong>No purchase prompts for children.</strong> Anything about accounts or money sits behind a grown-up check.</div></li>
        </ul>
        <p className="safe-links"><a className="text-link tap-link" href="/privacy">Privacy notice</a> <a className="text-link tap-link" href="/for-parents">More for parents</a></p>
      </Section>

      <Section title="What it costs">
        {SITE.pricing ? (
          <p>Every device gets {SITE.pricing.freePlayDays} days of free play with no account or card. After that, a grown-up can start a {SITE.pricing.trialDays}-day free trial; the family plan is ${SITE.pricing.amount} a month, cancel anytime. Children never see prices. <a className="text-link" href="/pricing">Pricing and renewal terms</a></p>
        ) : (
          <p><strong>Free while we're in early access.</strong> Every game is open, with no account, no card and nothing to buy. Children never see prices or purchase prompts.</p>
        )}
      </Section>

      <Section title="Built on research, described honestly" className="tinted">
        <p>Our designs follow well-studied ideas about how children learn, such as straight numbered tracks, worked examples for beginners, and praise for effort rather than ability. BrainZippy itself hasn't been tested in a formal study yet, so we don't claim it's proven. <a href="/research">Read the research and what we do with it</a>.</p>
      </Section>

      <Section title="Find games by age and subject">
        <ul className="pill-list">
          {[...agePaths, ...subjectPaths].map((a) => <li key={a.path}><a href={a.path}>{a.label}</a></li>)}
        </ul>
      </Section>

      <Section title="Guides for parents" className="tinted">
        <div className="card-grid">
          {GUIDES.slice(0, 4).map((g) => <GuideCard key={g.slug} guide={g} />)}
        </div>
        <p><a className="text-link tap-link" href="/guides">All parent guides</a></p>
      </Section>

      <section className="cta" aria-labelledby="cta-title">
        <div className="wrap cta-row">
          <Critter c="zuzu" size={96} className="cta-critter cta-l" />
          <div className="cta-copy">
            <h2 id="cta-title">Ready to play?</h2>
            <PlayLink label="Play now" testId="site-play-bottom" />
          </div>
          <Critter c="gloop" size={96} className="cta-critter cta-r" />
        </div>
      </section>
    </>
  );
}
