import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Image, List, PenLine, RefreshCw, Search, Users, X } from 'lucide-react';
import { MailCalendarCanvas } from './MailCalendarCanvas';
import { SearchCanvas } from './SearchCanvas';
import { ContactsCanvas } from './ContactsCanvas';
import { contactsStyles } from './contactsStyles';
import { MailListCanvas, type ListFilter } from './MailListCanvas';
import { AttachmentGalleryCanvas } from './AttachmentGalleryCanvas';
import { ComposeCanvas, emptyDraft, type CanvasDraft } from './ComposeCanvas';
import { FocusedMessageView } from './FocusedMessageView';
import { CanvasModal, DocumentViewer } from './DocumentViewer';
import { EliFloatingWidget } from './EliFloatingWidget';
import { filterMail, replyRecipient, type CalendarView, type CanvasMail, type CanvasAttachment, type CanvasMode } from './mailModel';
import { sampleMail, sampleAccounts } from './sampleMail';
import { emailCanvasStyles } from './emailCanvasStyles';
import { emailClarityStyles } from './emailClarityStyles';

import { InboxHubNavigation, type InboxHubLinks } from '../inbox-hub/InboxHubNavigation';
import { InboxScopeFilters } from '../inbox-hub/InboxScopeFilters';
import { CollapsibleInboxViewRemote } from '../inbox-hub/InboxViewRemote';
import { inboxNavigationStyles } from '../inbox-hub/inboxNavigationStyles';

export interface EmailAccount {id:string;name:string;email:string;provider:string}
interface Props extends InboxHubLinks { demo?:boolean; hubHref?:string; accounts?:EmailAccount[]; messages?:CanvasMail[]; status?:string; onRefresh?:()=>void; loadDetail?:(mail:CanvasMail)=>Promise<CanvasMail> }
const modes = [
  { id: 'List', label: 'List', Icon: List }, { id: 'Calendar', label: 'Calendar', Icon: CalendarDays },
  { id: 'Search', label: 'Search', Icon: Search }, { id: 'Attachments', label: 'Attachments', Icon: Image },
  { id: 'Contacts', label: 'Contacts', Icon: Users }, { id: 'Compose', label: 'Compose', Icon: PenLine },
] as const;
const EMPTY_MAIL: CanvasMail[] = [];
const DRAFT_KEY='aspire-email-canvas-demo-draft-v1';
const layoutByMode: Record<CanvasMode, string> = {
  List: 'ih-list-layout', Calendar: 'ih-centered-layout', Search: 'ih-search-layout',
  Attachments: '', Contacts: 'ih-centered-layout', Compose: 'ih-centered-layout',
};
export default function EmailWorkspace({demo=true,homeHref='/',hubHref='/inbox/hub',officeHref,setupHref,helpHref,memoryHref,emailHref,emailSource,accounts:providedAccounts,messages,status,onRefresh,loadDetail}:Props) {
  const accounts=providedAccounts||(demo?sampleAccounts:[]);
  const [mode,setMode]=useState<CanvasMode>('List');
  const [selectedContact, setSelectedContact] = useState<string | null>(null);
  const [samples,setSamples]=useState(sampleMail);
  const [account,setAccount]=useState('all');
  const [folder,setFolder]=useState('Inbox');
  const [date,setDate]=useState<string|null>(null);
  const [calendarMonth,setCalendarMonth]=useState(()=>demo?new Date(2026,10,1):new Date(new Date().getFullYear(),new Date().getMonth(),1));
  const [calendarView,setCalendarView]=useState<CalendarView>('Month');
  const [query,setQuery]=useState('');
  const [listFilter,setListFilter]=useState<ListFilter>('All mail');
  const [focused,setFocused]=useState<CanvasMail|null>(null);
  const [document,setDocument]=useState<{mail:CanvasMail;attachment:CanvasAttachment;original?:boolean}|null>(null);
  const [draft,setDraft]=useState<CanvasDraft>({...emptyDraft});
  const [pendingDraft, setPendingDraft] = useState<{ draft: CanvasDraft; isReply: boolean } | null>(null);
  const [eliOpen,setEliOpen]=useState(false);
  const [notice,setNotice]=useState('');
  const [loading,setLoading]=useState(false);
  const [storageReady,setStorageReady]=useState(false);
  const [draftSaved,setDraftSaved]=useState(true);
  const request=useRef(0);
  const canvas=useRef<HTMLDivElement>(null);
  const rows = demo ? samples : (messages ?? EMPTY_MAIL);
  const visible = useMemo(() => filterMail(rows, { account, folder }), [rows, account, folder]);
  const folderCounts = useMemo(() => ({
    Inbox: filterMail(rows, { account, folder: 'Inbox' }).length,
    Sent: filterMail(rows, { account, folder: 'Sent' }).length,
    Starred: filterMail(rows, { account, folder: 'Starred' }).length,
  }), [rows, account]);
  const focusedId = focused?.id;
  useLayoutEffect(() => {
    canvas.current?.scrollTo({ top: 0 });
  }, [mode, focusedId]);
  useEffect(()=>{if(!demo)return;try{const raw=localStorage.getItem(DRAFT_KEY);if(raw){const d=JSON.parse(raw);if(typeof d.to==='string'&&typeof d.body==='string')setDraft({...emptyDraft,...d,files:Array.isArray(d.files)?d.files.filter((f:{name?:string;id?:string})=>typeof f.name==='string'&&typeof f.id==='string'):[]});}}catch{}setStorageReady(true);},[demo]);
  useEffect(()=>{if(!demo||!storageReady)return;try{localStorage.setItem(DRAFT_KEY,JSON.stringify(draft));setDraftSaved(true);}catch{setDraftSaved(false);}},[draft,demo,storageReady]);
  useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),7000);return()=>clearTimeout(timer);},[notice]);
  useEffect(() => {
    if (window.location.hash === '#contacts') setMode('Contacts');
  }, []);

  const openMail=async(mail:CanvasMail)=>{
    const current=++request.current;setFocused(mail);setLoading(false);setEliOpen(false);
    if(demo){setSamples(old=>old.map(m=>m.id===mail.id?{...m,unread:false}:m));return;}
    if(loadDetail){setLoading(true);try{const detail=await loadDetail(mail);if(current===request.current)setFocused(detail);}catch{if(current===request.current)setNotice('The full message could not be loaded. Try opening it again.');}finally{if(current===request.current)setLoading(false);}}
  };
  const chooseMode=(next:CanvasMode)=>{request.current++;setMode(next);setFocused(null);setLoading(false);};
  const openDraft = (next: CanvasDraft, isReply: boolean) => {
    setEliOpen(false);
    if (draft.to || draft.cc || draft.bcc || draft.subject || draft.body || draft.files.length) {
      setPendingDraft({ draft: next, isReply });
      return;
    }
    setDraft(next);
    chooseMode('Compose');
  };
  const reply=()=>{
    if(!focused)return;
    const sender=accounts.find(a=>a.id===focused.account)||accounts[0],recipient=replyRecipient(focused);
    const next:CanvasDraft={from:sender?.id||'business',to:recipient.email,cc:'',bcc:'',subject:focused.subject.startsWith('Re:')?focused.subject:`Re: ${focused.subject}`,body:`Hi ${recipient.name.split(' ')[0]},\n\nThank you for sending this over. I will review the details and get back to you.\n\nBest,\nAlex`,files:[]};
    openDraft(next, true);
  };
  const sendPreview=()=>{const from=accounts.find(a=>a.id===draft.from)||accounts[0];setSamples(old=>[{id:`sent-${crypto.randomUUID()}`,account:from?.id||'business',folder:'Sent',sender:'Alex Morgan',company:draft.to,email:from?.email||'',to:draft.to,subject:draft.subject,body:draft.body,receivedAt:new Date(2026,10,14,14,30).toISOString(),unread:false,starred:false,project:'',initials:'AM',color:'#d8c6a3',attachments:[]},...old]);setDraft({...emptyDraft});setNotice('Sample send completed. No email or attachment was transmitted.');};
  const changeScope=(value:string,isAccount=false)=>{request.current++;setFocused(null);setDocument(null);setLoading(false);if(isAccount){setAccount(value);setSelectedContact(null);}else setFolder(value);};
  const mailboxFilters = mode === 'List' && <InboxScopeFilters label="Mailbox filters">
            <label>Mailbox<select aria-label="Select mailbox" value={account} onChange={event => changeScope(event.target.value, true)}>
              <option value="all">All mailboxes</option>{accounts.map(item => <option value={item.id} key={item.id}>{item.name} ? {item.email}</option>)}
            </select></label>
            <label>Folder<select aria-label="Folder" value={folder} onChange={event => changeScope(event.target.value)}>
              {(['Inbox', 'Sent', 'Drafts', 'Starred'] as const).map(name => {
                const count = name === 'Drafts' ? Number(!!(draft.subject || draft.body)) : folderCounts[name];
                return <option key={name} value={name}>{demo ? `${name} (${count})` : name}</option>;
              })}
            </select></label>
            {onRefresh && <button type="button" className="ec-button ec-secondary" onClick={onRefresh}><RefreshCw size={15}/>Refresh mailbox</button>}
        </InboxScopeFilters>;
  return <main className="ec-app ih-app"><style>{emailCanvasStyles + emailClarityStyles + contactsStyles + inboxNavigationStyles}</style>
    <InboxHubNavigation current="email" overviewHref={hubHref} homeHref={homeHref} emailHref={emailHref} emailSource={emailSource}
      officeHref={officeHref} setupHref={setupHref} helpHref={helpHref} memoryHref={memoryHref}/>
    <div className={`ih-canvas-layout ih-docked-layout ${layoutByMode[mode]}`}>
      <div className="ih-canvas-remote">
        <CollapsibleInboxViewRemote views={modes} active={mode} label="Email canvas modes" prefix="ih-email"
          panelId={() => 'ih-email-panel'} onChange={chooseMode}/>
      </div>
      <div className="ec-workspace" id="ih-email-panel" role="tabpanel" aria-labelledby={`ih-email-${mode}`}>
      {!demo&&status&&<div className="ec-live-notice" role="status">{status}</div>}
      {(focused || folder === 'Drafts') && mailboxFilters}
      <div className="ec-canvas-scroll" ref={canvas}><div className="ec-canvas-inner" key={focused ? `mail-${focused.id}` : mode}>
      {focused?<FocusedMessageView mail={focused} loading={loading} demo={demo} onBack={()=>{request.current++;setFocused(null);}} onReply={reply} onEli={()=>setEliOpen(true)} onDocument={a=>setDocument({mail:focused,attachment:a})} onStar={()=>{if(!demo){setNotice('Star changes are not connected in this workspace yet.');return;}setSamples(old=>old.map(m=>m.id===focused.id?{...m,starred:!m.starred}:m));setFocused({...focused,starred:!focused.starred});}}/>:mode === 'Contacts' ? <ContactsCanvas rows={rows} account={account} selected={selectedContact} onSelect={setSelectedContact} onOpen={openMail} onCompose={(email, from) => openDraft({ ...emptyDraft, from, to: email }, false)}/>:mode==='Compose'?<ComposeCanvas draft={draft} onChange={setDraft} demo={demo} accounts={accounts} onSent={sendPreview}/>:folder==='Drafts'?<section className="ec-drafts-view"><h1>Your drafts</h1><p>{draft.subject||draft.body?'One message, ready to pick up.':'A clean writing desk.'}</p><button className="ec-button ec-secondary" onClick={()=>chooseMode('Compose')}><PenLine size={17}/>{draft.subject||'Start a message'}</button></section>
        :mode==='List'?<MailListCanvas folder={folder} rows={visible} date={date} onClearDate={()=>setDate(null)} filter={listFilter} onFilter={setListFilter} onOpen={openMail} mailboxFilters={mailboxFilters} live={!demo}/>
        :mode==='Calendar'?<MailCalendarCanvas month={calendarMonth} setMonth={setCalendarMonth} view={calendarView} setView={setCalendarView} rows={visible} date={date} onDate={setDate} onOpen={openMail} today={demo?new Date(2026,10,14):new Date()}/>:mode==='Search'?<SearchCanvas rows={visible} query={query} onQuery={setQuery} onOpen={openMail}/>:<AttachmentGalleryCanvas rows={visible} date={date} onClearDate={()=>setDate(null)} onOpen={(mail,attachment)=>setDocument({mail,attachment,original:true})}/>}
      </div></div>
      </div>
    </div><EliFloatingWidget mail={focused} open={eliOpen} onOpen={setEliOpen} onDraft={reply} demo={demo}/>
    {pendingDraft&&<CanvasModal title="Keep your current draft?" onClose={()=>setPendingDraft(null)}><div className="ec-send-review"><p>You already have a draft{draft.subject?`: ${draft.subject}`:''}. Keep it to continue editing, or replace it with this {pendingDraft.isReply ? 'reply' : 'message'}. Replacing it removes its current text and attachments.</p><div className="ec-draft-conflict-actions"><button className="ec-button ec-secondary" onClick={()=>{setPendingDraft(null);chooseMode('Compose');}}>Keep current draft</button><button className="ec-button ec-primary" onClick={()=>{setDraft(pendingDraft.draft);setPendingDraft(null);chooseMode('Compose');}}>Replace with {pendingDraft.isReply ? 'reply' : 'message'}</button></div></div></CanvasModal>}
    {document&&<DocumentViewer key={`${document.mail.id}-${document.attachment.id}`} mail={document.mail} attachment={document.attachment} demo={demo} originalByDefault={document.original} onClose={()=>setDocument(null)} onSource={()=>{openMail(document.mail);setDocument(null);}}/>}
    {(!draftSaved||notice)&&<div className="ec-toast" role="status"><span>{notice||'Browser storage is full. Your draft remains available until this page closes.'}</span><button className="ec-icon-button" aria-label="Dismiss notice" onClick={()=>{setNotice('');setDraftSaved(true);}}><X size={15}/></button></div>}
  </main>;
}
