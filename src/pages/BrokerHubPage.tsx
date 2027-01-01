import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTrading } from '../context/TradingContext';
import { Button } from '../components/ui/Button';
import { formatCurrency } from '../lib/calculations';
import { Modal } from '../components/ui/Modal';
import {
  Layers,
  Plus,
  CheckCircle2,
  Trash2,
  Upload,
  RefreshCw,
  Wallet,
  Zap,
  ShieldCheck,
  Pencil
} from 'lucide-react';
import { DeltaSyncModal } from '../components/broker/DeltaSyncModal';
import { Mt5ConnectModal } from '../components/broker/Mt5ConnectModal';
import { PropFirmCsvImportModal } from '../components/trades/PropFirmCsvImportModal';
import { DeltaStorage } from '../lib/deltaIndiaApi';
import { TradingAccount, PropAccountProgram, PropFirmName } from '../types/trade';
import { PROP_FIRMS, LIVE_BROKERS, PROP_FIRM_VALUATION_TIERS, PROP_FIRM_PROGRAMS, initializePropFirmData } from '../lib/propFirmRules';

export const BrokerHubPage: React.FC<{ onOpenCsvImport: () => void }> = ({ onOpenCsvImport }) => {
  const navigate = useNavigate();
  const { accounts, addAccount, updateAccount, deleteAccount, activeAccountId, setActiveAccountId, cleanDuplicateTrades } = useTrading();
  const [modalOpen, setModalOpen] = useState(false);
  const [deltaModalOpen, setDeltaModalOpen] = useState(false);
  const [mt5ModalOpen, setMt5ModalOpen] = useState(false);
  const [propFirmModalOpen, setPropFirmModalOpen] = useState(false);
  const [editBalanceModalOpen, setEditBalanceModalOpen] = useState(false);

  const activeAccount = accounts.find(a => a.id === activeAccountId);
  const isPropFirm = Boolean(activeAccount && (activeAccount.type === 'Prop Firm' || activeAccount.propFirmData));
  const [editingAccount, setEditingAccount] = useState<TradingAccount | null>(null);
  const [newStartingBalance, setNewStartingBalance] = useState('');
  const [cleanNotification, setCleanNotification] = useState<{ type: 'success' | 'info'; text: string } | null>(null);

  const [accName, setAccName] = useState('');
  const [broker, setBroker] = useState('Funded Firm');
  const [propProgram, setPropProgram] = useState<PropAccountProgram>('2-step');
  const [flexRulesEnabled, setFlexRulesEnabled] = useState(false);
  const [accType, setAccType] = useState<'Prop Firm' | 'Live' | 'Demo' | 'Challenge'>('Prop Firm');
  const [balance, setBalance] = useState('5000');
  const [currency, setCurrency] = useState('USD');

  const handleTypeChange = (newType: 'Prop Firm' | 'Live' | 'Demo' | 'Challenge') => {
    setAccType(newType);
    if (newType === 'Prop Firm') {
      setBroker('Funded Firm');
      setPropProgram('2-step');
      setFlexRulesEnabled(false);
      setBalance('5000');
      setAccName('Funded Firm 2-Step $5,000');
    } else {
      setBroker('Delta Exchange India');
      setBalance('100000');
      setAccName('Live Personal Account');
    }
  };

  const handleCleanDuplicates = () => {
    const removed = cleanDuplicateTrades();
    if (removed > 0) {
      setCleanNotification({
        type: 'success',
        text: `Cleaned up ${removed} duplicate/confluent trade${removed > 1 ? 's' : ''}! Multi-account sync and aggregated balance have been refreshed.`
      });
    } else {
      setCleanNotification({
        type: 'info',
        text: 'All trades and accounts are fully synchronized. Zero duplicate trades detected.'
      });
    }
    setTimeout(() => {
      setCleanNotification(null);
    }, 6000);
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    const initialBal = parseFloat(balance) || (accType === 'Prop Firm' ? 5000 : 10000);
    const propFirmData = accType === 'Prop Firm'
      ? initializePropFirmData(broker as PropFirmName, initialBal, broker === 'Funded Firm' ? propProgram : '2-step', flexRulesEnabled)
      : undefined;

    const newAcc = addAccount({
      name: accName,
      broker,
      type: accType,
      currency,
      initialBalance: initialBal,
      currentBalance: initialBal,
      isDefault: accounts.length === 0,
      propFirmData
    });
    setActiveAccountId(newAcc.id);
    setAccName(accType === 'Prop Firm' ? `${broker} ${broker === 'Funded Firm' ? propProgram.toUpperCase() + ' ' : ''}$5,000` : '');
    setBalance(accType === 'Prop Firm' ? '5000' : '100000');
    setModalOpen(false);
  };

  const handleOpenEditBalance = (acc: TradingAccount) => {
    setEditingAccount(acc);
    setNewStartingBalance(acc.initialBalance.toString());
    setEditBalanceModalOpen(true);
  };

  const handleSaveStartingBalance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
    const parsed = parseFloat(newStartingBalance);
    if (isNaN(parsed) || parsed < 0) return;

    updateAccount(editingAccount.id, {
      initialBalance: parsed
    });
    setEditBalanceModalOpen(false);
    setEditingAccount(null);
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-foreground tracking-tight flex items-center gap-2.5">
            <Layers className="w-6 h-6 text-purple-400" />
            <span>Broker Hub & Account Connections</span>
          </h1>
          <p className="text-xs text-muted mt-0.5">
            Link, organize, and synchronize multiple MT4/MT5 accounts, prop firms, and broker statements.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            size="sm"
            variant="outline"
            icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            onClick={handleCleanDuplicates}
            title="Scan and eliminate duplicate trades or cross-account conflicts"
          >
            Deduplicate
          </Button>
          {isPropFirm ? (
            <Button
              size="sm"
              variant="primary"
              icon={<Upload className="w-4 h-4 text-purple-300" />}
              onClick={() => setPropFirmModalOpen(true)}
            >
              Import {activeAccount?.propFirmData?.firmName || activeAccount?.broker || 'Prop Firm'} CSV
            </Button>
          ) : (
            <>
              <Button
                size="sm"
                variant="primary"
                icon={<Zap className="w-4 h-4 text-amber-300" />}
                onClick={() => setMt5ModalOpen(true)}
              >
                Import MT5 CSV
              </Button>
              <Button size="sm" variant="secondary" icon={<Upload className="w-4 h-4" />} onClick={onOpenCsvImport}>
                Import Delta CSV
              </Button>
            </>
          )}
          <Button size="sm" variant="outline" icon={<Plus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>
            Add Account
          </Button>
        </div>
      </div>

      {/* Clean Duplicates Alert Banner */}
      {cleanNotification && (
        <div className={`p-4 rounded-xl border flex items-center justify-between text-xs font-medium transition-all ${
          cleanNotification.type === 'success'
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
            : 'bg-primary/10 border-primary/30 text-primary-light'
        }`}>
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{cleanNotification.text}</span>
          </div>
          <button onClick={() => setCleanNotification(null)} className="hover:opacity-70 font-bold ml-4">✕</button>
        </div>
      )}

      {/* Connected Accounts Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {accounts.map(acc => {
          const isActive = activeAccountId === acc.id;
          return (
            <div
              key={acc.id}
              onClick={() => navigate(`/broker-hub/account/${acc.id}`)}
              className={`premium-card p-6 space-y-4 border transition-all cursor-pointer hover:border-primary/60 hover:shadow-lg group ${
                isActive ? 'border-primary/50 shadow-glow-primary' : 'border-border'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                      {acc.name}
                      <span className="text-[10px] text-primary/70 font-normal hidden sm:inline-block group-hover:translate-x-0.5 transition-transform">
                        {acc.type === 'Prop Firm' ? '(Evaluation Portal →)' : '(Deposit / Withdraw →)'}
                      </span>
                    </h3>
                    {isActive && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary text-white font-bold">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-muted mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <span>{acc.broker}</span>
                    <span>·</span>
                    <span className="font-semibold text-foreground">{acc.type}</span>
                    {acc.type === 'Prop Firm' && (
                      <>
                        {acc.propFirmData?.firmName === 'Funded Firm' && acc.propFirmData?.program && (
                          <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 uppercase">
                            {acc.propFirmData.program}
                          </span>
                        )}
                        <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-purple-500/15 text-purple-400 border border-purple-500/30">
                          {acc.propFirmData?.currentStage === 'stage2'
                            ? 'STAGE 2 (PHASE 2)'
                            : acc.propFirmData?.currentStage === 'funded'
                            ? 'FUNDED STAGE'
                            : 'STAGE 1 (PHASE 1)'}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {!isActive && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveAccountId(acc.id);
                      }}
                    >
                      Select
                    </Button>
                  )}
                  {accounts.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(`Remove account ${acc.name}?`)) {
                          deleteAccount(acc.id);
                        }
                      }}
                      className="p-1.5 rounded-lg text-muted hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 p-4 rounded-xl bg-surface border border-border">
                <div>
                  <span className="text-[10px] text-muted uppercase font-bold">
                    {acc.type === 'Prop Firm' ? 'Virtual Equity' : 'Current Balance'}
                  </span>
                  <div className="text-xl font-black text-foreground font-mono mt-0.5">
                    {formatCurrency(acc.currentBalance)}
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-muted uppercase font-bold">
                      {acc.type === 'Prop Firm' ? 'Base Valuation' : 'Initial Balance'}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenEditBalance(acc);
                      }}
                      className="text-[11px] text-primary hover:text-primary-hover font-bold flex items-center gap-1 cursor-pointer transition-colors"
                      title="Update starting balance"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Update</span>
                    </button>
                  </div>
                  <div className="text-xl font-black text-foreground font-mono mt-0.5">
                    {formatCurrency(acc.initialBalance)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-muted pt-1">
                <span>Created: {new Date(acc.createdAt).toLocaleDateString()}</span>
                <span className="text-emerald-500 font-semibold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Synced & Ready
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Connect Account Modal */}
      {modalOpen && (
        <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Add Trading Account" maxWidth="md">
          <form onSubmit={handleAdd} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-foreground mb-1">Account Label</label>
              <input
                type="text"
                required
                value={accName}
                onChange={e => setAccName(e.target.value)}
                placeholder="e.g. FTMO 100k Challenge, Exness Live"
                className="w-full px-3.5 py-2 rounded-xl bg-surface border border-border text-foreground text-xs focus:outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Account Type</label>
                <select
                  value={accType}
                  onChange={e => handleTypeChange(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-foreground text-xs focus:outline-none focus:border-primary"
                >
                  <option value="Live">Live Personal</option>
                  <option value="Prop Firm">Prop Firm</option>
                  <option value="Challenge">Evaluation Challenge</option>
                  <option value="Demo">Demo</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">
                  {accType === 'Prop Firm' ? 'Prop Firm Platform' : 'Broker Platform'}
                </label>
                <select
                  value={broker}
                  onChange={e => {
                    const newBroker = e.target.value;
                    setBroker(newBroker);
                    if (accType === 'Prop Firm') {
                      const tier = PROP_FIRM_VALUATION_TIERS.find(t => t.value.toString() === balance);
                      const progSuffix = newBroker === 'Funded Firm' ? ` ${PROP_FIRM_PROGRAMS.find(p => p.id === propProgram)?.label.replace(' Challenge', '').replace(' Account', '') || ''}` : '';
                      setAccName(`${newBroker}${progSuffix} ${tier ? tier.label : '$' + balance}`);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-foreground text-xs focus:outline-none focus:border-primary"
                >
                  {accType === 'Prop Firm' ? (
                    PROP_FIRMS.map(firm => (
                      <option key={firm} value={firm}>{firm}</option>
                    ))
                  ) : (
                    LIVE_BROKERS.map(b => (
                      <option key={b} value={b}>{b}</option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* Account Valuation & Program Model for Prop Firm */}
            {accType === 'Prop Firm' && (
              <div className="space-y-3">
                {broker === 'Funded Firm' && (
                  <div className="p-3 rounded-xl bg-surface-card border border-border/80 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foreground">FundedFirm Account Model</span>
                      <span className="text-[10px] text-emerald-400 font-bold">Official Ruleset</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {PROP_FIRM_PROGRAMS.map(prog => (
                        <button
                          key={prog.id}
                          type="button"
                          onClick={() => {
                            setPropProgram(prog.id);
                            const tier = PROP_FIRM_VALUATION_TIERS.find(t => t.value.toString() === balance);
                            setAccName(`${broker} ${prog.label.replace(' Challenge', '').replace(' Account', '')} ${tier ? tier.label : '$' + balance}`);
                          }}
                          className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                            propProgram === prog.id
                              ? 'bg-primary/15 border-primary text-foreground shadow-sm'
                              : 'bg-surface border-border text-muted hover:text-foreground hover:border-primary/40'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[11px] font-bold">{prog.label}</span>
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-white/5 font-mono font-semibold">{prog.badge}</span>
                          </div>
                          <div className="text-[10px] text-muted mt-0.5 leading-tight">{prog.summary}</div>
                        </button>
                      ))}
                    </div>
                    {propProgram === 'instant' && (
                      <label className="flex items-center gap-2 pt-1 text-[11px] text-muted cursor-pointer">
                        <input
                          type="checkbox"
                          checked={flexRulesEnabled}
                          onChange={e => setFlexRulesEnabled(e.target.checked)}
                          className="rounded border-border accent-primary"
                        />
                        <span>Enable Flex Rules Add-on (adjusts single-trade consistency cap from 20% to 30%)</span>
                      </label>
                    )}
                  </div>
                )}

                <div className="p-3 rounded-xl bg-surface-card border border-border/80 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-foreground">Select Account Valuation Tier</span>
                    <span className="text-[10px] text-muted">
                      {broker === 'Funded Firm'
                        ? PROP_FIRM_PROGRAMS.find(p => p.id === propProgram)?.label
                        : '2-Step Evaluation'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pt-1">
                    {PROP_FIRM_VALUATION_TIERS.map(tier => (
                      <button
                        key={tier.value}
                        type="button"
                        onClick={() => {
                          setBalance(tier.value.toString());
                          const progSuffix = broker === 'Funded Firm' ? ` ${PROP_FIRM_PROGRAMS.find(p => p.id === propProgram)?.label.replace(' Challenge', '').replace(' Account', '') || ''}` : '';
                          setAccName(`${broker}${progSuffix} ${tier.label}`);
                        }}
                        className={`py-1.5 px-2 text-xs font-mono font-bold rounded-xl border transition-all cursor-pointer ${
                          balance === tier.value.toString()
                            ? 'bg-primary text-white border-primary shadow-sm shadow-primary/25'
                            : 'bg-surface border-border text-muted hover:text-foreground hover:border-primary/50'
                        }`}
                      >
                        {tier.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Starting Balance</label>
                <input
                  type="number"
                  required
                  value={balance}
                  onChange={e => setBalance(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-surface border border-border text-foreground text-xs focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground mb-1">Currency</label>
                <select
                  value={currency}
                  onChange={e => setCurrency(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-border text-foreground text-xs focus:outline-none focus:border-primary"
                >
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="INR">INR (₹)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
              <Button type="submit" variant="primary">Add Account</Button>
            </div>
          </form>
        </Modal>
      )}

      {/* MetaTrader 5 Connect Broker Modal */}
      {mt5ModalOpen && (
        <Mt5ConnectModal
          isOpen={mt5ModalOpen}
          onClose={() => setMt5ModalOpen(false)}
        />
      )}

      {/* Delta Exchange India Direct Sync Modal */}
      {deltaModalOpen && (
        <DeltaSyncModal
          isOpen={deltaModalOpen}
          onClose={() => setDeltaModalOpen(false)}
        />
      )}

      {/* Prop Firm CSV Import Modal */}
      {propFirmModalOpen && (
        <PropFirmCsvImportModal
          isOpen={propFirmModalOpen}
          onClose={() => setPropFirmModalOpen(false)}
          defaultAccountId={activeAccount?.id}
          defaultStage={activeAccount?.propFirmData?.currentStage}
        />
      )}

      {/* Update Starting Balance Modal */}
      {editBalanceModalOpen && editingAccount && (
        <Modal
          isOpen={editBalanceModalOpen}
          onClose={() => {
            setEditBalanceModalOpen(false);
            setEditingAccount(null);
          }}
          title={`Update Starting Balance · ${editingAccount.name}`}
          maxWidth="md"
        >
          <form onSubmit={handleSaveStartingBalance} className="space-y-4">
            <p className="text-xs text-muted leading-relaxed">
              Set the base capital or initial deposit for this account. Your current balance, equity curves, drawdown calculations, and ROI % will automatically re-calculate based on this starting figure.
            </p>

            <div>
              <label className="block text-xs font-semibold text-foreground mb-1.5">
                Starting / Initial Balance ({editingAccount.currency || 'USD'})
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="any"
                  min="0"
                  required
                  autoFocus
                  value={newStartingBalance}
                  onChange={e => setNewStartingBalance(e.target.value)}
                  placeholder="e.g. 100000"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-border text-foreground text-sm font-mono font-bold focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            {/* Quick Capital Presets */}
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-muted mb-1.5">
                Quick Presets
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                {[5000, 10000, 25000, 50000, 100000, 200000].map(val => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setNewStartingBalance(val.toString())}
                    className={`py-1.5 px-1 text-[11px] font-mono font-bold rounded-lg border transition-all ${
                      newStartingBalance === val.toString()
                        ? 'bg-primary text-white border-primary shadow-sm'
                        : 'bg-surface border-border text-muted hover:text-foreground hover:border-primary/40'
                    }`}
                  >
                    ${(val / 1000)}k
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditBalanceModalOpen(false);
                  setEditingAccount(null);
                }}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary">
                Save Starting Balance
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
