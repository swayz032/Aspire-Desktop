// Applies spec P1-TIM r1.0 (2026-12-02) to the Test Tim draft: concise persona prompt (prompt.md), greet-first opening,
// runtime facts as dynamic variables, typed screen moves in the tool registry (incl. next_beat). Local file only.
const fs = require('fs');
const path = require('path');
const F = path.join(__dirname, 'agent.draft.json');
const a = JSON.parse(fs.readFileSync(F, 'utf8'));
const agent = a.conversation_config.agent;
const p = agent.prompt;

p.prompt = fs.readFileSync(path.join(__dirname, 'prompt.md'), 'utf8');
agent.first_message = '{{greeting}}';
const dv = (agent.dynamic_variables ??= {}).dynamic_variable_placeholders ??= {};
// Placeholders = a real session's values, generated from the records (dev/visual-benchmark/tim-placeholders.ts).
Object.assign(dv, JSON.parse(fs.readFileSync(path.join(__dirname, 'placeholders.json'), 'utf8')));

const tool = (name) => p.tools.find((t) => t.name === name);
const cc = tool('canvas_control');
// Typed navigation lives with the tool (spec §3.4: visual command sequences outside the persona prompt).
cc.description = [
  "Moves the owner's screen. Call it in the same turn, BEFORE describing a job, material, supplier option, crew, schedule or money. One move per answer.",
  'Which move: open a job with no detail asked → {action: focus, target_id}. Its money/profit → focus + layer budget. Orders/materials → layer materials. Who works on it → layer people. Its dates, or who is stuck waiting on a late delivery → layer schedule. Is a quote confirmed, in stock or still good, how old is a price, where did a date come from, proof of a late order → present_evidence with that one record ({action: present_evidence, target_ids: "<record id>"}; each quote has its record listed next to it in the directory). Options, switch or wait, which supplier is better → compare the quotes of that job right away ({action: compare, target_ids: "<quote id>,<quote id>"}). Where suppliers are → {action: reveal, layer: suppliers}. Every job by day → {action: set_lens, lens: schedule}; all crews → set_lens workforce; back to all jobs → {action: restore_view}.',
  'Guided scenes have beats: after you have explained the current beat, {action: next_beat} moves to the next one. Never skip beats.',
  'IDs come from the directory and agenda you were given. Result status "applied" means it is on screen; anything else, say so and continue by voice.',
].join(' ');
const action = cc.parameters.properties.action;
if (!action.enum.includes('next_beat')) action.enum.push('next_beat');
action.description = 'What to do on screen: focus a job, reveal a detail layer, compare quotes, present a record, switch lens, move a guided scene to its next beat (next_beat), restore_view or cancel';

// What-if routing stays with the engine tools (unchanged tools, sharper descriptions; no figures).
tool('preview_schedule_change').description = 'Dates: what happens if a job waits for a late delivery (change: wait_for_delivery), a task slips (slip, working_days), or another crew takes it (reassign, crew_id with matching skills from the directory) — new dates, knock-on moves, crew clashes, days left before the deadline. Show the job with layer schedule first. Preview only; nothing is rescheduled.';
tool('preview_crew_move').description = 'What happens to BOTH jobs if workers move between jobs (days sooner/later, extra cost while they get up to speed, blockers like missing skills). Show the receiving job first. If the owner names no source job, use the job whose crew has the needed skills and say which you assumed. Preview only; nobody is moved.';
tool('preview_delay').description = 'Money impact of a late material: cost of the crew getting paid to wait, the price difference of switching supplier, and profit either way. For dates use preview_schedule_change. Preview only; nothing is ordered.';

fs.writeFileSync(F, `${JSON.stringify(a, null, 2)}\n`);
console.log(JSON.stringify({ prompt_chars: p.prompt.length, first_message: agent.first_message, canvas_enum: action.enum, canvas_desc_chars: cc.description.length }));
