/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'
import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'

export default function GroupPage() {
  const { id } = useParams()
  const [group, setGroup] = useState<any>(null)
  const [members, setMembers] = useState<any[]>([])
  const [expenses, setExpenses] = useState<any[]>([])
  const [splits, setSplits] = useState<any[]>([])
  const [newMember, setNewMember] = useState('')
  const [addingMember, setAddingMember] = useState(false)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'overview' | 'expenses' | 'settle' | 'analytics' | 'goals' | 'activity'>('overview')
  const [darkMode, setDarkMode] = useState(false)
  const [celebrateId, setCelebrateId] = useState<string | null>(null)
  const [showSettleModal, setShowSettleModal] = useState(false)
  const [settleFrom, setSettleFrom] = useState('')
  const [settleTo, setSettleTo] = useState('')
  const [settleAmt, setSettleAmt] = useState('')
  const [settling, setSettling] = useState(false)
  const [goalName, setGoalName] = useState('')
  const [goalAmount, setGoalAmount] = useState('')
  const [goalCurrent, setGoalCurrent] = useState('')
  const [goals, setGoals] = useState<any[]>([])
  const [showGoalForm, setShowGoalForm] = useState(false)
  const [comments, setComments] = useState<Record<string, {text: string; author: string; time: string}[]>>({})
  const [commentText, setCommentText] = useState<Record<string, string>>({})
  const [commentAuthor, setCommentAuthor] = useState('')
  const [showCommentFor, setShowCommentFor] = useState<string | null>(null)
  const [reminderMsg, setReminderMsg] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => { fetchAll() }, [])

  const fetchAll = async () => {
    const [g, m, e, s] = await Promise.all([
      supabase.from('groups').select('*').eq('id', id).single(),
      supabase.from('members').select('*').eq('group_id', id),
      supabase.from('expenses').select('*').eq('group_id', id).order('created_at', { ascending: false }),
      supabase.from('expense_splits').select('*'),
    ])
    setGroup(g.data)
    setMembers(m.data || [])
    setExpenses(e.data || [])
    setSplits(s.data || [])
    setLoading(false)
    // load goals from localStorage
    const saved = localStorage.getItem(`goals_${id}`)
    if (saved) setGoals(JSON.parse(saved))
    const savedComments = localStorage.getItem(`comments_${id}`)
    if (savedComments) setComments(JSON.parse(savedComments))
  }

  const addMember = async () => {
    if (!newMember.trim()) return
    await supabase.from('members').insert({ group_id: id, name: newMember.trim() })
    setNewMember(''); setAddingMember(false); fetchAll()
  }

  const removeMember = async (memberId: string, memberName: string) => {
    if (!confirm(`Remove ${memberName} from the group?`)) return
    await supabase.from('members').delete().eq('id', memberId)
    fetchAll()
  }

  const getMember = (mid: string) => members.find(m => m.id === mid)

  const balances: Record<string, number> = {}
  members.forEach(m => { balances[m.id] = 0 })
  expenses.forEach(exp => {
    const expSplits = splits.filter(s => s.expense_id === exp.id)
    if (!expSplits.length) return
    const share = exp.amount / expSplits.length
    balances[exp.paid_by] = (balances[exp.paid_by] || 0) + exp.amount
    expSplits.forEach(s => { balances[s.member_id] = (balances[s.member_id] || 0) - share })
  })

  const owesMap: Record<string, Record<string, number>> = {}
  expenses.forEach(exp => {
    const expSplits = splits.filter(s => s.expense_id === exp.id)
    if (!expSplits.length) return
    const share = exp.amount / expSplits.length
    const payer = getMember(exp.paid_by)
    if (!payer) return
    expSplits.forEach(s => {
      if (s.member_id === exp.paid_by) return
      const debtor = getMember(s.member_id)
      if (!debtor) return
      if (!owesMap[debtor.name]) owesMap[debtor.name] = {}
      owesMap[debtor.name][payer.name] = (owesMap[debtor.name][payer.name] || 0) + share
    })
  })
  Object.keys(owesMap).forEach(fromName => {
    Object.keys(owesMap[fromName]).forEach(toName => {
      const forward = owesMap[fromName]?.[toName] || 0
      const reverse = owesMap[toName]?.[fromName] || 0
      if (forward > 0 && reverse > 0) {
        const net = forward - reverse
        if (net > 0.01) { owesMap[fromName][toName] = net; owesMap[toName][fromName] = 0 }
        else if (net < -0.01) { owesMap[toName][fromName] = -net; owesMap[fromName][toName] = 0 }
        else { owesMap[fromName][toName] = 0; owesMap[toName][fromName] = 0 }
      }
    })
  })
  const settlements: { from: string; to: string; fromId: string; toId: string; amount: number }[] = []
  Object.keys(owesMap).forEach(fromName => {
    Object.keys(owesMap[fromName]).forEach(toName => {
      const amount = owesMap[fromName][toName]
      const fromMember = members.find(m => m.name === fromName)
      const toMember = members.find(m => m.name === toName)
      if (amount > 0.01) settlements.push({ from: fromName, to: toName, fromId: fromMember?.id, toId: toMember?.id, amount })
    })
  })

  const markSettled = async (s: any) => {
    setSettleFrom(s.from); setSettleTo(s.to); setSettleAmt(s.amount.toFixed(0))
    setShowSettleModal(true)
  }

  const confirmSettle = async () => {
    setSettling(true)
    const fromMember = members.find(m => m.name === settleFrom)
    const toMember = members.find(m => m.name === settleTo)
    if (fromMember && toMember) {
      const { data: exp } = await supabase.from('expenses').insert({
        group_id: id, description: `Settlement: ${settleFrom} → ${settleTo}`,
        amount: parseFloat(settleAmt), paid_by: fromMember.id, settled: true,
      }).select().single()
      if (exp) {
        await supabase.from('expense_splits').insert({ expense_id: exp.id, member_id: toMember.id })
      }
    }
    setCelebrateId(settleFrom)
    setTimeout(() => setCelebrateId(null), 3000)
    setShowSettleModal(false); setSettling(false); fetchAll()
  }

  const addGoal = () => {
    if (!goalName || !goalAmount) return
    const newGoal = { id: Date.now(), name: goalName, target: parseFloat(goalAmount), current: parseFloat(goalCurrent || '0') }
    const updated = [...goals, newGoal]
    setGoals(updated)
    localStorage.setItem(`goals_${id}`, JSON.stringify(updated))
    setGoalName(''); setGoalAmount(''); setGoalCurrent(''); setShowGoalForm(false)
  }

  const addComment = (expId: string) => {
    if (!commentText[expId]?.trim() || !commentAuthor.trim()) return
    const newComment = { text: commentText[expId], author: commentAuthor, time: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) }
    const updated = { ...comments, [expId]: [...(comments[expId] || []), newComment] }
    setComments(updated)
    localStorage.setItem(`comments_${id}`, JSON.stringify(updated))
    setCommentText(prev => ({ ...prev, [expId]: '' }))
  }

  const sendReminder = (fromName: string, toName: string, amount: number) => {
    const msg = `Hey ${toName}! 👋 Just a friendly reminder that you owe ${fromName} ₹${amount.toFixed(0)} on SplitEase. Link: ${window.location.href}`
    navigator.clipboard.writeText(msg)
    setReminderMsg(`Reminder copied for ${toName}! Paste it in WhatsApp 📱`)
    setTimeout(() => setReminderMsg(null), 3000)
  }

  const exportCSV = () => {
    const rows = [['Description', 'Amount', 'Paid By', 'Date']]
    expenses.forEach(exp => {
      const payer = getMember(exp.paid_by)
      rows.push([exp.description, `₹${exp.amount}`, payer?.name || '?', new Date(exp.created_at).toLocaleDateString('en-IN')])
    })
    const csv = rows.map(r => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a'); a.href = url; a.download = `${group?.name || 'group'}-expenses.csv`; a.click()
  }

  const chipColors = ['#7c9885', '#8b7bb5', '#c9956b', '#c47fa0', '#6b8ab5', '#b5827b']
  const totalSpent = expenses.filter(e => !e.settled).reduce((s, e) => s + e.amount, 0)

  const dm = darkMode

  if (loading) return (
    <div style={{ minHeight: '100vh', background: '#faf8f5', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Manrope, sans-serif', color: '#6b6560' }}>
      Loading your group... 🌸
    </div>
  )

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Manrope:wght@300;400;500;600;700;800&family=Playfair+Display:ital,wght@0,700;1,600&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        :root {
          --bg: ${dm ? '#1a1814' : '#faf8f5'}; --bg2: ${dm ? '#2a2620' : '#f3ede6'}; --card: ${dm ? '#242018' : '#ffffff'};
          --border: ${dm ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)'}; --border2: ${dm ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.13)'};
          --text: ${dm ? '#f0ebe3' : '#2d2a26'}; --text2: ${dm ? '#a09890' : '#6b6560'}; --text3: ${dm ? '#706860' : '#9e9890'};
          --accent: #8b7bb5; --green: #7c9885; --pink: #c47fa0;
          --r: 20px; --shadow: 0 4px 24px rgba(0,0,0,${dm ? '0.3' : '0.07'}); --shadow2: 0 8px 40px rgba(0,0,0,${dm ? '0.5' : '0.1'});
        }
        html, body { min-height: 100vh; }
        body { font-family: 'Manrope', sans-serif; background: var(--bg); color: var(--text); transition: background 0.3s, color 0.3s; }
        .bg-blobs { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
        .blob { position: absolute; border-radius: 50%; filter: blur(60px); opacity: ${dm ? '0.15' : '0.3'}; animation: blobFloat ease-in-out infinite alternate; }
        .blob1 { width: 500px; height: 500px; background: #e8d5f5; top: -150px; right: -100px; animation-duration: 8s; }
        .blob2 { width: 400px; height: 400px; background: #fde8d8; bottom: -100px; left: -80px; animation-duration: 10s; }
        @keyframes blobFloat { from{transform:translate(0,0) scale(1)} to{transform:translate(20px,-20px) scale(1.05)} }
        .page { position: relative; z-index: 1; max-width: 700px; margin: 0 auto; padding: 24px 20px 80px; animation: fadeUp 0.4s ease both; }
        @keyframes fadeUp { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
        @keyframes chipIn { from{opacity:0;transform:translateY(5px)} to{opacity:1;transform:translateY(0)} }
        @keyframes confettiFall { 0%{transform:translateY(-20px) rotate(0deg);opacity:1} 100%{transform:translateY(110vh) rotate(720deg);opacity:0} }
        @keyframes spin { to{transform:rotate(360deg)} }

        .topbar { display: flex; align-items: center; gap: 12px; margin-bottom: 24px; flex-wrap: wrap; }
        .back-btn { width: 42px; height: 42px; border-radius: 50%; background: var(--card); border: 1.5px solid var(--border); color: var(--text2); font-size: 18px; display: flex; align-items: center; justify-content: center; text-decoration: none; transition: all 0.2s; flex-shrink: 0; box-shadow: var(--shadow); }
        .back-btn:hover { border-color: var(--accent); color: var(--accent); }
        .group-name { font-family: 'Playfair Display', serif; font-size: 24px; font-weight: 700; color: var(--text); flex: 1; }
        .group-meta { font-size: 12px; color: var(--text3); margin-top: 2px; }
        .share-btn { display: flex; align-items: center; gap: 6px; padding: 10px 18px; border-radius: 999px; background: var(--card); border: 1.5px solid var(--border); color: var(--text2); font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; font-family: 'Manrope', sans-serif; box-shadow: var(--shadow); white-space: nowrap; }
        .share-btn:hover { border-color: var(--accent); color: var(--accent); }
        .dark-btn { width: 38px; height: 38px; border-radius: 50%; background: var(--card); border: 1.5px solid var(--border); color: var(--text2); font-size: 16px; display: grid; place-items: center; cursor: pointer; transition: all 0.2s; box-shadow: var(--shadow); }

        /* TABS */
        .tabs-wrap { display: flex; gap: 0; overflow-x: auto; background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 6px; margin-bottom: 24px; box-shadow: var(--shadow); scrollbar-width: none; }
        .tabs-wrap::-webkit-scrollbar { display: none; }
        .tab-btn { padding: 10px 16px; border-radius: 12px; border: none; cursor: pointer; font-family: 'Manrope', sans-serif; font-size: 12px; font-weight: 600; transition: all 0.2s; white-space: nowrap; background: none; color: var(--text3); }
        .tab-btn.active { background: linear-gradient(135deg, #8b7bb5, #c47fa0); color: white; box-shadow: 0 2px 12px rgba(139,123,181,0.3); }
        .tab-btn:not(.active):hover { background: var(--bg2); color: var(--text2); }

        .card { background: var(--card); border: 1px solid var(--border); border-radius: var(--r); padding: 24px; box-shadow: var(--shadow); margin-bottom: 14px; transition: box-shadow 0.2s; }
        .card:hover { box-shadow: var(--shadow2); }
        .card-label { font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: var(--text3); margin-bottom: 16px; display: flex; align-items: center; justify-content: space-between; }
        .card-badge { background: var(--bg2); border-radius: 999px; padding: 3px 10px; font-size: 11px; color: var(--text2); font-weight: 500; letter-spacing: 0; }

        .members-row { display: flex; gap: 16px; flex-wrap: wrap; }
        .member-item { display: flex; flex-direction: column; align-items: center; gap: 6px; position: relative; }
        .member-av { width: 48px; height: 48px; border-radius: 50%; display: grid; place-items: center; font-family: 'Manrope', sans-serif; font-size: 18px; font-weight: 800; color: white; transition: transform 0.2s; cursor: default; box-shadow: 0 2px 12px rgba(0,0,0,0.12); }
        .member-av:hover { transform: scale(1.1); }
        .member-name { font-size: 11px; color: var(--text2); max-width: 52px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: center; font-weight: 500; }
        .member-rm { position: absolute; top: -4px; right: -4px; width: 18px; height: 18px; border-radius: 50%; background: #b5827b; border: 2px solid var(--card); color: white; font-size: 9px; display: none; align-items: center; justify-content: center; cursor: pointer; font-weight: 800; }
        .member-item:hover .member-rm { display: flex; }
        .add-circle { width: 48px; height: 48px; border-radius: 50%; border: 2px dashed var(--border); display: grid; place-items: center; font-size: 20px; color: var(--text3); cursor: pointer; transition: all 0.2s; }
        .add-circle:hover { border-color: var(--accent); color: var(--accent); background: #f3f0fb; }
        .add-member-row { display: flex; gap: 8px; margin-top: 16px; }
        .add-member-inp { flex: 1; padding: 10px 14px; background: var(--bg); border: 1.5px solid var(--border); border-radius: 12px; color: var(--text); font-family: 'Manrope', sans-serif; font-size: 14px; outline: none; transition: border-color 0.2s; }
        .add-member-inp:focus { border-color: var(--accent); }
        .add-member-inp::placeholder { color: var(--text3); }
        .add-ok { padding: 10px 18px; border-radius: 12px; background: linear-gradient(135deg, #8b7bb5, #c47fa0); border: none; color: white; font-family: 'Manrope', sans-serif; font-size: 14px; font-weight: 700; cursor: pointer; }
        .add-cancel { padding: 10px 12px; border-radius: 12px; background: var(--bg2); border: none; color: var(--text2); font-family: 'Manrope', sans-serif; font-size: 14px; cursor: pointer; }

        .add-expense-btn { width: 100%; padding: 16px; border-radius: 16px; border: none; color: white; font-family: 'Manrope', sans-serif; font-size: 16px; font-weight: 700; cursor: pointer; background: linear-gradient(135deg, #8b7bb5, #c47fa0); box-shadow: 0 4px 20px rgba(139,123,181,0.35); transition: all 0.2s; display: block; text-align: center; text-decoration: none; margin-bottom: 14px; }
        .add-expense-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(139,123,181,0.45); }

        .balance-row { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--border); }
        .balance-row:first-child { padding-top: 0; }
        .balance-row:last-child { border-bottom: none; padding-bottom: 0; }
        .bal-av { width: 38px; height: 38px; border-radius: 50%; display: grid; place-items: center; font-family: 'Manrope', sans-serif; font-size: 15px; font-weight: 800; color: white; flex-shrink: 0; }
        .bal-name { flex: 1; font-size: 14px; font-weight: 600; color: var(--text); }
        .bal-amt { padding: 5px 14px; border-radius: 999px; font-family: 'Manrope', sans-serif; font-size: 13px; font-weight: 700; }
        .bal-pos { background: #eef5f1; color: var(--green); }
        .bal-neg { background: #fdf0ef; color: #b5827b; }
        .bal-zero { background: var(--bg2); color: var(--text3); font-size: 12px; }

        .settlement-card { display: flex; align-items: center; gap: 10px; padding: 14px 16px; border-radius: 14px; background: var(--bg); border: 1.5px solid var(--border); margin-bottom: 8px; transition: all 0.2s; animation: chipIn 0.2s ease; flex-wrap: wrap; }
        .settlement-card:last-child { margin-bottom: 0; }
        .settlement-card:hover { border-color: var(--border2); box-shadow: var(--shadow); }
        .set-av { width: 32px; height: 32px; border-radius: 9px; display: grid; place-items: center; font-family: 'Manrope', sans-serif; font-size: 13px; font-weight: 800; color: white; flex-shrink: 0; }
        .set-body { flex: 1; font-size: 14px; min-width: 140px; }
        .set-from { font-weight: 700; color: #b5827b; }
        .set-owes { color: var(--text3); font-size: 13px; }
        .set-to { font-weight: 700; color: var(--green); }
        .set-arrow { color: var(--text3); flex-shrink: 0; font-size: 14px; }
        .set-amt { font-family: 'Playfair Display', serif; font-size: 17px; font-weight: 700; color: var(--accent); flex-shrink: 0; }
        .set-actions { display: flex; gap: 6px; }
        .settle-btn { padding: 7px 14px; border-radius: 10px; border: none; background: linear-gradient(135deg, #8b7bb5, #c47fa0); color: white; font-family: 'Manrope', sans-serif; font-size: 12px; font-weight: 700; cursor: pointer; }
        .remind-btn { padding: 7px 14px; border-radius: 10px; border: 1.5px solid var(--border); background: var(--card); color: var(--text2); font-family: 'Manrope', sans-serif; font-size: 12px; font-weight: 600; cursor: pointer; }
        .all-settled { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 20px; border-radius: 14px; background: #eef5f1; color: var(--green); font-size: 14px; font-weight: 600; }

        .expense-item { display: flex; align-items: flex-start; gap: 14px; padding: 16px 0; border-bottom: 1px solid var(--border); }
        .expense-item:first-child { padding-top: 0; }
        .expense-item:last-child { border-bottom: none; padding-bottom: 0; }
        .exp-icon { width: 42px; height: 42px; border-radius: 13px; background: var(--bg2); display: grid; place-items: center; font-size: 18px; flex-shrink: 0; }
        .exp-desc { font-size: 15px; font-weight: 700; color: var(--text); }
        .exp-meta { font-size: 12px; color: var(--text3); margin-top: 2px; }
        .exp-right { margin-left: auto; text-align: right; flex-shrink: 0; }
        .exp-amt { font-family: 'Playfair Display', serif; font-size: 18px; font-weight: 700; color: var(--text); }
        .exp-split { font-size: 11px; color: var(--text3); margin-top: 2px; }
        .no-data { text-align: center; padding: 28px; color: var(--text3); font-size: 14px; }

        .comment-btn { font-size: 11px; color: var(--text3); background: none; border: none; cursor: pointer; font-family: 'Manrope', sans-serif; padding: 4px 0; margin-top: 4px; }
        .comment-btn:hover { color: var(--accent); }
        .comment-box { margin-top: 10px; padding: 10px 14px; background: var(--bg); border-radius: 12px; border: 1px solid var(--border); animation: chipIn 0.2s ease; }
        .comment-inp { width: 100%; background: none; border: none; outline: none; color: var(--text); font-family: 'Manrope', sans-serif; font-size: 13px; resize: none; }
        .comment-list { margin-top: 8px; }
        .comment-item { display: flex; gap: 8px; margin-bottom: 6px; font-size: 12px; }
        .comment-author { font-weight: 700; color: var(--accent); }
        .comment-text { color: var(--text2); flex: 1; }
        .comment-time { color: var(--text3); font-size: 10px; margin-top: 1px; }

        .stat-card { background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 18px; box-shadow: var(--shadow); }
        .stat-val { font-family: 'Playfair Display', serif; font-size: 26px; font-weight: 700; color: var(--text); }
        .stat-label { font-size: 11px; color: var(--text3); font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; margin-top: 4px; }

        .goal-card { background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 20px; margin-bottom: 10px; box-shadow: var(--shadow); }
        .goal-bar-track { height: 8px; background: var(--bg2); border-radius: 999px; overflow: hidden; margin: 10px 0; }
        .goal-bar-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #8b7bb5, #c47fa0); transition: width 0.6s ease; }

        .activity-item { display: flex; gap: 14px; padding: 12px 0; border-bottom: 1px solid var(--border); align-items: flex-start; }
        .activity-item:last-child { border-bottom: none; }
        .activity-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--accent); margin-top: 5px; flex-shrink: 0; }
        .activity-text { font-size: 13px; color: var(--text2); flex: 1; line-height: 1.5; }
        .activity-time { font-size: 11px; color: var(--text3); white-space: nowrap; }

        .inp-small { padding: 10px 14px; background: var(--bg); border: 1.5px solid var(--border); border-radius: 12px; color: var(--text); font-family: 'Manrope', sans-serif; font-size: 14px; outline: none; transition: border-color 0.2s; width: 100%; margin-bottom: 8px; }
        .inp-small:focus { border-color: var(--accent); }
        .inp-small::placeholder { color: var(--text3); }

        .overlay { position: fixed; inset: 0; z-index: 200; background: rgba(45,42,38,0.5); backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center; padding: 24px; animation: fadeUp 0.2s ease; }
        .modal { background: var(--card); border-radius: 28px; padding: 36px; width: 100%; max-width: 420px; box-shadow: 0 24px 80px rgba(0,0,0,0.2); }
        .modal-title { font-family: 'Playfair Display', serif; font-size: 22px; font-weight: 700; color: var(--text); margin-bottom: 20px; }

        .confetti-wrap { position: fixed; inset: 0; pointer-events: none; z-index: 999; overflow: hidden; }
        .confetti-piece { position: absolute; border-radius: 2px; animation: confettiFall 2.5s ease-in forwards; }

        .toast { position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); background: var(--text); color: var(--bg); padding: 12px 24px; border-radius: 999px; font-size: 13px; font-weight: 600; z-index: 300; animation: fadeUp 0.3s ease; box-shadow: 0 8px 32px rgba(0,0,0,0.2); }

        .bar-track { height: 6px; background: var(--bg2); border-radius: 999px; overflow: hidden; margin-top: 6px; }
        .bar-fill { height: 100%; border-radius: 999px; transition: width 0.6s ease; }

        .export-btn { display: flex; align-items: center; gap: 8px; padding: 10px 18px; border-radius: 12px; background: var(--bg2); border: 1.5px solid var(--border); color: var(--text2); font-family: 'Manrope', sans-serif; font-size: 13px; font-weight: 600; cursor: pointer; transition: all 0.2s; }
        .export-btn:hover { border-color: var(--accent); color: var(--accent); }

        @media (max-width: 600px) { .page { padding: 16px 14px 80px; } .topbar { gap: 8px; } }
      `}</style>

      {/* CONFETTI */}
      {celebrateId && (
        <div className="confetti-wrap">
          {Array.from({ length: 30 }).map((_, i) => (
            <div key={i} className="confetti-piece" style={{
              left: `${Math.random() * 100}%`,
              background: ['#8b7bb5', '#c47fa0', '#7c9885', '#f4b942', '#c9956b'][i % 5],
              width: `${6 + Math.random() * 8}px`, height: `${6 + Math.random() * 8}px`,
              animationDelay: `${Math.random() * 0.8}s`,
            }} />
          ))}
        </div>
      )}

      {reminderMsg && <div className="toast">{reminderMsg}</div>}

      <div className="bg-blobs">
        <div className="blob blob1" /><div className="blob blob2" />
      </div>

      <div className="page">
        {/* TOPBAR */}
        <div className="topbar">
          <a href="/" className="back-btn">←</a>
          <div style={{ flex: 1 }}>
            <div className="group-name">💸 {group?.name}</div>
            <div className="group-meta">{members.length} members · {expenses.length} expenses · ₹{totalSpent.toLocaleString()} total</div>
          </div>
          <button className="dark-btn" onClick={() => setDarkMode(!darkMode)} title="Toggle dark mode">{darkMode ? '☀️' : '🌙'}</button>
          <button className="share-btn" onClick={() => { navigator.clipboard.writeText(window.location.href); setCopied(true); setTimeout(() => setCopied(false), 2000) }}>
            {copied ? '✓ Copied!' : '🔗 Share'}
          </button>
        </div>

        {/* TABS */}
        <div className="tabs-wrap">
          {[
            { key: 'overview', label: '🏠 Overview' },
            { key: 'expenses', label: '💳 Expenses' },
            { key: 'settle', label: '⚡ Settle Up' },
            { key: 'analytics', label: '📊 Analytics' },
            { key: 'goals', label: '🎯 Goals' },
            { key: 'activity', label: '💬 Activity' },
          ].map(t => (
            <button key={t.key} className={`tab-btn ${tab === t.key ? 'active' : ''}`} onClick={() => setTab(t.key as any)}>
              {t.label}
            </button>
          ))}
        </div>

        {/* ── OVERVIEW TAB ── */}
        {tab === 'overview' && (
          <>
            {/* Stats */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px,1fr))', gap: 12, marginBottom: 16 }}>
              {[
                { emoji: '💸', val: `₹${totalSpent.toLocaleString()}`, label: 'Total Spent' },
                { emoji: '📋', val: expenses.filter(e => !e.settled).length, label: 'Expenses' },
                { emoji: '👥', val: members.length, label: 'Members' },
                { emoji: '⚡', val: settlements.length, label: 'To Settle' },
              ].map(s => (
                <div key={s.label} className="stat-card">
                  <div style={{ fontSize: 22, marginBottom: 6 }}>{s.emoji}</div>
                  <div className="stat-val">{s.val}</div>
                  <div className="stat-label">{s.label}</div>
                </div>
              ))}
            </div>

            {/* MEMBERS */}
            <div className="card">
              <div className="card-label">Members <span className="card-badge">{members.length} people · hover to remove</span></div>
              <div className="members-row">
                {members.map((m, i) => (
                  <div key={m.id} className="member-item">
                    <div className="member-rm" onClick={() => removeMember(m.id, m.name)}>✕</div>
                    <div className="member-av" style={{ background: chipColors[i % chipColors.length] }}>{m.name[0]?.toUpperCase()}</div>
                    <div className="member-name">{m.name}</div>
                  </div>
                ))}
                <div className="member-item">
                  <div className="add-circle" onClick={() => setAddingMember(true)}>+</div>
                  <div className="member-name">Add</div>
                </div>
              </div>
              {addingMember && (
                <div className="add-member-row">
                  <input className="add-member-inp" placeholder="Name..." value={newMember} autoFocus onChange={e => setNewMember(e.target.value)} onKeyDown={e => e.key === 'Enter' && addMember()} />
                  <button className="add-ok" onClick={addMember}>Add</button>
                  <button className="add-cancel" onClick={() => { setAddingMember(false); setNewMember('') }}>✕</button>
                </div>
              )}
            </div>

            {/* ADD EXPENSE */}
            <a href={`/group/${id}/add`} className="add-expense-btn">+ Add Expense ✨</a>

            {/* BALANCES */}
            <div className="card">
              <div className="card-label">💰 Balances <span className="card-badge">{members.length} people</span></div>
              {members.map((m, i) => {
                const bal = balances[m.id] || 0
                const isPos = bal > 0.01; const isNeg = bal < -0.01
                return (
                  <div key={m.id} className="balance-row">
                    <div className="bal-av" style={{ background: chipColors[i % chipColors.length] }}>{m.name[0]?.toUpperCase()}</div>
                    <div className="bal-name">{m.name}</div>
                    <div className={`bal-amt ${isPos ? 'bal-pos' : isNeg ? 'bal-neg' : 'bal-zero'}`}>
                      {isPos ? `+₹${bal.toFixed(2)}` : isNeg ? `-₹${Math.abs(bal).toFixed(2)}` : 'Settled ✓'}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* WHO OWES WHO */}
            <div className="card">
              <div className="card-label">🔄 Who Owes Who <span className="card-badge">{settlements.length} to settle</span></div>
              {settlements.length === 0 ? (
                <div className="all-settled">🎉 Everyone is settled up!</div>
              ) : settlements.map((s, i) => {
                const fromMember = members.find(m => m.name === s.from)
                const toMember = members.find(m => m.name === s.to)
                const fromIdx = members.indexOf(fromMember)
                const toIdx = members.indexOf(toMember)
                return (
                  <div key={i} className="settlement-card">
                    <div className="set-av" style={{ background: chipColors[fromIdx % chipColors.length] }}>{s.from[0]?.toUpperCase()}</div>
                    <div className="set-body">
                      <span className="set-from">{s.from}</span>
                      <span className="set-owes"> owes </span>
                      <span className="set-to">{s.to}</span>
                    </div>
                    <div className="set-arrow">→</div>
                    <div className="set-av" style={{ background: chipColors[toIdx % chipColors.length] }}>{s.to[0]?.toUpperCase()}</div>
                    <div className="set-amt">₹{s.amount.toFixed(2)}</div>
                    <div className="set-actions">
                      <button className="settle-btn" onClick={() => markSettled(s)}>✓ Paid</button>
                      <button className="remind-btn" onClick={() => sendReminder(s.to, s.from, s.amount)}>🔔</button>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* EXPENSES */}
            <div className="card">
              <div className="card-label">🧾 Expenses <span className="card-badge">{expenses.length} total</span></div>
              {expenses.length === 0 ? (
                <div className="no-data">No expenses yet. Add one above! 🌸</div>
              ) : expenses.slice(0, 5).map(exp => {
                const paidByMember = getMember(exp.paid_by)
                const paidIdx = members.indexOf(paidByMember)
                const expSplits = splits.filter(s => s.expense_id === exp.id)
                const expComments = comments[exp.id] || []
                return (
                  <div key={exp.id} className="expense-item">
                    <div className="exp-icon">🧾</div>
                    <div style={{ flex: 1 }}>
                      <div className="exp-desc">{exp.description}</div>
                      <div className="exp-meta">Paid by <span style={{ color: chipColors[paidIdx % chipColors.length], fontWeight: 700 }}>{paidByMember?.name}</span> · split {expSplits.length} ways</div>
                      <button className="comment-btn" onClick={() => setShowCommentFor(showCommentFor === exp.id ? null : exp.id)}>
                        💬 {expComments.length} comment{expComments.length !== 1 ? 's' : ''}
                      </button>
                      {showCommentFor === exp.id && (
                        <div className="comment-box">
                          {expComments.length > 0 && (
                            <div className="comment-list">
                              {expComments.map((c, ci) => (
                                <div key={ci} className="comment-item">
                                  <span className="comment-author">{c.author}</span>
                                  <span className="comment-text">: {c.text}</span>
                                  <span className="comment-time">{c.time}</span>
                                </div>
                              ))}
                            </div>
                          )}
                          <input className="add-member-inp" style={{ marginTop: 8, marginBottom: 6 }} placeholder="Your name..." value={commentAuthor} onChange={e => setCommentAuthor(e.target.value)} />
                          <div style={{ display: 'flex', gap: 6 }}>
                            <textarea className="comment-inp" rows={2} placeholder="Add a comment..." value={commentText[exp.id] || ''} onChange={e => setCommentText(prev => ({ ...prev, [exp.id]: e.target.value }))} />
                            <button className="add-ok" style={{ padding: '8px 14px', fontSize: 12, alignSelf: 'flex-end' }} onClick={() => addComment(exp.id)}>Send</button>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="exp-right">
                      <div className="exp-amt">₹{exp.amount}</div>
                      <div className="exp-split">₹{(exp.amount / (expSplits.length || 1)).toFixed(2)}/person</div>
                    </div>
                  </div>
                )
              })}
              {expenses.length > 5 && (
                <button onClick={() => setTab('expenses')} style={{ width: '100%', marginTop: 12, padding: '10px', background: 'none', border: '1.5px solid var(--border)', borderRadius: 12, cursor: 'pointer', color: 'var(--accent)', fontFamily: 'Manrope, sans-serif', fontWeight: 600, fontSize: 13 }}>
                  View all {expenses.length} expenses →
                </button>
              )}
            </div>
          </>
        )}

        {/* ── EXPENSES TAB ── */}
        {tab === 'expenses' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
              <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: 'var(--text)' }}>All Expenses</h3>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="export-btn" onClick={exportCSV}>📤 Export CSV</button>
                <a href={`/group/${id}/add`} className="add-expense-btn" style={{ width: 'auto', padding: '10px 20px', marginBottom: 0, fontSize: 13 }}>+ Add</a>
              </div>
            </div>
            <div className="card">
              {expenses.length === 0 ? (
                <div className="no-data">No expenses yet! 🌸</div>
              ) : expenses.map(exp => {
                const paidByMember = getMember(exp.paid_by)
                const paidIdx = members.indexOf(paidByMember)
                const expSplits = splits.filter(s => s.expense_id === exp.id)
                const expComments = comments[exp.id] || []
                return (
                  <div key={exp.id} className="expense-item">
                    <div className="exp-icon">{exp.settled ? '✅' : '🧾'}</div>
                    <div style={{ flex: 1 }}>
                      <div className="exp-desc">{exp.description}</div>
                      <div className="exp-meta">
                        Paid by <span style={{ color: chipColors[paidIdx % chipColors.length], fontWeight: 700 }}>{paidByMember?.name}</span>
                        {' · '}split {expSplits.length} ways
                        {' · '}{new Date(exp.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </div>
                      <button className="comment-btn" onClick={() => setShowCommentFor(showCommentFor === exp.id ? null : exp.id)}>
                        💬 {expComments.length} comment{expComments.length !== 1 ? 's' : ''}
                      </button>
                      {showCommentFor === exp.id && (
                        <div className="comment-box">
                          {expComments.map((c, ci) => (
                            <div key={ci} className="comment-item">
                              <span className="comment-author">{c.author}</span>
                              <span className="comment-text">: {c.text}</span>
                              <span className="comment-time">{c.time}</span>
                            </div>
                          ))}
                          <input className="add-member-inp" style={{ marginTop: 8, marginBottom: 6 }} placeholder="Your name..." value={commentAuthor} onChange={e => setCommentAuthor(e.target.value)} />
                          <div style={{ display: 'flex', gap: 6 }}>
                            <textarea className="comment-inp" rows={2} placeholder="Add a comment..." value={commentText[exp.id] || ''} onChange={e => setCommentText(prev => ({ ...prev, [exp.id]: e.target.value }))} />
                            <button className="add-ok" style={{ padding: '8px 14px', fontSize: 12, alignSelf: 'flex-end' }} onClick={() => addComment(exp.id)}>Send</button>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="exp-right">
                      <div className="exp-amt">₹{exp.amount}</div>
                      <div className="exp-split">₹{(exp.amount / (expSplits.length || 1)).toFixed(2)}/person</div>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}

        {/* ── SETTLE TAB ── */}
        {tab === 'settle' && (
          <>
            <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: 'var(--text)', marginBottom: 16 }}>Settle Up ⚡</h3>
            {settlements.length === 0 ? (
              <div className="card"><div className="all-settled" style={{ flexDirection: 'column', padding: '40px', gap: 12 }}>
                <span style={{ fontSize: 48 }}>🎉</span>
                <span style={{ fontSize: 16, fontWeight: 700 }}>Everyone is settled up!</span>
                <span style={{ fontSize: 13, opacity: 0.7 }}>Time to plan the next trip 🌸</span>
              </div></div>
            ) : settlements.map((s, i) => {
              const fromMember = members.find(m => m.name === s.from)
              const toMember = members.find(m => m.name === s.to)
              const fromIdx = members.indexOf(fromMember)
              const toIdx = members.indexOf(toMember)
              return (
                <div key={i} className="settlement-card">
                  <div className="set-av" style={{ background: chipColors[fromIdx % chipColors.length] }}>{s.from[0]?.toUpperCase()}</div>
                  <div className="set-body">
                    <span className="set-from">{s.from}</span>
                    <span className="set-owes"> owes </span>
                    <span className="set-to">{s.to}</span>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 18, fontWeight: 700, color: 'var(--accent)', marginTop: 2 }}>₹{s.amount.toFixed(2)}</div>
                  </div>
                  <div className="set-av" style={{ background: chipColors[toIdx % chipColors.length] }}>{s.to[0]?.toUpperCase()}</div>
                  <div className="set-actions">
                    <button className="settle-btn" onClick={() => markSettled(s)}>✓ Mark Paid</button>
                    <button className="remind-btn" onClick={() => sendReminder(s.to, s.from, s.amount)}>🔔 Remind</button>
                  </div>
                </div>
              )
            })}
          </>
        )}

        {/* ── ANALYTICS TAB ── */}
        {tab === 'analytics' && (
          <>
            <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: 'var(--text)', marginBottom: 16 }}>Analytics 📊</h3>

            {/* Who paid most */}
            <div className="card">
              <div className="card-label">💸 Who Paid Most</div>
              {(() => {
                const paid: Record<string, number> = {}
                expenses.filter(e => !e.settled).forEach(e => { paid[e.paid_by] = (paid[e.paid_by] || 0) + e.amount })
                const sorted = Object.entries(paid).sort((a, b) => b[1] - a[1])
                if (!sorted.length) return <div className="no-data">No expenses yet</div>
                return sorted.map(([mid, amt]) => {
                  const pct = sorted[0][1] > 0 ? (amt / sorted[0][1] * 100) : 0
                  const idx = members.findIndex(m => m.id === mid)
                  const name = getMember(mid)?.name || '?'
                  return (
                    <div key={mid} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                      <div style={{ width: 32, height: 32, borderRadius: 10, background: chipColors[idx % 6], display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 800, color: 'white', flexShrink: 0 }}>{name[0]?.toUpperCase()}</div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>
                          <span style={{ color: 'var(--text)' }}>{name}</span>
                          <span style={{ color: chipColors[idx % 6] }}>₹{amt.toFixed(0)}</span>
                        </div>
                        <div className="bar-track"><div className="bar-fill" style={{ width: `${pct}%`, background: chipColors[idx % 6] }} /></div>
                      </div>
                    </div>
                  )
                })
              })()}
            </div>

            {/* Expense timeline */}
            <div className="card">
              <div className="card-label">🗓️ Timeline</div>
              {expenses.filter(e => !e.settled).slice(0, 8).map((exp, i, arr) => {
                const payer = getMember(exp.paid_by)
                const paidIdx = members.indexOf(payer)
                return (
                  <div key={exp.id} className="activity-item">
                    <div className="activity-dot" style={{ background: chipColors[paidIdx % 6] }} />
                    <div className="activity-text">
                      <b style={{ color: 'var(--text)' }}>{exp.description}</b> — ₹{exp.amount}
                      <br />paid by <b>{payer?.name}</b>
                    </div>
                    <div className="activity-time">{new Date(exp.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div>
                  </div>
                )
              })}
              {expenses.filter(e => !e.settled).length === 0 && <div className="no-data">No expenses yet</div>}
            </div>

            {/* Summary */}
            <div className="card">
              <div className="card-label">📈 Summary</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                {[
                  { label: 'Total Expenses', val: `₹${totalSpent.toLocaleString()}` },
                  { label: 'Per Person', val: members.length ? `₹${(totalSpent / members.length).toFixed(0)}` : '—' },
                  { label: 'Biggest Expense', val: expenses.length ? `₹${Math.max(...expenses.filter(e=>!e.settled).map(e => e.amount)).toLocaleString()}` : '—' },
                  { label: 'Total Transactions', val: expenses.filter(e=>!e.settled).length },
                ].map(s => (
                  <div key={s.label} style={{ background: 'var(--bg)', borderRadius: 12, padding: '14px' }}>
                    <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: 'var(--text)' }}>{s.val}</div>
                    <div style={{ fontSize: 11, color: 'var(--text3)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', marginTop: 4 }}>{s.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ── GOALS TAB ── */}
        {tab === 'goals' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: 'var(--text)' }}>Saving Goals 🎯</h3>
              <button className="add-ok" style={{ fontSize: 13 }} onClick={() => setShowGoalForm(!showGoalForm)}>+ New Goal</button>
            </div>
            {showGoalForm && (
              <div className="card" style={{ marginBottom: 16 }}>
                <div className="card-label">New Goal</div>
                <input className="inp-small" placeholder="Goal name e.g. Goa Trip Fund 🌊" value={goalName} onChange={e => setGoalName(e.target.value)} />
                <input className="inp-small" type="number" placeholder="Target amount ₹" value={goalAmount} onChange={e => setGoalAmount(e.target.value)} />
                <input className="inp-small" type="number" placeholder="Already saved ₹ (optional)" value={goalCurrent} onChange={e => setGoalCurrent(e.target.value)} />
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="add-ok" onClick={addGoal}>Save Goal</button>
                  <button className="add-cancel" onClick={() => setShowGoalForm(false)}>Cancel</button>
                </div>
              </div>
            )}
            {goals.length === 0 && !showGoalForm && (
              <div className="card"><div className="no-data">🎯 No goals yet. Create one to track your savings!</div></div>
            )}
            {goals.map(goal => {
              const pct = Math.min((goal.current / goal.target) * 100, 100)
              return (
                <div key={goal.id} className="goal-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                    <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text)' }}>{goal.name}</div>
                    <div style={{ fontSize: 13, color: 'var(--accent)', fontWeight: 700 }}>{pct.toFixed(0)}%</div>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text3)' }}>₹{goal.current.toLocaleString()} of ₹{goal.target.toLocaleString()}</div>
                  <div className="goal-bar-track">
                    <div className="goal-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  {pct >= 100 && <div style={{ fontSize: 12, color: 'var(--green)', fontWeight: 700, marginTop: 4 }}>🎉 Goal reached!</div>}
                </div>
              )
            })}
          </>
        )}

        {/* ── ACTIVITY TAB ── */}
        {tab === 'activity' && (
          <>
            <h3 style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: 'var(--text)', marginBottom: 16 }}>Activity Feed 💬</h3>
            <div className="card">
              {expenses.length === 0 ? (
                <div className="no-data">No activity yet 🌸</div>
              ) : [...expenses].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map(exp => {
                const payer = getMember(exp.paid_by)
                const paidIdx = members.indexOf(payer)
                const expSplits = splits.filter(s => s.expense_id === exp.id)
                const expComments = comments[exp.id] || []
                return (
                  <div key={exp.id} className="activity-item">
                    <div className="activity-dot" style={{ background: exp.settled ? '#7c9885' : chipColors[paidIdx % 6] }} />
                    <div className="activity-text">
                      {exp.settled
                        ? <><b style={{ color: 'var(--green)' }}>Settlement</b> — {exp.description}</>
                        : <><b style={{ color: chipColors[paidIdx % 6] }}>{payer?.name}</b> paid <b style={{ color: 'var(--text)' }}>₹{exp.amount}</b> for <b style={{ color: 'var(--text)' }}>{exp.description}</b>, split {expSplits.length} ways</>
                      }
                      {expComments.length > 0 && (
                        <div style={{ marginTop: 4 }}>
                          {expComments.map((c, ci) => (
                            <div key={ci} style={{ fontSize: 12, color: 'var(--text3)', marginTop: 2 }}>
                              💬 <b style={{ color: 'var(--accent)' }}>{c.author}</b>: {c.text}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="activity-time">{new Date(exp.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>

      {/* SETTLE MODAL */}
      {showSettleModal && (
        <div className="overlay" onClick={e => { if (e.target === e.currentTarget) setShowSettleModal(false) }}>
          <div className="modal">
            <div className="modal-title">Confirm Settlement ⚡</div>
            <div style={{ background: 'var(--bg)', borderRadius: 16, padding: '20px', textAlign: 'center', marginBottom: 20 }}>
              <div style={{ fontSize: 36, marginBottom: 8 }}>🎉</div>
              <div style={{ fontSize: 15, color: 'var(--text2)' }}><b style={{ color: 'var(--text)' }}>{settleFrom}</b> pays <b style={{ color: 'var(--text)' }}>{settleTo}</b></div>
              <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 32, fontWeight: 700, color: 'var(--accent)', marginTop: 4 }}>₹{settleAmt}</div>
            </div>
            <input className="inp-small" type="number" value={settleAmt} onChange={e => setSettleAmt(e.target.value)} placeholder="Amount" />
            <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
              <button className="add-cancel" style={{ flex: 1 }} onClick={() => setShowSettleModal(false)}>Cancel</button>
              <button className="add-ok" style={{ flex: 2 }} onClick={confirmSettle} disabled={settling}>
                {settling ? '⏳ Settling...' : '✓ Confirm & Celebrate 🎉'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}