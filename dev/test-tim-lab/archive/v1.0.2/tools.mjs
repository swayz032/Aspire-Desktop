// Development-only. Import only through a dev adapter; never use as production authority.
export function createTestTimTools(world, bridge = null) {
  if (world.mode !== 'local_demo' || world.tenantId !== 'demo-tallahassee') throw Error('INVALID_DEMO_SCOPE');
  const records = ['projects','crews','budgets','schedule','suppliers','orders','quotes','evidence','equipment'];
  const all = new Set(records.flatMap(k => world[k].map(x => x.id)));
  const evidence = new Set(world.evidence.map(x => x.id));
  const copy = x => JSON.parse(JSON.stringify(x));
  const envelope = data => ({status:'ok',synthetic:true,asOf:world.clock,revision:world.revision,data:copy(data)});
  const fail = code => ({status:'error',code});
  const project = id => world.projects.find(x=>x.id===id);
  const sanitized = ({anchor,...p})=>p;
  const research = id => ({
    orders:world.orders.filter(x=>x.projectId===id),
    quotes:world.quotes.filter(x=>x.projectId===id),
    suppliers:world.suppliers.map(({id,name,isFictionalSupplier})=>({id,name,isFictionalSupplier})),
    evidence:world.evidence.filter(x=>[...world.orders,...world.quotes].some(o=>o.projectId===id&&o.evidenceId===x.id))
  });
  const tools = {
    get_operations_snapshot: async () => envelope({
      company:world.companyName,
      projects:world.projects.map(sanitized),
      workers:world.crews.reduce((n,c)=>n+c.headcount,0),
      crews:world.crews.map(({id,name,headcount})=>({id,name,headcount})),
      upcoming:world.schedule.map(({id,projectId,task,start,end,status})=>({id,projectId,task,start,end,status}))
    }),
    get_project_detail: async ({project_id}={})=>{
      const p=project(project_id); if(!p)return fail('NOT_FOUND');
      const rs=research(p.id);
      return envelope({project:sanitized(p),budget:world.budgets.find(b=>b.id===p.budgetId),
        crew:world.crews.find(c=>c.id===p.crewId)??null,
        schedule:world.schedule.filter(s=>s.projectId===p.id),
        equipment:world.equipment.filter(e=>e.projectId===p.id),
        orders:rs.orders,evidence:[...world.evidence.filter(e=>p.evidenceIds.includes(e.id)),...rs.evidence]});
    },
    get_demo_research:async ({project_id}={})=>project(project_id)?envelope(research(project_id)):fail('NOT_FOUND'),
    preview_delay:async ({project_id}={})=>{
      if(project_id!=='P-03')return fail('SCENARIO_UNAVAILABLE');
      const s=world.delayScenario, order=world.orders.find(o=>o.id===s.orderId), q=world.quotes.find(q=>q.id===s.alternativeQuoteId), crew=world.crews.find(c=>c.id===s.crewId), b=world.budgets.find(b=>b.projectId===project_id);
      if(!order||!q||!crew||!b)return fail('MISSING_EVIDENCE');
      const idle=s.affectedWorkers*s.affectedHoursPerWorker*crew.loadedHourlyRatePerWorkerCents;
      const premium=q.priceCents-order.committedPriceCents;
      const eac=b.actualCostCents+b.remainingOpenCommitmentCents+b.uncommittedEtcCents;
      return envelope({projectId:project_id,potentialIdleCostCents:idle,alternativePremiumCents:premium,netPotentialAvoidedCostCents:idle-premium,baselineEacCents:eac,delayEacCents:eac+idle,replacementEacCents:eac+premium,baselineProfitCents:b.contractCents-eac,delayProfitCents:b.contractCents-eac-idle,replacementProfitCents:b.contractCents-eac-premium,assumptions:s.assumptions,availability:q.availability,specMatch:q.specMatch,evidenceIds:[order.evidenceId,q.evidenceId],recommendation:s.recommendation,simulated:true});
    },
    get_canvas_context:async()=> {
      if(!bridge)return fail('CANVAS_UNAVAILABLE');
      try {return await bridge.context()}catch{return fail('CANVAS_UNAVAILABLE')}
    },
    canvas_control:async (p={})=>{
      if(!bridge)return fail('CANVAS_UNAVAILABLE');
      let c; const a=p.action;
      if(['focus','camera_focus','isolate','highlight'].includes(a)&&all.has(p.target_id)) c={action:a,targetId:p.target_id};
      else if(a==='reveal'&&['progress','people','materials','equipment','budget','schedule','suppliers','routes','weather','evidence'].includes(p.layer)) c={action:a,layer:p.layer};
      else if(a==='set_lens'&&['jobs','schedule','workforce'].includes(p.lens)) c={action:a,lens:p.lens};
      else if(a==='compare'||a==='present_evidence'){
        const ids=typeof p.target_ids==='string'?p.target_ids.split(',').map(x=>x.trim()).filter(Boolean):[];
        if(ids.length<(a==='compare'?2:1)||ids.length>20||new Set(ids).size!==ids.length||!ids.every(x=>(a==='compare'?all:evidence).has(x)))return fail('INVALID_COMMAND');
        c=a==='compare'?{action:a,targetIds:ids}:{action:a,evidenceIds:ids};
      }else if(['restore_view','cancel'].includes(a)) c={action:a};
      else return fail('INVALID_COMMAND');
      try {return await bridge.dispatch(c)}catch{return fail('CANVAS_UNAVAILABLE')}
    }
  };
  return tools;
}
