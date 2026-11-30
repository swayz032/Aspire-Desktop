import type { CanvasAttachment, CanvasMail } from '../email-canvas/mailModel';

export interface OfficePerson {
  name: string;
  company: string;
  suite: string;
  office: string;
  color: string;
  photo?: string;
}

export interface OfficeEntry {
  id: string;
  kind: 'message' | 'invitation' | 'request' | 'update';
  person: OfficePerson;
  subject: string;
  body: string;
  project: string;
  receivedAt: string;
  time: string;
  unread?: boolean;
  attachments?: CanvasAttachment[];
  request?: { decision: string; due: string };
  meeting?: { date: string; day: string; month: string; time: string };
}

export const yourSuite = '122';
export const officeSampleToday = new Date(2026, 10, 19);
const yourCompany = 'Northline Build';
export const people: OfficePerson[] = [
  { name:'Jordan Ellis', company:yourCompany, suite:yourSuite, office:'A02', color:'#a7dcff' },
  { name:'Nora', company:yourCompany, suite:yourSuite, office:'A03', color:'#bdd5ff', photo:'/images/staff/nora.png' },
  { name:'Finn', company:yourCompany, suite:yourSuite, office:'A04', color:'#a1e2c6', photo:'/images/staff/finn.png' },
  { name:'Maya Chen', company:'Cedar Ridge Construction', suite:'247', office:'A02', color:'#93ebc4' },
  { name:'Olivia Bennett', company:'Harbor Point Properties', suite:'314', office:'A01', color:'#ffdb9b' },
];

export const officeEntries: OfficeEntry[] = [
  { id:'gate', kind:'request', person:people[3], subject:'Confirm Friday site access', project:'Oakwood Plaza', receivedAt:'2026-11-19T10:24:00', time:'10:24 AM', unread:true,
    request:{decision:'Choose North gate at 7:00 AM or South gate at 9:30 AM.',due:'Thursday, 3:00 PM Eastern'},
    attachments:[{ id:'site-access', name:'Oakwood_Delivery_Access.jpg', kind:'photo', size:'Sample image', url:'/email-documents/site-access.jpg' }],
    body:'Can our delivery crew use the north gate on Friday? Our driver can arrive at 7:00 AM. If that conflicts with your morning crew, we can use the south gate at 9:30 AM. Please confirm by Thursday at 3:00 PM Eastern so we can dispatch the truck.' },
  { id:'walkthrough', kind:'invitation', person:people[4], subject:'Owner walkthrough', project:'Oakwood Plaza', receivedAt:'2026-11-19T09:48:00', time:'9:48 AM', unread:true,
    attachments:[{ id:'agreement-v3', name:'Oakwood_Service_Agreement_v3.pdf', kind:'agreement', size:'Sample PDF', url:'/email-documents/agreement-v3.pdf' }],
    body:'Review the exterior finish, punch list, and handoff milestones before the owner walkthrough. Bring any items that could affect the November 24 handoff.',
    meeting:{date:'Tuesday, November 24, 2026',day:'24',month:'Nov',time:'10:00–10:45 AM Eastern'} },
  { id:'crew', kind:'message', person:people[0], subject:'Friday crew schedule confirmed', project:'Oakwood Plaza', receivedAt:'2026-11-19T09:17:00', time:'9:17 AM', unread:true,
    body:'The framing crew is confirmed for 7:00 AM Friday. I’ll meet the crew at the south entrance. Please loop me in once Cedar Ridge confirms their delivery gate.' },
  { id:'recap', kind:'update', person:people[1], subject:'Coordination recap ready', project:'Oakwood Plaza', receivedAt:'2026-11-18T15:15:00', time:'Yesterday',
    body:'The team confirmed the inspection sequence and the owner walkthrough date. Tim is reviewing the delivery access plan. The remaining decision is which gate the Cedar Ridge truck should use on Friday.' },
  { id:'review', kind:'invitation', person:people[1], subject:'Weekly project review', project:'Oakwood Plaza', receivedAt:'2026-11-18T14:30:00', time:'Yesterday',
    attachments:[{ id:'plan-c', name:'Oakwood_Roof_A204_RevC.pdf', kind:'plan', size:'Sample PDF', url:'/email-documents/plan-c.pdf' }],
    body:'We’ll review the revised roof details, open supplier questions, and the next inspection.',
    meeting:{date:'Monday, November 23, 2026',day:'23',month:'Nov',time:'2:00–2:30 PM Eastern'} },
  { id:'deposit', kind:'update', person:people[2], subject:'Materials deposit recorded', project:'Oakwood Plaza', receivedAt:'2026-11-18T09:05:00', time:'Yesterday',
    body:'The materials deposit is recorded against Oakwood Plaza. The supplier’s final invoice remains linked to the project for the next review.' },
];

export function officeCanvasRow(entry: OfficeEntry & { sent?: boolean }, action?: string): CanvasMail {
  return {
    id: entry.id,
    account: 'office',
    folder: entry.sent ? 'Sent' : 'Inbox',
    sender: entry.sent ? yourCompany : entry.person.name,
    company: entry.sent ? `To ${entry.person.company}` : entry.person.company,
    email: '',
    to: entry.sent ? entry.person.name : yourCompany,
    subject: entry.subject,
    body: entry.body,
    receivedAt: entry.receivedAt,
    unread: !!entry.unread,
    starred: false,
    project: entry.project,
    initials: entry.person.name.split(' ').slice(0, 2).map(part => part[0]).join(''),
    color: entry.person.color,
    attachments: entry.attachments ?? [],
    action,
  };
}

export const gateOptions = [
  { id:'north', label:'North gate', time:'7:00 AM', note:'Clear after 6:45 AM. Tim’s preferred route.' },
  { id:'south', label:'South gate', time:'9:30 AM', note:'Available after the morning crew is on site.' },
];

