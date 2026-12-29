'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

const ANNOUNCEMENT_SECONDS = 123;
const ANNOUNCEMENT_URL = 'https://share.descript.com/embed/bZoglcW73ke';

export default function PauseGate({ children }) {
  const pathname = usePathname();
  const [stage, setStage] = useState('welcome');

  useEffect(() => {
    if (stage !== 'video') return undefined;
    const timer = window.setTimeout(() => setStage('site-hold'), ANNOUNCEMENT_SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [stage]);

  if (pathname === '/admin' || pathname.startsWith('/admin/')) return children;

  return (
    <>
      {children}

      {stage === 'welcome' && (
        <div className="bjl-entry-screen">
          <style>{styles}</style>
          <div className="bjl-entry-card">
            <div className="bjl-entry-brand"><span>BJL</span> BATTAGRAM JUNIOR LEAGUE</div>
            <p className="bjl-entry-kicker">OFFICIAL WEBSITE · SEASON 1</p>
            <h1>Welcome to Battagram Junior League</h1>
            <p className="bjl-entry-copy">Before entering the website, please watch and listen to an important announcement from the BJL administration.</p>
            <button className="bjl-entry-button" onClick={() => setStage('video')}>Continue to Official Announcement</button>
          </div>
        </div>
      )}

      {stage === 'video' && (
        <div className="bjl-entry-screen bjl-video-screen">
          <style>{styles}</style>
          <div className="bjl-video-wrap">
            <div className="bjl-entry-brand"><span>BJL</span> OFFICIAL ANNOUNCEMENT</div>
            <h2>Important Message for Our Cricket Community</h2>
            <div className="bjl-video-frame">
              <iframe
                src={ANNOUNCEMENT_URL + '?autoplay=1'}
                title="BJL official announcement"
                allow="autoplay; fullscreen; picture-in-picture"
                allowFullScreen
              />
            </div>
            <p className="bjl-video-note">The original BJL website will appear after the announcement.</p>
          </div>
        </div>
      )}

      {stage === 'site-hold' && (
        <div className="bjl-hold-overlay" role="dialog" aria-modal="true" aria-label="BJL website temporarily on hold">
          <div className="bjl-hold-card">
            <div className="bjl-hold-brand">BJL · BATTAGRAM JUNIOR LEAGUE</div>
            <div className="bjl-hold-status"><span /> TEMPORARILY ON HOLD</div>
            <h2>Tournament and Website Temporarily on Hold</h2>
            <p>Battagram Junior League Season 1 and public website services are temporarily on hold due to current ground and weather conditions. The original website remains in place and will be available again when the hold is lifted.</p>
            <div className="bjl-hold-foot">Thank you for your patience and support.</div>
          </div>
        </div>
      )}
    </>
  );
}

const styles = `
  .bjl-entry-screen {
    position: fixed; inset: 0; z-index: 99999; display: flex; align-items: center;
    justify-content: center; padding: 22px; overflow-y: auto; color: #fff;
    background: radial-gradient(circle at 15% 10%, rgba(185,36,55,.30), transparent 35%),
      radial-gradient(circle at 90% 90%, rgba(32,86,140,.28), transparent 38%),
      linear-gradient(145deg,#050912,#0b1422 55%,#080b12);
    font-family: Arial, Helvetica, sans-serif;
  }
  .bjl-entry-card,.bjl-video-wrap { width: min(100%, 900px); text-align: center; }
  .bjl-entry-card { padding: clamp(24px,5vw,58px); border: 1px solid rgba(255,255,255,.17);
    border-radius: 26px; background: rgba(255,255,255,.065); box-shadow: 0 24px 80px rgba(0,0,0,.38); }
  .bjl-entry-brand { display: inline-flex; align-items: center; gap: 11px; color: #dce5f2;
    font-size: 11px; font-weight: 800; letter-spacing: .14em; }
  .bjl-entry-brand span { display: grid; place-items: center; width: 42px; height: 42px;
    border-radius: 50%; background: linear-gradient(145deg,#e13b4d,#8e1428); color: #fff; letter-spacing: 0; }
  .bjl-entry-kicker { margin: 28px 0 12px; color: #f18b98; font-size: 11px; font-weight: 800; letter-spacing: .22em; }
  .bjl-entry-card h1 { margin: 0; font-size: clamp(30px,6vw,54px); line-height: 1.08; font-weight: 900; }
  .bjl-entry-copy { max-width: 650px; margin: 18px auto 28px; color: #c4cedc; font-size: 16px; line-height: 1.75; }
  .bjl-entry-button { border: 0; border-radius: 999px; padding: 15px 25px; color: white;
    background: linear-gradient(110deg,#d92e46,#9c1930); font-weight: 800; font-size: 14px;
    cursor: pointer; box-shadow: 0 10px 28px rgba(190,35,58,.3); }
  .bjl-entry-button:hover { filter: brightness(1.1); }
  .bjl-video-wrap h2 { margin: 22px 0 16px; font-size: clamp(21px,4vw,32px); }
  .bjl-video-frame { width: 100%; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 18px;
    background: #000; border: 1px solid rgba(255,255,255,.2); box-shadow: 0 24px 80px rgba(0,0,0,.5); }
  .bjl-video-frame iframe { width: 100%; height: 100%; border: 0; display: block; }
  .bjl-video-note { color: #aeb9c9; font-size: 13px; margin-top: 14px; }
  .bjl-hold-overlay { position: fixed; inset: 0; z-index: 99998; display: flex; align-items: center;
    justify-content: center; padding: 20px; background: rgba(4,8,15,.70); backdrop-filter: blur(3px);
    -webkit-backdrop-filter: blur(3px); pointer-events: auto; font-family: Arial, Helvetica, sans-serif; }
  .bjl-hold-card { width: min(100%,680px); padding: clamp(25px,5vw,44px); text-align: center;
    color: #fff; border: 1px solid rgba(255,255,255,.25); border-radius: 22px;
    background: rgba(8,15,27,.86); box-shadow: 0 24px 90px rgba(0,0,0,.42); }
  .bjl-hold-brand { color: #cbd5e3; font-size: 11px; font-weight: 800; letter-spacing: .17em; }
  .bjl-hold-status { display: inline-flex; align-items: center; gap: 9px; margin: 24px 0 14px;
    padding: 8px 13px; border-radius: 999px; color: #ffc0c8; background: rgba(210,42,65,.18);
    border: 1px solid rgba(244,105,122,.35); font-size: 10px; font-weight: 900; letter-spacing: .13em; }
  .bjl-hold-status span { width: 8px; height: 8px; border-radius: 50%; background: #ed5368; }
  .bjl-hold-card h2 { margin: 0 0 14px; font-size: clamp(25px,5vw,39px); line-height: 1.12; }
  .bjl-hold-card p { margin: 0; color: #c5cfdd; font-size: 15px; line-height: 1.8; }
  .bjl-hold-foot { margin-top: 23px; color: #aeb9c9; font-size: 12px; }
  @media(max-width:600px) {
    .bjl-entry-screen { padding: 14px; }
    .bjl-entry-card { border-radius: 19px; }
    .bjl-video-frame { border-radius: 12px; }
    .bjl-hold-overlay { padding: 13px; }
    .bjl-hold-card { border-radius: 17px; }
  }
`;
