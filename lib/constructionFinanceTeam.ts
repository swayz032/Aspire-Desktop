/**
 * Construction-first Finance Hub team contract.
 *
 * This file describes which Aspire specialist should own a handoff and the
 * evidence required to propose one. It DOES NOT dispatch agent tasks, claim
 * provider completion, or authorize a financial/external write.
 */
export type TeamAgent =
  | 'ava' | 'finn' | 'eli' | 'nora' | 'tiffany' | 'sarah'
  | 'clara' | 'tim' | 'quinn' | 'russ';

export type ConstructionFinanceStage = 'position' | 'attention' | 'momentum';

export type ConstructionFinanceStory =
  | 'money-today' | 'week-ahead' | 'keeping'
  | 'get-paid' | 'pay-team' | 'books-ready' | 'taxes'
  | 'cushion' | 'next-move';

export interface FinanceStoryTeam {
  id: ConstructionFinanceStory;
  stage: ConstructionFinanceStage;
  title: string;
  lead: TeamAgent;
  collaborators: readonly TeamAgent[];
  constructionContext: string;
}

export const FINANCE_STORY_TEAM: readonly FinanceStoryTeam[] = [
  { id: 'money-today', stage: 'position', title: 'Your money today', lead: 'finn',
    collaborators: ['ava', 'tim'], constructionContext: 'Verified balances, upcoming job expenses, and available cash' },
  { id: 'week-ahead', stage: 'position', title: 'Your week ahead', lead: 'finn',
    collaborators: ['tim', 'quinn', 'nora', 'ava'], constructionContext: 'Crew payroll, material bills, progress payments, and project deadlines' },
  { id: 'keeping', stage: 'position', title: "What you're keeping", lead: 'finn',
    collaborators: ['tim', 'quinn'], constructionContext: 'Actual job costs versus approved estimates and collected revenue' },
  { id: 'get-paid', stage: 'attention', title: 'Get paid', lead: 'finn',
    collaborators: ['quinn', 'eli', 'tiffany', 'sarah', 'ava'], constructionContext: 'Progress billing, unpaid invoices, and retainage when supported by verified sources' },
  { id: 'pay-team', stage: 'attention', title: 'Pay your team', lead: 'finn',
    collaborators: ['tim', 'ava'], constructionContext: 'Crew and subcontractor cash needs; verified ADP payroll state' },
  { id: 'books-ready', stage: 'attention', title: 'Keep your books ready', lead: 'finn',
    collaborators: ['eli', 'tim', 'clara'], constructionContext: 'Match supplier documents, job costs, payments, and contracts to the correct records' },
  { id: 'taxes', stage: 'attention', title: 'Stay ahead of taxes', lead: 'finn',
    collaborators: ['ava', 'tim'], constructionContext: 'Construction tax obligations and estimated reserves only from supported data and rules' },
  { id: 'cushion', stage: 'momentum', title: 'Build your cushion', lead: 'finn',
    collaborators: ['tim', 'ava'], constructionContext: 'Cash buffer after realistic project commitments and payroll' },
  { id: 'next-move', stage: 'momentum', title: 'Your next big move', lead: 'finn',
    collaborators: ['ava', 'tim', 'russ', 'quinn', 'clara', 'nora', 'eli'], constructionContext: 'Bid opportunities, cash capacity, estimates, contracts, and kickoff coordination' },
] as const;

export const TEAM_ROLES: Readonly<Record<TeamAgent, string>> = {
  ava: 'Chief of Staff and cross-team follow-through',
  finn: 'Company financial truth and Finance Hub',
  eli: 'Inbox and customer/supplier correspondence',
  nora: 'Meetings and conferencing',
  tiffany: 'Front desk caller/customer intake',
  sarah: 'Front desk calls, texts and follow-ups',
  clara: 'Contracts and agreements',
  tim: 'Service Hub jobs, project budgets and estimates',
  quinn: 'Customer quotes and invoices',
  russ: 'Marketing and sales, coordinated by Tim',
};

export type HandoffAction =
  | 'explain' | 'investigate' | 'prepare_draft'
  | 'send_external' | 'schedule_meeting' | 'issue_invoice'
  | 'approve_contract' | 'run_payroll' | 'initiate_payment'
  | 'change_financial_record';

const APPROVAL_ACTIONS: ReadonlySet<HandoffAction> = new Set([
  'send_external', 'schedule_meeting', 'issue_invoice', 'approve_contract',
  'run_payroll', 'initiate_payment', 'change_financial_record',
]);

export interface ConstructionCaseScope {
  tenantId: string;
  suiteId: string;
  officeId: string;
  caseId: string;
  jobId?: string;
  customerId?: string;
  threadId?: string;
}

export interface VerifiedSourceReference {
  system: 'inbox' | 'service_hub' | 'finance_hub' | 'front_desk'
    | 'meetings' | 'contracts' | 'invoices' | 'payroll' | 'provider';
  recordId: string;
  observedAt: string;
  version?: string;
}

export interface FinanceTeamHandoffInput {
  scope: ConstructionCaseScope;
  story: ConstructionFinanceStory;
  from: TeamAgent;
  to: TeamAgent;
  action: HandoffAction;
  source: VerifiedSourceReference;
  correlationId: string;
  idempotencyKey: string;
  reason: string;
}

/** A proposed handoff, NOT a successfully dispatched or completed task. */
export interface FinanceTeamHandoffProposal extends FinanceTeamHandoffInput {
  firstHop: TeamAgent;
  status: 'proposed';
  executionStatus: 'not_started';
  approvalRequired: boolean;
}

function required(value: string | undefined, name: string): void {
  if (!value || !value.trim()) throw new Error(`Missing required handoff field: ${name}`);
}

/** Build a scope-linked proposal for the governed backend A2A/approval bus. */
export function prepareFinanceTeamHandoff(input: FinanceTeamHandoffInput): FinanceTeamHandoffProposal {
  required(input.scope?.tenantId, 'tenantId');
  required(input.scope?.suiteId, 'suiteId');
  required(input.scope?.officeId, 'officeId');
  required(input.scope?.caseId, 'caseId');
  required(input.correlationId, 'correlationId');
  required(input.idempotencyKey, 'idempotencyKey');
  required(input.reason, 'reason');
  required(input.source?.recordId, 'source.recordId');
  required(input.source?.observedAt, 'source.observedAt');
  if (Number.isNaN(Date.parse(input.source.observedAt))) throw new Error('Invalid source observation timestamp');
  if (!FINANCE_STORY_TEAM.some(story => story.id === input.story)) throw new Error('Unknown finance story');
  if (!Object.prototype.hasOwnProperty.call(TEAM_ROLES, input.from) || !Object.prototype.hasOwnProperty.call(TEAM_ROLES, input.to)) throw new Error('Unknown team agent');
  if (input.from === input.to) throw new Error('A handoff needs a different owning agent');
  if (input.source.system === 'inbox' && !input.scope.threadId) {
    throw new Error('Inbox handoffs must preserve the source threadId');
  }
  return {
    ...input,
    // Russ remains part of Tim's Service Hub team, not an ungoverned direct agent.
    firstHop: input.to === 'russ' && input.from !== 'tim' ? 'tim' : input.to,
    approvalRequired: APPROVAL_ACTIONS.has(input.action),
    status: 'proposed',
    executionStatus: 'not_started',
  };
}
