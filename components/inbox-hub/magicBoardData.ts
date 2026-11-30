import { Mail, ReceiptText, PenLine, FileStack, MessageSquare, CalendarClock } from 'lucide-react';

export type TaskId = 'reply' | 'invoice' | 'signature' | 'proposal' | 'office' | 'meeting';
export interface BoardTask {
  id: TaskId;
  label: string;
  icon: typeof Mail;
  eyebrow: string;
  title: string;
  description: string;
  status: string;
  deadline: string;
  action: string;
  confirm: string;
  agents: string[];
  handoff: string;
  eli: string;
  review: { label: string; value: string }[];
}

/** Explicit sample business cases. No provider or live financial operations. */
export const boardTasks: BoardTask[] = [
  {
    id: 'reply', label: 'Client reply', icon: Mail, eyebrow: 'A CONVERSATION TO KEEP MOVING',
    title: 'A timeline update\nfor Cedar Ridge.',
    description: 'Jordan needs the revised project timeline. The latest milestones are already in your draft.',
    status: 'Draft ready', deadline: 'Reply today', action: 'Review reply', confirm: 'Simulate email sent',
    agents: ['eli'], handoff: 'Eli prepared your reply with the linked project context.',
    eli: 'I’ve kept it short and included the updated timeline. Take a look at the recipient and wording before sending.',
    review: [{ label: 'To', value: 'Jordan Mitchell · jordan@cedarridge.example' }, { label: 'Subject', value: 'Your revised project timeline' }, { label: 'Draft', value: 'Hi Jordan,\n\nThanks for checking in. We’ve updated the project timeline to reflect the scope we discussed. The revised milestones are ready for your review.\n\nI can walk you through the changes and confirm the next step once you’ve had a chance to look.\n\nBest,\nAlex' }],
  },
  {
    id: 'invoice', label: 'Invoice', icon: ReceiptText, eyebrow: 'ONE LESS THING TO KEEP IN YOUR HEAD',
    title: 'Summit sent\nan invoice for $2,450.',
    description: 'Review the supplier, amount, and due date together. Finn’s sample check is linked to the invoice.',
    status: 'Needs authorization', deadline: 'Due tomorrow', action: 'Review invoice', confirm: 'Simulate payment confirmed',
    agents: ['finn', 'eli'], handoff: 'Finn reviewed the invoice. Eli brought the details together.',
    eli: 'Finn’s review is attached. Check the supplier and amount first. In the live workflow, payment needs your specific authorization through the supported provider.',
    review: [{ label: 'Supplier', value: 'Summit Building Supply · Sample vendor' }, { label: 'Invoice', value: 'INV-2048 · Materials for the Oakwood Plaza project' }, { label: 'Amount', value: '$2,450.00 USD' }, { label: 'Due', value: 'Tomorrow · Sample deadline' }, { label: 'Review', value: 'Sample match: amount and reference align with the purchase record. Live provider verification and payment authorization are not connected.' }],
  },
  {
    id: 'signature', label: 'Signature', icon: PenLine, eyebrow: 'YOUR SIGNATURE. THEIR NEXT STEP.',
    title: 'Harbor Point needs\nyour signature.',
    description: 'The correct document is in one place, with the signing step and project context clearly marked.',
    status: 'Signature needed', deadline: 'Requested today', action: 'Review agreement', confirm: 'Simulate signing complete',
    agents: ['eli', 'ava'], handoff: 'Ava linked the agreement. Eli surfaced the signing request.',
    eli: 'Open the agreement and review its terms. A live signing window would let you personally sign through the connected provider.',
    review: [{ label: 'Document', value: 'Oakwood Plaza project service agreement · v3' }, { label: 'Signer', value: 'Alex · Business owner' }, { label: 'Status', value: 'Awaiting your signature · Sample status' }, { label: 'Review note', value: 'This preview is not a contract or an electronic signing service. No signature is collected. Live signing will open the authorized provider’s document and signing flow.' }],
  },
  {
    id: 'proposal', label: 'Proposal', icon: FileStack, eyebrow: 'YOUR TEAM HAS DONE THE PREPARATION',
    title: 'Cedar Ridge sent\na new bid invitation.',
    description: 'Scope, milestones, and the covering email sit together. Review the packet before it goes anywhere.',
    status: 'Packet ready', deadline: 'Review by 3 PM', action: 'Review proposal', confirm: 'Simulate proposal sent',
    agents: ['tim', 'eli'], handoff: 'Tim prepared the scope. Eli drafted the covering email.',
    eli: 'Tim’s scope is linked to the proposal. Review the document version, commercial terms, attachments, and recipient as one packet.',
    review: [{ label: 'Recipient', value: 'Morgan · Northstar Roofing · morgan@harborpoint.example' }, { label: 'Packet', value: 'Oakwood Plaza project proposal · v2 + scope summary' }, { label: 'Scope', value: 'Approved project scope would be supplied by Service Hub. This is sample content; no commercial terms are generated or assumed.' }, { label: 'Next action', value: 'Review the exact document and email before approving the specified send action.' }],
  },
  {
    id: 'office', label: 'Office decision', icon: MessageSquare, eyebrow: 'A SMALL DECISION THAT UNBLOCKS YOUR TEAM',
    title: 'They’re ready.\nThey just need your call.',
    description: 'Choose a review window so your Office can finalize the next project handoff.',
    status: 'Decision needed', deadline: 'Team waiting', action: 'Review Office request', confirm: 'Simulate decision shared',
    agents: ['ava', 'eli'], handoff: 'Ava gathered the options. Eli will prepare your response.',
    eli: 'Your Office needs a review window. Choose the option you prefer, then review the response before it is shared.',
    review: [{ label: 'From', value: 'Morgan · Your Office' }, { label: 'Request', value: 'Choose the review window for the project handoff.' }, { label: 'Context', value: 'The draft handoff packet is ready. The team needs your preferred window to finish coordination. No calendar event is created in this preview.' }],
  },
  {
    id: 'meeting', label: 'Project meeting', icon: CalendarClock, eyebrow: 'PROJECT REVIEW INVITATION',
    title: 'Oakwood Plaza project scope review.', description: 'Jordan invited you to review the revised scope and next handoff.',
    status: 'RSVP needed', deadline: 'Tomorrow / 10:30 AM ET', action: 'Review attendance', confirm: 'Simulate attendance response',
    agents: ['nora','eli'], handoff: 'Nora linked the invitation. Eli brought the project context together.',
    eli: 'Review the organizer, time zone, and agenda, then choose your attendance response.',
    review: [{label:'Organizer',value:'Jordan Mitchell / Cedar Ridge Construction'}, {label:'Project',value:'Oakwood Plaza / Project scope review'}, {label:'Time',value:'Tomorrow / 10:30 - 11:00 AM ET / Sample invitation'}, {label:'Location',value:'Online / Meeting link not supplied in this sample'}, {label:'Agenda',value:'Revised roofing scope, alternate finish clarification, and next project handoff.'}],
  },
];

export const colleagueColors: Record<string, string> = { eli: '#eab466', finn: '#bfa2e2', ava: '#80b8ef', nora: '#93c6bb', tim: '#89b798', sarah: '#9fc7da' };

export interface TaskSource { company: string; sender: string; email: string; event: string; document: string; reference: string; received: string }
export const taskSources: Record<TaskId, TaskSource> = {
  meeting: { company:'Cedar Ridge Construction', sender:'Jordan Mitchell', email:'jordan@cedarridge.example', event:'invited you to a project scope review', document:'Project scope review / Calendar invitation', reference:'MTG-108', received:'Today / Sample invitation' },
  reply: { company: 'Cedar Ridge Construction', sender: 'Jordan Mitchell', email: 'jordan@cedarridge.example', event: 'asked for the revised project timeline', document: 'Oakwood Plaza project · Email conversation', reference: 'EMAIL-1042', received: 'Today, 9:42 AM' },
  invoice: { company: 'Summit Building Supply', sender: 'Accounts team', email: 'billing@summitbuilding.example', event: 'sent an invoice for project materials', document: 'Materials invoice · INV-2048.pdf', reference: 'INV-2048', received: 'Today, 9:18 AM' },
  signature: { company: 'Harbor Point Properties', sender: 'Morgan Lee', email: 'morgan@harborpoint.example', event: 'requested your signature on the service agreement', document: 'Oakwood Plaza project service agreement · v3.pdf', reference: 'AGR-031', received: 'Today, 8:55 AM' },
  proposal: { company: 'Cedar Ridge Construction', sender: 'Taylor Brooks', email: 'taylor@cedarridge.example', event: 'sent a bid invitation for the Oakwood Plaza project', document: 'Invitation to bid · ITB-108.pdf', reference: 'ITB-108', received: 'Today, 8:32 AM' },
  office: { company: 'Northstar Roofing', sender: 'Morgan', email: 'Office message · Oakwood Plaza project team', event: 'needs your decision on the project handoff', document: 'Oakwood Plaza project · Office request', reference: 'OFF-042', received: 'Today, 8:10 AM' },
};
