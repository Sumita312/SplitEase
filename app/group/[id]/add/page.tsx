/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'
import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

const MOOD_TAGS = [
  { label: 'Foodie 🍕', value: 'foodie', color: '#c9956b', bg: '#fdf4ee' },
  { label: 'Travel ✈️', value: 'travel', color: '#7c9885', bg: '#f0f5f2' },
  { label: 'Fun 🎉', value: 'fun', color: '#c47fa0', bg: '#fdf0f6' },
  { label: 'Essentials 🛒', value: 'essentials', color: '#8b7bb5', bg: '#f3f0fb' },
  { label: 'Emergency 🚨', value: 'emergency', color: '#b5827b', bg: '#fdf0ef' },
  { label: 'Other ✨', value: 'other', color: '#6b8ab5', bg: '#f0f3fd' },
]

export default function AddExpense() {
  const { id } = useParams()
  const router = useRouter()
  const [members, setMembers] = useState<any[]>([])
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [paidBy, setPaidBy] = useState('')
  const [splitWith, setSplitWith] = useState<string[]>([])
  const [moodTag, setMoodTag] = useState('other')
  const [loading, setLoading] = useState(false)

  useEffect(() => { fetchMembers() }, [])

  const fetchMembers = async () => {
    const { data } = await supabase.from('members').select('*').eq('group_id', id)
    setMembers(data || [])
    setSplitWith(data?.map((m: any) => m.id) || [])
  }

  const toggleSplit = (mid: string) =>
    setSplitWith(prev => prev.includes(mid) ? prev.filter(i => i !== mid) : [...prev, mid])

  const addExpense = async () => {
    if (!description) return alert('Enter a description!')
    if (!amount) return alert('Enter an amount!')
    if (!paidBy) return alert('Select who paid!')
    if (!splitWith.length) return alert('Select at least one person!')
    setLoading(true)
    const { data: expense, error } = await supabase
      .from('expenses')
      .insert({ group_id: id, paid_by: paidBy, description, amount: parseFloat(amount), mood_tag: moodTag, settled: false })
      .select().single()
    if (error) { alert('Error: ' + error.message); setLoading(false); return }
    await supabase.from('expense_splits').insert(splitWith.map(mid => ({ expense_id: expense.id, member_id: mid })))
    router.push(`/group/${id}`)
  }

  const perPerson = amount && splitWith.length ? (parseFloat(amount) / splitWith.length).toFixed(2) : null
  const chipColors = ['#7c9885', '#8b7bb5', '#c9956b', '#c47fa0', '#6b8ab5', '#b5827b']

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600;700;800&family=Playfair+Display:ital,wght@0,700;1,600&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        :root {
          --bg: #faf8f5; --bg2: #f3ede6; --card: #ffffff;
          --border: rgba(0,0,0,0.07); --border2: rgba(0,0,0,0.13);
          --text: #2d2a26; --text2: #6b6560; --text3: #9e9890;
          --accent: #8b7bb5; --green: #7c9885; --pink: #c47fa0;
          --r: 20px; --shadow: 0 4px 24px rgba(0,0,0,0.07); --shadow2: 0 8px 40px rgba(0,0,0,0.1);
        }
        html, body { min-height: 100vh; }
        body { font-family: 'Manrope', sans-serif; background: var(--bg); color: var(--text); }
        .bg-blobs { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
        .blob { position: absolute; border-radius: 50%; filter: blur(60px); opacity: 0.3; animation: blobFloat ease-in-out infinite alternate; }
        .blob1 { width: 400px; height: 400px; background: #e8d5f5; top: -100px; right: -80px; animation-duration: 8s; }
        .blob2 { width: 300px; height: 300px; background: #fde8d8; bottom: -80px; left: -60px; animation-duration: 10s; }
        @keyframes blobFloat { from{transform:translate(0,0) scale(1)} to{transform:translate(15px,-15px) scale(1.04)} }
        .page { position: relative; z-index: 1; max-width: 540px; margin: 0 auto; padding: 32px 20px 80px; animation: fadeUp 0.4s ease both; }
        @keyframes fadeUp { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
        @keyframes chipIn { from{opacity:0;transform:translateY(5px)} to{opacity:1;transform:translateY(0)} }
        .topbar { display: flex; align-items: center; gap: 14px; margin-bottom: 32px; }
        .back-btn { width: 42px; height: 42px; border-radius: 50%; background: white; border: 1.5px solid var(--border); color: var(--text2); font-size: 18px; display: flex; align-items: center; justify-content: center; text-decoration: none; transition: all 0.2s; flex-shrink: 0; box-shadow: var(--shadow); }
        .back-btn:hover { border-color: var(--accent); color: var(--accent); }
        .page-title { font-family: 'Playfair Display', serif; font-size: 26px; font-weight: 700; color: var(--text); }
        .page-sub { font-size: 13px; color: var(--text3); margin-top: 2px; }
        .card { background: white; border: 1px solid var(--border); border-radius: var(--r); padding: 24px; box-shadow: var(--shadow); margin-bottom: 14px; }
        .card-label { font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text3); margin-bottom: 14px; display: flex; align-items: center; gap: 8px; }
        .card-label::after { content: ''; flex: 1; height: 1px; background: var(--border); }
        .inp { width: 100%; padding: 13px 16px; background: var(--bg); border: 1.5px solid var(--border); border-radius: 14px; color: var(--text); font-family: 'Manrope', sans-serif; font-size: 15px; outline: none; transition: all 0.2s; }
        .inp::placeholder { color: var(--text3); }
        .inp:focus { border-color: var(--accent); background: white; box-shadow: 0 0 0 3px rgba(139,123,181,0.1); }
        .amount-wrap { position: relative; }
        .rupee { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); font-family: 'Playfair Display', serif; font-weight: 700; font-size: 20px; color: var(--accent); pointer-events: none; }
        .amount-inp { padding-left: 36px !important; font-family: 'Playfair Display', serif; font-size: 26px; font-weight: 700; letter-spacing: -0.02em; }
        .per-person-pill { display: inline-flex; align-items: center; gap: 6px; margin-top: 10px; padding: 6px 14px; border-radius: 999px; background: #f3f0fb; border: 1px solid rgba(139,123,181,0.2); font-size: 13px; font-weight: 600; color: var(--accent); }
        .mood-grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 8px; }
        .mood-opt { padding: 10px 8px; border-radius: 12px; border: 2px solid var(--border); text-align: center; cursor: pointer; transition: all 0.2s; font-size: 12px; font-weight: 600; color: var(--text2); }
        .mood-opt:hover { border-color: var(--border2); }
        .mood-opt.active { font-weight: 700; }
        .paid-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(100px,1fr)); gap: 8px; }
        .paid-card { padding: 14px 8px; border-radius: 14px; background: var(--bg); border: 2px solid var(--border); cursor: pointer; transition: all 0.2s; text-align: center; font-size: 13px; font-weight: 600; color: var(--text2); position: relative; }
        .paid-card:hover { border-color: var(--border2); }
        .paid-card.sel { background: #f3f0fb; border-color: var(--accent); color: var(--accent); }
        .paid-av { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; font-size: 14px; font-weight: 800; color: white; margin: 0 auto 8px; }
        .paid-check { position: absolute; top: 6px; right: 6px; width: 16px; height: 16px; border-radius: 50%; background: var(--accent); display: none; align-items: center; justify-content: center; font-size: 9px; color: white; }
        .paid-card.sel .paid-check { display: flex; }
        .quick-row { display: flex; gap: 8px; margin-bottom: 12px; }
        .quick-btn { padding: 6px 16px; border-radius: 999px; background: var(--bg2); border: 1px solid var(--border); font-size: 12px; font-weight: 600; color: var(--text2); cursor: pointer; transition: all 0.15s; font-family: 'Manrope', sans-serif; }
        .quick-btn:hover { border-color: var(--accent); color: var(--accent); background: #f3f0fb; }
        .split-list { display: flex; flex-direction: column; gap: 8px; }
        .split-card { display: flex; align-items: center; gap: 12px; padding: 12px 14px; background: var(--bg); border: 2px solid var(--border); border-radius: 14px; cursor: pointer; transition: all 0.2s; animation: chipIn 0.2s ease; }
        .split-card:hover { border-color: var(--border2); }
        .split-card.sel { background: #f3f0fb; border-color: var(--accent); }
        .split-av { width: 32px; height: 32px; border-radius: 9px; display: grid; place-items: center; font-family: 'Manrope', sans-serif; font-size: 13px; font-weight: 800; color: white; flex-shrink: 0; }
        .split-name { flex: 1; font-size: 14px; font-weight: 600; color: var(--text2); }
        .split-card.sel .split-name { color: var(--accent); }
        .split-amt { font-size: 12px; font-weight: 700; color: var(--text3); }
        .split-card.sel .split-amt { color: var(--accent); }
        .checkbox { width: 20px; height: 20px; border-radius: 6px; border: 2px solid var(--border); display: flex; align-items: center; justify-content: center; font-size: 11px; flex-shrink: 0; transition: all 0.2s; }
        .split-card.sel .checkbox { background: var(--accent); border-color: var(--accent); color: white; }
        .submit-btn { width: 100%; padding: 17px; border-radius: 16px; border: none; color: white; font-family: 'Manrope', sans-serif; font-size: 16px; font-weight: 700; cursor: pointer; background: linear-gradient(135deg, #8b7bb5, #c47fa0); box-shadow: 0 4px 20px rgba(139,123,181,0.35); transition: all 0.2s; }
        .submit-btn:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(139,123,181,0.5); }
        .submit-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .spinner { width: 16px; height: 16px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.4); border-top-color: white; animation: spin 0.6s linear infinite; display: inline-block; }
        @keyframes spin { to{transform:rotate(360deg)} }
      `}</style>

      <div className="bg-blobs">
        <div className="blob blob1" /><div className="blob blob2" />
      </div>

      <div className="page">
        <div className="topbar">
          <a href={`/group/${id}`} className="back-btn">←</a>
          <div>
            <div className="page-title">Add Expense ✨</div>
            <div className="page-sub">What did you spend on?</div>
          </div>
        </div>

        {/* DETAILS */}
        <div className="card">
          <div className="card-label">Details</div>
          <input className="inp" type="text" placeholder="e.g. Dinner, Cab, Hotel..." value={description} onChange={e => setDescription(e.target.value)} autoFocus style={{ marginBottom: 10 }} />
          <div className="amount-wrap">
            <span className="rupee">₹</span>
            <input className="inp amount-inp" type="number" placeholder="0.00" value={amount} onChange={e => setAmount(e.target.value)} />
          </div>
          {perPerson && (
            <div><span className="per-person-pill">🌸 ₹{perPerson} per person · {splitWith.length} people</span></div>
          )}
        </div>

        {/* MOOD TAG */}
        <div className="card">
          <div className="card-label">Mood Tag</div>
          <div className="mood-grid">
            {MOOD_TAGS.map(t => (
              <div key={t.value} className={`mood-opt ${moodTag === t.value ? 'active' : ''}`} onClick={() => setMoodTag(t.value)} style={moodTag === t.value ? { background: t.bg, borderColor: t.color, color: t.color } : {}}>
                {t.label}
              </div>
            ))}
          </div>
        </div>

        {/* WHO PAID */}
        <div className="card">
          <div className="card-label">Who paid?</div>
          <div className="paid-grid">
            {members.map((m, i) => {
              const color = chipColors[i % chipColors.length]
              return (
                <div key={m.id} className={`paid-card ${paidBy === m.id ? 'sel' : ''}`} onClick={() => setPaidBy(m.id)}>
                  <div className="paid-check">✓</div>
                  <div className="paid-av" style={{ background: color }}>{m.name[0]?.toUpperCase()}</div>
                  {m.name}
                </div>
              )
            })}
          </div>
        </div>

        {/* SPLIT WITH */}
        <div className="card">
          <div className="card-label">Split with</div>
          <div className="quick-row">
            <button className="quick-btn" onClick={() => setSplitWith(members.map(m => m.id))}>Select all</button>
            <button className="quick-btn" onClick={() => setSplitWith([])}>Clear all</button>
          </div>
          <div className="split-list">
            {members.map((m, i) => {
              const color = chipColors[i % chipColors.length]
              const selected = splitWith.includes(m.id)
              return (
                <div key={m.id} className={`split-card ${selected ? 'sel' : ''}`} onClick={() => toggleSplit(m.id)}>
                  <div className="split-av" style={{ background: color }}>{m.name[0]?.toUpperCase()}</div>
                  <span className="split-name">{m.name}</span>
                  {selected && perPerson && <span className="split-amt">₹{perPerson}</span>}
                  <div className="checkbox">{selected ? '✓' : ''}</div>
                </div>
              )
            })}
          </div>
        </div>

        {/* SUBMIT */}
        <button className="submit-btn" onClick={addExpense} disabled={loading}>
          {loading
            ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}><span className="spinner" /> Adding...</span>
            : <span>{perPerson ? `Add Expense — ₹${perPerson}/person ✨` : 'Add Expense ✨'}</span>
          }
        </button>
      </div>
    </>
  )
}