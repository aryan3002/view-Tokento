"use client";

import {
  Activity,
  ArrowRight,
  Braces,
  CheckCircle2,
  ChevronRight,
  Cloud,
  Code2,
  Database,
  ExternalLink,
  Fingerprint,
  Gauge,
  GitBranch,
  KeyRound,
  LockKeyhole,
  MessageSquareCode,
  Radio,
  ReceiptText,
  RefreshCcw,
  ScanLine,
  Server,
  ShieldCheck,
  ShoppingBag,
  TerminalSquare,
  TicketCheck,
  WalletCards,
  Webhook,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type FlowStep = {
  label: string;
  title: string;
  status: "active" | "pending" | "redeemed" | "delivered" | "validated";
  detail: string;
  event: string;
};

const flowSteps: FlowStep[] = [
  {
    label: "01",
    title: "Merchant mints reward",
    status: "active",
    detail: "Coffee Co. posts a completed order with an idempotency key.",
    event: "token.minted",
  },
  {
    label: "02",
    title: "Agent queries wallet",
    status: "pending",
    detail: "MCP adapter asks what value can be presented at checkout.",
    event: "wallet.query",
  },
  {
    label: "03",
    title: "Tokento validates",
    status: "validated",
    detail: "Signature, merchant, floor, channel, and status checks pass.",
    event: "token.validated",
  },
  {
    label: "04",
    title: "Reward redeems",
    status: "redeemed",
    detail: "Redemption is atomic and protected against duplicate calls.",
    event: "token.redeemed",
  },
  {
    label: "05",
    title: "Webhook delivers",
    status: "delivered",
    detail: "Merchant dashboard records delivery and retry state.",
    event: "webhook.delivered",
  },
];

const pillars = [
  {
    icon: Fingerprint,
    title: "Signed token minting",
    copy: "Issue HMAC-signed loyalty tokens from purchase events with merchant-scoped keys and idempotent mint semantics.",
    state: "ACTIVE",
  },
  {
    icon: MessageSquareCode,
    title: "MCP wallet query",
    copy: "Expose wallet state to agents through tools like query_loyalty_tokens without coupling the core API to one agent protocol.",
    state: "QUERYABLE",
  },
  {
    icon: ShieldCheck,
    title: "Validation and redemption",
    copy: "Validate eligibility before the agent promises a discount, then redeem through reason-coded, auditable API flows.",
    state: "VALIDATED",
  },
  {
    icon: Activity,
    title: "Merchant operations",
    copy: "Give teams a live view of token activity, wallet queries, webhook attempts, and sandbox integration state.",
    state: "LIVE",
  },
  {
    icon: Webhook,
    title: "Webhook visibility",
    copy: "Track token.minted, token.redeemed, and delivery retry events so the merchant stack can reconcile reward usage.",
    state: "DELIVERED",
  },
  {
    icon: KeyRound,
    title: "Checkout OAuth handoff",
    copy: "Connect checkout confirmation to wallet access through a Stytch-ready widget flow that returns agent-readable state.",
    state: "AUTHORIZED",
  },
];

const developerTabs = [
  {
    id: "mint",
    label: "Mint",
    code: `curl -X POST https://api.tokento.dev/api/v1/tokens/mint \\
  -H "X-API-Key: tk_sandbox_..." \\
  -H "Idempotency-Key: order_7429_reward" \\
  -H "Content-Type: application/json" \\
  -d '{
    "merchantId": "mch_coffee_co",
    "customerId": "cus_11111111",
    "transactionAmount": 32.40,
    "earnRuleId": "rule_spend_25_get_5",
    "idempotencyKey": "order_7429_reward"
  }'`,
    response: `{
  "token": {
    "id": "tok_8f14c2",
    "denomination": 5,
    "status": "ACTIVE",
    "agentPresentableFlag": true,
    "signature": "hmac_sha256:7ad9..."
  },
  "walletCreated": false
}`,
  },
  {
    id: "validate",
    label: "Validate",
    code: `curl -X POST https://api.tokento.dev/api/v1/tokens/tok_8f14c2/validate \\
  -H "Authorization: Bearer b2c_wallet_session" \\
  -H "Content-Type: application/json" \\
  -d '{
    "merchantId": "mch_coffee_co",
    "transactionAmount": 32.40,
    "channel": "checkout",
    "agentId": "claude-mcp"
  }'`,
    response: `{
  "valid": true,
  "tokenId": "tok_8f14c2",
  "denomination": 5,
  "reasonCode": null,
  "reasonMessage": null
}`,
  },
  {
    id: "redeem",
    label: "Redeem",
    code: `curl -X POST https://api.tokento.dev/api/v1/tokens/tok_8f14c2/redeem \\
  -H "Authorization: Bearer b2c_wallet_session" \\
  -H "Idempotency-Key: redeem_7429_tok_8f14c2" \\
  -H "Content-Type: application/json" \\
  -d '{
    "merchantId": "mch_coffee_co",
    "transactionAmount": 32.40,
    "agentId": "claude-mcp",
    "idempotencyKey": "redeem_7429_tok_8f14c2"
  }'`,
    response: `{
  "redemptionId": "rdm_29af0c",
  "tokenId": "tok_8f14c2",
  "netTransactionValue": 27.40,
  "tokenDenomination": 5,
  "alreadyRedeemed": false
}`,
  },
  {
    id: "mcp",
    label: "MCP Query",
    code: `{
  "method": "tools/call",
  "params": {
    "name": "query_loyalty_tokens",
    "arguments": {
      "customer_id": "cus_11111111",
      "merchant_id": "mch_coffee_co",
      "min_denomination": 3
    }
  }
}`,
    response: `{
  "customerId": "cus_11111111",
  "totalValue": 17,
  "tokens": [
    {
      "id": "tok_8f14c2",
      "status": "ACTIVE",
      "denomination": 5,
      "tokenType": "loyalty"
    }
  ]
}`,
  },
];

const eventRows = [
  ["10:42:18", "token.minted", "ACTIVE", "$5 reward issued"],
  ["10:42:24", "wallet.query", "PENDING", "MCP adapter read wallet"],
  ["10:42:25", "token.validated", "VALID", "signature verified"],
  ["10:42:29", "token.redeemed", "REDEEMED", "$27.40 net checkout"],
  ["10:42:30", "webhook.delivered", "200", "merchant endpoint acked"],
];

function useDemoStep(length: number) {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActive((current) => (current + 1) % length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [length]);

  return [active, setActive] as const;
}

export default function Home() {
  const [activeStep, setActiveStep] = useDemoStep(flowSteps.length);
  const [activeTab, setActiveTab] = useState(developerTabs[0].id);
  const currentSnippet = useMemo(
    () => developerTabs.find((tab) => tab.id === activeTab) ?? developerTabs[0],
    [activeTab]
  );

  return (
    <main>
      <SiteNav />
      <HeroAgentLoop activeStep={activeStep} />
      <TokenFlowDemo activeStep={activeStep} setActiveStep={setActiveStep} />
      <ProductPillars />
      <ArchitectureMap />
      <MerchantValue />
      <DeveloperConsole
        activeTab={activeTab}
        currentSnippet={currentSnippet}
        setActiveTab={setActiveTab}
      />
      <DashboardPreview activeStep={activeStep} />
      <CheckoutWidgetStory />
      <StatusRoadmap />
      <FinalCTA />
    </main>
  );
}

function SiteNav() {
  return (
    <header className="site-nav">
      <a href="#top" className="brand-mark" aria-label="Tokento home">
        <span className="brand-symbol">T</span>
        <span>Tokento</span>
      </a>
      <nav aria-label="Primary">
        <a href="#demo">Demo</a>
        <a href="#architecture">Architecture</a>
        <a href="#developers">Developers</a>
        <a href="#design-partners">Design partners</a>
      </nav>
    </header>
  );
}

function HeroAgentLoop({ activeStep }: { activeStep: number }) {
  return (
    <section className="hero section-shell" id="top">
      <div className="hero-copy">
        <p className="eyebrow">Agent-commerce loyalty infrastructure</p>
        <h1>
          <span>Loyalty</span>
          <span>infrastructure</span>
          <span>for AI-agent</span>
          <span>checkout.</span>
        </h1>
        <p className="hero-lede">
          Tokento turns merchant rewards into signed, queryable, redeemable wallet state
          that agents can inspect before checkout and redeem through secure API flows.
        </p>
        <div className="hero-actions" aria-label="Primary actions">
          <a className="button button-primary" href="#demo">
            Watch the demo
            <ArrowRight size={18} aria-hidden />
          </a>
          <a className="button button-secondary" href="#developers">
            View API flow
            <ExternalLink size={17} aria-hidden />
          </a>
        </div>
        <dl className="hero-facts" aria-label="Tokento technical facts">
          <div>
            <dt>Token</dt>
            <dd>HMAC signed</dd>
          </div>
          <div>
            <dt>Adapter</dt>
            <dd>MCP native</dd>
          </div>
          <div>
            <dt>Mode</dt>
            <dd>Design partner sandbox</dd>
          </div>
        </dl>
      </div>

      <div className="hero-visual" aria-label="Tokento agent-commerce loop preview">
        <div className="operations-bar">
          <span className="status-light live" />
          <span>Sandbox event stream</span>
          <code>mch_coffee_co</code>
        </div>
        <div className="loop-board">
          <div className="receipt-panel">
            <div className="panel-kicker">
              <ReceiptText size={16} />
              Merchant order
            </div>
            <div className="receipt-lines">
              <span>Single origin beans</span>
              <strong>$18.50</strong>
              <span>Cold brew pack</span>
              <strong>$13.90</strong>
              <span>Subtotal</span>
              <strong>$32.40</strong>
            </div>
            <div className="receipt-total">
              <span>Earn rule</span>
              <strong>Spend $25, mint $5</strong>
            </div>
          </div>

          <div className="token-rail" aria-hidden>
            {flowSteps.map((step, index) => (
              <span
                className={`rail-dot ${index <= activeStep ? "is-lit" : ""}`}
                key={step.label}
              />
            ))}
          </div>

          <div className="wallet-panel">
            <div className="panel-kicker">
              <WalletCards size={16} />
              Agent wallet state
            </div>
            <div className="wallet-token">
              <span className="token-id">tok_8f14c2</span>
              <span className={`token-status status-${flowSteps[activeStep].status}`}>
                {flowSteps[activeStep].status}
              </span>
              <strong>$5 reward</strong>
              <small>signature hmac_sha256:7ad9... verified</small>
            </div>
            <div className="query-line">
              <TerminalSquare size={15} />
              <code>query_loyalty_tokens(customer_id)</code>
            </div>
          </div>

          <div className="dashboard-strip">
            {eventRows.slice(0, activeStep + 1).map((row) => (
              <div className="event-row compact" key={row[1]}>
                <span>{row[0]}</span>
                <strong>{row[1]}</strong>
                <em>{row[2]}</em>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function TokenFlowDemo({
  activeStep,
  setActiveStep,
}: {
  activeStep: number;
  setActiveStep: (step: number) => void;
}) {
  const current = flowSteps[activeStep];

  return (
    <section className="section-shell demo-section" id="demo">
      <div className="section-heading">
        <p className="eyebrow">Live demo story</p>
        <h2>The loop agents need before they can spend loyalty value.</h2>
        <p>
          A purchase event becomes signed wallet state, the agent asks what can be used,
          Tokento validates it, redemption completes, and the merchant sees the delivery trail.
        </p>
      </div>

      <div className="demo-grid">
        <div className="step-stack" role="tablist" aria-label="Demo sequence">
          {flowSteps.map((step, index) => (
            <button
              className={`step-card ${index === activeStep ? "is-active" : ""}`}
              key={step.label}
              onClick={() => setActiveStep(index)}
              type="button"
              role="tab"
              aria-selected={index === activeStep}
            >
              <span>{step.label}</span>
              <strong>{step.title}</strong>
              <small>{step.detail}</small>
            </button>
          ))}
        </div>

        <div className="system-stage">
          <div className="stage-topline">
            <span className="status-light live" />
            <span>{current.event}</span>
            <code>{current.status}</code>
          </div>
          <div className="stage-body">
            <AnimatedTokenCard current={current} />
            <div className="terminal-window">
              <div className="terminal-header">
                <span />
                <span />
                <span />
                <strong>agent-checkout.mcp</strong>
              </div>
              <pre>{demoTerminalFor(activeStep)}</pre>
            </div>
          </div>
          <div className="event-stream">
            {eventRows.map((row, index) => (
              <div className={`event-row ${index <= activeStep ? "is-visible" : ""}`} key={row[1]}>
                <span>{row[0]}</span>
                <strong>{row[1]}</strong>
                <em>{row[2]}</em>
                <small>{row[3]}</small>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function AnimatedTokenCard({ current }: { current: FlowStep }) {
  return (
    <div className="signed-token-card">
      <div className="token-card-header">
        <span>Tokento signed reward</span>
        <TicketCheck size={19} />
      </div>
      <strong>$5.00</strong>
      <p>{current.detail}</p>
      <div className="signature-block">
        <span>signature</span>
        <code>hmac_sha256:7ad9a2f0c43b...</code>
      </div>
      <div className="token-checks">
        <span>
          <CheckCircle2 size={14} />
          merchant match
        </span>
        <span>
          <CheckCircle2 size={14} />
          not redeemed
        </span>
        <span>
          <CheckCircle2 size={14} />
          floor met
        </span>
      </div>
    </div>
  );
}

function demoTerminalFor(step: number) {
  const snippets = [
    `POST /api/v1/tokens/mint
Idempotency-Key: order_7429_reward

201 token.minted
status=ACTIVE denomination=5`,
    `tools/call query_loyalty_tokens
customer_id=cus_11111111
merchant_id=mch_coffee_co

1 active token returned`,
    `POST /api/v1/tokens/tok_8f14c2/validate
channel=checkout agentId=claude-mcp

valid=true reasonCode=null`,
    `POST /api/v1/tokens/tok_8f14c2/redeem
Idempotency-Key: redeem_7429_tok_8f14c2

netTransactionValue=27.40`,
    `POST https://merchant.example/webhooks/tokento
event=token.redeemed attempts=1

200 delivered in 184ms`,
  ];
  return snippets[step];
}

function ProductPillars() {
  return (
    <section className="section-shell pillars-section" id="product">
      <div className="section-heading narrow">
        <p className="eyebrow">Product surfaces</p>
        <h2>Concrete infrastructure, not a generic loyalty wrapper.</h2>
      </div>
      <div className="pillar-grid">
        {pillars.map((pillar) => {
          const Icon = pillar.icon;
          return (
            <article className="pillar-card" key={pillar.title}>
              <div className="pillar-icon">
                <Icon size={22} />
              </div>
              <span className="state-chip">{pillar.state}</span>
              <h3>{pillar.title}</h3>
              <p>{pillar.copy}</p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function ArchitectureMap() {
  const nodes = [
    { icon: ShoppingBag, label: "Merchant API", meta: "mint orders", className: "node-merchant" },
    { icon: Server, label: "Tokento API", meta: "Express + Zod", className: "node-core" },
    { icon: Database, label: "Postgres ledger", meta: "tokens + redemptions", className: "node-ledger" },
    { icon: Gauge, label: "Redis", meta: "rate limit/cache/idempotency", className: "node-cache" },
    { icon: WalletCards, label: "Customer wallet", meta: "queryable state", className: "node-wallet" },
    { icon: Cloud, label: "MCP Worker", meta: "Cloudflare adapter", className: "node-mcp" },
    { icon: Activity, label: "Dashboard", meta: "merchant visibility", className: "node-dashboard" },
    { icon: Webhook, label: "Webhooks", meta: "delivery tracking", className: "node-webhooks" },
  ];

  return (
    <section className="architecture-section" id="architecture">
      <div className="section-shell">
        <div className="section-heading">
          <p className="eyebrow">Architecture and trust</p>
          <h2>Adapter at the edge. Ledger at the core. Merchant systems stay in control.</h2>
          <p>
            The stable contract is token query, validation, and redemption. Agent protocols sit
            outside the core as adapters, so the merchant API and ledger stay predictable.
          </p>
        </div>
        <div className="architecture-map">
          <div className="map-lines" aria-hidden>
            <span className="line line-a" />
            <span className="line line-b" />
            <span className="line line-c" />
            <span className="line line-d" />
            <span className="line line-e" />
          </div>
          {nodes.map((node) => {
            const Icon = node.icon;
            return (
              <div className={`arch-node ${node.className}`} key={node.label}>
                <Icon size={22} />
                <strong>{node.label}</strong>
                <span>{node.meta}</span>
              </div>
            );
          })}
        </div>
        <div className="trust-row">
          <span>
            <LockKeyhole size={16} />
            HMAC token verification
          </span>
          <span>
            <RefreshCcw size={16} />
            Idempotent mint/redeem
          </span>
          <span>
            <Radio size={16} />
            Observable webhook delivery
          </span>
          <span>
            <ShieldCheck size={16} />
            Stytch-ready auth flows
          </span>
        </div>
      </div>
    </section>
  );
}

function MerchantValue() {
  const values = [
    "Make loyalty value presentable to agents before checkout.",
    "Reduce breakage from rewards customers forget to apply.",
    "Validate eligibility before discounts are promised.",
    "Add an API-first loyalty surface without replacing the merchant stack.",
    "See every mint, validation, redemption, and webhook attempt.",
  ];

  return (
    <section className="section-shell value-section">
      <div className="value-copy">
        <p className="eyebrow">Merchant value</p>
        <h2>Agent commerce changes where loyalty has to be visible.</h2>
        <p>
          If agents are comparing carts, checking budgets, and completing purchases, rewards
          cannot stay trapped in emails, apps, and account pages. Tokento gives merchants a
          controlled way to expose that value as wallet state.
        </p>
      </div>
      <div className="value-list">
        {values.map((value) => (
          <div className="value-item" key={value}>
            <CheckCircle2 size={18} />
            <span>{value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function DeveloperConsole({
  activeTab,
  currentSnippet,
  setActiveTab,
}: {
  activeTab: string;
  currentSnippet: (typeof developerTabs)[number];
  setActiveTab: (tab: string) => void;
}) {
  return (
    <section className="developer-section" id="developers">
      <div className="section-shell developer-grid">
        <div className="developer-copy">
          <p className="eyebrow">Developer surface</p>
          <h2>Small API surface. Clear failure modes.</h2>
          <p>
            Mint signed value from merchant events. Query wallet state through MCP. Validate
            with reason codes. Redeem idempotently and reconcile through webhook delivery logs.
          </p>
          <a className="button button-outline" href="#architecture">
            OpenAPI docs preview
            <Braces size={17} />
          </a>
        </div>
        <div className="code-console">
          <div className="tab-row" role="tablist" aria-label="API examples">
            {developerTabs.map((tab) => (
              <button
                key={tab.id}
                className={activeTab === tab.id ? "is-selected" : ""}
                onClick={() => setActiveTab(tab.id)}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="console-panels">
            <pre aria-label={`${currentSnippet.label} request example`}>
              <code>{currentSnippet.code}</code>
            </pre>
            <pre className="response-panel" aria-label={`${currentSnippet.label} response example`}>
              <code>{currentSnippet.response}</code>
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}

function DashboardPreview({ activeStep }: { activeStep: number }) {
  return (
    <section className="section-shell dashboard-section">
      <div className="section-heading">
        <p className="eyebrow">Dashboard preview</p>
        <h2>Every reward action leaves an operational trail.</h2>
      </div>
      <div className="dashboard-preview">
        <aside className="dashboard-sidebar">
          <strong>Tokento Console</strong>
          <span className="sidebar-active">
            <Activity size={16} />
            Activity
          </span>
          <span>
            <WalletCards size={16} />
            Wallet query
          </span>
          <span>
            <Webhook size={16} />
            Webhooks
          </span>
          <span>
            <KeyRound size={16} />
            Auth
          </span>
        </aside>
        <div className="dashboard-main">
          <div className="metric-row">
            <DashboardMetric label="Active tokens" value="128" trend="+7 today" />
            <DashboardMetric label="Wallet queries" value="42" trend="MCP adapter" />
            <DashboardMetric label="Webhook delivery" value="99.1%" trend="1 retry open" />
          </div>
          <div className="dashboard-columns">
            <div className="ledger-table">
              <div className="table-head">
                <span>Time</span>
                <span>Event</span>
                <span>Status</span>
              </div>
              {eventRows.map((row, index) => (
                <div className={`table-row ${index === activeStep ? "is-hot" : ""}`} key={row[1]}>
                  <span>{row[0]}</span>
                  <strong>{row[1]}</strong>
                  <em>{row[2]}</em>
                </div>
              ))}
            </div>
            <div className="webhook-panel">
              <div className="panel-kicker">
                <Webhook size={16} />
                Delivery attempts
              </div>
              <div className="delivery-line delivered">
                <span>token.redeemed</span>
                <strong>200</strong>
                <small>attempt 1</small>
              </div>
              <div className="delivery-line retrying">
                <span>token.minted</span>
                <strong>retrying</strong>
                <small>attempt 2 in 30s</small>
              </div>
              <div className="delivery-line pending">
                <span>wallet.created</span>
                <strong>queued</strong>
                <small>pending worker</small>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function DashboardMetric({ label, value, trend }: { label: string; value: string; trend: string }) {
  return (
    <div className="dashboard-metric">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{trend}</small>
    </div>
  );
}

function CheckoutWidgetStory() {
  return (
    <section className="checkout-section">
      <div className="section-shell checkout-grid">
        <div className="checkout-copy">
          <p className="eyebrow">Checkout widget</p>
          <h2>The handoff from merchant checkout to agent-readable wallet state.</h2>
          <p>
            The widget belongs at order confirmation: create signed OAuth state, request customer
            consent, return the wallet token to the opener, then let agents query or redeem later.
          </p>
          <div className="handoff-list">
            <span>Purchase complete</span>
            <ChevronRight size={16} />
            <span>OAuth handoff</span>
            <ChevronRight size={16} />
            <span>Wallet token returned</span>
          </div>
        </div>
        <div className="checkout-visual">
          <div className="checkout-card">
            <div className="panel-kicker">
              <ShoppingBag size={16} />
              Order confirmation
            </div>
            <h3>Coffee Co.</h3>
            <div className="receipt-lines">
              <span>Order total</span>
              <strong>$32.40</strong>
              <span>Reward earned</span>
              <strong>$5.00</strong>
            </div>
            <div className="widget-card">
              <span>Rewards available</span>
              <p>Connect your AI shopping assistant to apply Tokento rewards automatically.</p>
              <button type="button">Connect AI Assistant</button>
            </div>
          </div>
          <div className="oauth-card">
            <div className="panel-kicker">
              <KeyRound size={16} />
              Stytch-ready OAuth
            </div>
            <code>tokento_oauth_result</code>
            <span>walletToken returned to opener</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function StatusRoadmap() {
  return (
    <section className="section-shell status-roadmap" id="design-partners">
      <div className="status-copy">
        <p className="eyebrow">Current status</p>
        <h2>Built locally. Hardening complete. Looking for design partners.</h2>
        <p>
          Tokento is in validation and sandbox design-partner mode. The goal is focused:
          test whether agent-accessible rewards improve merchant checkout outcomes before
          claiming broad production deployment.
        </p>
      </div>
      <div className="roadmap-lane">
        <RoadmapItem icon={Code2} title="Local system" text="Express API, dashboard, MCP adapter, widget, Postgres, Redis, Sentry hooks." />
        <RoadmapItem icon={ScanLine} title="Sandbox trials" text="Merchant-specific earn rules, wallet queries, validation reason codes, webhook traces." />
        <RoadmapItem icon={GitBranch} title="Design partners" text="Specialty retail, coffee, DTC, and marketplace teams testing agent-readable loyalty." />
      </div>
    </section>
  );
}

function RoadmapItem({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Code2;
  title: string;
  text: string;
}) {
  return (
    <article className="roadmap-item">
      <Icon size={20} />
      <h3>{title}</h3>
      <p>{text}</p>
    </article>
  );
}

function FinalCTA() {
  return (
    <section className="final-cta">
      <div className="section-shell final-cta-inner">
        <p className="eyebrow">Agent commerce needs readable merchant value</p>
        <h2>Make rewards legible before the agent reaches checkout.</h2>
        <div className="hero-actions">
          <a className="button button-primary" href="mailto:partners@tokento.dev?subject=Tokento%20design%20partner">
            Become a design partner
            <ArrowRight size={18} />
          </a>
          <a className="button button-secondary" href="#developers">
            Inspect the API
            <TerminalSquare size={17} />
          </a>
        </div>
      </div>
    </section>
  );
}
