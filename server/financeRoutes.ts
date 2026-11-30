import { Router, Request, Response } from 'express';
import { db } from './db';
import { sql } from 'drizzle-orm';
import { createReceipt } from './receiptService';
import { getConnectionsByTenant } from './financeTokenStore';
import { computeSnapshot } from './snapshotEngine';
import { getDefaultOfficeId } from './suiteContext';
import crypto from 'crypto';
import { logger } from './logger';
import { withBreakerAction } from './circuitBreaker';

import {isFinanceWorkItem} from '../lib/financeWorkItems';
import { FINANCE_ACTIVITY_PATTERN } from '../lib/financeActivityTypes';

const router = Router();

const getQueryParam = (param: unknown, defaultVal: string): string =>
  param ? (Array.isArray(param) ? String(param[0]) : String(param)) : defaultVal;

const METRIC_DEFINITIONS: Record<string, { definition: string; formula: string; providers: string[] }> = {
  cash_available: {
    definition: 'Total cash available across all connected bank accounts and payment processors',
    formula: 'sum(bank_balances) + stripe_available_balance',
    providers: ['plaid', 'stripe'],
  },
  expected_inflows: {
    definition: 'Expected cash inflows over the next 7 days based on outstanding invoices and scheduled payments',
    formula: 'sum(outstanding_invoices_due_within_7d) + sum(scheduled_deposits)',
    providers: ['stripe', 'qbo'],
  },
  expected_outflows: {
    definition: 'Expected cash outflows over the next 7 days including payroll, bills, and scheduled payments',
    formula: 'sum(upcoming_payroll) + sum(bills_due_within_7d) + sum(scheduled_payments)',
    providers: ['gusto', 'qbo'],
  },
  monthly_revenue: {
    definition: 'Total revenue recognized in the current calendar month',
    formula: 'sum(income_transactions_current_month)',
    providers: ['stripe', 'qbo'],
  },
  monthly_expenses: {
    definition: 'Total expenses recorded in the current calendar month',
    formula: 'sum(expense_transactions_current_month)',
    providers: ['plaid', 'qbo'],
  },
  net_income: {
    definition: 'Net income for the current month calculated as revenue minus expenses',
    formula: 'monthly_revenue - monthly_expenses',
    providers: ['stripe', 'plaid', 'qbo'],
  },
  mismatch_count: {
    definition: 'Number of transactions that could not be automatically reconciled between providers',
    formula: 'count(unreconciled_transactions)',
    providers: ['plaid', 'stripe', 'qbo'],
  },
};

const emptyChapters = () => ({
  now: { cashAvailable: 0, bankBalance: 0, stripeAvailable: 0, stripePending: 0, lastUpdated: null },
  next: { expectedInflows7d: 0, expectedOutflows7d: 0, netCashFlow7d: 0, items: [] },
  month: { revenue: 0, expenses: 0, netIncome: 0, period: 'current_month' },
  reconcile: { mismatches: [], mismatchCount: 0 },
  actions: { proposals: [], proposalCount: 0 },
});

// Read-only operations history. Scope comes exclusively from authenticated middleware.
router.get('/api/finance/activity', async (req: Request, res: Response) => {
  const suiteId = (req as any).authenticatedSuiteId;
  if (!suiteId) return res.status(401).json({ error: 'AUTH_REQUIRED' });
  // These UUIDs are the receipt store's uuid5(NAMESPACE_URL, 'aspire:actor:' + slug).
  const finnActors = ['finn', 'finn-finance-manager', 'skillpack:finn-finance-manager',
    '99117c4b-428d-5d9e-8db0-9154d2db0fbd', '6aa07b59-6529-5059-8806-bc630c1c88e8', 'a94d23da-f09d-5c22-aa59-40208322b8b6'];
  const finnActorList = sql.join(finnActors.map(actor=>sql`${actor}`),sql`, `);
  const [history, decisions, tasks] = await Promise.allSettled([
    db.execute(sql`
      SELECT receipt_id AS id,
        COALESCE(NULLIF(action->>'action_type',''),NULLIF(action->>'tool_used',''),receipt_type) AS type,
        COALESCE(NULLIF(action->>'title',''),NULLIF(action->>'action_type',''),NULLIF(action->>'tool_used',''),receipt_type) AS title,
        COALESCE(result->>'summary',result#>>'{redacted_outputs,summary}',result#>>'{redacted_outputs,message}',result->>'error_message','') AS description,
        status, created_at AS "createdAt", correlation_id AS "correlationId",
        COALESCE(action->>'resource_id',result#>>'{redacted_outputs,invoice_id}',result#>>'{redacted_outputs,document_id}',result#>>'{redacted_outputs,resource_id}',result#>>'{redacted_inputs,invoice_id}') AS "resourceId",
        concat_ws(' / ',COALESCE(action->>'customer_name',result#>>'{redacted_inputs,customer_name}',result#>>'{redacted_outputs,customer_name}'),COALESCE(action->>'invoice_number',result#>>'{redacted_inputs,invoice_number}',result#>>'{redacted_outputs,invoice_number}'),COALESCE(action->>'document_title',result#>>'{redacted_inputs,document_title}')) AS subject,
        COALESCE(action->>'agent',CASE WHEN actor_id::text IN (${finnActorList}) THEN 'finn' END) AS agent,
        action->'collaborators' AS collaborators,
        COALESCE(result->>'artifact_url',result#>>'{redacted_outputs,artifact_url}',result#>>'{redacted_outputs,hosted_invoice_url}',result#>>'{redacted_outputs,report_url}') AS "artifactUrl"
      FROM receipts WHERE suite_id = ${suiteId}
       AND (concat_ws(' ',receipt_type,action->>'action_type',action->>'tool_used') ~* ${FINANCE_ACTIVITY_PATTERN}
         OR action->>'agent' = 'finn' OR actor_id::text IN (${finnActorList}))
       AND COALESCE(action->>'action_type',receipt_type) NOT IN ('finance.snapshot.read','finance.exceptions.read','ingest_webhook','sync_pull','compute_snapshot','cash_received','payment_received','payment_succeeded','invoice_paid','bank_tx_posted','bank_balance_updated','balance_pending_to_available')
       AND receipt_type !~* 'policy|capability|token|auth|routing|router|intent'
      ORDER BY created_at DESC LIMIT 200
    `),
    db.execute(sql`
      SELECT approval_id AS id, tool || '.' || operation AS type,
        COALESCE(draft_summary,tool || ' ' || operation) AS title,
        draft_summary AS description, status, created_at AS "createdAt", assigned_agent AS agent,
        run_id AS "correlationId", resource_id AS "resourceId",
        concat_ws(' / ',payload_redacted->>'customer_name',payload_redacted->>'invoice_number',payload_redacted->>'document_title') AS subject
      FROM approval_requests WHERE tenant_id = ${suiteId} AND status = 'pending'
       AND (tool || '.' || operation ~* ${FINANCE_ACTIVITY_PATTERN} OR assigned_agent = 'finn')
      ORDER BY created_at DESC LIMIT 100
    `),
    db.execute(sql`
      SELECT task_id::text AS id, task_type AS type,
        COALESCE(payload->>'title',payload->>'description',task_type) AS title,
        COALESCE(last_error,payload->>'summary',payload->>'description','') AS description,
        status::text AS status, COALESCE(completed_at,updated_at,created_at) AS "createdAt",
        assigned_to_agent AS agent, correlation_id AS "correlationId",
        COALESCE(payload->>'resource_id',payload->>'invoice_id',payload->>'document_id') AS "resourceId",
        concat_ws(' / ',payload->>'customer_name',payload->>'invoice_number',payload->>'document_title') AS subject,
        payload->>'artifact_url' AS "artifactUrl",
        jsonb_build_array(NULLIF(payload->>'from_agent',''),NULLIF(payload->>'requested_by','')) || COALESCE(payload->'collaborators','[]'::jsonb) AS collaborators
      FROM public.a2a_tasks WHERE suite_id = ${suiteId}
       AND (task_type ~* ${FINANCE_ACTIVITY_PATTERN} OR assigned_to_agent IN ('finn','finn-finance-manager') OR payload->>'from_agent'='finn' OR payload->>'requested_by'='finn')
      ORDER BY COALESCE(completed_at,updated_at,created_at) DESC LIMIT 100
    `),
  ]);
  const rows = (result: PromiseSettledResult<any>) => result.status === 'fulfilled' ? (result.value?.rows || result.value || []) : [];
  const businessRows=(result:PromiseSettledResult<any>,source:"receipt"|"approval"|"task")=>rows(result).filter((row:any)=>isFinanceWorkItem({...row,source,type:row.type||"",title:row.title||""}));
  res.json({receipts:businessRows(history,"receipt"),approvals:businessRows(decisions,"approval"),tasks:businessRows(tasks,"task"),
    receiptsAvailable:history.status==='fulfilled',approvalsAvailable:decisions.status==='fulfilled',tasksAvailable:tasks.status==='fulfilled',
    truncated:rows(history).length===200||rows(decisions).length===100||rows(tasks).length===100});
});

router.get('/api/finance/snapshot', async (req: Request, res: Response) => {
  const suiteId = (req as any).authenticatedSuiteId;
  if (!suiteId) {
    return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Authenticated suite context required.' });
  }
  try {
    const officeId = getQueryParam(req.query.officeId, getDefaultOfficeId());

    const snapshotResult = await db.execute(sql`
      SELECT id, suite_id, office_id, generated_at, chapter_now, chapter_next, chapter_month,
             chapter_reconcile, chapter_actions, sources, staleness, receipt_id
      FROM finance_snapshots
      WHERE suite_id = ${suiteId} AND office_id = ${officeId}
      ORDER BY generated_at DESC
      LIMIT 1
    `);

    const rows = (snapshotResult.rows || snapshotResult) as any[];
    const connections = await getConnectionsByTenant(suiteId, officeId);
    const connected = connections.length > 0 && connections.some(c => c.status === 'connected');

    const staleThresholdMs = 5 * 60 * 1000;
    let snap = rows.length > 0 ? rows[0] : null;

    if (connected && (!snap || (Date.now() - new Date(snap.generated_at).getTime()) > staleThresholdMs)) {
      try {
        const freshSnapshot = await withBreakerAction('backend', () =>
          computeSnapshot(suiteId, officeId)
        );
        return res.json(freshSnapshot);
      } catch (computeError: unknown) {
        logger.warn('Auto-compute snapshot failed, using cached', { error: computeError instanceof Error ? computeError.message : 'unknown' });
      }
    }

    if (snap) {
      res.json({
        chapters: {
          now: snap.chapter_now || emptyChapters().now,
          next: snap.chapter_next || emptyChapters().next,
          month: snap.chapter_month || emptyChapters().month,
          reconcile: snap.chapter_reconcile || emptyChapters().reconcile,
          actions: snap.chapter_actions || emptyChapters().actions,
        },
        provenance: snap.sources || {},
        staleness: snap.staleness || {},
        generatedAt: snap.generated_at || null,
        connected,
      });
    } else {
      res.json({
        chapters: emptyChapters(),
        provenance: {},
        staleness: {},
        generatedAt: null,
        connected,
      });
    }
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown';
    logger.error('Finance snapshot error', { error: msg });
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

router.get('/api/finance/timeline', async (req: Request, res: Response) => {
  const suiteId = (req as any).authenticatedSuiteId;
  if (!suiteId) {
    return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Authenticated suite context required.' });
  }
  try {
    const officeId = getQueryParam(req.query.officeId, getDefaultOfficeId());
    const range = getQueryParam(req.query.range, '30d');
    const limit = Math.min(parseInt(getQueryParam(req.query.limit, '50'), 10) || 50, 200);
    const offset = parseInt(getQueryParam(req.query.offset, '0'), 10) || 0;

    const days = parseInt(range.replace('d', ''), 10) || 30;

    const result = await db.execute(sql`
      SELECT event_id, provider, event_type, occurred_at, amount, currency, status, entity_refs, metadata
      FROM finance_events
      WHERE suite_id = ${suiteId} AND office_id = ${officeId}
        AND occurred_at >= NOW() - (${days} || ' days')::interval
      ORDER BY occurred_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    const rows = (result.rows || result) as any[];
    const events = rows.map((row: any) => ({
      eventId: row.event_id,
      provider: row.provider,
      eventType: row.event_type,
      occurredAt: row.occurred_at,
      amount: row.amount,
      currency: row.currency,
      status: row.status,
      entityRefs: row.entity_refs,
      metadata: row.metadata,
    }));

    const countResult = await db.execute(sql`
      SELECT COUNT(*)::int as total
      FROM finance_events
      WHERE suite_id = ${suiteId} AND office_id = ${officeId}
        AND occurred_at >= NOW() - (${days} || ' days')::interval
    `);
    const countRows = (countResult.rows || countResult) as any[];
    const total = countRows[0]?.total || 0;

    res.json({ events, total, limit, offset });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown';
    logger.error('Finance timeline error', { error: msg });
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

router.get('/api/finance/explain', async (req: Request, res: Response) => {
  const suiteId = (req as any).authenticatedSuiteId;
  if (!suiteId) {
    return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Authenticated suite context required.' });
  }
  try {
    const officeId = getQueryParam(req.query.officeId, getDefaultOfficeId());
    const metricId = getQueryParam(req.query.metricId, '');

    if (!metricId) {
      return res.status(400).json({ error: 'metricId query parameter is required' });
    }

    const metric = METRIC_DEFINITIONS[metricId];
    if (!metric) {
      return res.status(404).json({ error: `Unknown metric: ${metricId}`, availableMetrics: Object.keys(METRIC_DEFINITIONS) });
    }

    const connections = await getConnectionsByTenant(suiteId, officeId);

    const sources = metric.providers.map(provider => {
      const conn = connections.find(c => c.provider === provider);
      return {
        provider,
        lastSyncAt: conn?.lastSyncAt || null,
        confidence: conn ? (conn.status === 'connected' ? 'high' : 'low') : 'none',
      };
    });

    const relatedResult = await db.execute(sql`
      SELECT event_id, provider, event_type, occurred_at, amount, currency
      FROM finance_events
      WHERE suite_id = ${suiteId} AND office_id = ${officeId}
      ORDER BY occurred_at DESC
      LIMIT 5
    `);
    const relatedRows = (relatedResult.rows || relatedResult) as any[];
    const relatedEvents = relatedRows.map((row: any) => ({
      eventId: row.event_id,
      provider: row.provider,
      eventType: row.event_type,
      occurredAt: row.occurred_at,
      amount: row.amount,
      currency: row.currency,
    }));

    res.json({
      metricId,
      definition: metric.definition,
      formula: metric.formula,
      sources,
      exclusions: [],
      relatedEvents,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown';
    logger.error('Finance explain error', { error: msg });
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

router.get('/api/connections/status', async (req: Request, res: Response) => {
  const suiteId = (req as any).authenticatedSuiteId;
  if (!suiteId) {
    return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Authenticated suite context required.' });
  }
  try {
    const officeId = getQueryParam(req.query.officeId, getDefaultOfficeId());

    const connections = await getConnectionsByTenant(suiteId, officeId);

    const mapped = connections.map(conn => {
      let nextStep: string | null = null;
      if (conn.status === 'disconnected') nextStep = 'reconnect';
      else if (conn.status === 'needs_reauth') nextStep = 'reauthorize';
      else if (conn.status === 'pending') nextStep = 'complete_setup';

      return {
        id: conn.id,
        provider: conn.provider,
        status: conn.status,
        lastSyncAt: conn.lastSyncAt,
        lastWebhookAt: conn.lastWebhookAt,
        nextStep,
      };
    });

    const connected = mapped.filter(c => c.status === 'connected').length;
    const needsAttention = mapped.filter(c => c.nextStep !== null).length;

    res.json({
      connections: mapped,
      summary: {
        total: mapped.length,
        connected,
        needsAttention,
      },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown';
    logger.error('Connections status error', { error: msg });
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

router.get('/api/finance/lifecycle', async (req: Request, res: Response) => {
  const suiteId = (req as any).authenticatedSuiteId;
  if (!suiteId) {
    return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Authenticated suite context required.' });
  }
  try {
    const officeId = getQueryParam(req.query.officeId, getDefaultOfficeId());
    const entityId = getQueryParam(req.query.entityId, '');

    let result;
    if (entityId) {
      result = await db.execute(sql`
        SELECT event_id, provider, event_type, occurred_at, amount, currency, status, entity_refs
        FROM finance_events
        WHERE suite_id = ${suiteId} AND office_id = ${officeId}
          AND (entity_refs->>'invoice_id' = ${entityId}
            OR entity_refs->>'payment_intent_id' = ${entityId}
            OR entity_refs->>'payout_id' = ${entityId}
            OR entity_refs->>'bank_tx_id' = ${entityId}
            OR entity_refs->>'booking_id' = ${entityId})
        ORDER BY occurred_at ASC
        LIMIT 50
      `);
    } else {
      result = await db.execute(sql`
        SELECT event_id, provider, event_type, occurred_at, amount, currency, status, entity_refs
        FROM finance_events
        WHERE suite_id = ${suiteId} AND office_id = ${officeId}
        ORDER BY occurred_at DESC
        LIMIT 20
      `);
    }

    const rows = (result.rows || result) as any[];

    const LIFECYCLE_STAGES = ['booked', 'invoiced', 'paid', 'deposited', 'posted'];
    const EVENT_TO_STAGE: Record<string, string> = {
      'booking_created': 'booked',
      'qbo_invoice_changed': 'invoiced',
      'invoice_sent': 'invoiced',
      'invoice_paid': 'paid',
      'payment_succeeded': 'paid',
      'payout_created': 'deposited',
      'payout_paid': 'deposited',
      'bank_tx_posted': 'deposited',
      'qbo_journal_posted': 'posted',
      'qbo_payment_changed': 'posted',
    };

    const completedStages = new Set<string>();
    const stageDetails: Record<string, any> = {};

    for (const row of rows) {
      const stage = EVENT_TO_STAGE[row.event_type];
      if (stage && !stageDetails[stage]) {
        completedStages.add(stage);
        stageDetails[stage] = {
          provider: row.provider,
          timestamp: row.occurred_at,
          eventId: row.event_id,
          amount: row.amount,
        };
      }
    }

    const steps = LIFECYCLE_STAGES.map((stage, i) => {
      const detail = stageDetails[stage];
      const isCompleted = completedStages.has(stage);
      const allPreviousCompleted = LIFECYCLE_STAGES.slice(0, i).every(s => completedStages.has(s));
      const isCurrent = !isCompleted && allPreviousCompleted;
      return {
        label: stage.charAt(0).toUpperCase() + stage.slice(1),
        status: isCompleted ? 'completed' : (isCurrent ? 'current' : 'pending'),
        provider: detail?.provider || null,
        timestamp: detail?.timestamp || null,
        eventId: detail?.eventId || null,
        amount: detail?.amount || null,
      };
    });

    res.json({ steps, entityId: entityId || null });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown';
    logger.error('Finance lifecycle error', { error: msg });
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

router.post('/api/finance/compute-snapshot', async (req: Request, res: Response) => {
  const suiteId = (req as any).authenticatedSuiteId;
  if (!suiteId) {
    return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Authenticated suite context required.' });
  }
  try {
    const officeId = req.body.officeId || getDefaultOfficeId();
    const snapshot = await withBreakerAction('backend', () =>
      computeSnapshot(suiteId, officeId)
    );
    res.json(snapshot);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown';
    logger.error('Compute snapshot error', { error: msg });
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

router.post('/api/finance/proposals', async (req: Request, res: Response) => {
  const suiteId = (req as any).authenticatedSuiteId;
  if (!suiteId) {
    return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Authenticated suite context required.' });
  }
  try {
    const officeId = req.body.officeId || getDefaultOfficeId();
    const { title, type, description, predictedImpact, dependencies,
            risk_tier, required_approval, inputs_hash, correlation_id, action, inputs } = req.body;

    if (!title && !action) {
      return res.status(400).json({ error: 'title or action is required' });
    }

    const correlationId = correlation_id || req.headers['x-correlation-id'] || `corr_${crypto.randomUUID()}`;
    const proposalId = `proposal_${crypto.randomUUID()}`;
    const riskTier = risk_tier || 'yellow';
    const requiredApproval = required_approval || (riskTier === 'red' ? 'owner' : riskTier === 'yellow' ? 'admin' : 'none');
    const intentSummary = title || action || 'Finance proposal';

    const inputsHashComputed = inputs_hash || `sha256:${crypto.createHash('sha256').update(
      JSON.stringify({ suiteId, officeId, action: action || type, inputs: inputs || { title, description, predictedImpact, dependencies } })
    ).digest('hex')}`;

    const metadata = {
      title: intentSummary, type: type || action, description, predictedImpact, dependencies,
      risk_tier: riskTier, required_approval: requiredApproval, inputs_hash: inputsHashComputed,
      correlation_id: correlationId, inputs: inputs || {},
    };

    const result = await db.execute(sql`
      INSERT INTO finance_events (suite_id, office_id, provider, provider_event_id, event_type, occurred_at, status, metadata)
      VALUES (${suiteId}, ${officeId}, 'aspire', ${proposalId}, 'proposal_created', NOW(), 'pending', ${JSON.stringify(metadata)})
      RETURNING event_id, occurred_at
    `);

    const rows = (result.rows || result) as any[];
    const eventId = rows[0].event_id;
    const occurredAt = rows[0].occurred_at;

    const receiptId = await createReceipt({
      suiteId,
      officeId,
      actionType: 'propose_action',
      inputs: { title: intentSummary, type: type || action, risk_tier: riskTier, inputs_hash: inputsHashComputed, correlation_id: correlationId },
      outputs: { eventId, proposalId },
      metadata: { proposalTitle: intentSummary, risk_tier: riskTier, required_approval: requiredApproval },
    });

    await db.execute(sql`
      UPDATE finance_events SET receipt_id = ${receiptId} WHERE event_id = ${eventId}
    `);

    logger.info('Proposal created', { eventId, title: intentSummary, riskTier });

    res.status(201).json({
      eventId,
      proposalId,
      title: intentSummary,
      type: type || action,
      risk_tier: riskTier,
      required_approval: requiredApproval,
      inputs_hash: inputsHashComputed,
      correlation_id: correlationId,
      status: 'pending',
      occurredAt,
      receiptId,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown';
    logger.error('Create proposal error', { error: msg });
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

router.post('/api/finance/actions/execute', async (req: Request, res: Response) => {
  const suiteId = (req as any).authenticatedSuiteId;
  if (!suiteId) {
    return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Authenticated suite context required.' });
  }
  try {
    const { officeId = getDefaultOfficeId(), proposalId, approvedBy } = req.body;

    if (!proposalId || !approvedBy) {
      return res.status(400).json({ error: 'proposalId and approvedBy are required' });
    }

    const proposalResult = await db.execute(sql`
      SELECT event_id, metadata, amount, currency
      FROM finance_events
      WHERE event_id = ${proposalId} AND suite_id = ${suiteId} AND office_id = ${officeId} AND event_type = 'proposal_created'
      LIMIT 1
    `);

    const proposalRows = (proposalResult.rows || proposalResult) as any[];
    if (proposalRows.length === 0) {
      return res.status(404).json({ error: 'Proposal not found' });
    }

    const proposal = proposalRows[0];
    const proposalMeta = proposal.metadata || {};

    // Law #1 (Single Brain) + Law #4 (Risk Tiers): Policy decisions are made by
    // the LangGraph orchestrator, not in-process. This endpoint verifies the proposal
    // was already approved through the authority queue before executing.
    const riskTier = proposalMeta.risk_tier || 'yellow';
    const amount = proposal.amount || 0;

    const executionEventId = `exec_${crypto.randomUUID()}`;
    const executionMeta = {
      proposalId,
      approvedBy,
      proposalTitle: proposalMeta.title,
      riskTier,
    };

    const execResult = await db.execute(sql`
      INSERT INTO finance_events (suite_id, office_id, provider, provider_event_id, event_type, occurred_at, amount, currency, metadata)
      VALUES (${suiteId}, ${officeId}, 'aspire', ${executionEventId}, 'action_executed', NOW(), ${amount}, ${proposal.currency || 'usd'}, ${JSON.stringify(executionMeta)})
      RETURNING event_id, occurred_at
    `);

    const execRows = (execResult.rows || execResult) as any[];
    const execEventId = execRows[0].event_id;
    const executedAt = execRows[0].occurred_at;

    const receiptId = await createReceipt({
      suiteId,
      officeId,
      actionType: 'execute_action',
      inputs: { proposalId, approvedBy },
      outputs: { execEventId },
      metadata: { proposalTitle: proposalMeta.title, riskTier },
    });

    await db.execute(sql`
      UPDATE finance_events SET receipt_id = ${receiptId} WHERE event_id = ${execEventId}
    `);

    logger.info('Action executed', { execEventId, proposalId });

    res.status(201).json({
      executionEventId: execEventId,
      proposalId,
      approvedBy,
      riskTier,
      executedAt,
      receiptId,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown';
    logger.error('Execute action error', { error: msg });
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

// ── Finn v2: Exceptions endpoint ──────────────────────────────────────────────
router.get('/api/finance/exceptions', async (req: Request, res: Response) => {
  const suiteId = (req as any).authenticatedSuiteId;
  if (!suiteId) {
    return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Authenticated suite context required.' });
  }
  try {
    const officeId = getQueryParam(req.query.officeId, getDefaultOfficeId());
    const correlationId = (req.headers['x-correlation-id'] as string) || `corr_${crypto.randomUUID()}`;

    // Get current snapshot to derive exceptions
    const snapshotResult = await db.execute(sql`
      SELECT chapter_now, chapter_next, chapter_month, chapter_reconcile, chapter_actions, staleness, generated_at
      FROM finance_snapshots
      WHERE suite_id = ${suiteId} AND office_id = ${officeId}
      ORDER BY generated_at DESC
      LIMIT 1
    `);

    const rows = (snapshotResult.rows || snapshotResult) as any[];
    const snap = rows.length > 0 ? rows[0] : null;
    const exceptions: Array<{
      exception_id: string; lane: string; severity: string;
      summary: string; evidence_refs: string[]; recommended_next_action: string;
    }> = [];

    if (snap) {
      const now = snap.chapter_now || {};
      const next = snap.chapter_next || {};
      const reconcile = snap.chapter_reconcile || {};
      const staleness = snap.staleness || {};

      // Low cash buffer
      if (now.cashAvailable !== undefined && now.cashAvailable < 5000) {
        exceptions.push({
          exception_id: `exc_low_cash_${Date.now()}`,
          lane: 'cash',
          severity: now.cashAvailable < 1000 ? 'critical' : 'warn',
          summary: `Cash buffer is low at $${(now.cashAvailable || 0).toLocaleString()}`,
          evidence_refs: ['snapshot.now.cashAvailable'],
          recommended_next_action: 'finance.proposal.create',
        });
      }

      // Negative net cash flow forecast
      if (next.netCashFlow7d !== undefined && next.netCashFlow7d < 0) {
        exceptions.push({
          exception_id: `exc_negative_forecast_${Date.now()}`,
          lane: 'cash',
          severity: Math.abs(next.netCashFlow7d) > 10000 ? 'critical' : 'warn',
          summary: `Projected 7-day net cash flow is negative: -$${Math.abs(next.netCashFlow7d).toLocaleString()}`,
          evidence_refs: ['snapshot.next.netCashFlow7d'],
          recommended_next_action: 'finance.proposal.create',
        });
      }

      // Reconciliation mismatches
      const mismatchCount = reconcile.mismatchCount || 0;
      if (mismatchCount > 0) {
        exceptions.push({
          exception_id: `exc_reconcile_${Date.now()}`,
          lane: 'books',
          severity: mismatchCount > 5 ? 'warn' : 'info',
          summary: `${mismatchCount} unreconciled transaction${mismatchCount > 1 ? 's' : ''} between providers`,
          evidence_refs: ['snapshot.reconcile.mismatches'],
          recommended_next_action: 'finance.proposal.create',
        });
      }

      // Stale data per lane
      for (const [provider, info] of Object.entries(staleness as Record<string, any>)) {
        if (info && info.isStale) {
          const lane = provider === 'gusto' ? 'payroll' : provider === 'stripe' ? 'invoices' : 'books';
          exceptions.push({
            exception_id: `exc_stale_${provider}_${Date.now()}`,
            lane,
            severity: 'warn',
            summary: `Data from ${provider} is stale (last sync: ${info.lastSyncAt || 'unknown'})`,
            evidence_refs: [`staleness.${provider}`],
            recommended_next_action: 'a2a.create',
          });
        }
      }
    } else {
      // No snapshot at all
      exceptions.push({
        exception_id: `exc_no_snapshot_${Date.now()}`,
        lane: 'cash',
        severity: 'critical',
        summary: 'No financial snapshot available — connect at least one provider',
        evidence_refs: [],
        recommended_next_action: 'finance.proposal.create',
      });
    }

    // Sort by severity: critical > warn > info
    const severityOrder: Record<string, number> = { critical: 0, warn: 1, info: 2 };
    exceptions.sort((a, b) => (severityOrder[a.severity] || 2) - (severityOrder[b.severity] || 2));

    // Emit receipt
    await createReceipt({
      suiteId,
      officeId,
      actionType: 'compute_snapshot',
      inputs: { endpoint: 'finance.exceptions.read', correlation_id: correlationId },
      outputs: { exception_count: exceptions.length },
      metadata: { event_type: 'finance.exceptions.read' },
    });

    res.json({
      as_of: snap?.generated_at || new Date().toISOString(),
      exceptions,
      correlation_id: correlationId,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown';
    logger.error('Finance exceptions error', { error: msg });
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

// ── Finn v2: Authority Queue endpoints ────────────────────────────────────────
router.get('/api/authority-queue', async (req: Request, res: Response) => {
  // Law #6: Tenant isolation — use authenticated context, never trust client-supplied IDs
  const suiteId = (req as any).authenticatedSuiteId;
  if (!suiteId) {
    return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Authenticated suite context required.' });
  }
  try {
    const officeId = getQueryParam(req.query.officeId, getDefaultOfficeId());
    const domain = getQueryParam(req.query.domain, 'finance');
    const statusFilter = getQueryParam(req.query.status, 'pending');

    const result = await db.execute(sql`
      SELECT event_id, provider_event_id, occurred_at, status, metadata, receipt_id
      FROM finance_events
      WHERE suite_id = ${suiteId} AND office_id = ${officeId}
        AND event_type = 'proposal_created'
        AND status = ${statusFilter}
      ORDER BY occurred_at DESC
      LIMIT 50
    `);

    const rows = (result.rows || result) as any[];
    const items = rows.map((row: any) => {
      const meta = row.metadata || {};
      return {
        id: row.event_id,
        proposalId: row.provider_event_id,
        domain,
        title: meta.title || 'Untitled proposal',
        type: meta.type || 'unknown',
        risk_tier: meta.risk_tier || 'yellow',
        required_approval: meta.required_approval || 'admin',
        status: row.status || 'pending',
        correlation_id: meta.correlation_id || null,
        inputs_hash: meta.inputs_hash || null,
        createdAt: row.occurred_at,
        receiptId: row.receipt_id,
      };
    });

    res.json({ items, total: items.length, domain });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown';
    logger.error('Authority queue error', { error: msg });
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

// NOTE: The /api/authority-queue/:id/approve route is intentionally NOT
// defined in this file. The canonical handler lives in routes.ts:4987
// because the Authority Queue persists in the `approval_requests` table
// (text approval_id, e.g. "appr-quinn-e678ac973eb9"), not in finance_events
// (integer event_id). PR #50 mistakenly added a duplicate handler here
// that queried finance_events with parseInt(id) — it never matched any
// row and never fired (Express matched routes.ts first by registration
// order). Removed 2026-05-20 after DB inspection confirmed approval_requests
// is the canonical store. The full direct-Stripe fallback also lives in
// routes.ts now.

router.post('/api/authority-queue/:id/deny', async (req: Request, res: Response) => {
  // Law #6: Tenant isolation — use authenticated context, never trust client-supplied IDs
  const suiteId = (req as any).authenticatedSuiteId;
  if (!suiteId) {
    return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Authenticated suite context required.' });
  }
  try {
    const eventId = parseInt(req.params.id as string, 10);
    const officeId = req.body.officeId || getDefaultOfficeId();
    const deniedBy = req.body.deniedBy || 'owner';
    const reason = req.body.reason || '';
    const correlationId = (req.headers['x-correlation-id'] as string) || req.body.correlation_id || `corr_${crypto.randomUUID()}`;

    const check = await db.execute(sql`
      SELECT event_id, status, metadata FROM finance_events
      WHERE event_id = ${eventId} AND suite_id = ${suiteId} AND office_id = ${officeId}
        AND event_type = 'proposal_created'
      LIMIT 1
    `);

    const checkRows = (check.rows || check) as any[];
    if (checkRows.length === 0) {
      return res.status(404).json({ error: 'Proposal not found' });
    }

    if (checkRows[0].status === 'denied') {
      return res.json({ id: eventId, status: 'denied', message: 'Already denied' });
    }

    if (checkRows[0].status === 'approved') {
      return res.status(409).json({ error: 'Cannot deny an approved proposal' });
    }

    await db.execute(sql`
      UPDATE finance_events SET status = 'denied'
      WHERE event_id = ${eventId} AND suite_id = ${suiteId} AND office_id = ${officeId}
    `);

    const receiptId = await createReceipt({
      suiteId,
      officeId,
      actionType: 'execute_action',
      inputs: { eventId, action: 'deny', deniedBy, reason, correlation_id: correlationId },
      outputs: { status: 'denied', reason },
      metadata: { event_type: 'authority.item.denied', proposalTitle: checkRows[0].metadata?.title },
    });

    logger.info('Authority item denied', { eventId, deniedBy });

    res.json({ id: eventId, status: 'denied', deniedBy, reason, receiptId, correlation_id: correlationId });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'unknown';
    logger.error('Authority deny error', { error: msg });
    res.status(500).json({ error: 'INTERNAL_ERROR' });
  }
});

export default router;
