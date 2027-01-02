import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Lift Club | Share the Ride. Save Together.",
  description:
    "LiftClub connects drivers who have spare seats with people going the same way.",
};

export default function Home() {
  return (
    <>
      <header className="home-header">
        <Link href="/" aria-label="LiftClub home" className="home-brand">
          <Image
            src="/liftclub-home-logo.png"
            alt="LiftClub. Share the Ride. Save Together."
            width={563}
            height={164}
            priority
            sizes="(max-width: 640px) 140px, 180px"
            className="block h-auto w-[140px] sm:w-[180px]"
          />
        </Link>
        <nav aria-label="Main navigation" className="home-nav">
          <Link href="/search" className="home-nav-link">
            Find a ride
          </Link>
          <Link href="/sign-in" className="home-nav-link">
            Log in
          </Link>
          <Link href="/sign-up?role=rider" className="home-nav-join">
            Join LiftClub
          </Link>
        </nav>
      </header>
      <main id="main" className="home-page">
        <div className="home-shell">
          <section aria-labelledby="home-title" className="home-hero">
            <div className="home-copy">
              <p className="home-eyebrow">
                <span aria-hidden="true" />
                A better way to get there
              </p>
              <h1 id="home-title">
                Share the road.
                <span>Lighten the fare.</span>
              </h1>
              <p className="home-intro">
                Find a seat on a trip heading your way, or share your empty seats
                with people going the same direction.
              </p>
              <div className="home-actions">
                <Link href="/search" className="home-button home-button-primary">
                  Find a ride
                  <span aria-hidden="true">→</span>
                </Link>
                <Link
                  href="/sign-up?role=driver"
                  className="home-button home-button-secondary"
                >
                  Offer a seat
                </Link>
              </div>
              <div className="home-highlights" aria-label="LiftClub benefits">
                <span>
                  <span aria-hidden="true">✓</span> Request a seat
                </span>
                <span>
                  <span aria-hidden="true">✓</span> Share travel costs
                </span>
                <span>
                  <span aria-hidden="true">✓</span> Get trip updates
                </span>
              </div>
            </div>

            <div className="home-visual">
              <div className="home-visual-glow" aria-hidden="true" />
              <div className="home-image-stage">
                <Image
                  src="/liftclub-home-vehicles.jpeg"
                  alt="A taxi, ride-sharing app, and minibus ready for a shared journey"
                  width={1544}
                  height={744}
                  priority
                  sizes="(max-width: 760px) 92vw, 54vw"
                  className="home-vehicle-image"
                />
              </div>
              <div className="home-route-card">
                <span className="home-route-mark" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span>
                  <strong>Going the same way?</strong>
                  <small>Find a trip and make the most of every seat.</small>
                </span>
              </div>
            </div>
          </section>
        </div>
      </main>
    </>
  );
}
