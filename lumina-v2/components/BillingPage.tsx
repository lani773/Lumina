"use client";
// ── BillingPage.tsx ───────────────────────────────────────────────────────────
// ChromaCore-styled subscription management page.
//
// Sections:
//   1. Current plan banner     — tier, status, renewal date
//   2. Usage limit meters      — devices, automations (progress bars)
//   3. Pricing cards           — Free / Pro / Enterprise with feature lists
//   4. Billing history table   — mock invoice rows
//
// Props:
//   user — the authenticated User (reads user.subscription)
// ─────────────────────────────────────────────────────────────────────────────

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User, SubscriptionTier } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────────────────────
interface BillingPageProps {
  user: User;
}

// ─────────────────────────────────────────────────────────────────────────────
// PLAN CONFIG
// ─────────────────────────────────────────────────────────────────────────────
const PLANS: {
  id:          SubscriptionTier;
  name:        string;
  price:       string;
  period:      string;
  desc:        string;
  icon:        string;
  accentColor: string;
  popular?:    boolean;
  features:    { label: string; included: boolean }[];
  limits: { devices: number; automations: number; retention: number; analytics: boolean };
}[] = [
  {
    id: 'free', name: 'Starter', price: '$0', period: 'forever',
    desc: 'Perfect for apartments and small smart home setups.',
    icon: '⚡', accentColor: 'var(--text-muted)',
    limits: { devices: 3, automations: 5, retention: 7, analytics: false },
    features: [
      { label: 'Up to 3 Devices',              included: true  },
      { label: 'Up to 5 Automations',          included: true  },
      { label: '7-Day Data Retention',         included: true  },
      { label: 'Community Support',            included: true  },
      { label: 'Advanced Analytics',           included: false },
      { label: 'OTA Firmware Updates',         included: false },
      { label: 'Remote Serial Monitor',        included: false },
      { label: 'API Access',                   included: false },
    ],
  },
  {
    id: 'pro', name: 'Professional', price: '$9.99', period: 'per month',
    desc: 'Advanced features for complete home automation and analytics.',
    icon: '⭐', accentColor: 'var(--cc-amber)', popular: true,
    limits: { devices: 20, automations: 9999, retention: 30, analytics: true },
    features: [
      { label: 'Up to 20 Devices',             included: true  },
      { label: 'Unlimited Automations',        included: true  },
      { label: '30-Day Data Retention',        included: true  },
      { label: 'Priority Email Support',       included: true  },
      { label: 'Advanced Analytics',           included: true  },
      { label: 'OTA Firmware Updates',         included: true  },
      { label: 'Remote Serial Monitor',        included: true  },
      { label: 'API Access',                   included: false },
    ],
  },
  {
    id: 'enterprise', name: 'Enterprise', price: '$29.99', period: 'per month',
    desc: 'Large estates, commercial spaces, and power users.',
    icon: '🛡️', accentColor: 'var(--cc-green)',
    limits: { devices: 9999, automations: 9999, retention: 365, analytics: true },
    features: [
      { label: 'Unlimited Devices',            included: true  },
      { label: 'Unlimited Automations',        included: true  },
      { label: '1-Year Data Retention',        included: true  },
      { label: '24/7 Phone Support + SLA',     included: true  },
      { label: 'Advanced Analytics',           included: true  },
      { label: 'OTA Firmware Updates',         included: true  },
      { label: 'Remote Serial Monitor',        included: true  },
      { label: 'Full API Access',              included: true  },
    ],
  },
];

// Mock invoices
const MOCK_INVOICES = [
  { id:'INV-2026-04', date:'Apr 1, 2026', amount:'$9.99', status:'paid',   plan:'Professional' },
  { id:'INV-2026-03', date:'Mar 1, 2026', amount:'$9.99', status:'paid',   plan:'Professional' },
  { id:'INV-2026-02', date:'Feb 1, 2026', amount:'$9.99', status:'paid',   plan:'Professional' },
  { id:'INV-2026-01', date:'Jan 1, 2026', amount:'$0.00', status:'free',   plan:'Starter'      },
];

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' });

const pct = (used: number, max: number) =>
  max >= 9999 ? 0 : Math.min(100, Math.round((used / max) * 100));

// ─────────────────────────────────────────────────────────────────────────────
// SUB-COMPONENTS
// ─────────────────────────────────────────────────────────────────────────────

// ── Usage meter bar ───────────────────────────────────────────────────────────
const UsageMeter: React.FC<{
  label:   string;
  used:    number;
  max:     number;
  icon:    string;
  color:   string;
}> = ({ label, used, max, icon, color }) => {
  const isUnlimited = max >= 9999;
  const percentage  = pct(used, max);
  const atLimit     = !isUnlimited && percentage >= 100;

  return (
    <div className="glass-card" style={{ padding: '1.1rem 1.3rem' }}>
      <div
        style={{
          display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', marginBottom: '0.6rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '1rem' }}>{icon}</span>
          <span className="card-title" style={{ fontSize: '0.88rem' }}>{label}</span>
        </div>
        <span
          className="label-caps"
          style={{ color: atLimit ? 'var(--cc-red)' : color, fontSize: '0.65rem' }}
        >
          {isUnlimited ? `${used} / ∞` : `${used} / ${max}`}
        </span>
      </div>
      <div
        style={{
          height: 8, borderRadius: 99,
          background: 'rgba(255,255,255,0.07)', overflow: 'hidden',
        }}
      >
        {!isUnlimited && (
          <motion.div
            style={{ height: '100%', borderRadius: 99 }}
            initial={{ width: 0 }}
            animate={{
              width: `${percentage}%`,
              background: atLimit ? 'var(--cc-red)' : `linear-gradient(90deg, ${color}, ${color}aa)`,
            }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
          />
        )}
      </div>
      {atLimit && (
        <div
          className="body-text"
          style={{ fontSize: '0.72rem', color: 'var(--cc-red)', marginTop: '0.35rem' }}
        >
          <i className="fas fa-triangle-exclamation" style={{ marginRight: '0.3rem' }} />
          Limit reached — upgrade to add more
        </div>
      )}
      {isUnlimited && (
        <div
          className="body-text"
          style={{ fontSize: '0.72rem', color: 'var(--cc-green)', marginTop: '0.35rem' }}
        >
          <i className="fas fa-infinity" style={{ marginRight: '0.3rem' }} />
          Unlimited on your current plan
        </div>
      )}
    </div>
  );
};

// ── Pricing card ──────────────────────────────────────────────────────────────
const PlanCard: React.FC<{
  plan:       typeof PLANS[0];
  isCurrent:  boolean;
  onUpgrade:  (id: SubscriptionTier) => void;
  loading:    boolean;
}> = ({ plan, isCurrent, onUpgrade, loading }) => (
  <motion.div
    className="glass-card"
    style={{
      padding: '1.5rem',
      display: 'flex', flexDirection: 'column',
      borderColor: plan.popular
        ? 'rgba(255,176,32,0.4)'
        : isCurrent
        ? 'rgba(0,255,127,0.3)'
        : undefined,
      position: 'relative', overflow: 'visible',
    }}
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4 }}
  >
    {/* Popular badge */}
    {plan.popular && (
      <div
        style={{
          position: 'absolute', top: -12, left: '50%', transform: 'translateX(-50%)',
          background: 'var(--cc-amber)', color: '#000',
          padding: '0.25rem 0.85rem', borderRadius: '99px',
          fontFamily: 'var(--font-display)', fontWeight: 800,
          fontSize: '0.65rem', letterSpacing: '0.08em', whiteSpace: 'nowrap',
        }}
      >
        ★ MOST POPULAR
      </div>
    )}

    {/* Plan header */}
    <div style={{ marginBottom: '1.1rem' }}>
      <div
        style={{
          width: 44, height: 44, borderRadius: 12, marginBottom: '0.75rem',
          background: `${plan.accentColor}18`,
          border: `1px solid ${plan.accentColor}40`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '1.3rem',
        }}
      >
        {plan.icon}
      </div>
      <div className="card-title" style={{ marginBottom: '0.2rem' }}>{plan.name}</div>
      <div className="body-text" style={{ fontSize: '0.78rem', minHeight: 36 }}>{plan.desc}</div>
    </div>

    {/* Price */}
    <div style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'baseline', gap: '0.35rem' }}>
      <span
        className="display-title"
        style={{ fontSize: '2.2rem', color: plan.accentColor }}
      >
        {plan.price}
      </span>
      <span className="body-text" style={{ fontSize: '0.78rem' }}>{plan.period}</span>
    </div>

    {/* Features */}
    <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.5rem', flex: 1 }}>
      {plan.features.map(f => (
        <li
          key={f.label}
          style={{
            display: 'flex', alignItems: 'center', gap: '0.6rem',
            opacity: f.included ? 1 : 0.4,
          }}
        >
          <i
            className={f.included ? 'fas fa-check-circle' : 'fas fa-times-circle'}
            style={{
              color: f.included ? 'var(--cc-green)' : 'var(--text-muted)',
              fontSize: '0.9rem', flexShrink: 0,
            }}
          />
          <span className="body-text" style={{ fontSize: '0.82rem' }}>{f.label}</span>
        </li>
      ))}
    </ul>

    {/* CTA */}
    <button
      className={isCurrent ? 'btn-ghost' : 'btn-cta'}
      style={{
        marginTop: '1.25rem',
        width: '100%', justifyContent: 'center',
        padding: '0.7rem',
        ...(plan.popular && !isCurrent ? {
          background: 'var(--cc-gradient-btn)',
          backgroundSize: '200% auto',
          color: '#000',
          fontFamily: 'var(--font-display)',
          boxShadow: 'var(--shadow-btn-cta)',
        } : {}),
      }}
      disabled={isCurrent || loading}
      onClick={() => !isCurrent && onUpgrade(plan.id)}
    >
      {loading ? (
        <><span className="btn-spinner" style={{ borderTopColor: 'inherit' }} /> Processing…</>
      ) : isCurrent ? (
        <><i className="fas fa-check" /> Current Plan</>
      ) : (
        <><i className="fas fa-arrow-up" /> Upgrade to {plan.name}</>
      )}
    </button>
  </motion.div>
);

// ─────────────────────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
const BillingPage: React.FC<BillingPageProps> = ({ user }) => {

  const [loadingPlan, setLoadingPlan] = useState<SubscriptionTier | null>(null);
  const [upgraded,    setUpgraded]    = useState(false);

  const sub          = user.subscription;
  const currentTier  = sub?.tier ?? 'free';
  const currentPlan  = PLANS.find(p => p.id === currentTier) ?? PLANS[0];

  const handleUpgrade = (planId: SubscriptionTier) => {
    setLoadingPlan(planId);
    // Simulate Stripe Checkout redirect
    setTimeout(() => {
      setLoadingPlan(null);
      setUpgraded(true);
      // In production: window.location.href = stripeCheckoutUrl;
    }, 1800);
  };

  // Usage numbers — in production these come from the DB
  const deviceCount     = 3; // example usage
  const automationCount = 2;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Upgrade success toast */}
      <AnimatePresence>
        {upgraded && (
          <motion.div
            className="cc-toast success"
            initial={{ x: '110%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '110%', opacity: 0 }}
            style={{
              position: 'fixed', top: '1.5rem', right: '1.5rem',
              zIndex: 9999, minWidth: 280,
            }}
          >
            <div className="cc-toast-dot" style={{ background: 'var(--cc-green)' }} />
            <div className="cc-toast-body">
              <div className="cc-toast-title">Redirecting to Stripe…</div>
              <div className="cc-toast-msg">You'll be redirected to the secure payment page.</div>
            </div>
            <button className="cc-toast-close" onClick={() => setUpgraded(false)}>
              <i className="fas fa-xmark" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Page header */}
      <div className="section-header" style={{ marginBottom: '1.5rem' }}>
        <div>
          <div className="section-title">
            <i className="fas fa-credit-card" style={{ color: 'var(--cc-amber)', marginRight: '0.5rem' }} />
            Billing & Subscription
          </div>
          <div className="body-text" style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>
            Manage your plan, payment methods, and usage limits.
          </div>
        </div>
      </div>

      {/* ── Current plan banner ─────────────────────────────────────── */}
      <div
        className="glass-card"
        style={{
          padding: '1.4rem 1.6rem',
          marginBottom: '1.5rem',
          display: 'flex', alignItems: 'center',
          justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem',
          borderColor: `${currentPlan.accentColor}40`,
        }}
      >
        <div>
          <div className="label-caps" style={{ fontSize: '0.62rem', marginBottom: '0.35rem' }}>
            Current Plan
          </div>
          <div
            style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.35rem' }}
          >
            <span style={{ fontSize: '1.4rem' }}>{currentPlan.icon}</span>
            <span
              className="display-title"
              style={{ fontSize: '1.6rem', color: currentPlan.accentColor }}
            >
              {currentPlan.name}
            </span>
            <span
              className={`badge ${sub?.status === 'active' ? 'badge-on' : sub?.status === 'past_due' ? 'badge-req' : 'badge-off'}`}
            >
              {sub?.status === 'active' ? '● Active'
               : sub?.status === 'past_due' ? '⚠ Past Due'
               : sub?.status === 'canceled' ? '✕ Canceled'
               : '● Free'}
            </span>
          </div>
          <div className="body-text" style={{ fontSize: '0.8rem' }}>
            {currentTier === 'free'
              ? 'You are on the free tier. Upgrade to unlock more devices and features.'
              : `Next billing date: ${formatDate(sub?.currentPeriodEnd ?? new Date(Date.now() + 2592000000).toISOString())}`
            }
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.65rem', flexShrink: 0 }}>
          <button className="btn-ghost" style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }}>
            <i className="fas fa-file-invoice" /> View Invoices
          </button>
          {currentTier !== 'free' && (
            <button className="btn-danger" style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }}>
              <i className="fas fa-xmark" /> Cancel
            </button>
          )}
        </div>
      </div>

      {/* ── Usage meters ────────────────────────────────────────────── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '1rem', marginBottom: '2rem',
        }}
      >
        <UsageMeter
          label="Devices"
          icon="📡"
          used={deviceCount}
          max={currentPlan.limits.devices}
          color="var(--cc-green)"
        />
        <UsageMeter
          label="Automations"
          icon="⚡"
          used={automationCount}
          max={currentPlan.limits.automations}
          color="#818cf8"
        />
        <div className="glass-card" style={{ padding: '1.1rem 1.3rem' }}>
          <div
            style={{
              display: 'flex', alignItems: 'center',
              justifyContent: 'space-between', marginBottom: '0.35rem',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ fontSize: '1rem' }}>📅</span>
              <span className="card-title" style={{ fontSize: '0.88rem' }}>Data Retention</span>
            </div>
            <span className="label-caps" style={{ color: 'var(--cc-amber)', fontSize: '0.65rem' }}>
              {currentPlan.limits.retention} days
            </span>
          </div>
          <div className="body-text" style={{ fontSize: '0.75rem' }}>
            Telemetry data older than {currentPlan.limits.retention} days is automatically purged.
          </div>
        </div>
      </div>

      {/* ── Pricing cards ───────────────────────────────────────────── */}
      <div className="section-title" style={{ marginBottom: '1.25rem' }}>
        Available Plans
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1.25rem', marginBottom: '2rem',
        }}
      >
        {PLANS.map(plan => (
          <PlanCard
            key={plan.id}
            plan={plan}
            isCurrent={currentTier === plan.id}
            onUpgrade={handleUpgrade}
            loading={loadingPlan === plan.id}
          />
        ))}
      </div>

      {/* ── Billing history ─────────────────────────────────────────── */}
      <div className="section-title" style={{ marginBottom: '1rem' }}>Billing History</div>
      <div className="glass-card" style={{ overflow: 'hidden' }}>
        <table className="admin-table">
          <thead>
            <tr>
              <th>Invoice</th>
              <th>Date</th>
              <th>Plan</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {MOCK_INVOICES.map((inv, i) => (
              <tr key={inv.id}>
                <td>
                  <span className="body-text" style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem' }}>
                    {inv.id}
                  </span>
                </td>
                <td className="body-text" style={{ fontSize: '0.82rem' }}>{inv.date}</td>
                <td>
                  <span className="badge badge-info" style={{ fontSize: '0.68rem' }}>{inv.plan}</span>
                </td>
                <td>
                  <span
                    className="card-title"
                    style={{ fontSize: '0.88rem', color: inv.amount === '$0.00' ? 'var(--text-muted)' : 'var(--cc-white)' }}
                  >
                    {inv.amount}
                  </span>
                </td>
                <td>
                  <span
                    className={`badge ${inv.status === 'paid' ? 'badge-on' : inv.status === 'free' ? 'badge-info' : 'badge-req'}`}
                    style={{ fontSize: '0.68rem' }}
                  >
                    {inv.status === 'paid' ? '✓ Paid' : inv.status === 'free' ? '◎ Free' : inv.status}
                  </span>
                </td>
                <td>
                  <button
                    className="btn-ghost"
                    style={{ padding: '0.25rem 0.65rem', fontSize: '0.72rem' }}
                    disabled={inv.status === 'free'}
                    title="Download PDF"
                  >
                    <i className="fas fa-download" /> PDF
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Stripe note */}
      <div className="body-text" style={{ fontSize: '0.75rem', marginTop: '1rem', textAlign: 'center', opacity: 0.5 }}>
        <i className="fas fa-lock" style={{ marginRight: '0.3rem' }} />
        Payments are processed securely by Stripe. Lumina never stores your card details.
      </div>
    </motion.div>
  );
};

export default BillingPage;
