'use client';
import { useEffect, useMemo, useRef, useState } from 'react';

const STAGES = ['League Match', 'Pre-Quarter Final', 'Quarter-Final', 'Semi-Final', 'Final', 'Eliminator', 'Qualifier 1', 'Qualifier 2', '3rd Place Playoff'];
const DEFAULT_INSTRUCTIONS = 'Both teams must report to the ground at least 30 minutes before the scheduled start. Captains are responsible for ensuring their players are present on time. All players must follow tournament rules and cooperate with the organizers.';

function teamPlayers(team) {
  return (team?.players || []).slice().sort((a, b) => Number(a.seq || 999) - Number(b.seq || 999));
}
function captainOf(team) {
  const players = teamPlayers(team);
  return players.find(p => p.is_captain) || players.find(p => Number(p.seq) === 1) || players[0] || null;
}
function formatDate(value) {
  if (!value) return 'Date to be announced';
  const [y, m, d] = value.split('-');
  return [d, m, y].join(' ');
}
function roundedRect(ctx, x, y, w, h, r, fill) {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill();
}
async function imageForCanvas(src) {
  if (!src) return null;
  try {
    const response = await fetch(src, { mode: 'cors' });
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise(resolve => {
      const url = URL.createObjectURL(blob); const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  } catch (_) { return null; }
}

export default function AdminMatchCardStudio({ teams = [], supabase, pub, onMessage }) {
  const [form, setForm] = useState({ teamA: '', teamB: '', stage: 'League Match', date: '', time: '', venue: 'Dab Ground, Battagram', instructions: DEFAULT_INSTRUCTIONS });
  const [nextNo, setNextNo] = useState(1);
  const [currentNo, setCurrentNo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [customPhotos, setCustomPhotos] = useState({});
  const [cropDraft, setCropDraft] = useState(null);
  const cropImageRef = useRef(null);
  const dragRef = useRef(null);
  const cardRef = useRef(null);
  const teamA = teams.find(t => t.id === form.teamA) || null;
  const teamB = teams.find(t => t.id === form.teamB) || null;
  const captainA = captainOf(teamA);
  const captainB = captainOf(teamB);
  const photoA = customPhotos.A?.url || (captainA?.photo_path ? pub(captainA.photo_path) : '');
  const photoB = customPhotos.B?.url || (captainB?.photo_path ? pub(captainB.photo_path) : '');

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase.from('settings').select('value').eq('key', 'bjl_match_card_next_serial').maybeSingle();
      if (!active) return;
      if (error) { onMessage?.('Match Card serial setting could not be read. The first serial will start at 1.'); return; }
      const n = Math.max(1, Number(data?.value || 1) || 1);
      setNextNo(n);
    })();
    return () => { active = false; };
  }, [supabase, onMessage]);


  function change(key, value) { setForm(v => ({ ...v, [key]: value })); }
  function choosePhoto(side, file) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 15 * 1024 * 1024) {
      onMessage?.('Captain photo must be JPG, PNG or WEBP and no larger than 15 MB.'); return;
    }
    const url = URL.createObjectURL(file);
    setCropDraft({ side, file, url, zoom: 1, panX: 0, panY: 0, naturalWidth: 0, naturalHeight: 0 });
  }
  function updateCrop(patch) { setCropDraft(v => v ? { ...v, ...patch } : v); }
  function changeCropZoom(value) {
    if (!cropDraft || !cropImageRef.current?.naturalWidth) { updateCrop({ zoom: value }); return; }
    const boundsSize = 320, img = cropImageRef.current;
    const scale = Math.max(boundsSize / img.naturalWidth, boundsSize / img.naturalHeight) * value;
    const maxX = Math.max(0, (img.naturalWidth * scale - boundsSize) / 2);
    const maxY = Math.max(0, (img.naturalHeight * scale - boundsSize) / 2);
    updateCrop({ zoom: value, panX: Math.max(-maxX, Math.min(maxX, cropDraft.panX)), panY: Math.max(-maxY, Math.min(maxY, cropDraft.panY)) });
  }
  function beginCropDrag(e) {
    e.preventDefault();
    dragRef.current = { x: e.clientX, y: e.clientY, panX: cropDraft.panX, panY: cropDraft.panY };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }
  function moveCropDrag(e) {
    if (!dragRef.current || !cropDraft) return;
    const bounds = e.currentTarget.getBoundingClientRect();
    const img = cropImageRef.current;
    if (!img?.naturalWidth) return;
    const scale = Math.max(bounds.width / img.naturalWidth, bounds.height / img.naturalHeight) * cropDraft.zoom;
    const maxX = Math.max(0, (img.naturalWidth * scale - bounds.width) / 2);
    const maxY = Math.max(0, (img.naturalHeight * scale - bounds.height) / 2);
    updateCrop({
      panX: Math.max(-maxX, Math.min(maxX, dragRef.current.panX + e.clientX - dragRef.current.x)),
      panY: Math.max(-maxY, Math.min(maxY, dragRef.current.panY + e.clientY - dragRef.current.y))
    });
  }
  function finishCropDrag() { dragRef.current = null; }
  function applyCrop() {
    if (!cropDraft || !cropImageRef.current?.naturalWidth) return;
    const img = cropImageRef.current, size = 600, viewport = 320;
    const scale = Math.max(viewport / img.naturalWidth, viewport / img.naturalHeight) * cropDraft.zoom;
    const left = (viewport - img.naturalWidth * scale) / 2 + cropDraft.panX;
    const top = (viewport - img.naturalHeight * scale) / 2 + cropDraft.panY;
    const sx = Math.max(0, -left / scale), sy = Math.max(0, -top / scale);
    const sw = Math.min(img.naturalWidth - sx, viewport / scale);
    const sh = Math.min(img.naturalHeight - sy, viewport / scale);
    const canvas = document.createElement('canvas'); canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);
    canvas.toBlob(blob => {
      if (!blob) { onMessage?.('Photo crop could not be created. Please try again.'); return; }
      const url = URL.createObjectURL(blob);
      setCustomPhotos(v => {
        if (v[cropDraft.side]?.url) URL.revokeObjectURL(v[cropDraft.side].url);
        return { ...v, [cropDraft.side]: { file: blob, url } };
      });
      URL.revokeObjectURL(cropDraft.url);
      setCropDraft(null);
      onMessage?.('Captain photo cropped and applied to this match card.');
    }, 'image/jpeg', .94);
  }
  function cancelCrop() {
    if (cropDraft?.url) URL.revokeObjectURL(cropDraft.url);
    setCropDraft(null);
  }
  async function reserveSerial() {
    if (currentNo) return currentNo;
    const assigned = nextNo;
    const following = assigned + 1;
    const { error } = await supabase.from('settings').upsert({ key: 'bjl_match_card_next_serial', value: String(following) }, { onConflict: 'key' });
    if (error) throw error;
    setCurrentNo(assigned); setNextNo(following);
    return assigned;
  }
  async function newCard() {
    if (!form.teamA || !form.teamB) { onMessage?.('Please select both teams before creating a match card.'); return; }
    if (form.teamA === form.teamB) { onMessage?.('Team A and Team B must be different.'); return; }
    setBusy(true);
    try {
      const assigned = nextNo;
      const following = assigned + 1;
      const { error } = await supabase.from('settings').upsert({ key: 'bjl_match_card_next_serial', value: String(following) }, { onConflict: 'key' });
      if (error) throw error;
      setCurrentNo(assigned); setNextNo(following);
      onMessage?.('Match card #' + assigned + ' is ready. You can now download PDF or JPG.');
    } catch (e) { onMessage?.('Could not reserve the match serial: ' + e.message); }
    finally { setBusy(false); }
  }
  async function ensureSerial() {
    if (currentNo) return currentNo;
    return await reserveSerial();
  }
  function cardMarkup() {
    if (!cardRef.current) return '';
    return cardRef.current.outerHTML;
  }
  async function exportPdf() {
    if (!teamA || !teamB) return onMessage?.('Select both teams first.');
    setBusy(true);
    try {
      const serial = await ensureSerial();
      const content = cardMarkup();
      const win = window.open('', '_blank', 'width=1000,height=900');
      if (!win) throw new Error('Pop-up blocked. Allow pop-ups for this website and try again.');
      win.document.open();
      win.document.write('<!doctype html><html><head><title>BJL Match Card ' + serial + '</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{margin:0;padding:12px;background:#fff;font-family:Arial,sans-serif}.bjl-match-card{width:100%;max-width:760px;margin:0 auto;box-shadow:none!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}.bjl-match-card img{object-fit:cover}.bjl-mc-upload{display:none!important}@media print{body{padding:0}}</style></head><body>' + content + '<script>window.onload=()=>setTimeout(()=>window.print(),500)<\/script></body></html>');
      win.document.close();
      onMessage?.('Print window opened. Choose “Save as PDF” to save or share the match card.');
    } catch (e) { onMessage?.('PDF export could not start: ' + e.message); }
    finally { setBusy(false); }
  }
  async function exportJpg() {
    if (!teamA || !teamB) return onMessage?.('Select both teams first.');
    setBusy(true);
    try {
      const serial = await ensureSerial();
      const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 1500;
      const ctx = canvas.getContext('2d');
      const bg = ctx.createLinearGradient(0, 0, 1200, 1500); bg.addColorStop(0, '#081426'); bg.addColorStop(.55, '#142b49'); bg.addColorStop(1, '#080f1c');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 1200, 1500);
      ctx.fillStyle = '#e32e43'; ctx.fillRect(0, 0, 1200, 18);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 36px Arial'; ctx.textAlign = 'center'; ctx.fillText('BATTAGRAM JUNIOR LEAGUE', 600, 92);
      ctx.fillStyle = '#f5c451'; ctx.font = 'bold 22px Arial'; ctx.fillText('SEASON 1  ·  TAPE BALL CRICKET', 600, 132);
      roundedRect(ctx, 440, 170, 320, 76, 22, '#e52d43'); ctx.fillStyle = '#fff'; ctx.font = 'bold 32px Arial'; ctx.fillText('MATCH #' + serial, 600, 219);
      ctx.fillStyle = '#dce8f8'; ctx.font = 'bold 25px Arial'; ctx.fillText(form.stage.toUpperCase(), 600, 300);
      const cards = [{ x: 70, team: teamA, captain: captainA, photo: photoA, label: 'TEAM A' }, { x: 630, team: teamB, captain: captainB, photo: photoB, label: 'TEAM B' }];
      for (const item of cards) {
        roundedRect(ctx, item.x, 350, 500, 650, 28, '#f8fafc');
        ctx.fillStyle = '#e52d43'; ctx.fillRect(item.x, 350, 500, 14);
        ctx.fillStyle = '#6c7f99'; ctx.font = 'bold 20px Arial'; ctx.textAlign = 'center'; ctx.fillText(item.label, item.x + 250, 410);
        const img = await imageForCanvas(item.photo);
        if (img) {
          const size = 260, cx = item.x + 120, cy = 450;
          ctx.save(); ctx.beginPath(); ctx.arc(cx + size/2, cy + size/2, size/2, 0, Math.PI*2); ctx.clip();
          const scale = Math.max(size/img.width, size/img.height), w = img.width*scale, h = img.height*scale;
          ctx.drawImage(img, cx + (size-w)/2, cy + (size-h)/2, w, h); ctx.restore();
          ctx.strokeStyle = '#e52d43'; ctx.lineWidth = 8; ctx.beginPath(); ctx.arc(cx + size/2, cy + size/2, size/2, 0, Math.PI*2); ctx.stroke();
        } else {
          ctx.fillStyle = '#dce5f0'; ctx.beginPath(); ctx.arc(item.x + 250, 580, 120, 0, Math.PI*2); ctx.fill();
          ctx.fillStyle = '#49617f'; ctx.font = 'bold 30px Arial'; ctx.fillText('CAPTAIN PHOTO', item.x + 250, 590);
        }
        ctx.fillStyle = '#10213a'; ctx.font = 'bold 30px Arial'; ctx.fillText(item.team.name || 'Team', item.x + 250, 770);
        ctx.fillStyle = '#667991'; ctx.font = '20px Arial'; ctx.fillText('REG. ID: ' + (item.team.reg_id || 'Not available'), item.x + 250, 815);
        ctx.fillStyle = '#e52d43'; ctx.font = 'bold 18px Arial'; ctx.fillText('CAPTAIN', item.x + 250, 870);
        ctx.fillStyle = '#10213a'; ctx.font = 'bold 25px Arial'; ctx.fillText(item.captain?.name || 'Captain not added', item.x + 250, 910);
      }
      roundedRect(ctx, 70, 1040, 1060, 180, 24, '#ffffff');
      ctx.fillStyle = '#e52d43'; ctx.font = 'bold 20px Arial'; ctx.textAlign = 'left'; ctx.fillText('MATCH DETAILS', 110, 1090);
      ctx.fillStyle = '#10213a'; ctx.font = 'bold 24px Arial'; ctx.fillText('DATE: ' + formatDate(form.date) + '     TIME: ' + (form.time || 'To be announced'), 110, 1140);
      ctx.fillText('VENUE: ' + (form.venue || 'To be announced'), 110, 1185);
      roundedRect(ctx, 70, 1250, 1060, 170, 20, '#ffffff');
      ctx.fillStyle = '#e52d43'; ctx.font = 'bold 20px Arial'; ctx.fillText('MATCH DAY INSTRUCTIONS', 110, 1295);
      ctx.fillStyle = '#263a55'; ctx.font = '18px Arial';
      const words = String(form.instructions || '').split(/\s+/); let line = '', y = 1335;
      for (const word of words) { const test = line ? line + ' ' + word : word; if (ctx.measureText(test).width > 980 && line) { ctx.fillText(line, 110, y); line = word; y += 27; if (y > 1395) break; } else line = test; }
      if (line && y <= 1395) ctx.fillText(line, 110, y);
      ctx.fillStyle = '#f5c451'; ctx.textAlign = 'center'; ctx.font = 'bold 20px Arial'; ctx.fillText('OFFICIAL BJL MATCH CARD  ·  DAB GROUND, BATTAGRAM', 600, 1470);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .94));
      if (!blob) throw new Error('Could not render the JPG image.');
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'BJL-Match-' + serial + '.jpg'; a.click(); URL.revokeObjectURL(url);
      onMessage?.('JPG match card downloaded.');
    } catch (e) { onMessage?.('JPG export failed: ' + e.message); }
    finally { setBusy(false); }
  }

  const captainBlock = (side, team, captain, photo) => (
    <div className="bjl-mc-team">
      <span className="bjl-mc-side">{side}</span>
      <div className="bjl-mc-photo-wrap">
        {photo ? <img src={photo} alt={captain?.name || 'Captain'} /> : <div className="bjl-mc-no-photo">CAPTAIN</div>}
      </div>
      <h3>{team?.name || 'Select a team'}</h3>
      <p className="bjl-mc-reg">REG. ID · {team?.reg_id || '—'}</p>
      <strong>{captain?.name || 'Captain details unavailable'}</strong>
      <small>{captain?.mobile || ''}</small>
      <label className="bjl-mc-upload">Upload / Replace Captain Photo<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => choosePhoto(side === 'TEAM A' ? 'A' : 'B', e.target.files?.[0])} /></label>
    </div>
  );

  return <div className="bjl-match-studio">
    <section className="bjl-mc-intro">
      <div><span className="bjl-mc-kicker">ADMIN ONLY · PRIVATE TOOL</span><h2>Match Card Studio</h2><p>Create a professional BJL match fixture card. This tool is limited to the admin dashboard and does not change public website sections.</p></div>
      <div className="bjl-mc-next"><small>NEXT SERIAL</small><b>{currentNo || nextNo}</b><span>{currentNo ? 'Reserved for this card' : 'Assigned when you create the card'}</span></div>
    </section>
    <div className="bjl-mc-editor">
      <section className="card bjl-mc-controls">
        <h3>Match Information</h3>
        <label>Team A</label><select value={form.teamA} onChange={e => change('teamA', e.target.value)}><option value="">Select Team A</option>{teams.map(t => <option key={t.id} value={t.id}>{t.name} · {t.reg_id || 'No Reg ID'}</option>)}</select>
        <label>Team B</label><select value={form.teamB} onChange={e => change('teamB', e.target.value)}><option value="">Select Team B</option>{teams.map(t => <option key={t.id} value={t.id}>{t.name} · {t.reg_id || 'No Reg ID'}</option>)}</select>
        <label>Match Round / Stage</label><select value={form.stage} onChange={e => change('stage', e.target.value)}>{STAGES.map(s => <option key={s}>{s}</option>)}</select>
        <div className="bjl-mc-two"><div><label>Match Date</label><input type="date" value={form.date} onChange={e => change('date', e.target.value)} /></div><div><label>Match Time</label><input type="time" value={form.time} onChange={e => change('time', e.target.value)} /></div></div>
        <label>Venue</label><input value={form.venue} onChange={e => change('venue', e.target.value)} />
        <label>Match Day Instructions</label><textarea rows="5" value={form.instructions} onChange={e => change('instructions', e.target.value)} />
        <div className="bjl-mc-actions"><button type="button" className="btn" disabled={busy || !form.teamA || !form.teamB || form.teamA === form.teamB} onClick={newCard}>{busy ? 'Please wait...' : currentNo ? 'Reserve Next Match Number' : 'Create Match Card & Serial'}</button><button type="button" className="btn alt" disabled={busy || !teamA || !teamB} onClick={exportPdf}>Download PDF</button><button type="button" className="btn alt" disabled={busy || !teamA || !teamB} onClick={exportJpg}>Download JPG</button></div>
        <small className="bjl-mc-note">Serial numbers are stored in the BJL settings table so the next number is shared across admin devices. A serial is reserved once per card, not once per export.</small>
      </section>
      <section className="bjl-mc-preview-wrap"><div className="bjl-mc-preview-label">LIVE PREVIEW · PRINT READY</div>
        <article className="bjl-match-card" ref={cardRef}>
          <div className="bjl-mc-topline"><span>BATTAGRAM JUNIOR LEAGUE</span><b>SEASON 1 · TAPE BALL CRICKET</b></div>
          <div className="bjl-mc-heading"><span>MATCH FIXTURE</span><strong>#{currentNo || nextNo}</strong><em>{form.stage}</em></div>
          <div className="bjl-mc-teams">{captainBlock('TEAM A', teamA, captainA, photoA)}<div className="bjl-mc-vs">VS</div>{captainBlock('TEAM B', teamB, captainB, photoB)}</div>
          <div className="bjl-mc-detail"><div><small>DATE</small><b>{formatDate(form.date)}</b></div><div><small>TIME</small><b>{form.time || 'To be announced'}</b></div><div><small>VENUE</small><b>{form.venue || 'To be announced'}</b></div></div>
          <section className="bjl-mc-instructions"><b>MATCH DAY INSTRUCTIONS</b><p>{form.instructions || 'Instructions will be announced.'}</p></section>
          <footer>OFFICIAL BJL MATCH CARD <span>·</span> DAB GROUND, BATTAGRAM</footer>
        </article>
      </section>
    </div>
    {cropDraft && <div className="bjl-mc-crop-overlay" role="dialog" aria-modal="true" aria-label="Crop captain photo">
      <div className="bjl-mc-crop-dialog">
        <div className="bjl-mc-crop-head"><div><span>PHOTO EDITOR</span><h3>Position Captain Photo</h3><p>Drag the photo to frame the face, then adjust zoom.</p></div><button type="button" onClick={cancelCrop} aria-label="Close crop editor">×</button></div>
        <div className="bjl-mc-crop-stage" onPointerDown={beginCropDrag} onPointerMove={moveCropDrag} onPointerUp={finishCropDrag} onPointerCancel={finishCropDrag}>
          <img ref={cropImageRef} src={cropDraft.url} alt="Crop preview" draggable="false" onLoad={e => updateCrop({ naturalWidth: e.currentTarget.naturalWidth, naturalHeight: e.currentTarget.naturalHeight })} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `translate(${cropDraft.panX}px,${cropDraft.panY}px) scale(${cropDraft.zoom})`}} />
          <div className="bjl-mc-crop-guide"><span></span></div>
        </div>
        <div className="bjl-mc-crop-help">Move image with your finger or mouse · Face should sit inside the circle</div>
        <label className="bjl-mc-zoom-label">ZOOM <strong>{cropDraft.zoom.toFixed(1)}×</strong></label>
        <input className="bjl-mc-zoom" type="range" min="1" max="3" step=".05" value={cropDraft.zoom} onChange={e => changeCropZoom(Number(e.target.value))} />
        <div className="bjl-mc-crop-actions"><button type="button" className="btn alt" onClick={cancelCrop}>Cancel</button><button type="button" className="btn" disabled={!cropDraft.naturalWidth} onClick={applyCrop}>Apply Crop & Use Photo</button></div>
      </div>
    </div>}
  </div>;
}
