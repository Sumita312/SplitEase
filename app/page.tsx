/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

const uid = () => Math.random().toString(36).slice(2, 9)

const GROUP_THEMES = [
  { id: 'travel', emoji: '✈️', label: 'Travel', color: '#7c9885', bg: '#f0f5f2' },
  { id: 'roommates', emoji: '🏠', label: 'Roommates', color: '#8b7bb5', bg: '#f3f0fb' },
  { id: 'friends', emoji: '🫂', label: 'Friends', color: '#c9956b', bg: '#fdf4ee' },
  { id: 'family', emoji: '👨‍👩‍👧', label: 'Family', color: '#b5827b', bg: '#fdf0ef' },
  { id: 'couple', emoji: '💑', label: 'Couple', color: '#c47fa0', bg: '#fdf0f6' },
  { id: 'office', emoji: '💼', label: 'Office', color: '#6b8ab5', bg: '#f0f3fd' },
]

const SUGGESTIONS = ['Goa Trip ✈️', 'Hostel Room 🏠', 'Road Trip 🚗', 'House Party 🎉', 'Office Lunch 💼']

const FEATURES = [
  { emoji: '🌸', title: 'Mood Tags', desc: 'Tag expenses as Foodie, Fun, Travel & more' },
  { emoji: '📸', title: 'Expense Memories', desc: 'Attach photos to trips and events' },
  { emoji: '📊', title: 'Visual Analytics', desc: 'Beautiful charts and spending insights' },
  { emoji: '🎉', title: 'Celebration UI', desc: 'Confetti when debts are cleared!' },
  { emoji: '🎨', title: 'Group Themes', desc: 'Custom themes for every group type' },
  { emoji: '⚡', title: 'Instant Split', desc: 'No signup, just share the link' },
]

const TESTIMONIALS = [
  { name: 'Priya S.', avatar: '🧑‍🎨', text: 'Finally a split app that actually looks pretty! Used it for our Goa trip 🌊', tag: 'Travel' },
  { name: 'Arjun M.', avatar: '👨‍💻', text: 'My roommates and I use this every month. So clean and easy!', tag: 'Roommates' },
  { name: 'Sneha K.', avatar: '👩‍🍳', text: 'The mood tags and photos make expense tracking actually fun 🌸', tag: 'Friends' },
]

export default function Home() {
  const router = useRouter()
  const [step, setStep] = useState<'hero' | 'form'>('hero')
  const [groupName, setGroupName] = useState('')
  const [selectedTheme, setSelectedTheme] = useState(GROUP_THEMES[0])
  const [members, setMembers] = useState([{ id: uid(), name: '' }, { id: uid(), name: '' }])
  const [loading, setLoading] = useState(false)
  const [nameShake, setNameShake] = useState(false)

  const shake = (setter: any) => { setter(true); setTimeout(() => setter(false), 500) }

  const addMember = () => setMembers(prev => [...prev, { id: uid(), name: '' }])
  const updateMember = (id: string, value: string) =>
    setMembers(prev => prev.map(m => m.id === id ? { ...m, name: value } : m))
  const removeMember = (id: string) =>
    setMembers(prev => prev.filter(m => m.id !== id))

  const createGroup = async () => {
    if (!groupName.trim()) { shake(setNameShake); return }
    const valid = members.filter(m => m.name.trim())
    if (valid.length < 2) return alert('Add at least 2 members!')
    setLoading(true)
   const { data: group, error } = await supabase
  .from('groups')
  .insert({ name: groupName.trim(), theme: selectedTheme.id })  // ✅ add theme
  .select().single()
    if (error) { alert('Error: ' + error.message); setLoading(false); return }
    await supabase.from('members').insert(valid.map(m => ({ group_id: group.id, name: m.name.trim() })))
    router.push(`/group/${group.id}`)
  }

  const validCount = members.filter(m => m.name.trim()).length

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600;700;800&family=Playfair+Display:ital,wght@0,700;1,600&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        :root {
          --bg: #faf8f5; --bg2: #f3ede6; --card: #ffffff;
          --border: rgba(0,0,0,0.07); --border2: rgba(0,0,0,0.13);
          --text: #2d2a26; --text2: #6b6560; --text3: #9e9890;
          --accent: #8b7bb5; --accent2: #c9956b;
          --green: #7c9885; --pink: #c47fa0;
          --r: 20px; --shadow: 0 4px 24px rgba(0,0,0,0.07); --shadow2: 0 8px 40px rgba(0,0,0,0.1);
        }
        html, body { min-height: 100vh; }
        body { font-family: 'Manrope', sans-serif; background: var(--bg); color: var(--text); overflow-x: hidden; }
        .bg-blobs { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
        .blob { position: absolute; border-radius: 50%; filter: blur(60px); opacity: 0.35; animation: blobFloat ease-in-out infinite alternate; }
        .blob1 { width: 500px; height: 500px; background: #e8d5f5; top: -150px; right: -100px; animation-duration: 8s; }
        .blob2 { width: 400px; height: 400px; background: #fde8d8; bottom: -100px; left: -80px; animation-duration: 10s; }
        .blob3 { width: 300px; height: 300px; background: #d5e8df; top: 40%; left: 30%; animation-duration: 7s; }
        @keyframes blobFloat { from{transform:translate(0,0) scale(1)} to{transform:translate(20px,-20px) scale(1.05)} }
        .page { position: relative; z-index: 1; }
        .navbar { display: flex; align-items: center; justify-content: space-between; padding: 20px 48px; background: rgba(250,248,245,0.85); backdrop-filter: blur(20px); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 100; }
        .nav-logo { display: flex; align-items: center; gap: 10px; font-family: 'Playfair Display', serif; font-size: 22px; font-weight: 700; color: var(--text); }
        .nav-logo-icon { width: 36px; height: 36px; border-radius: 10px; background: linear-gradient(135deg, #8b7bb5, #c47fa0); display: grid; place-items: center; font-size: 18px; }
        .nav-links { display: flex; align-items: center; gap: 32px; }
        .nav-link { font-size: 14px; font-weight: 500; color: var(--text2); text-decoration: none; transition: color 0.2s; }
        .nav-link:hover { color: var(--text); }
        .nav-cta { padding: 10px 22px; border-radius: 999px; background: var(--text); color: #fff; font-size: 14px; font-weight: 600; border: none; cursor: pointer; transition: all 0.2s; font-family: 'Manrope', sans-serif; }
        .nav-cta:hover { background: #444; transform: translateY(-1px); }
        .hero { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 80px 24px 60px; max-width: 760px; margin: 0 auto; }
        .hero-pill { display: inline-flex; align-items: center; gap: 8px; background: white; border: 1px solid var(--border); border-radius: 999px; padding: 7px 18px; font-size: 12px; font-weight: 600; color: var(--text2); letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 28px; box-shadow: var(--shadow); }
        .hero-pill-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--green); animation: pulse 2s infinite; }
        @keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:0.5;transform:scale(0.8)} }
        .hero-title { font-family: 'Playfair Display', serif; font-size: clamp(48px, 8vw, 88px); font-weight: 700; line-height: 1.0; letter-spacing: -0.03em; margin-bottom: 20px; color: var(--text); }
        .hero-title em { font-style: italic; background: linear-gradient(135deg, #8b7bb5, #c47fa0); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; }
        .hero-sub { font-size: 18px; line-height: 1.7; color: var(--text2); max-width: 480px; margin-bottom: 40px; font-weight: 400; }
        .hero-btns { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center; margin-bottom: 60px; }
        .btn-primary { padding: 16px 36px; border-radius: 999px; background: linear-gradient(135deg, #8b7bb5, #c47fa0); color: #fff; border: none; font-family: 'Manrope', sans-serif; font-size: 15px; font-weight: 700; cursor: pointer; transition: all 0.25s; box-shadow: 0 4px 20px rgba(139,123,181,0.35); }
        .btn-primary:hover { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(139,123,181,0.5); }
        .btn-secondary { padding: 16px 36px; border-radius: 999px; background: white; color: var(--text); border: 1.5px solid var(--border); font-family: 'Manrope', sans-serif; font-size: 15px; font-weight: 600; cursor: pointer; transition: all 0.2s; box-shadow: var(--shadow); }
        .btn-secondary:hover { border-color: var(--border2); transform: translateY(-1px); }
        .preview-row { display: flex; gap: 16px; justify-content: center; flex-wrap: wrap; margin-bottom: 80px; }
        .preview-card { background: white; border: 1px solid var(--border); border-radius: var(--r); padding: 20px; box-shadow: var(--shadow); width: 200px; transition: transform 0.2s, box-shadow 0.2s; text-align: left; }
        .preview-card:hover { transform: translateY(-4px); box-shadow: var(--shadow2); }
        .preview-card:nth-child(2) { transform: translateY(-12px); }
        .preview-card:nth-child(2):hover { transform: translateY(-16px); }
        .preview-card-top { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; }
        .preview-av { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; font-size: 16px; font-weight: 800; color: #fff; }
        .preview-name { font-size: 13px; font-weight: 700; color: var(--text); }
        .preview-tag { font-size: 10px; color: var(--text3); margin-top: 1px; }
        .preview-amount { font-family: 'Playfair Display', serif; font-size: 26px; font-weight: 700; color: var(--text); margin-bottom: 8px; }
        .preview-badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 600; }
        .badge-green { background: #eef5f1; color: var(--green); }
        .badge-red { background: #fdf0ef; color: #b5827b; }
        .badge-purple { background: #f3f0fb; color: var(--accent); }
        .section { padding: 80px 24px; max-width: 1100px; margin: 0 auto; }
        .section-label { font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: var(--accent); margin-bottom: 12px; }
        .section-title { font-family: 'Playfair Display', serif; font-size: clamp(32px, 4vw, 48px); font-weight: 700; line-height: 1.15; letter-spacing: -0.02em; color: var(--text); margin-bottom: 16px; }
        .section-sub { font-size: 16px; color: var(--text2); line-height: 1.7; max-width: 480px; }
        .features-grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 16px; margin-top: 48px; }
        @media (max-width: 768px) { .features-grid { grid-template-columns: 1fr 1fr; } .navbar { padding: 16px 20px; } .nav-links { display: none; } .hero { padding: 48px 20px 40px; } .section { padding: 48px 20px; } }
        @media (max-width: 480px) { .features-grid { grid-template-columns: 1fr; } }
        .feat-card { background: white; border: 1px solid var(--border); border-radius: var(--r); padding: 28px 24px; box-shadow: var(--shadow); transition: all 0.25s; cursor: default; }
        .feat-card:hover { transform: translateY(-4px); box-shadow: var(--shadow2); border-color: var(--border2); }
        .feat-icon { width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; font-size: 22px; margin-bottom: 16px; background: var(--bg2); }
        .feat-title { font-size: 15px; font-weight: 700; color: var(--text); margin-bottom: 6px; }
        .feat-desc { font-size: 13px; color: var(--text2); line-height: 1.6; }
        .themes-row { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 40px; }
        .theme-pill { display: flex; align-items: center; gap: 8px; padding: 10px 20px; border-radius: 999px; border: 1.5px solid var(--border); background: white; font-size: 14px; font-weight: 600; cursor: pointer; transition: all 0.2s; box-shadow: var(--shadow); }
        .theme-pill:hover { transform: translateY(-2px); box-shadow: var(--shadow2); }
        .testimonials-grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 16px; margin-top: 48px; }
        @media (max-width: 768px) { .testimonials-grid { grid-template-columns: 1fr; } }
        .testi-card { background: white; border: 1px solid var(--border); border-radius: var(--r); padding: 28px; box-shadow: var(--shadow); transition: all 0.2s; }
        .testi-card:hover { transform: translateY(-3px); box-shadow: var(--shadow2); }
        .testi-top { display: flex; align-items: center; gap: 12px; margin-bottom: 16px; }
        .testi-av { font-size: 28px; }
        .testi-name { font-size: 14px; font-weight: 700; color: var(--text); }
        .testi-tag { display: inline-block; padding: 2px 10px; border-radius: 999px; background: var(--bg2); font-size: 11px; color: var(--text2); margin-top: 3px; }
        .testi-text { font-size: 14px; color: var(--text2); line-height: 1.7; font-style: italic; }
        .stars { color: #f4b942; font-size: 13px; margin-bottom: 12px; }
        .modal-overlay { position: fixed; inset: 0; z-index: 200; background: rgba(45,42,38,0.4); backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center; padding: 24px; animation: fadeIn 0.2s ease; }
        @keyframes fadeIn { from{opacity:0} to{opacity:1} }
        .modal { background: white; border-radius: 28px; padding: 40px; width: 100%; max-width: 460px; box-shadow: 0 24px 80px rgba(0,0,0,0.15); animation: modalIn 0.35s cubic-bezier(0.22,1,0.36,1); max-height: 90vh; overflow-y: auto; }
        @keyframes modalIn { from{opacity:0;transform:translateY(20px) scale(0.97)} to{opacity:1;transform:translateY(0) scale(1)} }
        .modal-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 28px; }
        .modal-title { font-family: 'Playfair Display', serif; font-size: 26px; font-weight: 700; color: var(--text); }
        .modal-close { width: 36px; height: 36px; border-radius: 50%; background: var(--bg2); border: none; color: var(--text2); font-size: 18px; cursor: pointer; display: grid; place-items: center; transition: all 0.2s; }
        .modal-close:hover { background: var(--border); color: var(--text); }
        .progress { height: 4px; background: var(--bg2); border-radius: 99px; margin-bottom: 28px; overflow: hidden; }
        .progress-fill { height: 100%; border-radius: 99px; background: linear-gradient(90deg, #8b7bb5, #c47fa0); transition: width 0.4s ease; }
        .form-label { font-size: 12px; font-weight: 700; color: var(--text2); letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 8px; display: block; }
        .form-inp { width: 100%; padding: 14px 16px; background: var(--bg); border: 1.5px solid var(--border); border-radius: 14px; color: var(--text); font-family: 'Manrope', sans-serif; font-size: 15px; outline: none; transition: all 0.2s; margin-bottom: 6px; }
        .form-inp::placeholder { color: var(--text3); }
        .form-inp:focus { border-color: var(--accent); background: white; box-shadow: 0 0 0 3px rgba(139,123,181,0.12); }
        .form-inp.shake { animation: shake 0.4s ease; }
        @keyframes shake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-8px)} 40%{transform:translateX(8px)} 60%{transform:translateX(-5px)} 80%{transform:translateX(5px)} }
        .sugg-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 20px; }
        .sugg { padding: 5px 13px; border-radius: 999px; background: var(--bg2); border: 1px solid var(--border); font-size: 12px; color: var(--text2); cursor: pointer; transition: all 0.15s; font-family: 'Manrope', sans-serif; }
        .sugg:hover { background: var(--accent); color: white; border-color: var(--accent); }
        .theme-select { display: grid; grid-template-columns: repeat(3,1fr); gap: 8px; margin-bottom: 20px; }
        .theme-opt { padding: 12px 8px; border-radius: 14px; border: 2px solid var(--border); text-align: center; cursor: pointer; transition: all 0.2s; font-size: 12px; font-weight: 600; color: var(--text2); }
        .theme-opt:hover { border-color: var(--border2); }
        .theme-opt.active { border-color: var(--accent); color: var(--accent); background: #f3f0fb; }
        .theme-opt-emoji { font-size: 20px; display: block; margin-bottom: 4px; }
        .chips { display: flex; flex-direction: column; gap: 8px; margin-bottom: 10px; }
        .chip { display: flex; align-items: center; gap: 10px; padding: 10px 14px; background: var(--bg); border: 1.5px solid var(--border); border-radius: 14px; transition: all 0.2s; animation: chipIn 0.2s ease; }
        @keyframes chipIn { from{opacity:0;transform:translateY(5px)} to{opacity:1;transform:translateY(0)} }
        .chip:focus-within { border-color: var(--accent); background: white; box-shadow: 0 0 0 3px rgba(139,123,181,0.1); }
        .chip-av { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; font-family: 'Manrope', sans-serif; font-size: 13px; font-weight: 800; color: white; flex-shrink: 0; }
        .chip-inp { flex: 1; background: none; border: none; outline: none; color: var(--text); font-family: 'Manrope', sans-serif; font-size: 14px; }
        .chip-inp::placeholder { color: var(--text3); }
        .chip-rm { background: none; border: none; color: var(--text3); cursor: pointer; font-size: 12px; padding: 3px 6px; border-radius: 6px; transition: all 0.15s; }
        .chip-rm:hover { background: #fdf0ef; color: #b5827b; }
        .add-chip-btn { display: flex; align-items: center; gap: 8px; width: 100%; padding: 11px 14px; background: none; border: 1.5px dashed var(--border); border-radius: 14px; color: var(--text2); font-family: 'Manrope', sans-serif; font-size: 13px; cursor: pointer; transition: all 0.2s; margin-bottom: 8px; }
        .add-chip-btn:hover { border-color: var(--accent); color: var(--accent); background: #f3f0fb; }
        .counter { font-size: 11px; color: var(--text3); text-align: right; margin-bottom: 4px; }
        .counter b { color: var(--green); }
        .modal-btns { display: flex; gap: 10px; margin-top: 24px; }
        .mbtn-back { padding: 14px 20px; border-radius: 14px; background: var(--bg2); border: none; color: var(--text2); font-family: 'Manrope', sans-serif; font-size: 14px; font-weight: 600; cursor: pointer; transition: all 0.2s; }
        .mbtn-back:hover { background: var(--border); color: var(--text); }
        .mbtn-go { flex: 1; padding: 14px 20px; border-radius: 14px; background: linear-gradient(135deg, #8b7bb5, #c47fa0); border: none; color: white; font-family: 'Manrope', sans-serif; font-size: 15px; font-weight: 700; cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 16px rgba(139,123,181,0.3); }
        .mbtn-go:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 6px 24px rgba(139,123,181,0.45); }
        .mbtn-go:disabled { opacity: 0.5; cursor: not-allowed; }
        .spinner { width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.4); border-top-color: white; animation: spin 0.6s linear infinite; display: inline-block; }
        @keyframes spin { to{transform:rotate(360deg)} }
        .trust-row { display: flex; align-items: center; justify-content: center; gap: 24px; padding: 20px; flex-wrap: wrap; }
        .trust-item { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text3); }
        .trust-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--green); }
        .footer { background: var(--text); color: rgba(255,255,255,0.5); text-align: center; padding: 32px; font-size: 13px; }
        .footer span { color: rgba(255,255,255,0.8); }
      `}</style>

      <div className="bg-blobs">
        <div className="blob blob1" /><div className="blob blob2" /><div className="blob blob3" />
      </div>

      <div className="page">
        <nav className="navbar">
          <div className="nav-logo">
            <span className="nav-logo-icon">💸</span>
            SplitEase
          </div>
          <div className="nav-links">
            <a className="nav-link" href="#">Features</a>
            <a className="nav-link" href="#">How it works</a>
            <a className="nav-link" href="#">Themes</a>
          </div>
          <button className="nav-cta" onClick={() => setStep('form')}>Create Group →</button>
        </nav>

        <section className="hero">
          <div className="hero-pill"><span className="hero-pill-dot" />Free · No signup · Instant</div>
          <h1 className="hero-title">Split bills,<br /><em>not vibes.</em></h1>
          <p className="hero-sub">The most aesthetic expense splitting app for trips, roommates, and everything in between. 🌸</p>
          <div className="hero-btns">
            <button className="btn-primary" onClick={() => setStep('form')}>Create a Group ✨</button>
            <button className="btn-secondary">See how it works →</button>
          </div>
          <div className="preview-row">
            <div className="preview-card">
              <div className="preview-card-top">
                <div className="preview-av" style={{ background: '#7c9885' }}>P</div>
                <div><div className="preview-name">Priya</div><div className="preview-tag">Goa Trip ✈️</div></div>
              </div>
              <div className="preview-amount">₹2,400</div>
              <span className="preview-badge badge-green">Gets back ₹800</span>
            </div>
            <div className="preview-card">
              <div className="preview-card-top">
                <div className="preview-av" style={{ background: '#8b7bb5' }}>A</div>
                <div><div className="preview-name">Arjun</div><div className="preview-tag">Hostel Room 🏠</div></div>
              </div>
              <div className="preview-amount">₹1,200</div>
              <span className="preview-badge badge-red">Owes ₹400</span>
            </div>
            <div className="preview-card">
              <div className="preview-card-top">
                <div className="preview-av" style={{ background: '#c47fa0' }}>S</div>
                <div><div className="preview-name">Sneha</div><div className="preview-tag">Friends 🫂</div></div>
              </div>
              <div className="preview-amount">₹3,600</div>
              <span className="preview-badge badge-purple">Settled ✓</span>
            </div>
          </div>
        </section>

        <section className="section">
          <div style={{ maxWidth: 560 }}>
            <div className="section-label">Everything you need</div>
            <h2 className="section-title">Built for real life,<br />made beautiful.</h2>
            <p className="section-sub">From Goa trips to monthly rent, SplitEase makes every shared expense feel effortless.</p>
          </div>
          <div className="features-grid">
            {FEATURES.map(f => (
              <div key={f.title} className="feat-card">
                <div className="feat-icon">{f.emoji}</div>
                <div className="feat-title">{f.title}</div>
                <div className="feat-desc">{f.desc}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0 }}>
          <div className="section-label">Group Themes</div>
          <h2 className="section-title">Every group has<br />its own vibe.</h2>
          <div className="themes-row">
            {GROUP_THEMES.map(t => (
              <div key={t.id} className="theme-pill" style={{ background: t.bg, borderColor: t.color + '44' }}>
                <span>{t.emoji}</span>
                <span style={{ color: t.color }}>{t.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="section" style={{ paddingTop: 0 }}>
          <div className="section-label">Loved by users</div>
          <h2 className="section-title">Real stories,<br />real savings.</h2>
          <div className="testimonials-grid">
            {TESTIMONIALS.map(t => (
              <div key={t.name} className="testi-card">
                <div className="stars">★★★★★</div>
                <p className="testi-text">"{t.text}"</p>
                <div className="testi-top" style={{ marginTop: 16, marginBottom: 0 }}>
                  <div className="testi-av">{t.avatar}</div>
                  <div><div className="testi-name">{t.name}</div><span className="testi-tag">{t.tag}</span></div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section style={{ padding: '0 24px 80px' }}>
          <div style={{ maxWidth: 700, margin: '0 auto', background: 'linear-gradient(135deg, #8b7bb5, #c47fa0)', borderRadius: 28, padding: '56px 48px', textAlign: 'center', boxShadow: '0 20px 60px rgba(139,123,181,0.3)' }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>🌸</div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 36, fontWeight: 700, color: 'white', marginBottom: 12, letterSpacing: '-0.02em' }}>Ready to split smarter?</h2>
            <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: 16, marginBottom: 28, lineHeight: 1.6 }}>Create your first group in under 30 seconds. No signup required.</p>
            <button className="btn-secondary" onClick={() => setStep('form')}>Create a Group ✨</button>
          </div>
        </section>

        <footer className="footer">Made with 🌸 by <span>SplitEase</span> · Free forever · No signup needed</footer>
      </div>

      {step === 'form' && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setStep('hero') }}>
          <div className="modal">
            <div className="modal-top">
              <div className="modal-title">New Group ✨</div>
              <button className="modal-close" onClick={() => setStep('hero')}>✕</button>
            </div>
            <div className="progress"><div className="progress-fill" style={{ width: '60%' }} /></div>
            <label className="form-label">Group Name</label>
            <input className={`form-inp${nameShake ? ' shake' : ''}`} placeholder="e.g. Goa Trip, Hostel Room 4" value={groupName} autoFocus onChange={e => setGroupName(e.target.value)} />
            <div className="sugg-row">
              {SUGGESTIONS.map(s => <button key={s} className="sugg" onClick={() => setGroupName(s)}>{s}</button>)}
            </div>
            <label className="form-label">Group Theme</label>
            <div className="theme-select">
              {GROUP_THEMES.map(t => (
                <div key={t.id} className={`theme-opt ${selectedTheme.id === t.id ? 'active' : ''}`} onClick={() => setSelectedTheme(t)} style={selectedTheme.id === t.id ? { background: t.bg, borderColor: t.color, color: t.color } : {}}>
                  <span className="theme-opt-emoji">{t.emoji}</span>{t.label}
                </div>
              ))}
            </div>
            <label className="form-label">Members</label>
            <div className="chips">
              {members.map((m, i) => {
                const colors = ['#7c9885', '#8b7bb5', '#c9956b', '#c47fa0', '#6b8ab5', '#b5827b']
                const color = colors[i % colors.length]
                const initial = m.name.trim() ? m.name.trim()[0].toUpperCase() : String(i + 1)
                return (
                  <div key={m.id} className="chip">
                    <div className="chip-av" style={{ background: color }}>{initial}</div>
                    <input className="chip-inp" placeholder={`Member ${i + 1} name`} value={m.name} onChange={e => updateMember(m.id, e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && i === members.length - 1) addMember() }} />
                    {members.length > 2 && <button className="chip-rm" onClick={() => removeMember(m.id)}>✕</button>}
                  </div>
                )
              })}
            </div>
            <div className="counter"><b>{validCount}</b> of {members.length} named</div>
            <button className="add-chip-btn" onClick={addMember}>+ Add another member</button>
            <div className="modal-btns">
              <button className="mbtn-back" onClick={() => setStep('hero')}>← Back</button>
              <button className="mbtn-go" onClick={createGroup} disabled={loading}>
                {loading ? <span style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center' }}><span className="spinner" /> Creating...</span> : <span>Create Group {selectedTheme.emoji}</span>}
              </button>
            </div>
            <div className="trust-row">
              <div className="trust-item"><span className="trust-dot" /> No account needed</div>
              <div className="trust-item"><span className="trust-dot" /> Free forever</div>
              <div className="trust-item"><span className="trust-dot" /> Share via link</div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}