import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Wallet,
  Dices,
  History,
  ArrowRightLeft,
  TrendingUp,
  Sparkles,
  Zap,
  Bell,
  LogOut,
  Trophy,
  User,
  Users
} from 'lucide-react';
import { useAuth } from './AuthContext';
import { db } from './firebase';
import { collection, query, where, orderBy, onSnapshot, writeBatch, doc, serverTimestamp, getDocs, limit, runTransaction } from 'firebase/firestore';
import { handleFirestoreError, OperationType } from './utils/firestoreErrorHandler';

// --- Types ---
type Transaction = {
  id: string;
  type: 'deposit' | 'withdrawal' | 'win' | 'loss' | 'transfer';
  title: string;
  amount: number;
  date: string;
};

type ViewState = 'bank' | 'casino' | 'history' | 'leaderboard';

// --- Main App Component ---
export default function App() {
  const { user, loading, signIn, logOut, balance, signInWithEmail, signUpWithEmail } = useAuth();
  const [view, setView] = useState<ViewState>('bank');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [authMode, setAuthMode] = useState<'main' | 'login' | 'signup'>('main');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [authError, setAuthError] = useState('');
  const [authMessage, setAuthMessage] = useState('');

  useEffect(() => {
    if (!user || !user.emailVerified) return;
    
    const q = query(
      collection(db, 'transactions'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'desc'),
      limit(50)
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const txs = snapshot.docs.map(d => {
        const data = d.data();
        return {
          id: d.id,
          type: data.type,
          title: data.title,
          amount: data.amount,
          date: data.timestamp ? new Date(data.timestamp.toMillis()).toISOString() : new Date().toISOString()
        } as Transaction;
      });
      setTransactions(txs);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'transactions');
    });

    return () => unsubscribe();
  }, [user]);

  const addTransaction = async (type: Transaction['type'], title: string, amount: number) => {
    if (!user || !user.emailVerified) return;
    
    // Convert math ops safely
    const amountVal = Number(amount);
    if(isNaN(amountVal)) return;

    try {
      await runTransaction(db, async (t) => {
        const userRef = doc(db, 'publicProfiles', user.uid);
        const userDoc = await t.get(userRef);
        if (!userDoc.exists()) throw new Error("Profile not found");
        
        let currentBalance = userDoc.data().balance || 0;
        let newBalance = currentBalance;
        
        if (type === 'transfer' || type === 'loss') {
          newBalance -= amountVal;
        } else if (type === 'deposit' || type === 'win') {
          newBalance += amountVal;
        }

        if (newBalance < 0) throw new Error("Insufficient funds");

        const txRef = doc(collection(db, 'transactions'));
        t.update(userRef, {
          balance: newBalance,
          updatedAt: serverTimestamp()
        });
        
        t.set(txRef, {
          userId: user.uid,
          type,
          title,
          amount: amountVal,
          timestamp: serverTimestamp()
        });
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'transactions');
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthMessage('');
    try {
      await signInWithEmail(email, password);
    } catch (error: any) {
      setAuthError(error.message);
    }
  };

  const handleEmailSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthMessage('');
    try {
      await signUpWithEmail(email, password, username);
      setAuthMessage('Успешно! Пожалуйста, проверьте вашу почту для подтверждения перед входом.');
      setAuthMode('login');
      setPassword('');
    } catch (error: any) {
      setAuthError(error.message);
    }
  };

  if (loading) {
    return <div className="h-screen w-full bg-[#050505] flex items-center justify-center">
      <div className="w-10 h-10 border border-[#D4AF37] border-t-transparent rounded-full animate-spin"></div>
    </div>;
  }

  if (!user || !user.emailVerified) {
    return (
      <div className="h-screen w-full bg-[#050505] text-white flex flex-col items-center justify-center font-sans overflow-hidden select-none">
        <div className="absolute top-0 right-0 w-full h-full opacity-20 pointer-events-none">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] border border-red-900 rounded-full"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] border border-red-900/50 rounded-full"></div>
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] border border-[#D4AF37]/20 rounded-full"></div>
        </div>

        <div className="z-10 flex flex-col items-center gap-8 w-full max-w-sm px-6">
          <div className="w-16 h-16 bg-gradient-to-tr from-[#D4AF37] to-[#8B0000] rotate-45 flex items-center justify-center shadow-[0_0_40px_rgba(139,0,0,0.5)] mb-4">
            <span className="-rotate-45 font-bold text-black font-serif text-2xl">N</span>
          </div>
          <div className="text-center">
            <h1 className="text-4xl font-serif italic mb-2 tracking-wide">Nexus <span className="text-[#D4AF37]">Prestige</span></h1>
            <p className="text-white/40 text-xs uppercase tracking-[0.3em]">Exclusive Digital Club</p>
          </div>

          {user && !user.emailVerified && (
            <div className="p-4 border border-amber-500/50 bg-amber-500/10 text-amber-500 text-xs uppercase tracking-widest text-center">
              Пожалуйста, подтвердите вашу почту перед использованием приложения. <br/><br/>
              <button onClick={logOut} className="underline hover:text-white">Выйти</button>
            </div>
          )}

          {!user && (
            <div className="w-full mt-4">
              {authMode === 'main' && (
                <div className="flex flex-col gap-4 w-full">
                  <button 
                    onClick={() => setAuthMode('login')}
                    className="w-full py-4 bg-[#D4AF37] text-black font-bold uppercase tracking-[0.2em] text-[10px] hover:bg-white transition-all"
                  >
                    Вход по Email
                  </button>
                  <button 
                    onClick={() => setAuthMode('signup')}
                    className="w-full py-4 border border-white/20 text-white font-bold uppercase tracking-[0.2em] text-[10px] hover:bg-white hover:text-black transition-all"
                  >
                    Регистрация
                  </button>
                  <div className="relative flex py-2 items-center">
                    <div className="flex-grow border-t border-white/10"></div>
                    <span className="flex-shrink-0 mx-4 text-white/30 text-[10px] uppercase tracking-widest">Или</span>
                    <div className="flex-grow border-t border-white/10"></div>
                  </div>
                  <button 
                    onClick={signIn}
                    className="w-full py-4 bg-white/5 border border-white/10 text-white font-bold uppercase tracking-[0.2em] text-[10px] hover:bg-white hover:text-black transition-all"
                  >
                    Войти через Google
                  </button>
                </div>
              )}

              {authMode === 'login' && (
                <form onSubmit={handleEmailLogin} className="flex flex-col gap-4 w-full backdrop-blur-md bg-black/40 p-6 border border-white/10">
                  <div className="text-[10px] uppercase tracking-widest text-[#D4AF37] mb-2 font-bold">Вход в систему</div>
                  
                  {authMessage && <div className="text-green-500 text-[10px] uppercase">{authMessage}</div>}
                  {authError && <div className="text-red-500 text-[10px] uppercase">{authError}</div>}
                  
                  <input type="email" placeholder="Email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full bg-[#050505] border border-white/10 px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-[#D4AF37] transition-colors rounded-none font-mono text-sm" />
                  <input type="password" placeholder="Пароль" required value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-[#050505] border border-white/10 px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-[#D4AF37] transition-colors rounded-none font-mono text-sm" />
                  <button type="submit" className="w-full mt-2 py-4 bg-[#D4AF37] text-black font-bold uppercase tracking-[0.2em] text-[10px] hover:bg-white transition-all">
                    Войти
                  </button>
                  <button type="button" onClick={() => setAuthMode('main')} className="text-white/40 hover:text-white uppercase tracking-widest text-[10px] mt-2 transition-colors">
                    Назад
                  </button>
                </form>
              )}

              {authMode === 'signup' && (
                <form onSubmit={handleEmailSignup} className="flex flex-col gap-4 w-full backdrop-blur-md bg-black/40 p-6 border border-white/10">
                  <div className="text-[10px] uppercase tracking-widest text-[#D4AF37] mb-2 font-bold">Регистрация</div>
                  
                  {authError && <div className="text-red-500 text-[10px] uppercase">{authError}</div>}
                  
                  <input type="text" placeholder="Игровой ник" required value={username} onChange={e => setUsername(e.target.value)} className="w-full bg-[#050505] border border-white/10 px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-[#D4AF37] transition-colors rounded-none font-mono text-sm" />
                  <input type="email" placeholder="Email" required value={email} onChange={e => setEmail(e.target.value)} className="w-full bg-[#050505] border border-white/10 px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-[#D4AF37] transition-colors rounded-none font-mono text-sm" />
                  <input type="password" placeholder="Пароль (мин. 6 символов)" minLength={6} required value={password} onChange={e => setPassword(e.target.value)} className="w-full bg-[#050505] border border-white/10 px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-[#D4AF37] transition-colors rounded-none font-mono text-sm" />
                  
                  <button type="submit" className="w-full mt-2 py-4 bg-[#D4AF37] text-black font-bold uppercase tracking-[0.2em] text-[10px] hover:bg-white transition-all">
                    Создать аккаунт
                  </button>
                  <button type="button" onClick={() => setAuthMode('main')} className="text-white/40 hover:text-white uppercase tracking-widest text-[10px] mt-2 transition-colors">
                    Назад
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-[#050505] text-white font-sans overflow-hidden select-none">
      <Sidebar view={view} setView={setView} logOut={logOut} />

      <main className="flex-1 flex flex-col relative z-10 overflow-hidden">
        <Topbar balance={balance} username={user.displayName || user.email || 'Player'} />
        
        <div className="flex-1 overflow-y-auto px-6 md:px-10 pb-20 pt-6">
          <AnimatePresence mode="wait">
            {view === 'bank' && (
              <motion.div key="bank" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="max-w-6xl mx-auto h-full">
                <BankDashboard balance={balance} transactions={transactions} addTransaction={addTransaction} />
              </motion.div>
            )}
            
            {view === 'casino' && (
              <motion.div key="casino" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="max-w-6xl mx-auto h-full">
                <CasinoDashboard balance={balance} addTransaction={addTransaction} />
              </motion.div>
            )}

            {view === 'history' && (
              <motion.div key="history" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="max-w-4xl mx-auto h-full">
                <HistoryView transactions={transactions} />
              </motion.div>
            )}

            {view === 'leaderboard' && (
              <motion.div key="leaderboard" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="max-w-4xl mx-auto h-full">
                <Leaderboard />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

// --- Sidebar ---
function Sidebar({ view, setView, logOut }: { view: ViewState, setView: (v: ViewState) => void, logOut: () => void }) {
  const menuItems = [
    { id: 'bank', icon: Wallet, label: 'Vault Banking' },
    { id: 'casino', icon: Dices, label: 'High Roller' },
    { id: 'leaderboard', icon: Trophy, label: 'Leaderboard' },
    { id: 'history', icon: History, label: 'Ledger' },
  ];

  return (
    <aside className="w-20 lg:w-64 border-r border-white/10 flex flex-col justify-between py-6 z-20 bg-[#0A0A0A]">
      <div>
        <div className="flex items-center justify-center lg:justify-start px-2 lg:px-8 mb-12">
          <div className="w-10 h-10 bg-gradient-to-tr from-[#D4AF37] to-[#8B0000] rotate-45 flex items-center justify-center shadow-lg shadow-[#8B0000]/20">
            <span className="-rotate-45 font-bold text-black font-serif">N</span>
          </div>
          <span className="ml-5 font-sans font-light tracking-[0.2em] uppercase text-lg hidden lg:block text-white">
            Nexus
          </span>
        </div>

        <nav className="flex flex-col gap-2 px-3 lg:px-4">
          {menuItems.map(item => {
            const isActive = view === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setView(item.id as ViewState)}
                className={`flex items-center lg:px-4 py-4 transition-all relative ${
                  isActive 
                    ? 'text-[#D4AF37] bg-white/5' 
                    : 'text-white/40 hover:text-white hover:bg-white/5'
                }`}
                title={item.label}
              >
                {isActive && (
                  <motion.div layoutId="activeTab" className="absolute left-0 top-0 w-[2px] h-full bg-[#D4AF37]" />
                )}
                <Icon className={`w-5 h-5 mx-auto lg:mx-0 ${isActive ? 'text-[#D4AF37]' : ''}`} />
                <span className="font-light tracking-widest uppercase text-[10px] ml-4 hidden lg:block">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="px-3 lg:px-4">
        <button onClick={logOut} className="w-full flex items-center justify-center lg:justify-start lg:px-4 py-4 text-white/40 hover:text-white hover:bg-white/5 transition-colors">
          <LogOut className="w-5 h-5 mx-auto lg:mx-0" />
          <span className="font-light tracking-widest uppercase text-[10px] ml-4 hidden lg:block">Sign Out</span>
        </button>
      </div>
    </aside>
  );
}

// --- Topbar ---
function Topbar({ balance, username }: { balance: number, username: string }) {
  return (
    <header className="h-20 border-b border-white/10 flex items-center justify-between px-6 md:px-10 bg-black z-20">
      <nav className="hidden md:flex gap-12 text-xs uppercase tracking-widest text-white/50">
        <a href="#" className="hover:text-white transition-colors">Exchange</a>
        <a href="#" className="text-[#D4AF37] border-b border-[#D4AF37] pb-1">Vault Banking</a>
        <a href="#" className="hover:text-white transition-colors">VIP Concierge</a>
      </nav>

      <div className="flex items-center gap-6 ml-auto">
        <div className="text-right">
          <div className="text-[10px] uppercase tracking-tighter text-white/40">Current Liquidity</div>
          <div className="font-mono text-[#D4AF37] text-lg">{balance.toLocaleString('ru-RU')} USDT</div>
        </div>

        <button className="w-10 h-10 rounded-full border border-white/20 flex items-center justify-center hover:bg-white/10 relative">
          <Bell className="w-4 h-4 text-white/60" />
          <span className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#D4AF37]"></span>
        </button>
        
        <div className="flex items-center gap-3">
          <div className="hidden lg:block text-right">
            <div className="text-xs">{username}</div>
            <div className="text-[9px] uppercase tracking-widest text-[#D4AF37]">Obsidian</div>
          </div>
          <div className="w-10 h-10 rounded-full border border-white/20 flex items-center justify-center overflow-hidden cursor-pointer">
            <div className="w-full h-full bg-neutral-800 flex items-center justify-center">
              <User className="w-5 h-5 text-white/60" />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}

// --- Bank Dashboard ---
function BankDashboard({ balance, transactions, addTransaction }: any) {
  const [transferAmount, setTransferAmount] = useState('');
  const [transferTarget, setTransferTarget] = useState('');

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(transferAmount);
    if (amount > 0 && amount <= balance && transferTarget) {
      // NOTE: For security we only debit from personal account and log transaction.
      // A full actual user-to-user transfer requires cloud functions or complex multi-document batch handling.
      // Doing this here locally simply logs a withdrawal.
      await addTransaction('transfer', `Transfer to: ${transferTarget}`, amount);
      setTransferAmount('');
      setTransferTarget('');
    }
  };

  const totalInbound = transactions.filter((t: Transaction) => t.type === 'deposit' || t.type === 'win').reduce((a: number, c: Transaction) => a + c.amount, 0);
  const totalOutbound = transactions.filter((t: Transaction) => t.type === 'loss' || t.type === 'withdrawal' || t.type === 'transfer').reduce((a: number, c: Transaction) => a + c.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end mb-10">
        <h3 className="text-2xl uppercase tracking-widest font-light">Digital Vault</h3>
        <span className="text-[10px] text-white/40 bg-white/5 px-2 py-1 rounded">Tier: Obsidian</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="relative p-8 rounded-2xl bg-gradient-to-br from-[#1A1A1A] to-[#0A0A0A] border border-white/10 overflow-hidden min-h-[220px] flex flex-col justify-between">
            <div className="absolute top-0 right-0 p-4 opacity-10">
               <div className="w-12 h-12 border-2 border-white rounded-full"></div>
            </div>
            <div>
              <div className="text-xs text-white/40 uppercase mb-1 tracking-widest">Available Balance</div>
              <div className="text-4xl font-mono tracking-tighter">
                {balance.toLocaleString('ru-RU')}.<span className="text-xl text-white/30">00</span> <span className="text-xl text-[#D4AF37]">USDT</span>
              </div>
            </div>
              
            <div className="mt-8 flex justify-between items-center">
              <div className="text-sm font-mono tracking-[0.2em] opacity-60">**** **** **** 8802</div>
              <div className="text-xs italic font-serif text-[#D4AF37]">Premier Card</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="p-6 bg-white/5 border border-white/10 rounded-xl">
              <div className="text-[10px] text-white/40 uppercase mb-2">Total Inbound</div>
              <div className="text-2xl font-light text-green-500">+{totalInbound.toLocaleString('ru-RU')}</div>
            </div>
            <div className="p-6 bg-white/5 border border-white/10 rounded-xl">
              <div className="text-[10px] text-white/40 uppercase mb-2">Total Outbound</div>
              <div className="text-2xl font-light text-white/60">-{totalOutbound.toLocaleString('ru-RU')}</div>
            </div>
          </div>
        </div>

        <div className="p-6 border border-white/10 bg-[#0A0A0A] rounded-2xl flex flex-col">
          <h3 className="text-sm uppercase font-light tracking-widest mb-6 text-white/60">
            Wire Transfer
          </h3>
          <form onSubmit={handleTransfer} className="flex-1 flex flex-col gap-5">
            <div>
              <label className="text-[10px] text-white/30 uppercase tracking-widest mb-2 block">Recipient Username</label>
              <input 
                type="text" 
                required
                value={transferTarget}
                onChange={e => setTransferTarget(e.target.value)}
                placeholder="@username"
                className="w-full bg-[#050505] border border-white/10 px-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-[#D4AF37] transition-colors rounded-none font-mono text-sm"
             />
            </div>
            <div>
              <label className="text-[10px] text-white/30 uppercase tracking-widest mb-2 block">Amount (USDT)</label>
              <div className="relative">
                <input 
                  type="number"
                  required
                  min="1"
                  max={balance}
                  value={transferAmount}
                  onChange={e => setTransferAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full bg-[#050505] border border-white/10 pl-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-[#D4AF37] transition-colors font-mono rounded-none text-sm"
                />
              </div>
            </div>
            <button 
              type="submit"
              disabled={!transferAmount || !transferTarget || Number(transferAmount) > balance}
              className="mt-auto w-full py-4 bg-[#D4AF37] text-black font-bold uppercase tracking-[0.2em] text-[10px] hover:bg-white transition-colors disabled:opacity-50 disabled:bg-white/10 disabled:text-white/40"
            >
              Initiate Transfer
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

// --- Casino Dashboard ---
function CasinoDashboard({ balance, addTransaction }: any) {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-10">
        <div>
          <h1 className="text-4xl font-serif italic leading-tight">
            High Roller <span className="text-[#D4AF37]">Live</span>
          </h1>
          <p className="text-white/40 max-w-sm text-[10px] leading-relaxed uppercase tracking-wider mt-2">
            Experience the pinnacle of digital gaming.
          </p>
        </div>
        <div className="px-4 py-2 bg-white/5 border border-[#D4AF37]/30 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#D4AF37]" />
          <span className="text-[10px] uppercase tracking-widest text-[#D4AF37]">Private Suite Active</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DiceGame balance={balance} addTransaction={addTransaction} />
        <SlotMachine balance={balance} addTransaction={addTransaction} />
      </div>
    </div>
  );
}

function DiceGame({ balance, addTransaction }: any) {
  const [bet, setBet] = useState<number>(100);
  const [rolling, setRolling] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const [winStatus, setWinStatus] = useState<'win'|'loss'|null>(null);

  const handleRoll = () => {
    if (bet > balance || bet <= 0) return;
    
    setRolling(true);
    setResult(null);
    setWinStatus(null);
    
    setTimeout(() => {
      const roll = Math.floor(Math.random() * 100) + 1;
      setResult(roll);
      setRolling(false);
      
      if (roll > 50) {
        setWinStatus('win');
        addTransaction('win', 'Dice: Win', bet); // Win pays 1:1 net
      } else {
        setWinStatus('loss');
        addTransaction('loss', 'Dice: Loss', bet);
      }
    }, 1500);
  };

  return (
    <div className="p-8 border border-white/10 bg-[#0A0A0A] relative overflow-hidden group">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] border border-[#8B0000]/20 rounded-full opacity-20 pointer-events-none group-hover:scale-110 transition-transform duration-700"></div>
      
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-8">
          <h3 className="text-xl uppercase tracking-widest font-light flex items-center gap-3">
            <Dices className="w-5 h-5 text-[#D4AF37]" />
            Provable Dice
          </h3>
          <div className="text-[10px] font-mono px-2 py-1 border border-white/20 text-white/60 uppercase">
            Multiplier: 2x
          </div>
        </div>

        <div className="flex flex-col items-center justify-center py-6">
          <div className="w-32 h-32 bg-[#050505] border border-white/10 flex items-center justify-center mb-6 relative overflow-hidden">
            {rolling ? (
              <motion.div animate={{ rotate: 360, scale: [1, 1.2, 1] }} transition={{ repeat: Infinity, duration: 0.5, ease: "linear" }}>
                <Dices className="w-10 h-10 text-[#D4AF37]" />
              </motion.div>
            ) : (
              <motion.span initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`text-6xl font-mono ${ winStatus === 'win' ? 'text-green-500' : winStatus === 'loss' ? 'text-red-500' : 'text-white' }`}>
                {result !== null ? result : '?'}
              </motion.span>
            )}
            
            {winStatus === 'win' && !rolling && (
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="absolute bottom-2 text-green-500 font-bold text-[10px] uppercase tracking-widest">
                Winner
              </motion.div>
            )}
          </div>
          <p className="text-white/40 text-[10px] uppercase tracking-widest text-center">Win chance 50%. Roll &gt; 50 doubles bet.</p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-[10px] text-white/30 uppercase tracking-widest mb-2 flex justify-between">
              <span>Wager</span>
              <span>Max: {balance.toLocaleString()} USDT</span>
            </label>
            <div className="flex gap-2">
              <input type="number" value={bet} onChange={e => setBet(Number(e.target.value))} min="1" max={balance} className="flex-1 bg-[#050505] border border-white/10 px-4 py-3 text-white focus:outline-none focus:border-[#D4AF37] transition-colors font-mono rounded-none text-sm" />
              <button onClick={() => setBet(balance)} className="px-4 border border-white/20 text-[10px] uppercase tracking-widest hover:bg-white hover:text-black transition-all">Max</button>
            </div>
          </div>
          
          <button onClick={handleRoll} disabled={rolling || bet <= 0 || bet > balance} className="w-full py-4 bg-[#D4AF37] text-black font-bold uppercase tracking-[0.2em] text-[10px] hover:bg-white transition-colors disabled:opacity-50 disabled:bg-white/10 disabled:text-white/40">
            {rolling ? 'Rolling...' : 'Place Wager'}
          </button>
        </div>
      </div>
    </div>
  );
}

function SlotMachine({ balance, addTransaction }: any) {
  const symbols = ['💎', '7️⃣', '🍒', '🍋', '🔔'];
  const [bet, setBet] = useState<number>(50);
  const [slots, setSlots] = useState<string[]>(['💎', '💎', '💎']);
  const [spinning, setSpinning] = useState(false);
  const [message, setMessage] = useState<{text: string, type: 'win'|'loss'|'jackpot'|null}>({text: '', type: null});

  const handleSpin = () => {
    if (bet > balance || bet <= 0) return;
    
    setSpinning(true);
    setMessage({text: '', type: null});
    
    let iterations = 0;
    const intervalTime = 50;
    
    const interval = setInterval(() => {
      setSlots([
        symbols[Math.floor(Math.random() * symbols.length)],
        symbols[Math.floor(Math.random() * symbols.length)],
        symbols[Math.floor(Math.random() * symbols.length)],
      ]);
      iterations++;
      
      if (iterations >= 20) {
        clearInterval(interval);
        
        const final1 = symbols[Math.floor(Math.random() * symbols.length)];
        const final2 = symbols[Math.floor(Math.random() * symbols.length)];
        const final3 = symbols[Math.floor(Math.random() * symbols.length)];
        setSlots([final1, final2, final3]);
        setSpinning(false);
        
        if (final1 === final2 && final2 === final3) {
          const win = bet * 9; // Net win
          setMessage({text: `JACKPOT! +${win}`, type: 'jackpot'});
          addTransaction('win', 'Slots: Jackpot', win);
        } else if (final1 === final2 || final2 === final3 || final1 === final3) {
          const win = bet; // Net win (2x total)
          setMessage({text: `WIN! +${win}`, type: 'win'});
          addTransaction('win', 'Slots: Match', win);
        } else {
          setMessage({text: 'LOSS', type: 'loss'});
          addTransaction('loss', 'Slots: Loss', bet);
        }
      }
    }, intervalTime);
  };

  return (
    <div className="p-8 border border-white/10 bg-[#0A0A0A] relative overflow-hidden group">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] border border-[#D4AF37]/20 rounded-full opacity-20 pointer-events-none group-hover:scale-110 transition-transform duration-700"></div>
      
      <div className="relative z-10">
        <div className="flex items-center justify-between mb-8">
          <h3 className="text-xl uppercase tracking-widest font-light flex items-center gap-3">
            <Zap className="w-5 h-5 text-[#D4AF37]" />
            Imperial Slots
          </h3>
          <div className="text-[10px] font-mono px-2 py-1 border border-white/20 text-white/60 uppercase">Jackpot: 10x</div>
        </div>

        <div className="flex flex-col items-center justify-center py-6">
          <div className="flex gap-4 mb-2">
            {slots.map((s, i) => (
              <div key={i} className="w-20 h-24 bg-[#050505] border border-white/10 flex items-center justify-center overflow-hidden relative">
                <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent pointer-events-none"></div>
                <motion.span animate={spinning ? { y: [-50, 50] } : { y: 0 }} transition={spinning ? { repeat: Infinity, duration: 0.15, ease: "linear", delay: i * 0.05 } : { type: "spring" }} className="text-5xl">
                  {s}
                </motion.span>
              </div>
            ))}
          </div>
          
          <div className="h-8 flex items-center justify-center mt-4">
            <AnimatePresence mode="wait">
              {message.text && (
                <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`font-serif italic tracking-wide text-sm ${ message.type === 'jackpot' ? 'text-[#D4AF37] text-xl' : message.type === 'win' ? 'text-green-500' : 'text-white/60' }`}>
                  {message.text}
                </motion.p>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="space-y-4 pt-2">
          <div>
            <label className="text-[10px] text-white/30 uppercase tracking-widest mb-2 flex justify-between">
              <span>Wager</span>
              <span>Max: {balance.toLocaleString()} USDT</span>
            </label>
            <div className="flex gap-2">
              <input type="number" value={bet} onChange={e => setBet(Number(e.target.value))} min="1" max={balance} className="flex-1 bg-[#050505] border border-white/10 px-4 py-3 text-white focus:outline-none focus:border-[#D4AF37] transition-colors font-mono rounded-none text-sm" />
              <button onClick={() => setBet(Math.min(balance, bet * 2))} className="px-4 border border-white/20 text-[10px] uppercase tracking-widest hover:bg-white hover:text-black transition-all">2x</button>
            </div>
          </div>
          
          <button onClick={handleSpin} disabled={spinning || bet <= 0 || bet > balance} className="w-full py-4 bg-[#D4AF37] text-black font-bold uppercase tracking-[0.2em] text-[10px] hover:bg-white transition-colors disabled:opacity-50 disabled:bg-white/10 disabled:text-white/40">
            {spinning ? 'Spinning...' : 'Spin'}
          </button>
        </div>
      </div>
    </div>
  );
}

// --- Leaderboard View ---
function Leaderboard() {
  const [leaders, setLeaders] = useState<any[]>([]);

  useEffect(() => {
    const fetchLeaders = async () => {
      try {
        const q = query(
          collection(db, 'publicProfiles'), 
          where('balance', '>=', 0),
          orderBy('balance', 'desc'), 
          limit(100)
        );
        onSnapshot(q, (snapshot) => {
          setLeaders(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        }, (error) => {
          handleFirestoreError(error, OperationType.LIST, 'publicProfiles');
        });
      } catch (e) {
        handleFirestoreError(e, OperationType.LIST, 'publicProfiles');
      }
    };
    fetchLeaders();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end mb-10">
        <h3 className="text-2xl uppercase tracking-widest font-light">Global Elite</h3>
        <span className="text-[10px] text-white/40 bg-white/5 px-2 py-1 border border-white/10 uppercase tracking-widest">Top 100 Portfolios</span>
      </div>

      <div className="bg-[#0A0A0A] border border-white/10 p-2">
        <ul className="divide-y divide-white/5 mx-4">
          <li className="py-2 flex items-center justify-between text-[10px] text-white/30 uppercase tracking-widest">
            <div className="flex items-center gap-6">
              <span className="w-4 text-center">Rank</span>
              <span>Player</span>
            </div>
            <span>Net Worth (USDT)</span>
          </li>
          {leaders.map((p, i) => (
            <motion.li 
              initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}
              key={p.id} className="py-4 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
            >
              <div className="flex items-center gap-6">
                <span className={`font-mono text-sm w-4 text-center ${i === 0 ? 'text-[#D4AF37]' : i === 1 ? 'text-gray-300' : 'text-[#cd7f32]'}`}>
                   #{i + 1}
                </span>
                <span className="text-sm tracking-wide">{p.username}</span>
              </div>
              <div className="font-mono text-sm text-[#D4AF37]">
                {Number(p.balance).toLocaleString()}
              </div>
            </motion.li>
          ))}
        </ul>
      </div>
    </div>
  );
}


// --- History View ---
function HistoryView({ transactions }: { transactions: Transaction[] }) {
  const getAmountColor = (type: Transaction['type'], amount: number) => {
    if (type === 'deposit' || type === 'win') return 'text-green-500';
    if (type === 'loss' || type === 'withdrawal' || type === 'transfer') return 'text-white/60';
    return 'text-white';
  };

  const getPrefix = (type: Transaction['type']) => {
    if (type === 'deposit' || type === 'win') return '+';
    if (type === 'loss' || type === 'withdrawal' || type === 'transfer') return '-';
    return '';
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end mb-10">
        <h3 className="text-2xl uppercase tracking-widest font-light">Transaction Ledger</h3>
        <span className="text-[10px] text-white/40 bg-white/5 px-2 py-1 border border-white/10 uppercase tracking-widest">Immutable Record</span>
      </div>

      <div className="bg-[#0A0A0A] border border-white/10 p-2">
        <div className="text-[10px] uppercase tracking-widest text-white/30 mb-4 px-4 pt-4">Recent Transactions</div>
        {transactions.length === 0 ? (
          <div className="p-10 text-center text-white/40 flex flex-col items-center">
            <History className="w-8 h-8 mb-4 opacity-20" />
            <p className="text-sm uppercase tracking-widest">No records found</p>
          </div>
        ) : (
          <ul className="divide-y divide-white/5 mx-4">
            {transactions.map((tx, index) => (
              <motion.li 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.05 }}
                key={tx.id} 
                className="py-4 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
              >
                <div>
                  <div className="text-sm tracking-wide">{tx.title}</div>
                  <div className="text-[10px] text-white/30 uppercase tracking-widest mt-1">
                    {new Date(tx.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} &bull; Ref #{tx.id.toUpperCase()}
                  </div>
                </div>
                <div className={`font-mono text-sm ${getAmountColor(tx.type, tx.amount)}`}>
                  {getPrefix(tx.type)}{tx.amount.toLocaleString()} USDT
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
