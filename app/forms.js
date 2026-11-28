'use client';
import { useActionState, useRef, useState } from 'react';
import { signup, login, sendWish, sendCashGift } from './actions';

const ZONES = [
  'Europe/Stockholm', 'Europe/London', 'Europe/Lisbon', 'Europe/Berlin', 'Europe/Luxembourg',
  'America/New_York', 'America/Los_Angeles', 'America/Toronto',
  'Africa/Nairobi', 'Africa/Kampala', 'Africa/Lagos',
  'Asia/Tokyo', 'Asia/Kolkata', 'Australia/Sydney',
];

export function SignupForm() {
  const [s, act, pending] = useActionState(signup, null);
  return (
    <form action={act}>
      {s?.error && <div className="err">{s.error}</div>}
      <div className="row">
        <div><label>Display name *</label><input name="name" required placeholder="e.g. Amara Lindqvist" /></div>
        <div><label>Email *</label><input name="email" type="email" required placeholder="you@example.com" /></div>
      </div>
      <div className="row">
        <div><label>Password (8+ characters) *</label><input name="password" type="password" minLength={8} required /></div>
        <div><label>Country *</label><input name="country" required placeholder="e.g. Sweden, Uganda, Luxembourg" /></div>
      </div>
      <div className="row">
        <div><label>Birth date (18+ · protected after setup) *</label><input name="birth_date" type="date" required /></div>
        <div><label>Home time zone *</label>
          <select name="time_zone" defaultValue={Intl.DateTimeFormat().resolvedOptions().timeZone}>
            {ZONES.map(z => <option key={z}>{z}</option>)}
          </select>
        </div>
      </div>
      <div className="row">
        <div><label>Your personal colour 1</label><input name="color1" type="color" defaultValue="#4f46e5" /></div>
        <div><label>Your personal colour 2</label><input name="color2" type="color" defaultValue="#0ea5e9" /></div>
      </div>
      <label style={{ marginTop: 12 }}>
        <input type="checkbox" name="confirm" /> I am 18 or older and understand my birth date is protected after setup to safeguard the birthday cycle and offers.
      </label>
      <p><button className="btn" disabled={pending}>{pending ? 'Creating profile…' : '🎂 Create my profile & board'}</button></p>
    </form>
  );
}

export function LoginForm() {
  const [s, act, pending] = useActionState(login, null);
  return (
    <form action={act}>
      {s?.error && <div className="err">{s.error}</div>}
      <label>Email</label><input name="email" type="email" required />
      <label>Password</label><input name="password" type="password" required />
      <p><button className="btn" disabled={pending}>{pending ? 'Signing in…' : 'Log in'}</button></p>
    </form>
  );
}

export function WishForm({ slug, requests, ownerName }) {
  const [s, act, pending] = useActionState(sendWish, null);
  const [kind, setKind] = useState('text');
  const [anon, setAnon] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recSecs, setRecSecs] = useState(0);
  const [previewUrl, setPreviewUrl] = useState('');
  const [recErr, setRecErr] = useState('');
  const fileInputRef = useRef(null);
  const liveVideoRef = useRef(null);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);

  const stopRecording = () => {
    clearInterval(timerRef.current);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const startRecording = async () => {
    setRecErr('');
    setPreviewUrl('');
    try {
      const isVideo = kind === 'video';
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: isVideo });
      streamRef.current = stream;
      if (isVideo && liveVideoRef.current) {
        liveVideoRef.current.srcObject = stream;
        liveVideoRef.current.play().catch(() => {});
      }

      const mime = isVideo ? 'video/webm' : 'audio/webm';
      const rec = new MediaRecorder(stream, MediaRecorder.isTypeSupported(mime) ? { mimeType: mime } : undefined);
      const chunks = [];
      rec.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };
      rec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        if (liveVideoRef.current) liveVideoRef.current.srcObject = null;
        const blob = new Blob(chunks, { type: rec.mimeType || mime });
        const ext = isVideo ? 'webm' : 'webm';
        const file = new File([blob], `recorded-${kind}.${ext}`, { type: blob.type });
        if (fileInputRef.current) {
          const dt = new DataTransfer();
          dt.items.add(file);
          fileInputRef.current.files = dt.files;
        }
        setPreviewUrl(URL.createObjectURL(blob));
      };

      recorderRef.current = rec;
      rec.start();
      setRecording(true);
      setRecSecs(0);
      timerRef.current = setInterval(() => {
        setRecSecs(sec => {
          if (sec + 1 >= 60) {
            stopRecording();
            return 60;
          }
          return sec + 1;
        });
      }, 1000);
    } catch {
      setRecErr('Could not access camera/microphone. You can still upload a file below.');
    }
  };

  if (s?.ok) {
    return (
      <div className="ok">
        🎁 Your wish has been added to {ownerName}&apos;s Open Vault! They&apos;ve received an anonymous alert that a celebration arrived, and we&apos;ll remind you when your own birthday cycle opens.
      </div>
    );
  }

  const kinds = [
    ['text', '💌 Message'],
    ['photo', '📸 Photo'],
    ['postcard', '🖼️ Postcard'],
    ['voice', '🎙️ Voice'],
    ['video', '🎬 60s Video'],
    ['giftcard', '🎟️ Gift Card'],
  ];

  return (
    <form action={act} encType="multipart/form-data">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="kind" value={kind} />
      {s?.error && <div className="err">{s.error}</div>}

      <label>1. Pick how to celebrate {ownerName}</label>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '0.35rem 0 0.75rem' }}>
        {kinds.map(([k, label]) => (
          <button
            key={k}
            type="button"
            className={kind === k ? 'btn btn-sm' : 'btn ghost btn-sm'}
            onClick={() => setKind(k)}
          >
            {label}
          </button>
        ))}
      </div>

      {requests.length > 0 && (
        <>
          <label>Fulfil a birthday request (optional)</label>
          <select name="request_title">
            <option value="">— Write an open wish —</option>
            {requests.map(r => <option key={r.id} value={r.title}>{r.title}</option>)}
          </select>
        </>
      )}

      {(kind === 'photo' || kind === 'postcard' || kind === 'voice' || kind === 'video') && (
        <div style={{ background: '#fcfbf8', border: '1px solid var(--line)', borderRadius: 12, padding: '.85rem', marginBottom: '.75rem' }}>
          <label style={{ marginTop: 0 }}>
            {kind === 'voice' ? 'Upload or record a voice note (max 60s)' : kind === 'video' ? 'Upload or record a 60s video' : 'Attach a photograph'}
          </label>
          {(kind === 'voice' || kind === 'video') && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', margin: '.45rem 0 .65rem' }}>
              {!recording ? (
                <button type="button" className="btn gold btn-sm" onClick={startRecording}>
                  {kind === 'video' ? '🎥 Record Video (max 60s)' : '🎙️ Record Voice (max 60s)'}
                </button>
              ) : (
                <button type="button" className="btn btn-sm" onClick={stopRecording}>
                  ⏹ Stop Recording ({recSecs}s / 60s)
                </button>
              )}
              <span className="note">or choose a file below</span>
            </div>
          )}
          {recErr && <div className="err">{recErr}</div>}
          {kind === 'video' && recording && (
            <video ref={liveVideoRef} muted playsInline style={{ width: '100%', maxWidth: 360, borderRadius: 10, marginBottom: 8 }} />
          )}
          {previewUrl && !recording && (
            kind === 'video' ? (
              <video src={previewUrl} controls style={{ width: '100%', maxWidth: 360, borderRadius: 10, marginBottom: 8 }} />
            ) : (
              <audio src={previewUrl} controls style={{ width: '100%', marginBottom: 8 }} />
            )
          )}
          <input ref={fileInputRef} name="media" type="file" accept={kind === 'voice' ? 'audio/*' : kind === 'video' ? 'video/*' : 'image/*'} />
        </div>
      )}

      <label>2. Your message (written by you — zero AI)</label>
      <textarea name="message" rows={3} placeholder={`Write something genuine for ${ownerName}…`} />

      <label style={{ marginTop: 12 }}>3. Your details (for your own birthday reminder)</label>
      <div className="row">
        {!anon && <div><label>Your name *</label><input name="guest_name" required={!anon} placeholder="Your name" /></div>}
        <div><label>Your email *</label><input name="guest_email" type="email" required placeholder="you@example.com" /></div>
      </div>
      <div><label>Your birth date (18+) *</label><input name="guest_birth_date" type="date" required /></div>

      <details style={{ marginTop: 10 }}>
        <summary style={{ cursor: 'pointer', fontSize: '.84rem', fontWeight: 700, color: 'var(--muted)' }}>
          Optional details (Country, City, Anonymous)
        </summary>
        <div style={{ paddingTop: 8 }}>
          <label>
            <input type="checkbox" name="is_anonymous" checked={anon} onChange={e => setAnon(e.target.checked)} />
            Send anonymously (hide my name from {ownerName})
          </label>
          <div className="row">
            <div><label>Your country (shown anonymously)</label><input name="guest_country" placeholder="e.g. Uganda, UK, USA" /></div>
            <div><label>Your city</label><input name="guest_city" placeholder="e.g. Kampala, London" /></div>
          </div>
        </div>
      </details>

      <label style={{ marginTop: 10 }}>
        <input type="checkbox" name="license" /> I keep ownership of what I upload and allow mybirthday.life to compile it and {ownerName} to keep and share it.
      </label>

      <p><button className="btn" disabled={pending}>{pending ? 'Wrapping & sending…' : '🎁 Add to Birthday Vault'}</button></p>
    </form>
  );
}

export function CashGiftForm({ slug, ownerName }) {
  const [s, act, pending] = useActionState(sendCashGift, null);
  const [amount, setAmount] = useState(50);
  const fee5 = (amount * 0.05).toFixed(2);
  const proc = (amount * 0.029 + 0.30).toFixed(2);
  const total = (amount + Number(fee5) + Number(proc)).toFixed(2);

  if (s?.ok) {
    return (
      <div className="ok">
        💳 Thank you! Your ${s.amount} birthday gift for {ownerName} is scheduled through the payment provider for release at 00:00 on their birthday.
      </div>
    );
  }

  return (
    <form action={act}>
      <input type="hidden" name="slug" value={slug} />
      {s?.error && <div className="err">{s.error}</div>}
      <div style={{ display: 'flex', gap: 6, margin: '.5rem 0', flexWrap: 'wrap' }}>
        {[25, 50, 100, 200].map(v => (
          <button
            key={v}
            type="button"
            className={amount === v ? 'btn btn-sm' : 'btn ghost btn-sm'}
            onClick={() => setAmount(v)}
          >
            ${v}
          </button>
        ))}
      </div>
      <input type="hidden" name="amount" value={amount} />
      <div style={{ background: '#fffcf7', border: '1px solid var(--line)', borderRadius: 12, padding: '.75rem', fontSize: '.82rem', marginBottom: '.75rem' }}>
        <div>{ownerName} receives: <strong>${amount.toFixed(2)}</strong></div>
        <div>Proposed platform fee (5% · sender-covered): ${fee5}</div>
        <div>Processing fee (sender-covered): ${proc}</div>
        <div style={{ borderTop: '1px solid var(--line)', marginTop: 4, paddingTop: 4 }}><strong>Total: ${total}</strong></div>
      </div>
      <div className="row">
        <div><label>Your name *</label><input name="sender_name" required /></div>
        <div><label>Your email *</label><input name="sender_email" type="email" required /></div>
      </div>
      <p><button className="btn gold" disabled={pending}>{pending ? 'Processing…' : `💳 Send $${amount} Birthday Gift`}</button></p>
    </form>
  );
}
