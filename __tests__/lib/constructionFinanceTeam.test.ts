import {
  FINANCE_STORY_TEAM,
  TEAM_ROLES,
  prepareFinanceTeamHandoff,
  type FinanceTeamHandoffInput,
} from '@/lib/constructionFinanceTeam';

const base: FinanceTeamHandoffInput = {
  scope: {
    tenantId: 'tenant-a',
    suiteId: 'suite-a',
    officeId: 'office-a',
    caseId: 'case-parkway-remodel',
    jobId: 'job-23',
    threadId: 'thread-88',
  },
  story: 'get-paid',
  from: 'finn',
  to: 'eli',
  action: 'prepare_draft',
  source: { system: 'inbox', recordId: 'message-7', observedAt: '2026-11-15T19:00:00Z' },
  correlationId: 'correlation-11',
  idempotencyKey: 'handoff-11',
  reason: 'Customer asked about progress billing',
};

describe('construction Finance Hub team handoffs', () => {
  it('preserves exactly nine stories across three main stages', () => {
    expect(FINANCE_STORY_TEAM).toHaveLength(9);
    expect(new Set(FINANCE_STORY_TEAM.map(s => s.id)).size).toBe(9);
    expect(FINANCE_STORY_TEAM.filter(s => s.stage === 'position')).toHaveLength(3);
    expect(FINANCE_STORY_TEAM.filter(s => s.stage === 'attention')).toHaveLength(4);
    expect(FINANCE_STORY_TEAM.filter(s => s.stage === 'momentum')).toHaveLength(2);
  });

  it('includes every named teammate and puts Russ under Tim', () => {
    const agents = new Set(FINANCE_STORY_TEAM.flatMap(s => [s.lead, ...s.collaborators]));
    for (const agent of Object.keys(TEAM_ROLES)) expect(agents.has(agent as keyof typeof TEAM_ROLES)).toBe(true);
    const result = prepareFinanceTeamHandoff({
      ...base, story: 'next-move', to: 'russ', action: 'investigate',
    });
    expect(result.firstHop).toBe('tim');
    expect(result.to).toBe('russ');
  });

  it('does not claim a draft was sent or a task completed', () => {
    const result = prepareFinanceTeamHandoff(base);
    expect(result.status).toBe('proposed');
    expect(result.executionStatus).toBe('not_started');
    expect(result.approvalRequired).toBe(false);
    expect(result.scope).toEqual(base.scope);
    expect(result.source).toEqual(base.source);
  });

  it.each([
    'send_external', 'schedule_meeting', 'issue_invoice',
    'approve_contract', 'run_payroll', 'initiate_payment', 'change_financial_record',
  ] as const)('requires owner approval for %s', action => {
    expect(prepareFinanceTeamHandoff({ ...base, action }).approvalRequired).toBe(true);
  });

  it('fails closed when source scope, evidence or idempotency is missing', () => {
    expect(() => prepareFinanceTeamHandoff({
      ...base, scope: { ...base.scope, tenantId: '' },
    })).toThrow(/tenantId/);
    expect(() => prepareFinanceTeamHandoff({
      ...base, scope: { ...base.scope, threadId: undefined },
    })).toThrow(/threadId/);
    expect(() => prepareFinanceTeamHandoff({
      ...base, source: { ...base.source, recordId: '' },
    })).toThrow(/source.recordId/);
    expect(() => prepareFinanceTeamHandoff({
      ...base, idempotencyKey: '',
    })).toThrow(/idempotencyKey/);
    expect(() => prepareFinanceTeamHandoff({
      ...base, source: { ...base.source, observedAt: 'not a date' },
    })).toThrow(/timestamp/);
  });
});
