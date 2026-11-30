import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, FileText, ListFilter } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import CoolSlideGallery from '../ui/cool-slide-gallery';
import { InboxScopeFilters } from '../inbox-hub/InboxScopeFilters';
import { CanvasModal, PdfCanvas } from './DocumentViewer';
import { EmptyState } from './MailPrimitives';
import { dateKey, friendlyDate, type CanvasMail, type CanvasAttachment } from './mailModel';

const kindLabels = { invoice: 'Invoices', agreement: 'Agreements', bid: 'Bids', plan: 'Plans', photo: 'Photos', file: 'Other files' };
type AttachmentKind = CanvasAttachment['kind'];
interface GalleryFile { id: string; day: string; mail: CanvasMail; attachment: CanvasAttachment }
interface Props {
  rows: CanvasMail[];
  date: string | null;
  onClearDate: () => void;
  onOpen: (mail: CanvasMail, attachment: CanvasAttachment) => void;
  source?: 'email' | 'office';
}

const dayLabel = (day: string) => friendlyDate(`${day}T12:00:00`, { year: 'numeric', month: 'short', day: 'numeric' });
const monthLabel = (month: string) => friendlyDate(`${month}-01T12:00:00`, { month: 'long' });

function GalleryDatePicker({ files, period, onChange }: { files: GalleryFile[]; period: string; onChange: (period: string) => void }) {
  const year = period.slice(0, 4);
  const month = period.slice(0, 7);
  const days = new Map<string, number>();
  for (const file of files) if (file.day) days.set(file.day, (days.get(file.day) ?? 0) + 1);
  const years = [...new Set([...days.keys()].map(day => day.slice(0, 4)))];
  const months = [...new Set([...days.keys()].filter(day => day.startsWith(year)).map(day => day.slice(0, 7)))];
  const label = period.length === 10 ? dayLabel(period) : period.length === 7 ? `${monthLabel(period)} ${year}` : period || 'Calendar';
  return <InboxScopeFilters label={<>
    <CalendarDays className="ec-documents-filter-icon" size={16} aria-hidden="true"/>
    <span data-filtered={Boolean(period)}>{label}</span>
    <ChevronDown className="ec-documents-filter-chevron" size={13} aria-hidden="true"/>
  </>}>
    <label>Year<select value={year} onChange={event => onChange(event.target.value)}>
      <option value="">All years</option>
      {year && !years.includes(year) && <option>{year}</option>}
      {years.map(value => <option key={value}>{value}</option>)}
    </select></label>
    {year && <label>Month<select value={period.length >= 7 ? month : ''} onChange={event => onChange(event.target.value || year)}>
      <option value="">All months</option>
      {period.length >= 7 && !months.includes(month) && <option value={month}>{monthLabel(month)}</option>}
      {months.map(value => <option key={value} value={value}>{monthLabel(value)}</option>)}
    </select></label>}
    {period.length >= 7 && <label>Day<select value={period.length === 10 ? period : ''} onChange={event => onChange(event.target.value || month)}>
      <option value="">All days</option>
      {period.length === 10 && !days.has(period) && <option value={period}>{dayLabel(period)}</option>}
      {[...days].filter(([day]) => day.startsWith(month)).map(([day, count]) => <option key={day} value={day}>{dayLabel(day)} · {count} {count === 1 ? 'file' : 'files'}</option>)}
    </select></label>}
  </InboxScopeFilters>;
}

function GalleryFileBrowser({ files, activeId, onSelect }: { files: GalleryFile[]; activeId: string; onSelect: (id: string) => void }) {
  const groups = new Map<string, GalleryFile[]>();
  for (const file of files) {
    const group = groups.get(file.day);
    if (group) group.push(file);
    else groups.set(file.day, [file]);
  }
  return <div className="ec-document-files" aria-label="Files by date">
    {[...groups].map(([day, entries]) => <section className="ec-document-day" key={day}>
      <h3>{day ? dayLabel(day) : 'Unknown date'}</h3>
      <div>{entries.map(({ id, attachment }) => <button key={id} type="button" title={attachment.name}
        aria-current={id === activeId ? 'true' : undefined} onClick={() => onSelect(id)}>
        {attachment.kind === 'photo' && attachment.url ? <img src={attachment.url} alt="" loading="lazy"/> : <FileText size={15} aria-hidden="true"/>}
        <span>{attachment.name}</span>
      </button>)}</div>
    </section>)}
  </div>;
}

function DocumentStage({ files, activeIndex, onSelect }: { files: GalleryFile[]; activeIndex: number; onSelect: (index: number) => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const reducedMotion = useReducedMotion();
  const slides = useMemo(() => files.map(({ id, attachment }) => ({ id, src: attachment.url ?? '', alt: attachment.name })), [files]);
  useEffect(() => {
    if (!stage.current) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);
  const cardHeight = Math.max(1, Math.min(size.height - 18, size.width / .8));
  const cardWidth = Math.round(cardHeight * .76);
  return <div className="ec-document-deck" ref={stage}>
    {size.width > 0 && <CoolSlideGallery className="ec-document-coverflow" slides={slides} activeIndex={activeIndex}
      onSlideChange={onSelect} cardHeight={cardHeight} cardWidth={cardWidth} maxVisible={size.width >= 680 ? 1 : 0}
      radius={1.35} tilt={18} sideTilt={4} depth={100} scaleStep={.16} gap={Math.max(4, cardWidth / 49)} dimOpacity={58}
      animationDuration={reducedMotion ? 0 : .34} autoplay={false} showArrows={false} showDots={false} showTitle={false} showBadge={false}
      renderSlide={(_, index) => {
        const { attachment } = files[index];
        if (attachment.kind === 'photo' && attachment.url) return <img className="ec-document-photo" src={attachment.url} alt={attachment.name} draggable={false}/>;
        if (attachment.url) return <PdfCanvas key={attachment.url} url={attachment.url} firstPageOnly/>;
        return <div className="ec-document-unavailable"><FileText size={34}/><span>Preview unavailable</span></div>;
      }}/>}
  </div>;
}

export function AttachmentGalleryCanvas({ rows, date, onClearDate, onOpen, source = 'email' }: Props) {
  const [type, setType] = useState<AttachmentKind | ''>('');
  const [selectedPeriod, setPeriod] = useState('');
  const [activeId, setActiveId] = useState('');
  const [browsing, setBrowsing] = useState(false);
  const period = date ?? selectedPeriod;
  const allFiles = useMemo(() => [...rows].sort((a, b) => Date.parse(b.receivedAt) - Date.parse(a.receivedAt)).flatMap(mail => {
    const receivedAt = new Date(mail.receivedAt);
    const day = Number.isNaN(receivedAt.getTime()) ? '' : dateKey(receivedAt);
    return mail.attachments.map(attachment => ({ id: JSON.stringify([mail.id, attachment.id]), day, mail, attachment }));
  }), [rows]);
  const files = useMemo(() => allFiles.filter(file => (!type || file.attachment.kind === type) && file.day.startsWith(period)), [allFiles, period, type]);
  const activeIndex = Math.max(0, files.findIndex(file => file.id === activeId));
  const active = files[activeIndex];
  const selectFile = (index: number) => setActiveId(files[index].id);

  return <section className="ec-documents" aria-label="Attachment gallery">
    <header className="ec-documents-header">
      <div className="ec-list-title"><h1>{source === 'office' ? 'Attachments' : 'Documents'}</h1><span className="ec-list-count" role="status">{files.length} {files.length === 1 ? 'file' : 'files'}</span></div>
      <div className="ec-documents-controls">
        <div className="ec-documents-type" data-filtered={Boolean(type)}>
          <ListFilter className="ec-documents-filter-icon" size={16} aria-hidden="true"/>
          <select aria-label="File type" value={type} onChange={event => { setType(event.target.value as AttachmentKind | ''); setActiveId(''); }}>
            <option value="">All types</option>
            {Object.entries(kindLabels).filter(([kind]) => kind !== 'file' || allFiles.some(file => file.attachment.kind === kind))
              .map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}
          </select>
          <ChevronDown className="ec-documents-filter-chevron" size={13} aria-hidden="true"/>
        </div>
        <GalleryDatePicker files={allFiles} period={period} onChange={value => {
          setPeriod(value);
          setActiveId('');
          if (date) onClearDate();
        }}/>
        <button type="button" className="ec-documents-browse" disabled={!active} onClick={() => setBrowsing(true)}>Browse files</button>
      </div>
    </header>
    <div className="ec-documents-body">
      {active ? <>
        {active.day && <time className="ec-document-date" dateTime={active.day}>{dayLabel(active.day)}</time>}
        <DocumentStage files={files} activeIndex={activeIndex} onSelect={selectFile}/>
        <div className="ec-document-selection">
          <div className="ec-document-stepper" aria-label="Browse documents">
            <button type="button" aria-label="Previous document" onClick={() => selectFile((activeIndex + files.length - 1) % files.length)} disabled={files.length < 2}><ChevronLeft size={17}/></button>
            <span>{activeIndex + 1} / {files.length}</span>
            <button type="button" aria-label="Next document" onClick={() => selectFile((activeIndex + 1) % files.length)} disabled={files.length < 2}><ChevronRight size={17}/></button>
          </div>
          <div className="ec-document-identity" aria-live="polite">
            <h2>{active.attachment.name}</h2>
            <p>{active.mail.company}</p>
          </div>
          <button type="button" className="ec-button ec-secondary" onClick={() => onOpen(active.mail, active.attachment)}>
            Open document<ArrowUpRight size={15}/>
          </button>
        </div>
        <div className="ec-document-strip"><GalleryFileBrowser files={files} activeId={active.id} onSelect={setActiveId}/></div>
      </> : <EmptyState title="No documents in this view">Choose another file type or date to see more attachments.</EmptyState>}
    </div>
    {browsing && active && <CanvasModal title="Browse files" onClose={() => setBrowsing(false)}>
      <div className="ec-document-browser"><GalleryFileBrowser files={files} activeId={active.id} onSelect={id => { setActiveId(id); setBrowsing(false); }}/></div>
    </CanvasModal>}
  </section>;
}
