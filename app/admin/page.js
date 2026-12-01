'use client';
import { useEffect, useState } from 'react';
import { adminSupabase as supabase } from '../../lib/adminSupabase';
import { shrink } from '../../lib/img';
import { formatDate, formatDateTime } from '../../lib/date';
import PlayerRosterEditor from '../../components/PlayerRosterEditor';
import AdminMatchCardStudio from '../../components/AdminMatchCardStudio';
import AdminSocialCardStudio from '../../components/AdminSocialCardStudio';
const ADMIN_EMAIL = 'musakazim373@gmail.com';
const ext = f => (f.type === 'image/png' ? 'png' : f.type === 'image/webp' ? 'webp' : 'jpg');
const okImg = f => f && ['image/jpeg', 'image/png', 'image/webp'].includes(f.type) && f.size <= 15 * 1024 * 1024;
export default function Admin() {
  const [ready, setReady] = useState(false); const [isAdmin, setIsAdmin] = useState(false); const [logged, setLogged] = useState(false);
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [msg, setMsg] = useState('');
  const [tab, setTab] = useState('overview'); const [c, setC] = useState({}); const [ann, setAnn] = useState([]); const [teams, setTeams] = useState([]); const [qs, setQs] = useState([]); const [qf, setQf] = useState({ body: '', book: 'نہج البلاغہ (سید رضیؒ)', ref: '' }); const [moms, setMoms] = useState([]); const [mf, setMf] = useState({ caption: '', date: '', files: [] });
  const [f, setF] = useState({ title: '', description: '', date: '', time: '', file: null });
  const [fixture, setFixture] = useState({ teamA: '', teamB: '', date: '', time: '', venue: 'Dab Ground, Battagram', stage: 'League Match', instructions: 'Both teams are requested to arrive at the venue at least 30 minutes before the scheduled match time. Captains must ensure all players are present and follow tournament rules. Please cooperate with the organizers.' });
  const [fixtureNo, setFixtureNo] = useState(1);
  useEffect(() => { const saved = Number(window.localStorage.getItem('bjl_match_fixture_next_no') || 1); setFixtureNo(Number.isFinite(saved) && saved > 0 ? saved : 1); }, []);
  const [objections, setObjections] = useState([]); const [objectionPlayer, setObjectionPlayer] = useState(null); const [objectionDraft, setObjectionDraft] = useState({ reason: '', raised_by: '', details: '' }); const [operationTeamId, setOperationTeamId] = useState(''); const [operationPlayerId, setOperationPlayerId] = useState('');
  const [profile, setProfile] = useState({ name: 'Musa Kazim Qureshi', role: 'Founder & Organizer · Battagram Junior League', bio: 'Building a strong cricket community in Battagram.', photo_path: '/demo-admin-avatar.svg' });
  const [profileFile, setProfileFile] = useState(null); const [profileSaving, setProfileSaving] = useState(false);
  async function check() {
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      const allowed = !!user && user.email?.toLowerCase() === ADMIN_EMAIL;
      setLogged(allowed);
      if (!allowed) {
        setIsAdmin(false);
        if (user) await supabase.auth.signOut({ scope: 'local' });
      } else {
        const { data, error } = await supabase.from('admins').select('id').eq('id', user.id).maybeSingle();
        if (error) throw error;
        setIsAdmin(!!data);
        if (!data) {
          await supabase.auth.signOut({ scope: 'local' });
          setLogged(false);
        }
      }
    } catch (error) {
      setLogged(false);
      setIsAdmin(false);
      setMsg(error?.message || 'Could not verify login.');
    } finally {
      setReady(true);
    }
  }
  async function load() {
    const [contentResult, announcementsResult, momentsResult, quotesResult] = await Promise.all([
      supabase.rpc('public_content'),
      supabase.from('announcements').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: false }),
      supabase.from('moments').select('*').order('moment_date', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('quotes').select('*').order('sort_order', { ascending: true })
    ]);
    setC(contentResult.data || {});
    setAnn(announcementsResult.data || []);
    setMoms(momentsResult.data || []);
    setQs(quotesResult.data || []);
    const firstError = contentResult.error || announcementsResult.error || momentsResult.error || quotesResult.error;
    if (firstError) setMsg(firstError.message || 'Some dashboard data could not be loaded.');
  }
  async function loadProfile() {
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) { setMsg('Could not identify the signed-in administrator.'); return; }
    const { data, error } = await supabase.from('admin_profiles')
      .select('display_name,role,bio,photo_path').eq('id', user.id).maybeSingle();
    if (error) { setMsg('Could not load your profile: ' + error.message); return; }
    setProfile({
      name: data?.display_name || 'Musa Kazim Qureshi',
      role: data?.role || 'Founder & Organizer · Battagram Junior League',
      bio: data?.bio || '',
      photo_path: data?.photo_path || '/demo-admin-avatar.svg'
    });
  }
  async function saveProfile(e) {
    e.preventDefault(); setProfileSaving(true); setMsg('Saving your profile...');
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error('Your admin session has expired. Please sign in again.');
      let photoPath = profile.photo_path;
      if (profileFile) {
        if (!okImg(profileFile)) throw new Error('Choose a JPG, PNG or WEBP image up to 15 MB.');
        const path = `profiles/admin-${Date.now()}.jpg`;
        const blob = await shrink(profileFile, 1100);
        const { error: uploadError } = await supabase.storage.from('announcements').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
        if (uploadError) throw uploadError;
        photoPath = path;
      }
      const { error } = await supabase.from('admin_profiles').upsert({
        id: user.id,
        display_name: profile.name.trim(),
        role: profile.role.trim(),
        bio: profile.bio.trim(),
        photo_path: photoPath || '',
        updated_at: new Date().toISOString()
      }, { onConflict: 'id' });
      if (error) throw error;
      if (profile.photo_path && photoPath !== profile.photo_path && profile.photo_path.startsWith('profiles/')) {
        await supabase.storage.from('announcements').remove([profile.photo_path]);
      }
      setProfile(v => ({ ...v, photo_path: photoPath })); setProfileFile(null);
      setMsg('Your admin profile has been saved successfully.');
    } catch (error) { setMsg(error?.message || 'Could not save your profile.'); }
    finally { setProfileSaving(false); }
  }
  async function loadTeams() {
    const { data } = await supabase.from('teams').select('*, players:players!players_team_id_fkey(*), payments(*)').order('created_at', { ascending: false });
    setTeams(data || []);
  }
  async function loadObjections() {
    const { data, error } = await supabase.from('player_objections').select('*, players(name, age), teams(name)').order('created_at', { ascending: false });
    if (error) { setMsg(error.message); return; }
    setObjections(data || []);
  }
  async function raiseObjection(e, player, team) {
    e.preventDefault();
    const { error } = await supabase.from('player_objections').insert({
      player_id: player.id, team_id: team.id, reason: objectionDraft.reason,
      raised_by: objectionDraft.raised_by.trim(), details: objectionDraft.details.trim()
    });
    if (error) return setMsg(error.message);
    setMsg('Player objection recorded successfully.');
    setObjectionPlayer(null);
    setObjectionDraft({ reason: '', raised_by: '', details: '' });
    loadObjections();
  }
  async function setObjectionStatus(item, status) {
    const { error } = await supabase.from('player_objections').update({
      status, resolved_at: status === 'open' ? null : new Date().toISOString()
    }).eq('id', item.id);
    setMsg(error ? error.message : 'Objection status updated.');
    loadObjections();
  }
  async function saveObjectionNote(item) {
    const note = prompt('Private admin note', item.admin_note || '');
    if (note === null) return;
    const { error } = await supabase.from('player_objections').update({ admin_note: note.trim() || null }).eq('id', item.id);
    setMsg(error ? error.message : 'Admin note saved.');
    loadObjections();
  }
  async function deleteObjection(item) {
    if (!confirm('Permanently delete this objection?')) return;
    const { error } = await supabase.from('player_objections').delete().eq('id', item.id);
    setMsg(error ? error.message : 'Objection deleted.');
    loadObjections();
  }
  const pub = p => supabase.storage.from('player-photos').getPublicUrl(p).data.publicUrl;
  const captainOf = team => (team?.players || []).find(p => p.id === team.captain_id) || (team?.players || []).find(p => Number(p.seq) === 0) || (team?.players || [])[0] || null;
  const fixtureA = teams.find(t => t.id === fixture.teamA) || null;
  const fixtureB = teams.find(t => t.id === fixture.teamB) || null;
  const fixtureCaptainA = captainOf(fixtureA);
  const fixtureCaptainB = captainOf(fixtureB);
  const fixturePhotoUrl = p => p ? pub(p) : '';
  const fixtureDateLabel = fixture.date ? new Date(fixture.date + 'T00:00:00').toLocaleDateString('en-PK', { day: '2-digit', month: 'long', year: 'numeric' }) : 'Date to be announced';
  const fixtureTimeLabel = fixture.time ? new Date('2000-01-01T' + fixture.time).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' }) : 'Time to be announced';
  const fixtureRegA = fixtureA?.reg_id || 'Registration ID unavailable';
  const fixtureRegB = fixtureB?.reg_id || 'Registration ID unavailable';
  function advanceFixtureSerial() { const next = fixtureNo + 1; window.localStorage.setItem('bjl_match_fixture_next_no', String(next)); setFixtureNo(next); }
  const escapeFixtureText = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  async function fixturePhotoData(team) {
    const captain = captainOf(team);
    const path = captain?.photo_path || captain?.photo || captain?.image_path;
    if (!path) return '';
    try {
      const response = await fetch(pub(path), { mode: 'cors' });
      if (!response.ok) return '';
      const blob = await response.blob();
      return await new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => resolve('');
        reader.readAsDataURL(blob);
      });
    } catch { return ''; }
  }
  function fixtureMarkup(photoA, photoB) {
    const captainA = fixtureCaptainA, captainB = fixtureCaptainB;
    const teamPhoto = (photo, captain, team) => photo ? '<img class="captain-photo" src="' + photo + '" alt="Captain" />' : '<div class="captain-photo captain-placeholder">' + escapeFixtureText((captain?.name || team?.name || 'B').slice(0,1).toUpperCase()) + '</div>';
    const teamCard = (photo,captain,team,label,regId) => '<section class="fixture-team">' + teamPhoto(photo,captain,team) + '<div class="fixture-team-label">' + label + '</div><h2>' + escapeFixtureText(team?.name || label) + '</h2><div class="fixture-reg-id">REG. ID: ' + escapeFixtureText(regId) + '</div><div class="fixture-captain-label">TEAM CAPTAIN</div><div class="fixture-captain-name">' + escapeFixtureText(captain?.name || 'Captain details unavailable') + '</div></section>';
    return '<main class="fixture-sheet"><header class="fixture-header"><div class="fixture-brand-mark">BJL</div><div class="fixture-brand-copy"><div class="fixture-kicker">BATTAGRAM JUNIOR LEAGUE</div><h1>SEASON 1</h1><p>OFFICIAL MATCH FIXTURE</p></div><div class="fixture-number"><small>MATCH NO.</small><b>' + String(fixtureNo).padStart(2,'0') + '</b><span>' + escapeFixtureText(fixture.stage) + '</span></div></header><div class="fixture-match">' + teamCard(photoA,captainA,fixtureA,'TEAM A',fixtureRegA) + '<div class="fixture-vs">VS</div>' + teamCard(photoB,captainB,fixtureB,'TEAM B',fixtureRegB) + '</div><footer class="fixture-details"><div><small>DATE</small><b>' + escapeFixtureText(fixtureDateLabel) + '</b></div><div><small>TIME</small><b>' + escapeFixtureText(fixtureTimeLabel) + '</b></div><div><small>VENUE</small><b>' + escapeFixtureText(fixture.venue || 'Dab Ground, Battagram') + '</b></div></footer><section class="fixture-instructions"><b>MATCH DAY INSTRUCTIONS</b><p>' + escapeFixtureText(fixture.instructions) + '</p></section><div class="fixture-footer-line">ONE LEAGUE · ONE PASSION · ONE BATTAGRAM</div></main>';
  }
  function fixtureDocumentStyles() {
    return '<style>*{box-sizing:border-box}body{margin:0;padding:28px;background:#eef1f5;font-family:Arial,Helvetica,sans-serif;color:#111827}.fixture-sheet{width:100%;max-width:1100px;min-height:620px;margin:0 auto;padding:34px 42px;background:#fff;border:2px solid #202938;position:relative;overflow:hidden}.fixture-sheet:before{content:"";position:absolute;top:0;left:0;width:100%;height:13px;background:linear-gradient(90deg,#b51224 0 36%,#171b24 36% 100%)}.fixture-header{display:flex;align-items:center;gap:18px;border-bottom:1px solid #e2e5eb;padding-bottom:18px}.fixture-brand-copy{flex:1}.fixture-number{min-width:110px;padding:10px 14px;text-align:center;background:#171b24;color:#fff;border-bottom:5px solid #b51224}.fixture-number small,.fixture-number b,.fixture-number span{display:block}.fixture-number small{font-size:9px;letter-spacing:2px;color:#f2b7bf}.fixture-number b{font-size:32px;line-height:1.1}.fixture-number span{font-size:10px;font-weight:800;margin-top:4px}.fixture-brand-mark{width:76px;height:76px;display:grid;place-items:center;background:#b51224;color:#fff;font-size:28px;font-weight:900;border:5px solid #171b24;transform:skew(-5deg)}.fixture-kicker{font-size:15px;font-weight:900;letter-spacing:3px;color:#b51224}.fixture-header h1{font-size:34px;margin:4px 0;color:#111827;letter-spacing:2px}.fixture-header p{margin:0;font-size:12px;font-weight:800;letter-spacing:4px;color:#667085}.fixture-match{display:grid;grid-template-columns:1fr 120px 1fr;align-items:center;gap:22px;padding:36px 0 30px}.fixture-team{text-align:center;min-width:0}.captain-photo{width:150px;height:150px;object-fit:cover;border-radius:50%;border:7px solid #f1d7da;box-shadow:0 0 0 3px #b51224;display:block;margin:0 auto 15px}.captain-placeholder{display:grid;place-items:center;background:#202938;color:white;font-size:58px;font-weight:900}.fixture-team-label{font-size:12px;letter-spacing:3px;font-weight:900;color:#b51224}.fixture-reg-id{display:inline-block;margin:0 auto 10px;padding:5px 10px;border:1px solid #b51224;border-radius:4px;background:#fff5f6;color:#9e1021;font-size:10px;font-weight:900;letter-spacing:1px}.fixture-team h2{font-size:28px;margin:8px 0 13px;line-height:1.12;overflow-wrap:anywhere}.fixture-captain-label{font-size:10px;font-weight:900;letter-spacing:2px;color:#778196}.fixture-captain-name{font-size:17px;font-weight:800;margin-top:4px}.fixture-vs{width:100px;height:100px;border-radius:50%;display:grid;place-items:center;background:#171b24;color:#fff;border:7px solid #b51224;font-size:28px;font-weight:1000;font-style:italic;margin:auto;box-shadow:0 8px 22px #11182724}.fixture-details{display:grid;grid-template-columns:1fr 1fr 1.5fr;gap:14px;border-top:2px solid #171b24;border-bottom:1px solid #e2e5eb;padding:20px 0}.fixture-details div{padding:0 12px;border-right:1px solid #e2e5eb}.fixture-details div:last-child{border:0}.fixture-details small{display:block;color:#b51224;font-size:10px;font-weight:900;letter-spacing:2px;margin-bottom:7px}.fixture-details b{display:block;font-size:16px;overflow-wrap:anywhere}.fixture-instructions{margin-top:14px;padding:10px 14px;background:#f4f6f9;border-left:5px solid #b51224}.fixture-instructions b{font-size:10px;letter-spacing:1.5px;color:#a50f20}.fixture-instructions p{margin:5px 0 0;font-size:11px;line-height:1.45;color:#3e4a5c}.fixture-footer-line{text-align:center;padding-top:12px;font-size:10px;font-weight:900;letter-spacing:3px;color:#687386}@page{size:A4 landscape;margin:10mm}@media print{body{padding:0;background:#fff}.fixture-sheet{max-width:none;width:100%;min-height:0;height:175mm;border:1px solid #202938;break-inside:avoid}.fixture-match{padding:24px 0}.captain-photo{width:125px;height:125px}.fixture-team h2{font-size:24px}}</style>';
  }
  async function printFixturePdf() {
    if (!fixtureA || !fixtureB || fixtureA.id === fixtureB.id) return setMsg('Please select two different registered teams.');
    if (!fixture.date || !fixture.time || !fixture.venue.trim()) return setMsg('Please enter the match date, time and venue before printing.');
    const win = window.open('', '_blank');
    if (!win) return setMsg('Please allow pop-ups to print the match fixture.');
    setMsg('Preparing your match fixture...');
    const [photoA, photoB] = await Promise.all([fixturePhotoData(fixtureA), fixturePhotoData(fixtureB)]);
    win.document.open();
    win.document.write('<!doctype html><html><head><meta charset="utf-8"><title>BJL Match Fixture</title>' + fixtureDocumentStyles() + '</head><body>' + fixtureMarkup(photoA, photoB) + '</body></html>');
    win.document.close();
    setMsg('Match card is ready. Choose Save as PDF in the print window.');
    advanceFixtureSerial();
    setTimeout(() => { try { win.focus(); win.print(); } catch {} }, 650);
  }
  async function downloadFixtureJpg() {
    if (!fixtureA || !fixtureB || fixtureA.id === fixtureB.id) return setMsg('Please select two different registered teams.');
    if (!fixture.date || !fixture.time || !fixture.venue.trim()) return setMsg('Please enter the match date, time and venue before downloading.');
    setMsg('Creating JPG match card...');
    try {
      const [photoA, photoB] = await Promise.all([fixturePhotoData(fixtureA), fixturePhotoData(fixtureB)]);
      const photoSvg = (data, x) => data ? '<image href="' + data + '" x="' + x + '" y="265" width="220" height="220" preserveAspectRatio="xMidYMid slice" clip-path="url(#clip' + x + ')" />' : '<circle cx="' + (x + 110) + '" cy="375" r="110" fill="#202938"/><text x="' + (x + 110) + '" y="398" text-anchor="middle" font-size="82" font-weight="900" fill="#fff">' + escapeFixtureText((x === 150 ? fixtureCaptainA?.name : fixtureCaptainB?.name)?.slice(0,1) || 'B') + '</text>';
      const teamSvg = (team, captain, x, label, photo, regId) => '<g><circle cx="' + (x + 110) + '" cy="375" r="116" fill="#f5dfe2" stroke="#b51224" stroke-width="8"/>' + photoSvg(photo,x) + '<text x="' + (x+110) + '" y="535" text-anchor="middle" font-size="20" font-weight="900" letter-spacing="4" fill="#b51224">' + label + '</text><text x="' + (x+110) + '" y="585" text-anchor="middle" font-size="30" font-weight="900" fill="#171b24">' + escapeFixtureText(team.name) + '</text><rect x="' + (x+5) + '" y="603" width="210" height="32" rx="5" fill="#fff0f2" stroke="#b51224"/><text x="' + (x+110) + '" y="625" text-anchor="middle" font-size="15" font-weight="900" fill="#a50f20">REG ID: ' + escapeFixtureText(regId) + '</text><text x="' + (x+110) + '" y="665" text-anchor="middle" font-size="15" font-weight="700" fill="#778196">CAPTAIN</text><text x="' + (x+110) + '" y="695" text-anchor="middle" font-size="20" font-weight="800" fill="#171b24">' + escapeFixtureText(captain?.name || 'Captain details unavailable') + '</text></g>';
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="900" viewBox="0 0 1600 900"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#111722"/><stop offset="1" stop-color="#283448"/></linearGradient><clipPath id="clip150"><circle cx="260" cy="375" r="110"/></clipPath><clipPath id="clip1230"><circle cx="1340" cy="375" r="110"/></clipPath></defs><rect width="1600" height="900" fill="#f7f8fa"/><rect width="1600" height="18" fill="#b51224"/><rect y="18" width="1600" height="160" fill="url(#bg)"/><text x="95" y="105" font-size="62" font-weight="900" fill="#fff">BJL</text><text x="255" y="75" font-size="24" font-weight="900" letter-spacing="5" fill="#fff">BATTAGRAM JUNIOR LEAGUE</text><text x="255" y="125" font-size="40" font-weight="900" letter-spacing="4" fill="#e8edf5">SEASON 1 · OFFICIAL MATCH FIXTURE</text><rect x="1260" y="55" width="250" height="100" rx="8" fill="#b51224"/><text x="1385" y="84" text-anchor="middle" font-size="16" font-weight="900" fill="#fff">MATCH NO.</text><text x="1385" y="125" text-anchor="middle" font-size="38" font-weight="900" fill="#fff">' + String(fixtureNo).padStart(2,'0') + '</text><text x="1385" y="148" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">' + escapeFixtureText(fixture.stage) + '</text>' + teamSvg(fixtureA,fixtureCaptainA,150,'TEAM A',photoA,fixtureRegA) + teamSvg(fixtureB,fixtureCaptainB,1230,'TEAM B',photoB,fixtureRegB) + '<circle cx="800" cy="375" r="83" fill="#171b24" stroke="#b51224" stroke-width="12"/><text x="800" y="393" text-anchor="middle" font-size="52" font-weight="1000" font-style="italic" fill="#fff">VS</text><rect x="80" y="725" width="1440" height="2" fill="#171b24"/><g font-family="Arial,sans-serif" text-anchor="middle"><text x="300" y="785" font-size="20" font-weight="900" fill="#b51224">DATE</text><text x="300" y="830" font-size="27" font-weight="800" fill="#171b24">' + escapeFixtureText(fixtureDateLabel) + '</text><text x="800" y="785" font-size="20" font-weight="900" fill="#b51224">TIME</text><text x="800" y="830" font-size="27" font-weight="800" fill="#171b24">' + escapeFixtureText(fixtureTimeLabel) + '</text><text x="1300" y="785" font-size="20" font-weight="900" fill="#b51224">VENUE</text><text x="1300" y="830" font-size="25" font-weight="800" fill="#171b24">' + escapeFixtureText(fixture.venue) + '</text></g><rect x="80" y="850" width="1440" height="2" fill="#d7dde6"/><text x="95" y="880" font-size="16" font-weight="900" fill="#b51224">MATCH DAY INSTRUCTIONS:</text><text x="430" y="880" font-size="15" font-weight="600" fill="#283448">' + escapeFixtureText(fixture.instructions) + '</text></svg>';
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas'); canvas.width = 1600; canvas.height = 900;
        const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0);
        canvas.toBlob(file => {
          if (!file) { setMsg('Could not create JPG. Please use Print / Save as PDF.'); URL.revokeObjectURL(url); return; }
          const link = document.createElement('a'); const out = URL.createObjectURL(file);
          link.href = out; link.download = 'BJL-Match-Fixture-' + (fixtureA.name || 'TeamA').replace(/[^a-z0-9]+/gi,'-') + '-vs-' + (fixtureB.name || 'TeamB').replace(/[^a-z0-9]+/gi,'-') + '.jpg';
          link.click(); URL.revokeObjectURL(out); URL.revokeObjectURL(url); setMsg('JPG match card downloaded.'); advanceFixtureSerial();
        }, 'image/jpeg', 0.94);
      };
      img.onerror = () => { URL.revokeObjectURL(url); setMsg('Could not render the JPG. Please use Print / Save as PDF.'); };
      img.src = url;
    } catch (error) { setMsg(error?.message || 'Could not create the match card.'); }
  }
  function openTeamConfirmation(tm, captain, language) {
    if (tm.payment !== 'verified') return setMsg('Verify the team payment before sending a confirmation.');
    const rawPhone = String(captain?.mobile || '').replace(/[\\s()-]/g, '');
    const phone = rawPhone.startsWith('+') ? rawPhone.slice(1) : rawPhone.startsWith('03') ? '92' + rawPhone.slice(1) : rawPhone;
    if (!/^923\\d{9}$/.test(phone)) return setMsg('Captain 1 mobile number is missing or invalid. Update the captain number first.');
    const teamName = tm.name || 'your team';
    const regId = tm.reg_id || 'BJL-01';
    const message = language === 'ur'
      ? `🏏 مبارک ہو! آپ کی ٹیم BJL Season 1 کے لیے کنفرم ہو گئی ہے۔\\n\\nمحترم کپتان!\\n\\nآپ کی ٹیم کی آن لائن رجسٹریشن کامیابی سے مکمل ہو چکی ہے اور آپ کی جمع کروائی گئی فیس بھی تصدیق شدہ ہے۔\\n\\nاب آپ کی ٹیم Battagram Junior League (BJL) Season 1 – Tape Ball Cricket میں شرکت کے لیے مکمل طور پر اہل اور کنفرم ہے۔ 🎉\\n\\nBJL کا حصہ بننے اور ہم پر اعتماد کرنے کا بہت شکریہ۔ آپ اور آپ کی پوری ٹیم کے لیے نیک خواہشات۔\\n\\nFrom: Falak\\nAdmin | Organizer\\n[BJL-01]`
      : `🏏 Congratulations! Your team is officially confirmed for BJL Season 1.\\n\\nDear Captain,\\n\\nYour team's online registration has been successfully completed, and your submitted entry fee has been verified.\\n\\nYour team, ${teamName} (${regId}), is now fully eligible and confirmed to participate in Battagram Junior League (BJL) Season 1 – Tape Ball Cricket. 🎉\\n\\nThank you for being part of BJL and for placing your trust in us. Best wishes to you and your entire team.\\n\\nFrom: Falak\\nAdmin | Organizer\\n[BJL-01]`;
    window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(message), '_blank', 'noopener,noreferrer');
  }
  async function shot(pay) {
    const { data, error } = await supabase.storage.from('payments').createSignedUrl(pay.screenshot_path, 600);
    if (error) return setMsg(error.message); window.open(data.signedUrl, '_blank');
  }
  async function setPay(tm, status) {
    let reason = null;
    if (status === 'rejected') { reason = prompt('Enter the rejection reason'); if (!reason) return; }
    const last = (tm.payments || []).slice().sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
    const val = status === 'verified' ? 'verified' : status === 'rejected' ? 'rejected' : (last ? 'submitted' : 'pending');
    const { error } = await supabase.from('teams').update({ payment: val, payment_rejection_reason: reason }).eq('id', tm.id);
    if (!error && last) await supabase.from('payments').update({ status: val === 'verified' ? 'verified' : val === 'rejected' ? 'rejected' : 'submitted', rejection_reason: reason }).eq('id', last.id);
    setMsg(error ? error.message : 'Done ✔'); loadTeams();
  }
  async function delTeam(tm) {
    if (!confirm('Permanently delete this entire team?')) return;
    const { error } = await supabase.from('teams').delete().eq('id', tm.id); setMsg(error ? error.message : 'Team deleted'); loadTeams();
  }
  useEffect(() => { check(); }, []);
  useEffect(() => {
    if (!isAdmin) return;
    load(); loadTeams(); loadObjections(); loadProfile();
    let checking = false;
    const verifyActiveSession = async () => {
      if (checking) return;
      checking = true;
      try {
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user || user.email?.toLowerCase() !== ADMIN_EMAIL) {
          await supabase.auth.signOut({ scope: 'local' });
          setLogged(false); setIsAdmin(false);
          setMsg('Your admin session has expired. Please sign in again.');
          return;
        }
        const { data, error } = await supabase.from('admins').select('id').eq('id', user.id).maybeSingle();
        if (error) { setMsg('Could not verify the admin session. Check your connection and try again.'); return; }
        if (!data) {
          await supabase.auth.signOut({ scope: 'local' });
          setLogged(false); setIsAdmin(false);
          setMsg('This admin session has ended because a new login was detected. Please sign in again.');
        }
      } catch (error) {
        setMsg('Could not verify the admin session. Check your connection and try again.');
      } finally { checking = false; }
    };
    const id = window.setInterval(verifyActiveSession, 15000);
    return () => window.clearInterval(id);
  }, [isAdmin]);
  async function login(e) {
    e.preventDefault();
    setMsg('');
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    if (error) return setMsg(error.message);
    if (data.user?.email?.toLowerCase() !== ADMIN_EMAIL) {
      await supabase.auth.signOut({ scope: 'local' });
      return setMsg('Access denied. Only the authorized administrator account can sign in.');
    }
    const { error: revokeError } = await supabase.auth.signOut({ scope: 'others' });
    if (revokeError) {
      await supabase.auth.signOut({ scope: 'local' });
      return setMsg('Could not safely replace the previous admin session. Please try again.');
    }
    setPw('');
    await check();
  }
  async function logout() {
    await supabase.auth.signOut({ scope: 'global' });
    setLogged(false); setIsAdmin(false);
  }
  const set = (k, v) => setC(x => ({ ...x, [k]: v }));
  async function save(keys) {
    setMsg('');
    const { error } = await supabase.from('settings').upsert(keys.map(k => ({ key: k, value: c[k] || '' })));
    setMsg(error ? error.message : 'محفوظ Done ✔');
  }
  async function uploadKey(key, file) {
    setMsg(''); if (!okImg(file)) return setMsg('Image must be JPG, PNG, or WEBP.');
    const path = `site/${key}-${Date.now()}.jpg`; const blob = await shrink(file, 1100);
    const { error } = await supabase.storage.from('announcements').upload(path, blob, { contentType: 'image/jpeg' }); if (error) return setMsg(error.message);
    const { error: e2 } = await supabase.from('settings').upsert({ key: key + '_path', value: path });
    setMsg(e2 ? e2.message : 'Image uploaded ✔'); load();
  }
  async function clearKey(key) { await supabase.from('settings').upsert({ key: key + '_path', value: '' }); setMsg('Removed'); load(); }
  async function move(i, d) {
    const arr = ann.slice(); const j = i + d; if (j < 0 || j >= arr.length) return;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    await Promise.all(arr.map((x, k) => supabase.from('announcements').update({ sort_order: k }).eq('id', x.id))); load();
  }
  async function editAnn(x) {
    const t = prompt('Title', x.title); if (t === null) return; const d = prompt('Description', x.description || ''); if (d === null) return;
    await supabase.from('announcements').update({ title: t, description: d }).eq('id', x.id); load();
  }
  async function addMoments(e) {
    e.preventDefault(); setMsg('');
    if (!mf.files.length || !mf.date) return setMsg('Date and images are required.');
    setMsg('Uploading, please wait...');
    for (const [i, file] of Array.from(mf.files).entries()) {
      if (!okImg(file)) return setMsg('ہر Image must be JPG, PNG, or WEBP.');
      const path = `moments/${Date.now()}-${i}.jpg`; const blob = await shrink(file, 1400);
      const { error } = await supabase.storage.from('announcements').upload(path, blob, { contentType: 'image/jpeg' }); if (error) return setMsg(error.message);
      const { error: e2 } = await supabase.from('moments').insert({ image_path: path, caption: mf.caption, moment_date: mf.date }); if (e2) return setMsg(e2.message);
    }
    setMf({ caption: '', date: '', files: [] }); e.target.reset(); setMsg('Photos published ✔'); load();
  }
  async function addQuote(e) {
    e.preventDefault(); if (!qf.body.trim() || !qf.ref.trim()) return setMsg('Quote text and reference are required.');
    const { error } = await supabase.from('quotes').insert({ body: qf.body.trim(), book: qf.book, ref: qf.ref.trim(), sort_order: qs.length + 1 });
    setMsg(error ? error.message : 'قول شامل Done ✔'); setQf({ ...qf, body: '', ref: '' }); load();
  }
  async function editQuote(x) {
    const b = prompt('Quote Text', x.body); if (b === null) return; const k = prompt('Book', x.book); if (k === null) return; const r = prompt('حوالہ', x.ref); if (r === null) return;
    await supabase.from('quotes').update({ body: b, book: k, ref: r }).eq('id', x.id); load();
  }
  async function togQuote(x) { await supabase.from('quotes').update({ published: !x.published }).eq('id', x.id); load(); }
  async function delQuote(x) { if (!confirm('Delete this quote?')) return; await supabase.from('quotes').delete().eq('id', x.id); load(); }
  async function moveQuote(i, d) {
    const arr = qs.slice(); const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]];
    await Promise.all(arr.map((x, k) => supabase.from('quotes').update({ sort_order: k + 1 }).eq('id', x.id))); load();
  }
  async function delMoment(m) { if (!confirm('Delete this image?')) return; await supabase.storage.from('announcements').remove([m.image_path]); await supabase.from('moments').delete().eq('id', m.id); load(); }
  async function togMoment(m) { await supabase.from('moments').update({ published: !m.published }).eq('id', m.id); load(); }
  async function capMoment(m) { const v = prompt('Caption', m.caption || ''); if (v === null) return; await supabase.from('moments').update({ caption: v }).eq('id', m.id); load(); }
  async function addAnn(e) {
    e.preventDefault(); setMsg('');
    if (!f.title.trim() || !f.date || !okImg(f.file)) return setMsg('Title, date, and image (JPG/PNG, up to 15 MB) are required.');
    const path = `ann/${Date.now()}.jpg`; const blob = await shrink(f.file, 1400);
    const { error } = await supabase.storage.from('announcements').upload(path, blob, { contentType: 'image/jpeg' }); if (error) return setMsg(error.message);
    const { error: e2 } = await supabase.from('announcements').insert({ title: f.title.trim(), description: f.description, image_path: path, announce_date: f.date, announce_time: f.time || null, published: true, sort_order: Math.min(0, ...ann.map(x => x.sort_order || 0)) - 1 });
    if (e2) return setMsg(e2.message);
    setF({ title: '', description: '', date: '', time: '', file: null }); e.target.reset(); setMsg('اعلان شائع Done ✔'); load();
  }
  async function toggle(a) { await supabase.from('announcements').update({ published: !a.published }).eq('id', a.id); load(); }
  async function del(a) {
    if (!confirm('Permanently delete this announcement?')) return;
    await supabase.storage.from('announcements').remove([a.image_path]); await supabase.from('announcements').delete().eq('id', a.id); load();
  }
  if (!ready) return <div className="admin-loading"><span className="admin-spinner" /> Loading admin workspace...</div>;
  if (!logged) return (<div className="admin-login-wrap"><form onSubmit={login} className="card admin-login"><h2>Administrator Login</h2>
    <input placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} dir="ltr" autoComplete="username" />
    <input placeholder="Password" type="password" value={pw} onChange={e => setPw(e.target.value)} dir="ltr" autoComplete="current-password" />
    {msg && <div className="err">{msg}</div>}<button className="btn">Login</button></form></div>);
  if (!isAdmin) return (<div className="admin-login-wrap"><div className="card admin-login"><div className="err">This account does not have administrator access.</div><button className="btn" onClick={logout}>Logout</button></div></div>);
  const totalPlayers = teams.reduce((sum, team) => sum + (team.players || []).length, 0);
  const verifiedCount = teams.filter(team => team.payment === 'verified').length;
  const pendingCount = teams.filter(team => team.payment !== 'verified' && team.payment !== 'rejected').length;
  const rejectedCount = teams.filter(team => team.payment === 'rejected').length;
  const openObjections = objections.filter(item => item.status === 'open').length;
  const paymentTotal = verifiedCount + pendingCount + rejectedCount;
  const verifiedPct = paymentTotal ? Math.round(verifiedCount / paymentTotal * 100) : 0;
  const pendingPct = paymentTotal ? Math.round(pendingCount / paymentTotal * 100) : 0;
  const monthlyRegistrations = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(); date.setDate(1); date.setMonth(date.getMonth() - (5 - index));
    const count = teams.filter(team => { const created = new Date(team.created_at); return !Number.isNaN(created.getTime()) && created.getMonth() === date.getMonth() && created.getFullYear() === date.getFullYear(); }).length;
    return { label: date.toLocaleDateString('en', { month: 'short' }), count };
  });
  const maxMonthlyRegistrations = Math.max(1, ...monthlyRegistrations.map(item => item.count));
  const recentTeams = teams.slice(0, 5);
  const inp = (k, label, type = 'text') => (<><label>{label}</label><input type={type} list={['winner_team', 'loser_team', 'next_a', 'next_b'].includes(k) ? 'tn' : undefined} value={c[k] || ''} onChange={e => set(k, e.target.value)} /></>);
  const tsel = (k, label) => (<><label>{label}</label><select value={c[k] || ''} onChange={e => set(k, e.target.value)}><option value="">— Select a team —</option>{c[k] && !teams.some(x => x.name === c[k]) && <option value={c[k]}>{c[k]}</option>}{teams.map(x => <option key={x.id} value={x.name}>{x.name}</option>)}</select></>);
  const show = (k, l) => (<label><input type="checkbox" checked={c[k] !== '0'} onChange={e => set(k, e.target.checked ? '1' : '0')} style={{ width: 'auto' }} /> {l}</label>);
  const pa = p => p?.startsWith('/') ? p : supabase.storage.from('announcements').getPublicUrl(p).data.publicUrl;
  return (<div className="admin-shell">
    <aside className="admin-brand"><div className="admin-brand-mark">BJL</div><div><strong>BJL CONTROL</strong><small>SEASON 1 · ADMIN</small></div>
      <nav className="tabs admin-tabs admin-sidebar-nav" aria-label="Admin sections">
        {[['overview', 'Overview'], ['teams', 'Teams'], ['playerEdit', 'Player Changes'], ['match', 'Match'], ['cards', 'Social Cards'], ['objections', 'Objections' + (openObjections > 0 ? ' • ' + openObjections : '')], ['ann', 'Announcements'], ['people', 'People'], ['moms', 'Moments'], ['quotes', 'Quotes'], ['set', 'Settings'], ['profile', 'My Profile']].map(([k, l]) => <button key={k} className={'btn alt' + (tab === k ? ' on' : '')} onClick={() => { setTab(k); setMsg(''); }}>{l}</button>)}
      </nav>
    </aside>
    <header className="admin-topbar"><div><span className="admin-eyebrow">MANAGEMENT CONSOLE</span><h1>BJL Admin Dashboard</h1><p>Manage your tournament, teams, matches and player reviews in one place.</p></div><div className="admin-top-actions"><button className="admin-profile-chip" onClick={() => { setTab('profile'); setMsg(''); }} aria-label="Open your admin profile"><span className="admin-profile-chip-photo">{profile.photo_path ? <img src={pa(profile.photo_path)} alt="" /> : 'MK'}</span><span><b>{profile.name || 'Musa Kazim'}</b><small>Administrator</small></span></button><span className="admin-live"><i /> SYSTEM ONLINE</span><button className="btn admin-logout" onClick={logout}>Logout ↗</button></div></header>
    <datalist id="tn">{teams.map(x => <option key={x.id} value={x.name} />)}</datalist>

    {msg && <div className="good admin-message">{msg}</div>}
    <section className="admin-stats" aria-label="Live tournament statistics">
      <article className="admin-stat"><span className="admin-stat-icon blue">♧</span><div><small>Total Teams</small><strong>{teams.length}</strong><em>Registered teams</em></div></article>
      <article className="admin-stat"><span className="admin-stat-icon green">♙</span><div><small>Total Players</small><strong>{totalPlayers}</strong><em>Player records</em></div></article>
      <article className="admin-stat"><span className="admin-stat-icon violet">✓</span><div><small>Verified Payments</small><strong>{verifiedCount}</strong><em>Confirmed payments</em></div></article>
      <article className="admin-stat"><span className="admin-stat-icon amber">◷</span><div><small>Pending Payments</small><strong>{pendingCount}</strong><em>Awaiting review</em></div></article>
      <article className="admin-stat"><span className="admin-stat-icon blue">▣</span><div><small>Announcements</small><strong>{ann.length}</strong><em>Published and draft items</em></div></article>
      <article className="admin-stat"><span className="admin-stat-icon green">!</span><div><small>Open Objections</small><strong>{openObjections}</strong><em>Need administrator review</em></div></article>
    </section>
    <div className="admin-content-label"><span>WORKSPACE</span><strong>{({overview:'Tournament Overview',teams:'Team Management',playerEdit:'Player Replacement & Editing',match:'Match Center',objections:'Player Objections',ann:'Announcements',people:'Team Photos',moms:'BJL Moments',quotes:'Quotes & Content',set:'Website Settings',profile:'My Admin Profile',cards:'Match & Result Cards'})[tab]}</strong></div>
    <main className="admin-workspace">
    {tab === 'profile' && (<section className="admin-profile-page">
      <div className="admin-overview-heading"><div><span className="admin-eyebrow">PERSONAL ADMIN ACCOUNT</span><h2>Your profile</h2><p>Manage the name, portrait and introduction shown in your BJL admin workspace.</p></div><span className="admin-updated">● Private admin profile</span></div>
      <div className="admin-profile-layout">
        <article className="admin-panel admin-profile-preview"><span className="admin-profile-preview-label">PROFILE PREVIEW</span>
          <div className="admin-profile-large-photo">{profile.photo_path ? <img src={pa(profile.photo_path)} alt="Your profile" /> : <span>MK</span>}</div>
          <h2>{profile.name || 'Your name'}</h2><p className="admin-profile-role">{profile.role || 'Your role'}</p>
          <p className="admin-profile-bio">{profile.bio || 'Add a short introduction about yourself and your role in Battagram Junior League.'}</p>
          <div className="admin-profile-preview-foot"><span> BJL SEASON 1</span><span>ADMINISTRATOR</span></div>
        </article>
        <form className="admin-panel admin-profile-form" onSubmit={saveProfile}>
          <div className="admin-panel-head"><div><h3>Personal information</h3><p>Only the authorized administrator can edit this profile.</p></div><span className="admin-panel-icon">✎</span></div>
          <label htmlFor="admin-profile-photo">Profile photo <span className="admin-demo-photo-note">Demo photo is active · You can replace it anytime</span></label>
          <div className="admin-photo-upload-row"><div className="admin-profile-upload-thumb">{profileFile ? <img src={URL.createObjectURL(profileFile)} alt="Selected profile" /> : profile.photo_path ? <img src={pa(profile.photo_path)} alt="Current profile" /> : <span>MK</span>}</div><div className="admin-photo-upload-copy"><b>Upload your portrait</b><small>JPG, PNG or WEBP · Maximum 15 MB</small><input id="admin-profile-photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setProfileFile(e.target.files?.[0] || null)} /></div></div>
          <label htmlFor="admin-profile-name">Full name</label><input id="admin-profile-name" required maxLength={80} value={profile.name} onChange={e => setProfile(v => ({ ...v, name: e.target.value }))} placeholder="Musa Kazim Qureshi" />
          <label htmlFor="admin-profile-role">Position / designation</label><input id="admin-profile-role" required maxLength={100} value={profile.role} onChange={e => setProfile(v => ({ ...v, role: e.target.value }))} placeholder="Founder & Organizer · Battagram Junior League" />
          <label htmlFor="admin-profile-bio">About you</label><textarea id="admin-profile-bio" rows="4" maxLength={500} value={profile.bio} onChange={e => setProfile(v => ({ ...v, bio: e.target.value }))} placeholder="Write a short professional introduction..." />
          <div className="admin-profile-form-foot"><small>Your profile details are stored in the existing admin settings. No new database table is required.</small><button className="btn" type="submit" disabled={profileSaving}>{profileSaving ? 'Saving...' : 'Save Profile Changes'}</button></div>
        </form>
      </div>
    </section>)}
    {tab === 'overview' && (<section className="admin-overview">
      <div className="admin-overview-heading"><div><span className="admin-eyebrow">LIVE SNAPSHOT</span><h2>Tournament at a glance</h2><p>These figures are calculated from the current BJL records.</p></div><span className="admin-updated">● Connected data</span></div>
      <div className="admin-analytics-grid">
        <article className="admin-panel admin-chart-panel"><div className="admin-panel-head"><div><h3>Payment overview</h3><p>Team payment status breakdown</p></div><span className="admin-panel-icon">◉</span></div>
          <div className="admin-payment-chart"><div className="admin-donut" style={{ background: paymentTotal ? `conic-gradient(#24a66a 0 ${verifiedPct}%, #e8a23b ${verifiedPct}% ${verifiedPct + pendingPct}%, #e05b66 ${verifiedPct + pendingPct}% 100%)` : '#e9eef5' }}><div><strong>{paymentTotal}</strong><small>Teams</small></div></div>
            <div className="admin-legend"><div><i className="verified"/><span>Verified</span><b>{verifiedCount}</b></div><div><i className="pending"/><span>Pending</span><b>{pendingCount}</b></div><div><i className="rejected"/><span>Rejected</span><b>{rejectedCount}</b></div></div></div>
        </article>
        <article className="admin-panel admin-chart-panel"><div className="admin-panel-head"><div><h3>Registration activity</h3><p>New teams over the last six months</p></div><span className="admin-panel-icon">▥</span></div>
          <div className="admin-bars" role="img" aria-label="Monthly team registrations">{monthlyRegistrations.map((item, index) => <div className="admin-bar-column" key={item.label + index}><strong>{item.count}</strong><div className="admin-bar-track"><span style={{ height: `${item.count ? Math.max(8, item.count / maxMonthlyRegistrations * 100) : 3}%` }} /></div><small>{item.label}</small></div>)}</div>
        </article>
      </div>
      <div className="admin-analytics-grid admin-lower-grid">
        <article className="admin-panel"><div className="admin-panel-head"><div><h3>Recently registered teams</h3><p>Latest five records from the database</p></div><button className="btn alt admin-mini-link" onClick={() => setTab('teams')}>View all teams ↗</button></div>
          {recentTeams.length ? <div className="admin-recent-list">{recentTeams.map(team => <div className="admin-recent-row" key={team.id}><span className="admin-team-avatar">{(team.name || 'T').slice(0,1).toUpperCase()}</span><div className="admin-recent-main"><b>{team.name}</b><small>{team.reg_id || 'Registration'} · {team.created_at ? formatDate(team.created_at) : 'Date unavailable'}</small></div><span className={'admin-status-pill ' + (team.payment === 'verified' ? 'is-verified' : team.payment === 'rejected' ? 'is-rejected' : 'is-pending')}>{team.payment === 'verified' ? 'Verified' : team.payment === 'rejected' ? 'Rejected' : 'Pending'}</span></div>)}</div> : <p className="admin-empty-state">No team registrations yet.</p>}
        </article>
        <article className="admin-panel"><div className="admin-panel-head"><div><h3>Admin attention</h3><p>Items that may need your review</p></div><span className="admin-panel-icon">✦</span></div>
          <div className="admin-attention-item"><span className="admin-attention-icon amber">◷</span><div><b>{pendingCount} payment reviews</b><small>Teams awaiting payment verification</small></div><button onClick={() => setTab('teams')}>Open</button></div>
          <div className="admin-attention-item"><span className="admin-attention-icon red">!</span><div><b>{openObjections} open objections</b><small>Player eligibility and review cases</small></div><button onClick={() => setTab('objections')}>Review</button></div>
          <div className="admin-attention-item"><span className="admin-attention-icon blue">▣</span><div><b>{ann.length} announcements</b><small>Manage tournament updates</small></div><button onClick={() => setTab('ann')}>Manage</button></div>
        </article>
      </div>
    </section>)}
    {tab === 'match' && (<>
      <div className="card"><h3>Match Result</h3>
        {tsel('winner_team', 'Winning Team')}{tsel('loser_team', 'Opposition Team')}{inp('winner_result', 'Result / Short Note (Optional)')}{inp('winner_date', 'Match Date', 'date')}{show('winner_show', 'Show on Homepage')}
        <button className="btn" onClick={() => save(['winner_team', 'loser_team', 'winner_result', 'winner_date', 'winner_show'])}>Save Changes</button>
      </div>
      <div className="card"><h3>Upcoming Match</h3>
        {tsel('next_a', 'Team A')}{tsel('next_b', 'Team B')}{inp('next_date', 'Date', 'date')}{inp('next_time', 'Time', 'time')}{inp('next_venue', 'Venue (Default: Dab Ground, Battagram)')}{show('next_show', 'Show on Homepage')}
        <button className="btn" onClick={() => save(['next_a', 'next_b', 'next_date', 'next_time', 'next_venue', 'next_show'])}>Save Changes</button>
      </div>
      <section className="admin-fixture-builder">
        <div className="admin-fixture-heading"><span className="admin-eyebrow">BJL SEASON 1 · ADMIN TOOL</span><h3>Match Card / Fixture Generator</h3><p>Select any two registered teams. Captain names and photos are filled automatically from their registration records.</p></div>
        <div className="admin-fixture-controls">
          <div><label htmlFor="fixture-team-a">Team A</label><select id="fixture-team-a" value={fixture.teamA} onChange={e => setFixture(v => ({ ...v, teamA: e.target.value }))}><option value="">Select registered team</option>{teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
          <div><label htmlFor="fixture-team-b">Team B</label><select id="fixture-team-b" value={fixture.teamB} onChange={e => setFixture(v => ({ ...v, teamB: e.target.value }))}><option value="">Select registered team</option>{teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
          <div><label>Automatic Match Number</label><div className="admin-fixture-number-field">MATCH #{String(fixtureNo).padStart(2,'0')} <small>Auto serial · advances after export</small></div></div>
          <div><label htmlFor="fixture-stage">Match Round / Stage</label><select id="fixture-stage" value={fixture.stage} onChange={e => setFixture(v => ({ ...v, stage: e.target.value }))}><option>League Match</option><option>Pre-Quarter Final</option><option>Quarter-Final</option><option>Semi-Final</option><option>Final</option><option>Qualifier</option><option>Eliminator</option><option>Third Place Playoff</option></select></div>
          <div><label htmlFor="fixture-date">Match Date</label><input id="fixture-date" type="date" value={fixture.date} onChange={e => setFixture(v => ({ ...v, date: e.target.value }))} /></div>
          <div><label htmlFor="fixture-time">Match Time</label><input id="fixture-time" type="time" value={fixture.time} onChange={e => setFixture(v => ({ ...v, time: e.target.value }))} /></div>
          <div className="admin-fixture-venue"><label htmlFor="fixture-venue">Match Location</label><input id="fixture-venue" value={fixture.venue} onChange={e => setFixture(v => ({ ...v, venue: e.target.value }))} placeholder="Dab Ground, Battagram" /></div>
          <div className="admin-fixture-venue"><label htmlFor="fixture-instructions">Match Day Instructions (Editable)</label><textarea id="fixture-instructions" rows="3" value={fixture.instructions} onChange={e => setFixture(v => ({ ...v, instructions: e.target.value }))} /></div>
        </div>
        {teams.length < 2 && <p className="admin-fixture-warning">At least two registered teams are required to create a match card.</p>}
        {fixtureA && fixtureB && fixtureA.id === fixtureB.id && <p className="admin-fixture-warning">Please choose two different teams.</p>}
        {fixtureA && fixtureB && fixtureA.id !== fixtureB.id && <div className="admin-fixture-preview-wrap">
          <div className="admin-fixture-preview-top"><b>LIVE PREVIEW</b><span>Captain photos and names are loaded from team registration</span></div>
          <div className="admin-fixture-preview" id="bjl-fixture-preview">
            <div className="admin-fixture-preview-brand"><div className="admin-fixture-logo">BJL</div><div><small>BATTAGRAM JUNIOR LEAGUE</small><strong>SEASON 1</strong><span>OFFICIAL MATCH FIXTURE</span></div><div className="admin-fixture-matchno"><small>MATCH #{String(fixtureNo).padStart(2,'0')}</small><b>{fixture.stage}</b></div></div>
            <div className="admin-fixture-versus">
              {[{ team: fixtureA, captain: fixtureCaptainA, label: 'TEAM A' }, { team: fixtureB, captain: fixtureCaptainB, label: 'TEAM B' }].map((item, index) => <div className="admin-fixture-team" key={item.team.id}>
                {item.captain?.photo_path ? <img src={fixturePhotoUrl(item.captain.photo_path)} alt={item.captain.name || 'Captain'} /> : <div className="admin-fixture-avatar">{(item.captain?.name || item.team.name || 'B').slice(0,1).toUpperCase()}</div>}
                <small>{item.label}</small><h4>{item.team.name}</h4><em className="admin-fixture-regid">REG. ID: {item.team.reg_id || 'Not available'}</em><span>TEAM CAPTAIN</span><b>{item.captain?.name || 'Captain details unavailable'}</b>
              </div>)}
              <div className="admin-fixture-vs">VS</div>
            </div>
            <div className="admin-fixture-meta"><div><small>DATE</small><b>{fixtureDateLabel}</b></div><div><small>TIME</small><b>{fixtureTimeLabel}</b></div><div><small>VENUE</small><b>{fixture.venue || 'Dab Ground, Battagram'}</b></div></div>
            <div className="admin-fixture-instructions"><b>MATCH DAY INSTRUCTIONS</b><p>{fixture.instructions}</p></div><div className="admin-fixture-tagline">ONE LEAGUE · ONE PASSION · ONE BATTAGRAM</div>
          </div>
          <div className="row admin-fixture-actions"><button className="btn" type="button" onClick={printFixturePdf}>Print / Save as PDF</button><button className="btn alt" type="button" onClick={downloadFixtureJpg}>Download JPG Image</button></div>
        </div>}
      </section>
    </>)}
    {tab === 'cards' && (<div className="bjl-match-studio"><AdminMatchCardStudio teams={teams} supabase={supabase} pub={pub} onMessage={setMsg} /><AdminSocialCardStudio teams={teams} supabase={supabase} pub={pub} onMessage={setMsg} /></div>)}
    {tab === 'objections' && (<div className="admin-objections-list">
      <div className="card"><h3>Player Objections Overview</h3><p>{objections.filter(o => o.status === 'open').length} open · {objections.length} total records</p></div>
      {objections.length === 0 && <div className="card">No player objections have been submitted.</div>}
      {objections.map(o => <article className="card admin-objection-card" key={o.id}>
        <div className="admin-objection-head"><div><span className="admin-eyebrow">{o.reason}</span><h3>{o.players?.name || 'Player'} · {o.teams?.name || 'Team'}</h3></div><span className={'admin-objection-status '+o.status}>{o.status.toUpperCase()}</span></div>
        <p>{o.details || 'No description provided.'}</p>
        <small>Raised by <b>{o.raised_by || 'Not provided'}</b> · {formatDateTime(o.created_at)}</small>
        {o.admin_note && <p className="admin-private-note"><b>Admin note:</b> {o.admin_note}</p>}
        <div className="row admin-objection-actions">
          <button className="btn alt" onClick={() => saveObjectionNote(o)}>Admin Note</button>
          <button className="btn alt" onClick={() => deleteObjection(o)}>Delete</button><button className="btn" onClick={() => setObjectionStatus(o,'resolved')} disabled={o.status==='resolved'}>Mark Resolved</button><button className="btn alt" onClick={() => setObjectionStatus(o,'dismissed')} disabled={o.status==='dismissed'}>Dismiss</button><button className="btn alt" onClick={() => setObjectionStatus(o,'open')} disabled={o.status==='open'}>Reopen</button></div>
      </article>)}
    </div>)}
    {tab === 'ann' && (<><form className="card" onSubmit={addAnn}><h3>New Announcement</h3>
      <label>Title</label><input value={f.title} onChange={e => setF({ ...f, title: e.target.value })} />
      <label>Description</label><input value={f.description} onChange={e => setF({ ...f, description: e.target.value })} />
      <label>Date</label><input type="date" value={f.date} onChange={e => setF({ ...f, date: e.target.value })} />
      <label>Time</label><input type="time" value={f.time} onChange={e => setF({ ...f, time: e.target.value })} />
      <label>Image</label><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setF({ ...f, file: e.target.files[0] })} />
      <button className="btn">Publish</button></form>
      {ann.map((a, i) => (<div className="card" key={a.id}><b>{a.title}</b> <small>{formatDate(a.announce_date)}</small> {a.published ? '✅' : '⛔'}
        <div className="row" style={{ justifyContent: 'flex-start' }}><button className="btn alt admin-reorder" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move announcement up" title="Move up"><span aria-hidden="true">↑</span><small>UP</small></button><button className="btn alt admin-reorder" onClick={() => move(i, 1)} disabled={i === ann.length - 1} aria-label="Move announcement down" title="Move down"><span aria-hidden="true">↓</span><small>DOWN</small></button><button className="btn alt" onClick={() => editAnn(a)}>Edit</button><button className="btn alt" onClick={() => toggle(a)}>{a.published ? 'Hide' : 'Show'}</button>
          <button className="btn" onClick={() => del(a)}>Delete Team</button></div></div>))}</>)}
    {tab === 'people' && (<>{[[1, 'AMAN MALIK – MEMBER'], [2, 'WALEED AFRIDI – MEMBER'], [3, 'MUHAMMAD HASNAIN – MEMBER'], [4, 'FALAK – ORGANIZER']].map(([n, l]) => (<div className="card" key={n}><h3>{l}</h3>
      {c['person' + n + '_path'] && <img src={pa(c['person' + n + '_path'])} alt="" width="90" style={{ borderRadius: 8 }} />}
      <p><label>Choose a new image</label><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => e.target.files[0] && uploadKey('person' + n, e.target.files[0])} /></p></div>))}
      <div className="card"><h3>Arabic Calligraphy Image (Optional)</h3>
        {c.calli_path && <img src={pa(c.calli_path)} alt="" width="200" style={{ borderRadius: 8 }} />}
        <p><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => e.target.files[0] && uploadKey('calli', e.target.files[0])} /></p>
        {c.calli_path && <button className="btn alt" onClick={() => clearKey('calli')}>Remove image (restore default calligraphy)</button>}</div></>)}
    {tab === 'moms' && (<><form className="card" onSubmit={addMoments}><h3>Upload New Photos (5–6 at a time)</h3>
      <label>Date</label><input type="date" value={mf.date} onChange={e => setMf({ ...mf, date: e.target.value })} />
      <label>Caption (Optional)</label><input value={mf.caption} onChange={e => setMf({ ...mf, caption: e.target.value })} />
      <label>Select Images</label><input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={e => setMf({ ...mf, files: e.target.files })} />
      <button className="btn">Publish</button></form>
      {moms.map(m => (<div className="card" key={m.id} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
        <img src={pa(m.image_path)} alt="" width="70" height="70" style={{ borderRadius: 8, objectFit: 'cover' }} />
        <div style={{ flex: 1 }}><small>{formatDate(m.moment_date)}</small><div>{m.caption} {m.published ? '✅' : '⛔'}</div>
          <button className="btn alt" onClick={() => capMoment(m)}>Edit Caption</button> <button className="btn alt" onClick={() => togMoment(m)}>{m.published ? 'Hide' : 'Publish'}</button> <button className="btn alt" onClick={() => delMoment(m)}>Delete Team</button></div></div>))}</>)}
    {tab === 'quotes' && (<><form className="card" onSubmit={addQuote}><h3>Add Quote</h3>
      <label>Quote Text</label><textarea rows="4" style={{ width: '100%', padding: 10, borderRadius: 8 }} value={qf.body} onChange={e => setQf({ ...qf, body: e.target.value })} />
      <label>Book</label><input value={qf.book} onChange={e => setQf({ ...qf, book: e.target.value })} />
      <label>Reference</label><input value={qf.ref} onChange={e => setQf({ ...qf, ref: e.target.value })} />
      <button className="btn">Add Quote</button></form>
      {qs.map((x, i) => (<div className="card" key={x.id} dir="rtl"><small>{i + 1}</small> {x.published ? '✅' : '⛔'}<p>{x.body}</p><small>{x.book} · {x.ref}</small>
        <div className="row" style={{ justifyContent: 'flex-start' }}><button className="btn alt admin-reorder" onClick={() => moveQuote(i, -1)} disabled={i === 0} aria-label="Move quote up" title="Move up"><span aria-hidden="true">↑</span><small>UP</small></button><button className="btn alt admin-reorder" onClick={() => moveQuote(i, 1)} disabled={i === qs.length - 1} aria-label="Move quote down" title="Move down"><span aria-hidden="true">↓</span><small>DOWN</small></button>
          <button className="btn alt" onClick={() => editQuote(x)}>Edit</button><button className="btn alt" onClick={() => togQuote(x)}>{x.published ? 'Hide' : 'Publish'}</button><button className="btn alt" onClick={() => delQuote(x)}>Delete Team</button></div></div>))}</>)}
    {tab === 'set' && (<>
      <div className="card"><h3>WhatsApp Contact Button</h3>
      {inp('falak_whatsapp', 'WhatsApp Number (international format, e.g. 923001234567)')}{inp('falak_btn', 'Button Text')}{inp('falak_msg', 'Default WhatsApp Message')}
      <label><input type="checkbox" style={{ width: 'auto' }} checked={c.registration_open !== 'false'} onChange={e => set('registration_open', e.target.checked ? 'true' : 'false')} /> Team registration is open</label>
      <button className="btn" onClick={() => save(['falak_whatsapp', 'falak_btn', 'falak_msg', 'registration_open'])}>Save Changes</button></div>
      <div className="card"><h3>Homepage Rules & Prizes</h3>
        <p>Leave either field empty to show “Will be announced soon” on the public homepage.</p>
        <label>Tournament Rules</label><textarea rows="5" value={c.tournament_rules || ''} onChange={e => set('tournament_rules', e.target.value)} placeholder="Add confirmed tournament rules only..." />
        <label>Prizes</label><textarea rows="4" value={c.tournament_prizes || ''} onChange={e => set('tournament_prizes', e.target.value)} placeholder="Add confirmed prize details only..." />
        <button className="btn" onClick={() => save(['tournament_rules','tournament_prizes'])}>Save Rules & Prizes</button>
      </div>
      <div className="card admin-moment-settings"><h3>Homepage Moments · Image Fit & Zoom</h3>
        <p>Control how player and team photos appear in the Moments carousel on the public homepage.</p>
        <label>Image Fit</label><select value={c.moments_fit || 'cover'} onChange={e => set('moments_fit', e.target.value)}><option value="cover">Fill frame (Cover)</option><option value="contain">Show full photo (Contain)</option></select>
        <label>Zoom · {c.moments_zoom || '100'}%</label><input type="range" min="80" max="160" step="5" value={Number(c.moments_zoom || 100)} onChange={e => set('moments_zoom', e.target.value)} />
        <div className="admin-moment-preview"><img src={moms[0] ? pa(moms[0].image_path) : ''} alt="Moment preview" style={{ objectFit: c.moments_fit || 'cover', transform: 'scale(' + (Number(c.moments_zoom || 100) / 100) + ')' }} />{!moms[0] && <span>Upload a photo in BJL Moments to preview</span>}</div>
        <button className="btn" onClick={() => save(['moments_fit','moments_zoom'])}>Save Moments Display Settings</button>
      </div>
    </>)}
    {tab === 'playerEdit' && <PlayerRosterEditor teams={teams} supabase={supabase} onUpdated={loadTeams} />}
    {tab === 'teams' && (<><section className="card admin-operations-panel">
        <div className="admin-operations-heading"><div><span className="admin-eyebrow">REGISTERED TEAMS</span><h2>Operations by Admin / Objections</h2><p>Select a team and player, record the reason and complaint details. Active objections appear publicly on that team's profile.</p></div><span className="admin-objection-status open">{objections.filter(o => o.status === 'open' || o.status === 'under_review').length} ACTIVE</span></div>
        <form className="admin-objection-form" onSubmit={e => { const team = teams.find(x => String(x.id) === operationTeamId); const player = team?.players?.find(x => String(x.id) === operationPlayerId); if (!team || !player) { e.preventDefault(); setMsg('Please select both a team and a player.'); return; } raiseObjection(e, player, team); }}>
          <label>Team Name</label><select required value={operationTeamId} onChange={e => { setOperationTeamId(e.target.value); setOperationPlayerId(''); }}><option value="">Select registered team</option>{teams.map(team => <option key={team.id} value={team.id}>{team.name} · {team.reg_id}</option>)}</select>
          <label>Player Name</label><select required value={operationPlayerId} onChange={e => setOperationPlayerId(e.target.value)} disabled={!operationTeamId}><option value="">Select player</option>{(teams.find(x => String(x.id) === operationTeamId)?.players || []).slice().sort((x,y) => x.seq-y.seq).map(player => <option key={player.id} value={player.id}>{player.name} · Age {player.age}</option>)}</select>
          <label>Objection Reason</label><select required value={objectionDraft.reason} onChange={e => setObjectionDraft(v => ({ ...v, reason: e.target.value }))}><option value="">Select a reason</option><option value="Senior Player">Senior Player</option><option value="Over Age">Over Age</option><option value="Community Misconduct">Misbehaved with community</option></select>
          <label>Complaint By (Name)</label><input required value={objectionDraft.raised_by} onChange={e => setObjectionDraft(v => ({ ...v, raised_by: e.target.value }))} placeholder="Name of the complainant" />
          <label>Details / Evidence</label><textarea required rows="3" value={objectionDraft.details} onChange={e => setObjectionDraft(v => ({ ...v, details: e.target.value }))} placeholder="Explain why this objection was submitted..." />
          <div className="row"><button className="btn" type="submit" disabled={!operationTeamId || !operationPlayerId}>＋ Record Objection</button><button className="btn alt" type="button" onClick={() => { setOperationTeamId(''); setOperationPlayerId(''); setObjectionDraft({ reason: '', raised_by: '', details: '' }); }}>Clear</button></div>
        </form>
      </section><div className="card">Total teams: {teams.length} · Verified payments: {teams.filter(x => x.payment === 'verified').length}</div>
      {teams.map(tm => { const ps = (tm.players || []).slice().sort((a, b) => a.seq - b.seq); const last = (tm.payments || []).slice().sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
        return (<div className="card" key={tm.id}><b>{tm.name}</b> <small>{tm.reg_id}</small> {tm.payment === 'verified' ? '✅ VERIFIED' : '❌ NOT VERIFIED'}
          <div dir="ltr">{tm.captain_email}</div><div dir="ltr">C1: {ps[0] && ps[0].name} {ps[0] && ps[0].mobile} | C2: {ps[1] && ps[1].name} {ps[1] && ps[1].mobile}</div>
          {last && <div dir="ltr">Txn: {last.transaction_id || '-'} <button className="btn alt" onClick={() => shot(last)}>Screenshot</button></div>}
          {tm.payment_rejection_reason && <small>Payment rejection reason: {tm.payment_rejection_reason}</small>}
          <details><summary>View Players</summary>{ps.map(pp => (<div key={pp.id} className="admin-player-row">
            <img src={pub(pp.photo_path)} alt="" width="48" height="48" style={{ borderRadius: 10, objectFit: 'cover' }} />
            <div className="admin-player-main"><div><b>{pp.name}</b> · Age {pp.age} · {pp.position}</div>
              <button type="button" className="btn alt admin-objection-trigger" onClick={() => { setObjectionPlayer(objectionPlayer === pp.id ? null : pp.id); setObjectionDraft({ reason: '', raised_by: '', details: '' }); }}>＋ Raise Objection</button>
              {objectionPlayer === pp.id && <form className="admin-objection-form" onSubmit={e => raiseObjection(e, pp, tm)}>
                <label>Objection Reason</label>
                <select required value={objectionDraft.reason} onChange={e => setObjectionDraft(v => ({ ...v, reason: e.target.value }))}>
                  <option value="">Select a reason</option><option value="Senior Player">Senior Player</option><option value="Over Age">Over Age</option><option value="Community Misconduct">Community Misconduct</option>
                </select>
                <label>Raised By (Name)</label><input required value={objectionDraft.raised_by} onChange={e => setObjectionDraft(v => ({ ...v, raised_by: e.target.value }))} placeholder="Name of the person raising the objection" />
                <label>Description / Evidence</label><textarea required rows="2" value={objectionDraft.details} onChange={e => setObjectionDraft(v => ({ ...v, details: e.target.value }))} placeholder="Write the objection details..." />
                <div className="row"><button className="btn">Submit Objection</button><button type="button" className="btn alt" onClick={() => setObjectionPlayer(null)}>Cancel</button></div>
              </form>}
              {objections.filter(o => o.player_id === pp.id).map(o => <div className="admin-objection-mini" key={o.id}><b>{o.reason}</b> · {o.status.toUpperCase()}<br/><small>Raised by {o.raised_by || 'Not provided'} · {formatDateTime(o.created_at)}</small><div>{o.details}</div></div>)}
            </div></div>))}</details>
          {tm.payment === 'verified' && <div className="admin-wa-confirm">
            <b>Send Team Confirmation on WhatsApp</b>
            <button className="btn" type="button" onClick={() => openTeamConfirmation(tm, ps[0], 'ur')}>WhatsApp · اردو</button>
            <button className="btn alt" type="button" onClick={() => openTeamConfirmation(tm, ps[0], 'en')}>WhatsApp · English</button>
          </div>}
          <div className="row" style={{ justifyContent: 'flex-start' }}>
            <button className="btn" onClick={() => setPay(tm, 'verified')}>✓ Verify Payment</button>
            <button className="btn alt" onClick={() => setPay(tm, 'notverified')}>Mark Unverified</button>
            <button className="btn alt" onClick={() => setPay(tm, 'rejected')}>Reject Payment</button>
            <button className="btn alt" onClick={() => delTeam(tm)}>Delete Team</button></div></div>); })}</>)}
    </main>
  </div>);
}
