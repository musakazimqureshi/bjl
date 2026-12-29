'use client';

import { usePathname } from 'next/navigation';

export default function PauseGate({ children }) {
  const pathname = usePathname();
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return children;
  return (
    <div className="bjl-pause-page">
      <style>{`
        * { box-sizing: border-box; }
        .bjl-pause-page {
          min-height: 100svh;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: clamp(18px, 4vw, 44px);
          color: #fff;
          background:
            radial-gradient(circle at 12% 8%, rgba(186, 35, 54, .28), transparent 34%),
            radial-gradient(circle at 90% 92%, rgba(25, 72, 120, .32), transparent 36%),
            linear-gradient(145deg, #050912 0%, #0b1422 52%, #080b12 100%);
          font-family: Arial, Helvetica, sans-serif;
          overflow-x: hidden;
        }
        .bjl-pause-wrap {
          width: min(100%, 940px);
          margin: 0 auto;
          text-align: center;
        }
        .bjl-pause-brand {
          display: inline-flex;
          align-items: center;
          gap: 11px;
          margin-bottom: 24px;
          padding: 8px 15px 8px 9px;
          border: 1px solid rgba(255,255,255,.16);
          border-radius: 999px;
          background: rgba(255,255,255,.07);
          box-shadow: 0 12px 40px rgba(0,0,0,.24);
          letter-spacing: .16em;
          font-size: 10px;
          font-weight: 800;
          color: #d8e0ec;
        }
        .bjl-pause-mark {
          display: grid;
          place-items: center;
          width: 38px;
          height: 38px;
          border-radius: 50%;
          background: linear-gradient(145deg, #e13b4d, #8e1428);
          border: 1px solid rgba(255,255,255,.25);
          box-shadow: 0 5px 20px rgba(206,31,58,.35);
          font-size: 13px;
          font-weight: 900;
          letter-spacing: .03em;
          color: white;
        }
        .bjl-pause-eyebrow {
          margin: 0 0 10px;
          color: #f18b98;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: .25em;
          text-transform: uppercase;
        }
        .bjl-pause-title {
          margin: 0 auto;
          max-width: 800px;
          font-size: clamp(28px, 5.2vw, 54px);
          line-height: 1.04;
          font-weight: 900;
          letter-spacing: -.045em;
          text-wrap: balance;
          text-shadow: 0 5px 28px rgba(0,0,0,.42);
        }
        .bjl-pause-subtitle {
          margin: 14px auto 26px;
          max-width: 640px;
          color: #bdc8d8;
          font-size: clamp(14px, 2vw, 17px);
          line-height: 1.7;
        }
        .bjl-pause-player-card {
          margin: 0 auto;
          padding: clamp(12px, 2vw, 18px);
          max-width: 880px;
          border: 1px solid rgba(255,255,255,.17);
          border-radius: 24px;
          background: linear-gradient(145deg, rgba(255,255,255,.105), rgba(255,255,255,.035));
          box-shadow: 0 24px 80px rgba(0,0,0,.42), inset 0 1px 0 rgba(255,255,255,.12);
          backdrop-filter: blur(18px);
        }
        .bjl-pause-player-heading {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 9px;
          margin: 0 0 12px;
          color: #f4f6fa;
          font-size: 13px;
          font-weight: 800;
          letter-spacing: .08em;
          text-transform: uppercase;
        }
        .bjl-pause-live-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #e5485d;
          box-shadow: 0 0 0 5px rgba(229,72,93,.14);
        }
        .bjl-pause-embed {
          display: block;
          width: 100%;
          aspect-ratio: 16 / 9;
          min-height: 190px;
          border: 0;
          border-radius: 15px;
          background: #05070c;
          overflow: hidden;
        }
        .bjl-pause-play-hint {
          margin: 11px 0 0;
          color: #aeb9c9;
          font-size: 12px;
          line-height: 1.5;
        }
        .bjl-pause-status {
          position: relative;
          margin: 22px auto 0;
          max-width: 880px;
          padding: clamp(19px, 3vw, 27px);
          border: 1px solid rgba(226,64,82,.42);
          border-radius: 20px;
          background: linear-gradient(120deg, rgba(133,19,39,.25), rgba(255,255,255,.045));
          box-shadow: 0 15px 45px rgba(0,0,0,.24);
          text-align: left;
        }
        .bjl-pause-status-label {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 10px;
          padding: 7px 11px;
          border-radius: 999px;
          background: rgba(214,48,69,.18);
          border: 1px solid rgba(244,105,122,.3);
          color: #ffb8c1;
          font-size: 10px;
          font-weight: 900;
          letter-spacing: .15em;
          text-transform: uppercase;
        }
        .bjl-pause-status h2 {
          margin: 0 0 8px;
          font-size: clamp(19px, 3vw, 26px);
          line-height: 1.2;
          font-weight: 900;
          letter-spacing: -.02em;
        }
        .bjl-pause-status p {
          margin: 0;
          color: #c5cfdd;
          font-size: 14px;
          line-height: 1.75;
        }
        .bjl-pause-footer {
          margin: 22px 0 0;
          color: #8391a5;
          font-size: 10px;
          line-height: 1.7;
          font-weight: 700;
          letter-spacing: .15em;
          text-transform: uppercase;
        }
        @media (max-width: 600px) {
          .bjl-pause-page { align-items: flex-start; padding: 22px 13px; }
          .bjl-pause-brand { margin-bottom: 19px; }
          .bjl-pause-subtitle { margin-bottom: 19px; }
          .bjl-pause-player-card { border-radius: 18px; }
          .bjl-pause-embed { min-height: 170px; border-radius: 11px; }
          .bjl-pause-status { border-radius: 16px; text-align: center; }
        }
      `}</style>

      <main className="bjl-pause-wrap">
        <div className="bjl-pause-brand">
          <span className="bjl-pause-mark">BJL</span>
          <span>OFFICIAL WEBSITE · BATTAGRAM JUNIOR LEAGUE</span>
        </div>

        <p className="bjl-pause-eyebrow">A Message for Our Cricket Community</p>
        <h1 className="bjl-pause-title">Welcome to Battagram Junior League</h1>
        <p className="bjl-pause-subtitle">
          Thank you for your interest, trust and support. Please listen to this official announcement from the BJL administration.
        </p>

        <section className="bjl-pause-player-card" aria-label="Official BJL announcement">
          <div className="bjl-pause-player-heading">
            <span className="bjl-pause-live-dot" />
            Official Season 1 Announcement
          </div>
          <iframe
            className="bjl-pause-embed"
            src="https://share.descript.com/embed/bZoglcW73ke"
            title="Battagram Junior League official Urdu announcement with still cricket-ground photo"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
          />
          <p className="bjl-pause-play-hint">Tap the play button to hear the complete announcement.</p>
        </section>

        <section className="bjl-pause-status" aria-label="Website and tournament status">
          <div className="bjl-pause-status-label">● Temporarily Paused</div>
          <h2>BJL Season 1 and Website Services Are Temporarily on Hold</h2>
          <p>
            Due to adverse weather conditions and the current unsuitability of the ground, Battagram Junior League Season 1 has been temporarily paused. The BJL website and its online services are also temporarily unavailable during this period. Further updates will be shared when the situation changes.
          </p>
        </section>

        <p className="bjl-pause-footer">
          Thank you for your patience and continued support.
          <br />
          Administration · Battagram Junior League · Season 1
        </p>
      </main>
    </div>
  );
}
