const DAY = 86400000;
let enOverlay = null;

// Adapt legacy mixed labels for display without changing the public data schema.
export function entryTypes(entry) {
  const types = [...new Set((entry.types || []).filter(type => !['奖学金', '研究岗位'].includes(type)))];
  if (types.length) return types;
  if (entry.types?.includes('研究岗位')) {
    const title = entry.title || '';
    if (/博士后|\bpost[\s-]?doc(?:toral|torate)?\b/i.test(title)) return ['博士后'];
    if (/研究助理|\bresearch\s+assistant\b/i.test(title)) return ['RA／研究助理'];
    if (/研究员|\bresearch\s+(?:fellow|scientist)\b/i.test(title)) return ['研究员'];
    return ['研究岗位（待细分）'];
  }
  return ['未注明学位/岗位'];
}
export function entryFunding(entry) { return entry.types?.includes('奖学金') ? ['奖学金'] : []; }
// Navigation groups are broader than the role labels retained on each card.
export function entryCategories(entry) {
  return [...new Set(entryTypes(entry).map(type => ['教职', '研究员'].includes(type) ? '教职／研究员' : type))];
}

const TYPE_LABELS_EN = {
  '硕士': "Master's",
  '博士': 'PhD',
  '奖学金': 'Scholarship',
  '教职': 'Faculty',
  '研究岗位': 'Research Role',
  '博士后': 'Postdoc',
  'RA／研究助理': 'RA / Research Assistant',
  '研究员': 'Researcher',
  '研究岗位（待细分）': 'Research Role (unspecified)',
  '未注明学位/岗位': 'Degree / Role unspecified',
  '教职／研究员': 'Faculty / Researcher',
};
const TIMELINE_LABELS = {
  application_verified_current: '已核具体轮次', application_verified_recurring: '已核年度规则',
  application_verified_rolling: '已核滚动规则', application_verified_position_based: '随岗位公告申请',
  official_not_announced: '官网明确尚未公布', unresolved_conflict: '信息有冲突，待确认',
  source_unavailable: '官网读取失败，待核实', not_found_in_checked_sources: '已查来源未找到时间',
  not_accepting: '本轮不招生', discontinued: '项目已停办', source_changed: '来源已变化，待复核',
};
const TIMELINE_LABELS_EN = {
  application_verified_current: 'Verified current cycle', application_verified_recurring: 'Verified annual rule',
  application_verified_rolling: 'Verified rolling rule', application_verified_position_based: 'Per job posting',
  official_not_announced: 'Officially not announced', unresolved_conflict: 'Conflicting info; pending review',
  source_unavailable: 'Official source fetch failed', not_found_in_checked_sources: 'No date found in checked sources',
  not_accepting: 'Not accepting this cycle', discontinued: 'Program discontinued', source_changed: 'Source changed; pending re-check',
};
const EVENT_LABELS = { application_open: '申请开放', application_deadline: '申请截止', funding_deadline: '资助截止', document_deadline: '材料／前置截止' };
const EVENT_LABELS_EN = { application_open: 'Applications open', application_deadline: 'Application deadline', funding_deadline: 'Funding deadline', document_deadline: 'Document / pre-application deadline' };

const hasCjk = (s) => /[\u4e00-\u9fff]/.test(String(s || ''));
const isEnLang = (lang) => lang === 'en';

function displayType(type, lang = 'zh') {
  return isEnLang(lang) ? (TYPE_LABELS_EN[type] || type) : type;
}
function displayCountry(country, lang = 'zh') {
  if (!isEnLang(lang)) return country;
  return (typeof window !== 'undefined' && window.GPAI18n) ? window.GPAI18n.countryEn(country) : country;
}
function displayTitle(entry, lang = 'zh') {
  if (!isEnLang(lang)) return entry.title;
  const opp = enOverlay?.opportunities?.[entry.parent_id || entry.id];
  if (opp?.title) return opp.title;
  if (typeof window !== 'undefined' && window.GPAI18n) return window.GPAI18n.translateProgramName(entry.title);
  return entry.title;
}
function displayIntake(text, lang = 'zh') {
  if (!isEnLang(lang) || !text) return text || '';
  return enOverlay?.intake_labels?.[text] || text;
}
function displayScope(text, lang = 'zh') {
  if (!isEnLang(lang) || !text) return text || '';
  return enOverlay?.event_scopes?.[text] || text;
}
function displayTimeText(text, lang = 'zh') {
  if (!isEnLang(lang) || !text) return text || '';
  return enOverlay?.event_time_texts?.[text] || text;
}
function displayDateNote(entry, lang = 'zh') {
  if (!isEnLang(lang)) return entry.date_note;
  if (entry._en_date_note) return entry._en_date_note;
  const opp = enOverlay?.opportunities?.[entry.parent_id || entry.id];
  if (opp?.date_note) return opp.date_note;
  if (enOverlay?.program_date_notes?.[entry.date_note]) return enOverlay.program_date_notes[entry.date_note];
  return entry.date_note;
}
function displayNote(entry, lang = 'zh') {
  if (!isEnLang(lang)) return entry.note;
  if (entry._en_note) return entry._en_note;
  const opp = enOverlay?.opportunities?.[entry.parent_id || entry.id];
  if (opp?.note) return opp.note;
  if (enOverlay?.program_notes?.[entry.note]) return enOverlay.program_notes[entry.note];
  return displayIntake(entry.note, lang);
}
function displayGap(text, lang = 'zh') {
  if (!isEnLang(lang) || !text) return text || '';
  return enOverlay?.common_gaps?.[text] || text;
}

export function timelineLabel(entry, lang = 'zh') {
  const table = isEnLang(lang) ? TIMELINE_LABELS_EN : TIMELINE_LABELS;
  return table[entry.timeline?.status] || '';
}
// Labels come from reviewed structured states, never from missing dates or prose guesses.
export function timingStatus(entry, lang = 'zh') {
  const en = isEnLang(lang);
  const state = entry.timeline?.status;
  let application = en
    ? { key: 'unverified', label: 'Unverified', detail: timelineLabel(entry, lang) || 'Reliable application timing evidence is missing' }
    : { key: 'unverified', label: '没核实到', detail: timelineLabel(entry) || '缺少可确认的申请时间依据' };
  if (state === 'official_not_announced') {
    application = en
      ? { key: 'not_announced', label: 'Not announced', detail: 'Official page states dates for this cycle are not yet published' }
      : { key: 'not_announced', label: '尚未公布', detail: '官网明确未公布本轮时间' };
  } else if (state === 'application_verified_rolling') {
    application = en
      ? { key: 'no_fixed', label: 'No fixed deadline', detail: 'Verified rolling admissions; may close early once full' }
      : { key: 'no_fixed', label: '没有固定截止', detail: '已核滚动申请规则；可能满额提前关闭' };
  } else if (state === 'application_verified_position_based') {
    application = en
      ? { key: 'position_based', label: 'Per job posting', detail: 'Each vacancy sets its own closing date' }
      : { key: 'position_based', label: '随岗位公告', detail: '各岗位有各自期限，不代表岗位没有截止' };
  } else if (state === 'application_verified_recurring') {
    application = en
      ? { key: 'annual', label: 'Annual cycle', detail: 'Verified annual pattern; see notes for target year and rounds' }
      : { key: 'annual', label: '年度轮次', detail: '已核年度规则，具体年份和节点见说明' };
  } else if (state === 'application_verified_current') {
    application = en
      ? { key: 'verified', label: 'Verified current dates', detail: 'Some dates verified; see notes for documents and eligibility' }
      : { key: 'verified', label: '已核本轮时间', detail: '已核部分日期；材料及资格限制仍请看说明' };
  } else if (['not_accepting', 'discontinued'].includes(state)) {
    application = { key: 'inactive', label: timelineLabel(entry, lang), detail: '' };
  } else if (!entry.timeline && entry.record_kind !== 'program') {
    if (entry.deadline) {
      application = en
        ? { key: 'verified', label: 'Verified date', detail: 'See source notes for verification date and historical status' }
        : { key: 'verified', label: '已核日期', detail: '核验日期与历史状态见来源说明' };
    } else if (entry.timing === 'annual') {
      application = en
        ? { key: 'annual', label: 'Annual reference', detail: 'Not a confirmed deadline for the current year' }
        : { key: 'annual', label: '年度轮次参考', detail: '不是本年度已确认截止日' };
    } else if (entry.timing === 'rolling') {
      application.detail = en ? 'Rolling clue found; current cycle rules still need verification' : '有滚动线索，本轮规则仍需核实';
    }
  }
  const fundingState = entry.timeline?.funding_timeline.status;
  const fundingLabels = en
    ? { verified: 'Partial dates / rules verified', not_announced: 'Not announced', unverified: 'Unverified', not_applicable: 'Not applicable', not_offered_by_programme: 'No dedicated program funding' }
    : { verified: '已核部分日期／规则', not_announced: '尚未公布', unverified: '没核实到', not_applicable: '不适用', not_offered_by_programme: '项目暂无专属资助' };
  const funding = fundingState ? {
    key: fundingState === 'not_announced' ? 'not_announced' : fundingState === 'unverified' ? 'unverified' : fundingState,
    label: fundingLabels[fundingState],
    detail: entry.timeline.funding_timeline.note || '',
  } : null;
  return { application, funding };
}
function statusSummary(entry, lang = 'zh') {
  const en = isEnLang(lang);
  const { application, funding } = timingStatus(entry, lang);
  if (en) {
    return `<strong>Application: ${escape(application.label)}</strong><small>${escape(application.detail)}</small>`
      + (funding ? `<strong>Funding: ${escape(funding.label)}</strong><small>${funding.key === 'verified' ? 'Evidence covers specific schemes only, not all possible funding.' : funding.key === 'not_announced' ? 'Verified as pending announcement; re-checked on refresh.' : funding.key === 'unverified' ? 'No reliable timing evidence confirmed yet; see notes.' : 'See application notes for scope.'}</small>` : '')
      + (entry.timeline?.gaps.length ? `<small class="calendar-gap">${entry.timeline.gaps.length} remaining note${entry.timeline.gaps.length === 1 ? '' : 's'} / gap${entry.timeline.gaps.length === 1 ? '' : 's'} — expand "Timeline &amp; Application Notes".</small>` : '');
  }
  return `<strong>申请：${escape(application.label)}</strong><small>${escape(application.detail)}</small>`
    + (funding ? `<strong>资助：${escape(funding.label)}</strong><small>${funding.key === 'verified' ? '仅部分方案已有依据，不代表全部资助已核清。' : funding.key === 'not_announced' ? '已核为待公布，后续继续复核。' : funding.key === 'unverified' ? '未确认可靠时间依据，具体原因见申请说明。' : '适用范围见申请说明。'}</small>` : '')
    + (entry.timeline?.gaps.length ? `<small class="calendar-gap">仍有 ${entry.timeline.gaps.length} 项说明／缺口，展开“时间线与申请说明”查看。</small>` : '');
}
export function timelineEvents(entry, lang = 'zh') {
  const timeline = entry.timeline;
  if (!timeline || ['source_changed', 'unresolved_conflict', 'not_accepting', 'discontinued'].includes(timeline.status)) return [];
  const applicationVerified = timeline.status.startsWith('application_verified_');
  const en = isEnLang(lang);
  const labels = en ? EVENT_LABELS_EN : EVENT_LABELS;
  return timeline.events.filter(event => event.date && event.kind !== 'application_open' && !event.is_historical
    && (applicationVerified || (event.kind === 'funding_deadline' && timeline.funding_timeline.status === 'verified'))).map((event, i) => {
    const scope = displayScope(event.scope, lang);
    const timeText = displayTimeText(event.time_text, lang);
    const formattedNote = `${labels[event.kind]} · ${scope}${timeText ? ' · ' + timeText : ''}`;
    return {
      ...entry, id: `${entry.id}-event-${i}`, parent_id: entry.id, deadline: event.date, timezone: event.timezone,
      deadline_at: event.deadline_at, timing: 'dated', source_url: event.source_url,
      date_note: formattedNote,
      _en_date_note: en ? formattedNote : undefined,
      note: displayIntake(entry.timeline.intake_label, lang),
      _en_note: en ? displayIntake(entry.timeline.intake_label, lang) : undefined,
      event_kind: event.kind,
    };
  });
}
export function displayEntry(entry, now = new Date(), status = '', lang = 'zh') {
  const all = timelineEvents(entry, lang);
  const events = ['past', 'upcoming'].includes(status) ? all.filter(e => deadlineState(e, now) === status) : all;
  if (!events.length && all.length) return displayEntry(entry, now, '', lang);
  if (!events.length) return entry;
  const next = sortEntries(events, 'countdown', 1, now, lang)[0];
  const prefix = isEnLang(lang) ? `Nearest verified node: ${next.date_note}` : `最近一个已核节点：${next.date_note}`;
  return { ...next, id: entry.id, note: entry.note, _en_note: undefined, date_note: prefix, _en_date_note: isEnLang(lang) ? prefix : undefined };
}
export function dateInZone(now, timezone) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: timezone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  return ['year', 'month', 'day'].map(key => parts.find(p => p.type === key).value).join('-');
}
export function sourceZoneLabel(entry) {
  if (!entry.timezone) return '';
  const when = entry.deadline || entry.date;
  if (!when && !entry.timezone.startsWith('Etc/')) return entry.timezone;
  const instant = when ? new Date(when + 'T12:00:00Z') : new Date();
  return new Intl.DateTimeFormat('zh-CN', { timeZone: entry.timezone, timeZoneName: 'shortOffset' }).formatToParts(instant).find(p => p.type === 'timeZoneName').value.replace('GMT', 'UTC');
}
export function daysRemaining(entry, now = new Date()) {
  if (!entry.deadline) return null;
  return Math.round((Date.parse(entry.deadline + 'T00:00:00Z') - Date.parse(dateInZone(now, entry.timezone) + 'T00:00:00Z')) / DAY);
}
export function deadlineState(entry, now = new Date()) {
  const days = daysRemaining(entry, now);
  if (days === null) return 'undated';
  if (entry.deadline_at && Date.parse(entry.deadline_at) <= now.getTime()) return 'past';
  return days < 0 ? 'past' : 'upcoming';
}
export function countdown(entry, now = new Date(), lang = 'zh') {
  const days = daysRemaining(entry, now);
  if (isEnLang(lang)) {
    if (days === null) return timelineLabel(entry, lang) || (entry.timing === 'annual' ? 'Annual cycle reference' : entry.timing === 'rolling' ? 'Rolling · Unverified' : 'Deadline unverified');
    if (deadlineState(entry, now) === 'past') return days < 0 ? `${Math.abs(days)}d ago` : 'Closing time passed';
    return days === 0 ? (entry.timezone ? 'Today (source local)' : '~Today') : `${entry.timezone ? '' : '~'}${days}d left`;
  }
  if (days === null) return timelineLabel(entry) || (entry.timing === 'annual' ? '年度轮次参考' : entry.timing === 'rolling' ? '滚动 · 待核实' : '截止日期未核实');
  if (deadlineState(entry, now) === 'past') return days < 0 ? `日期已过 ${Math.abs(days)} 天` : '截止时刻已过';
  return days === 0 ? (entry.timezone ? '来源当地今天' : '约在今天') : `${entry.timezone ? '还剩' : '约剩'} ${days} 天`;
}
export function sortEntries(entries, key = 'countdown', direction = 1, now = new Date(), lang = 'zh') {
  const locale = isEnLang(lang) ? 'en' : 'zh-CN';
  const text = (a, b) => a.localeCompare(b, locale, { numeric: true });
  return [...entries].sort((a, b) => {
    let result = 0;
    if (key === 'name') result = text(displayTitle(a, lang), displayTitle(b, lang));
    else if (key === 'country') result = text(displayCountry(a.country, lang), displayCountry(b.country, lang));
    else if (key === 'type') result = text(entryTypes(a).map(t => displayType(t, lang)).join(' / '), entryTypes(b).map(t => displayType(t, lang)).join(' / '));
    else {
      // Unknown dates always stay last, including reverse chronological order.
      if (!a.deadline || !b.deadline) return a.deadline ? -1 : b.deadline ? 1 : text(displayTitle(a, lang), displayTitle(b, lang));
      if (key === 'countdown') {
        const rank = e => deadlineState(e, now) === 'upcoming' ? 0 : 1;
        result = rank(a) - rank(b);
        if (!result) result = deadlineState(a, now) === 'upcoming'
          ? daysRemaining(a, now) - daysRemaining(b, now)
          : daysRemaining(b, now) - daysRemaining(a, now);
        if (!result && a.deadline_at && b.deadline_at) result = (Date.parse(a.deadline_at) - Date.parse(b.deadline_at)) * (deadlineState(a, now) === 'upcoming' ? 1 : -1);
      } else result = text(a.deadline, b.deadline);
    }
    return result * direction || text(displayTitle(a, lang), displayTitle(b, lang));
  });
}
export function filterEntries(entries, { query = '', kind = '', country = '', status = '', recordKind = '', review = '', gap = '' } = {}, now = new Date()) {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const countrySet = country ? country.split('\u0001') : null;
  return entries.filter(e => (!recordKind || (e.record_kind || 'opportunity') === recordKind)
    && (!kind || entryCategories(e).includes(kind))
    && (!countrySet || countrySet.includes(e.country))
    && (!status || deadlineState(e, now) === status)
    && (!review || (review === 'verified' ? e.timeline?.status.startsWith('application_verified_') : review === 'pending' ? e.timeline && !e.timeline.status.startsWith('application_verified_') && !['not_accepting', 'discontinued', 'official_not_announced'].includes(e.timeline.status) : e.timeline?.status === review))
    && (!gap || Object.values(timingStatus(e)).some(item => item?.key === gap))
    && words.every(w => {
      const enParts = enOverlay ? [
        displayTitle(e, 'en'),
        displayCountry(e.country, 'en'),
        entryTypes(e).map(t => displayType(t, 'en')).join(' '),
        entryFunding(e).map(t => displayType(t, 'en')).join(' '),
        displayDateNote(e, 'en'),
        displayNote(e, 'en'),
        e.timeline ? displayIntake(e.timeline.intake_label, 'en') : '',
      ] : [];
      return [e.title, e.country, entryTypes(e).join(' '), entryFunding(e).join(' '), e.note, e.source_url, e.timeline ? JSON.stringify(e.timeline) : '', ...enParts].join(' ').toLocaleLowerCase().includes(w);
    }));
}
const escape = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fundingBadge(entry, lang = 'zh') {
  return entryFunding(entry).map(label => isEnLang(lang)
    ? `<small>Funding: ${escape(displayType(label, lang))}</small>`
    : `<small>资助：${escape(label)}</small>`).join('');
}
function verifiedText(e, lang = 'zh') {
  if (isEnLang(lang)) {
    if (e.timeline) return `${timelineLabel(e, lang)} · ${e.timeline.checked_on}; Funding: ${timingStatus(e, lang).funding.label}`;
    if (e.record_kind === 'program') return `Program identity verified${e.verified_on ? ' · ' + e.verified_on : ' · date not recorded'}; check current admissions separately`;
    return `${e.verification === 'live' ? 'Official page checked' : 'Historical evidence'} ${e.verified_on}${e.verification === 'live' ? '' : ' · current status pending'}`;
  }
  if (e.timeline) return `${timelineLabel(e)} · ${e.timeline.checked_on}；资助：${timingStatus(e).funding.label}`;
  if (e.record_kind === 'program') return `项目身份已核${e.verified_on ? ' · ' + e.verified_on : ' · 核验日期未记'}；本轮招生另核`;
  return `${e.verification === 'live' ? '官网已复核' : '历史证据'} ${e.verified_on}${e.verification === 'live' ? '' : ' · 当前状态待核实'}`;
}
function timelineDetails(e, lang = 'zh') {
  const en = isEnLang(lang);
  const t = e.timeline;
  if (!t) return `<small>${escape(displayNote(e, lang))}</small>`;
  const link = url => `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer">${en ? 'Official source ↗' : '官方依据 ↗'}</a>`;
  const labels = en ? EVENT_LABELS_EN : EVENT_LABELS;
  const intakeText = displayIntake(t.intake_label, lang);
  const eventsHtml = t.events.length
    ? `<ul class="timeline-events">${t.events.map(v => {
      const timeText = displayTimeText(v.time_text, lang);
      const scopeText = displayScope(v.scope, lang);
      const dateStr = v.date || timeText || (en ? 'Date not announced' : '日期未公布');
      const hist = v.is_historical ? (en ? ' (Historical cycle)' : '（历史轮次）') : '';
      return `<li><strong>${escape(labels[v.kind])} · ${escape(dateStr)}${hist}</strong><small>${escape(scopeText)}${v.date && timeText ? ' · ' + escape(timeText) : ''}${v.timezone ? ' · ' + escape(sourceZoneLabel(v)) : ''} · ${link(v.source_url)}</small></li>`;
    }).join('')}</ul>`
    : '';
  const fundingNoteRaw = t.funding_timeline.note || '';
  const fundingNote = en ? (fundingNoteRaw || 'No standalone funding schedule verified yet.') : (fundingNoteRaw || '尚未核实单独资助日程。');
  const gapsTranslated = t.gaps.map(g => displayGap(g, lang));
  const hasRawAuditCjk = en && (
    t.rules.some(r => hasCjk(r.text))
    || hasCjk(fundingNote)
    || gapsTranslated.some(g => hasCjk(g))
  );
  const rawAuditNotice = hasRawAuditCjk
    ? '<p class="calendar-muted">Detailed review rules and funding excerpts below are shown in their original Chinese audit text. Check the linked official source for primary wording.</p>'
    : '';
  return `<p>${escape(intakeText)}</p><p><strong>${escape(timelineLabel(e, lang))}</strong></p>`
    + eventsHtml
    + rawAuditNotice
    + t.rules.map(r => `<p>${escape(r.text)} ${link(r.source_url)}</p>`).join('')
    + `<p><strong>${en ? 'Funding: ' : '资助：'}${escape(timingStatus(e, lang).funding.label)}</strong> · ${escape(fundingNote)} ${t.funding_timeline.source_urls.map(link).join(' ')}</p>`
    + (gapsTranslated.length ? `<p><strong>${en ? 'Pending verification: ' : '尚待确认'}</strong>${gapsTranslated.map(escape).join(en ? '; ' : '；')}</p>` : '');
}
if (typeof document !== 'undefined') {
  const $ = s => document.querySelector(s);
  const i18n = window.GPAI18n;
  const currentLang = () => (i18n?.isEn() ? 'en' : 'zh');
  let calendarData = null;
  let loadErrorMsg = null;
  let entries = [], month = new Date().getMonth(), year = new Date().getFullYear(), selectedDay = '', sortKey = 'countdown', direction = 1;

  // Preserve canonical Chinese filter values on #kind-filter before any display translation.
  const kindSelect = $('#kind-filter');
  if (kindSelect) {
    [...kindSelect.options].forEach(opt => {
      if (!opt.hasAttribute('value')) opt.value = opt.textContent;
    });
  }

  if (i18n) {
    i18n.registerStatic([
      { title: 'Game Program Application Calendar · Game Program Atlas' },
      { selector: '.calendar-intro .guide-kicker', en: 'Games · Interactive Media · Adjacent Research Fields' },
      { selector: '.calendar-intro h1', en: 'Application Calendar' },
      { selector: '.calendar-intro > p:nth-of-type(2)', en: "Check upcoming deadlines first, then browse all opportunities. Covers five categories: Master's, PhD, RA / Research Assistant, Postdoc, and Faculty / Researcher. Scholarships and funding are tagged on each relevant entry." },
      { selector: '.calendar-intro > p:nth-of-type(5)', en: '"Not announced" = official page states dates are pending; "No fixed deadline" = verified rolling admissions; "Unverified" = reliable evidence is missing, unreadable, or conflicting. These three states are never merged. Undated programs remain in the table below and are excluded from calendar cells. Application and funding timelines appear separately; Radar refreshes continue reviewing evidence and sync only verifiable public facts.' },
      { selector: '.calendar-filters', attr: 'aria-label', en: 'Search and filters' },
      { selector: '.calendar-search', textNodeIndex: 0, en: 'Search' },
      { selector: '#calendar-search', attr: 'placeholder', en: 'Title, university, country, or keyword' },
      { selector: '.calendar-filters label:nth-of-type(2)', textNodeIndex: 0, en: 'Type' },
      { selector: '.calendar-filters label:nth-of-type(3)', textNodeIndex: 0, en: 'Region' },
      { selector: '.calendar-filters label:nth-of-type(4)', textNodeIndex: 0, en: 'Record Type' },
      { selector: '#record-filter option[value=""]', en: 'All records' },
      { selector: '#record-filter option[value="program"]', en: 'Long-term degree programs' },
      { selector: '#record-filter option[value="opportunity"]', en: 'Specific rounds / roles' },
      { selector: '.calendar-filters label:nth-of-type(5)', textNodeIndex: 0, en: 'Date Status' },
      { selector: '#status-filter option[value=""]', en: 'All statuses' },
      { selector: '#status-filter option[value="upcoming"]', en: 'Upcoming' },
      { selector: '#status-filter option[value="past"]', en: 'Past' },
      { selector: '#status-filter option[value="undated"]', en: 'No confirmed date' },
      { selector: '.calendar-filters label:nth-of-type(6)', textNodeIndex: 0, en: 'Timing Gap' },
      { selector: '#gap-filter option[value=""]', en: 'All timing states' },
      { selector: '#gap-filter option[value="not_announced"]', en: 'Not announced (application or funding)' },
      { selector: '#gap-filter option[value="no_fixed"]', en: 'No fixed deadline (rolling)' },
      { selector: '#gap-filter option[value="unverified"]', en: 'Unverified (application or funding)' },
      { selector: '#gap-filter option[value="position_based"]', en: 'Per job posting' },
      { selector: '#gap-filter option[value="annual"]', en: 'Annual cycle reference' },
      { selector: '.calendar-filters label:nth-of-type(7)', textNodeIndex: 0, en: 'Timeline Review' },
      { selector: '#review-filter option[value=""]', en: 'All review states' },
      { selector: '#review-filter option[value="verified"]', en: 'Verified date or rule' },
      { selector: '#review-filter option[value="pending"]', en: 'Pending verification' },
      { selector: '#review-filter option[value="official_not_announced"]', en: 'Officially not announced' },
      { selector: '#review-filter option[value="not_accepting"]', en: 'Not accepting this cycle' },
      { selector: '#review-filter option[value="discontinued"]', en: 'Program discontinued' },
      { selector: '#clear-filters', en: 'Clear filters' },
      { selector: '.calendar-overview', attr: 'aria-label', en: 'Deadline overview' },
      { selector: '#month-prev', attr: 'aria-label', en: 'Previous month' },
      { selector: '#month-today', en: 'This month' },
      { selector: '#month-next', attr: 'aria-label', en: 'Next month' },
      { selector: '.month-panel > .calendar-muted', en: 'Ordered by local date at the source; click a marked date to view deadlines.' },
      { selector: '.weekdays span:nth-child(1)', en: 'Mon' },
      { selector: '.weekdays span:nth-child(2)', en: 'Tue' },
      { selector: '.weekdays span:nth-child(3)', en: 'Wed' },
      { selector: '.weekdays span:nth-child(4)', en: 'Thu' },
      { selector: '.weekdays span:nth-child(5)', en: 'Fri' },
      { selector: '.weekdays span:nth-child(6)', en: 'Sat' },
      { selector: '.weekdays span:nth-child(7)', en: 'Sun' },
      { selector: '#agenda-reset', en: 'Show upcoming' },
      { selector: '#all-title', en: 'All Programs & Opportunities' },
      { selector: '.all-heading > label', textNodeIndex: 0, en: 'Sort by' },
      { selector: '#calendar-sort option[value="countdown"]', en: 'Countdown · Soonest first' },
      { selector: '#calendar-sort option[value="countdown-desc"]', en: 'Countdown · Reverse' },
      { selector: '#calendar-sort option[value="date-asc"]', en: 'Deadline · Earliest first' },
      { selector: '#calendar-sort option[value="date-desc"]', en: 'Deadline · Latest first' },
      { selector: '#calendar-sort option[value="name-asc"]', en: 'Name · A–Z' },
      { selector: '#calendar-sort option[value="name-desc"]', en: 'Name · Z–A' },
      { selector: '#calendar-sort option[value="country"]', en: 'Country / Region · A–Z' },
      { selector: '#calendar-sort option[value="country-desc"]', en: 'Country / Region · Z–A' },
      { selector: '#calendar-sort option[value="type"]', en: 'Type · A–Z' },
      { selector: '#calendar-sort option[value="type-desc"]', en: 'Type · Z–A' },
      { selector: '.calendar-table-section > .calendar-muted', en: 'The table includes all cataloged degree programs plus verified application rounds and roles; it is not a complete global directory. Undated entries remain listed; scroll horizontally to view all columns.' },
      { selector: '.calendar-table-scroll', attr: 'aria-label', en: 'All opportunities table, horizontally scrollable' },
      { selector: 'th[data-sort="name"] button', en: 'Opportunity ↕' },
      { selector: '.calendar-table thead th:nth-child(2)', en: 'Application & Funding Status' },
      { selector: 'th[data-sort="type"] button', en: 'Type ↕' },
      { selector: 'th[data-sort="country"] button', en: 'Region ↕' },
      { selector: 'th[data-sort="date"] button', en: 'Nearest Deadline Node ↕' },
      { selector: 'th[data-sort="countdown"] button', en: 'Countdown ↕' },
      { selector: '.calendar-table thead th:nth-child(7)', en: 'Source & Verification' },
      { selector: '#calendar-empty', en: 'No opportunities match the current filters. Try different keywords or clear filters.' },
      { selector: '.calendar-footer p:nth-of-type(1)', en: 'The calendar shows verified application, funding, and document deadlines; the table shows the nearest verified node—expand any row to inspect all rounds and eligibility scopes. An upcoming date does not guarantee open seats. When only a date is verified, no closing hour is invented. Rolling admissions, annual references, and unverified dates are kept out of calendar cells; independently verified funding deadlines still appear before admission dates are announced. Confirm availability, extensions, and round rules on the original official notice.' },
      { selector: '.calendar-footer p:nth-of-type(2)', html: 'Compiles public admissions and job facts only; contains no personal evaluations, application plans, contact logs, or private notes. <a href="application-calendar.json">Download public data</a> · <a href="index.html">Back to Atlas</a>' },
    ]);
  }

  function updateKindFilterLabels() {
    const lang = currentLang();
    if (!kindSelect) return;
    [...kindSelect.options].forEach(opt => {
      if (!opt.value) opt.textContent = lang === 'en' ? 'All types' : '全部类型';
      else opt.textContent = displayType(opt.value, lang);
    });
  }

  function rebuildCountryFilter() {
    const select = $('#country-filter');
    if (!select) return;
    const prevValue = select.value;
    const lang = currentLang();
    select.replaceChildren();
    const allOpt = document.createElement('option');
    allOpt.value = '';
    allOpt.textContent = lang === 'en' ? 'All regions' : '全部地区';
    select.append(allOpt);
    if (lang === 'en') {
      const grouped = new Map();
      for (const e of entries) {
        const label = displayCountry(e.country, 'en');
        if (!grouped.has(label)) grouped.set(label, new Set());
        grouped.get(label).add(e.country);
      }
      for (const [label, raws] of [...grouped.entries()].sort((a, b) => a[0].localeCompare(b[0], 'en'))) {
        const option = document.createElement('option');
        option.value = [...raws].sort().join('\u0001');
        option.textContent = label;
        select.append(option);
      }
    } else {
      for (const country of [...new Set(entries.map(e => e.country))].sort((a, b) => a.localeCompare(b, 'zh-CN'))) {
        const option = document.createElement('option');
        option.value = country;
        option.textContent = country;
        select.append(option);
      }
    }
    if (prevValue && [...select.options].some(o => o.value === prevValue)) {
      select.value = prevValue;
    } else if (prevValue) {
      const prevParts = new Set(prevValue.split('\u0001'));
      const matched = [...select.options].find(o => o.value && o.value.split('\u0001').some(v => prevParts.has(v)));
      if (matched) select.value = matched.value;
    }
  }

  function renderMetaNotes() {
    const lang = currentLang();
    const en = lang === 'en';
    if (!calendarData) {
      if (loadErrorMsg) {
        $('#snapshot-note').textContent = en
          ? `${loadErrorMsg}. Refresh to retry. Data failed to load and must not be treated as zero opportunities.`
          : `${loadErrorMsg}，请刷新重试。当前没有成功加载数据，不能视为没有机会。`;
      } else {
        $('#snapshot-note').textContent = en ? 'Loading public application data...' : '正在读取公开申请信息…';
      }
      return;
    }
    const data = calendarData;
    const syncNote = data.sync_summary
      ? (en
        ? ` · Synced from Opportunity Radar (${data.sync_summary.pending_cycles} additional leads pending review and not yet public)`
        : ` · 来自机会雷达同步，另有 ${data.sync_summary.pending_cycles} 条线索待核实、尚未公开`)
      : '';
    const coverage = data.catalog_coverage;
    $('#coverage-note').textContent = coverage
      ? (en
        ? `Lists all ${coverage.phd} PhD programs and ${coverage.master} Master's programs from the catalog, plus ${coverage.opportunities} specific application rounds, scholarships, and roles. Rounds may belong to cataloged programs and are not counted as new degrees.`
        : `完整列出 ${coverage.phd} 个博士项目、${coverage.master} 个硕士项目；另有 ${coverage.opportunities} 条具体申请轮次、奖学金或岗位。轮次可能属于已有项目，不计作新的学位项目。`)
      : '';
    const timelineRows = entries.filter(e => e.timeline);
    if (timelineRows.length) {
      const verified = timelineRows.filter(e => e.timeline.status.startsWith('application_verified_')).length;
      $('#timeline-note').textContent = en
        ? `${timelineRows.length} programs have item-level timeline checks, of which ${verified} have verified dates or application rules; others show unannounced, closed, conflicting, or unverified notices. Applications and funding are labeled separately; verified rules do not guarantee every deadline is known.`
        : `${timelineRows.length} 个项目已有逐项核查记录，其中 ${verified} 个核到具体日期或申请规则；其余查看各项的待公布、停招、冲突或未核实说明。申请与资助分别标注，核到规则不代表所有节点齐全。`;
    }
    $('#snapshot-note').textContent = en
      ? `Updated ${data.updated_on} · ${entries.length} public program and opportunity records · Each entry shows its own verification date; historical evidence is preserved if a source fails to load.${syncNote}`
      : `整理于 ${data.updated_on} · ${entries.length} 条公开项目与机会记录 · 各条目分别标注核查日期；读取失败时保留历史证据。${syncNote}`;
  }

  const filters = () => ({ query: $('#calendar-search').value, kind: $('#kind-filter').value, country: $('#country-filter').value, status: $('#status-filter').value, recordKind: $('#record-filter').value, review: $('#review-filter').value, gap: $('#gap-filter').value });
  function render() {
    const lang = currentLang();
    const en = lang === 'en';
    const expanded = new Set([...document.querySelectorAll('#calendar-rows tr')].filter(row => row.querySelector('details[open]')).map(row => row.dataset.entry));
    const active = document.activeElement, activeRow = active?.closest('#calendar-rows tr');
    const focusRow = activeRow?.dataset.entry, focusIndex = activeRow ? [...activeRow.querySelectorAll('a, summary')].indexOf(active) : -1;
    const focusDay = active?.closest('[data-day]')?.dataset.day;
    const now = new Date(), selection = filters();
    const scoped = filterEntries(entries.map(e => displayEntry(e, now, selection.status, lang)), { ...selection, status: '' }, now);
    const filtered = filterEntries(scoped, { status: selection.status }, now), sorted = sortEntries(filtered, sortKey, direction, now, lang);
    const visibleEvents = scoped.flatMap(e => e.timeline ? timelineEvents(e, lang) : e.deadline ? [e] : []).filter(e => !selection.status || deadlineState(e, now) === selection.status);
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    $('#month-title').textContent = en
      ? new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long' }).format(new Date(year, month, 1))
      : `${year} 年 ${month + 1} 月`;
    const first = (new Date(year, month, 1).getDay() + 6) % 7, count = new Date(year, month + 1, 0).getDate();
    let grid = Array(first).fill('<div class="calendar-day is-blank" aria-hidden="true"></div>');
    const localToday = dateInZone(now, Intl.DateTimeFormat().resolvedOptions().timeZone);
    for (let day = 1; day <= count; day++) {
      const date = `${prefix}-${String(day).padStart(2, '0')}`, events = visibleEvents.filter(e => e.deadline === date);
      const classes = `calendar-day${events.length ? ' has-events' : ''}${date === localToday ? ' is-today' : ''}`;
      const badge = en
        ? `<span class="day-event">${events.length} <span class="day-label">${events.length === 1 ? 'deadline' : 'deadlines'}</span></span>`
        : `<span class="day-event">${events.length} 个<span class="day-label">节点</span></span>`;
      const content = `<span>${day}</span>${events.length ? badge : ''}`;
      const ariaLabel = en
        ? `${date}, ${events.length} deadline${events.length === 1 ? '' : 's'}`
        : `${date}，${events.length} 个截止节点`;
      grid.push(events.length ? `<button type="button" class="${classes}" data-day="${date}" aria-pressed="${date === selectedDay}" aria-label="${ariaLabel}">${content}</button>` : `<div class="${classes}">${content}</div>`);
    }
    while (grid.length % 7) grid.push('<div class="calendar-day is-blank" aria-hidden="true"></div>');
    $('#month-grid').innerHTML = grid.join('');
    const agenda = selectedDay ? visibleEvents.filter(e => e.deadline === selectedDay) : sortEntries(visibleEvents.filter(e => deadlineState(e, now) === 'upcoming'), 'countdown', 1, now, lang).slice(0, 5);
    $('#agenda-title').textContent = selectedDay
      ? (en ? `Deadlines on ${selectedDay}` : `${selectedDay} 截止`)
      : (en ? 'Upcoming Deadlines' : '最近截止');
    $('#agenda-reset').hidden = !selectedDay;
    $('#deadline-agenda').innerHTML = agenda.length
      ? agenda.map(e => `<article class="agenda-card"><p class="agenda-date">${escape(e.deadline)} · ${escape(countdown(e, now, lang))}</p><h3><a href="${escape(e.source_url)}" target="_blank" rel="noopener noreferrer">${escape(displayTitle(e, lang))}</a></h3>${fundingBadge(e, lang)}<p class="calendar-muted">${escape(displayCountry(e.country, lang))} · ${escape(entryTypes(e).map(t => displayType(t, lang)).join(' / '))}</p><p class="calendar-muted">${escape(verifiedText(e, lang))}</p><p class="calendar-muted">${escape(displayDateNote(e, lang))} ${escape(displayNote(e, lang))}</p></article>`).join('')
      : `<p class="calendar-muted">${en ? 'No confirmed upcoming deadlines match the current filters. Undated opportunities remain in the table below.' : '当前筛选下没有已知的近期截止日期。无确定日期的机会仍可在下表查看。'}</p>`;
    const undatedCount = filtered.filter(e => !e.deadline).length;
    $('#result-count').textContent = en
      ? `Showing ${filtered.length} / ${entries.length} items · ${undatedCount} without confirmed date`
      : `显示 ${filtered.length} / ${entries.length} 项 · ${undatedCount} 项无确定日期`;
    $('#calendar-empty').hidden = filtered.length > 0;
    $('#calendar-rows').innerHTML = sorted.map(e => {
      const recordLabel = e.record_kind === 'program'
        ? (en ? 'Long-term degree program' : '长期学位项目')
        : (en ? 'Specific round / role' : '具体轮次／岗位');
      const relationLabel = e.relation === 'game'
        ? (en ? 'Game-related' : '游戏相关')
        : e.relation === 'catalog'
          ? (en ? 'Catalog verified program' : '目录内已核项目')
          : (en ? 'Adjacent field' : '相邻方向');
      const detailsSummary = e.timeline
        ? (en ? 'Timeline & Application Notes' : '时间线与申请说明')
        : (en ? 'Application Notes' : '申请说明');
      const datePrimary = e.deadline || timelineLabel(e, lang) || (e.timing === 'annual' ? (en ? 'Annual cycle reference' : '年度轮次参考') : e.timing === 'rolling' ? (en ? 'Rolling admissions' : '滚动招募') : (en ? 'Deadline unverified' : '截止日期未核实'));
      const dateSecondary = e.timeline && !e.deadline ? displayIntake(e.timeline.intake_label, lang) : displayDateNote(e, lang);
      const tzLine = e.deadline ? `<small>${escape(sourceZoneLabel(e) || (en ? 'Timezone unspecified; countdown estimated in UTC' : '时区未注明，倒计时按 UTC 日期粗估'))}</small>` : '';
      return `<tr data-entry="${escape(e.id)}"${selectedDay && (selectedDay === e.deadline || timelineEvents(e, lang).some(v => v.deadline === selectedDay)) ? ' class="is-highlighted"' : ''}><td><strong><a href="${escape(e.source_url)}" target="_blank" rel="noopener noreferrer">${escape(displayTitle(e, lang))}</a></strong>${fundingBadge(e, lang)}<small>${recordLabel} · ${relationLabel}</small><div class="mobile-timing">${statusSummary(e, lang)}</div><details><summary>${detailsSummary}</summary>${timelineDetails(e, lang)}</details></td><td class="calendar-status">${statusSummary(e, lang)}</td><td>${entryTypes(e).map(t => `<span class="calendar-tag">${escape(displayType(t, lang))}</span>`).join('')}</td><td>${escape(displayCountry(e.country, lang))}</td><td>${escape(datePrimary)}<small>${escape(dateSecondary)}</small>${tzLine}</td><td>${escape(countdown(e, now, lang))}</td><td><a href="${escape(e.source_url)}" target="_blank" rel="noopener noreferrer">${en ? 'View official source ↗' : '查看官方来源 ↗'}</a><small>${escape(verifiedText(e, lang))}</small></td></tr>`;
    }).join('');
    document.querySelectorAll('#calendar-rows tr').forEach(row => {
      if (expanded.has(row.dataset.entry)) row.querySelector('details').open = true;
      if (row.dataset.entry === focusRow && focusIndex >= 0) row.querySelectorAll('a, summary')[focusIndex]?.focus({ preventScroll: true });
    });
    if (focusDay) [...document.querySelectorAll('[data-day]')].find(button => button.dataset.day === focusDay)?.focus({ preventScroll: true });
    document.querySelectorAll('th[data-sort]').forEach(th => th.setAttribute('aria-sort', th.dataset.sort === sortKey ? direction === 1 ? 'ascending' : 'descending' : 'none'));
  }

  updateKindFilterLabels();
  renderMetaNotes();
  if (i18n) {
    i18n.onChange(() => {
      updateKindFilterLabels();
      if (entries.length) rebuildCountryFilter();
      renderMetaNotes();
      if (entries.length) render();
    });
  }

  $('#month-grid').addEventListener('click', event => { const button = event.target.closest('[data-day]'); if (button) { selectedDay = selectedDay === button.dataset.day ? '' : button.dataset.day; render(); } });
  for (const [id, offset] of [['month-prev', -1], ['month-next', 1]]) $(`#${id}`).addEventListener('click', () => { const date = new Date(year, month + offset, 1); year = date.getFullYear(); month = date.getMonth(); selectedDay = ''; render(); });
  $('#month-today').addEventListener('click', () => { const today = new Date(); year = today.getFullYear(); month = today.getMonth(); selectedDay = ''; render(); });
  $('#agenda-reset').addEventListener('click', () => { selectedDay = ''; render(); });
  for (const id of ['calendar-search', 'kind-filter', 'country-filter', 'status-filter', 'record-filter', 'review-filter', 'gap-filter']) $(`#${id}`).addEventListener(id === 'calendar-search' ? 'input' : 'change', () => { selectedDay = ''; render(); });
  $('#clear-filters').addEventListener('click', () => { for (const id of ['calendar-search', 'kind-filter', 'country-filter', 'status-filter', 'record-filter', 'review-filter', 'gap-filter']) $(`#${id}`).value = ''; selectedDay = ''; render(); });
  $('#calendar-sort').addEventListener('change', () => { const [key, order] = $('#calendar-sort').value.split('-'); sortKey = key; direction = order === 'desc' ? -1 : 1; render(); });
  document.querySelectorAll('th[data-sort] button').forEach(button => button.addEventListener('click', () => { const key = button.parentElement.dataset.sort; direction = key === sortKey ? -direction : 1; sortKey = key; const value = ['name', 'date'].includes(key) ? `${key}-${direction === 1 ? 'asc' : 'desc'}` : key; $('#calendar-sort').value = direction === -1 && !['name', 'date'].includes(key) ? `${key}-desc` : value; render(); }));

  Promise.all([
    fetch('application-calendar.json', { cache: 'no-cache' }).then(response => { if (!response.ok) throw new Error(currentLang() === 'en' ? 'Failed to load public data' : '公开数据读取失败'); return response.json(); }),
    fetch('calendar-i18n-en.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : null)).catch(() => null),
  ]).then(([data, overlay]) => {
    if (data.schema !== 'gpa-application-calendar/v1' || !Array.isArray(data.entries)) throw new Error(currentLang() === 'en' ? 'Invalid public data format' : '公开数据格式不正确');
    enOverlay = overlay && overlay.schema === 'gpa-calendar-i18n-en/v1' ? overlay : null;
    calendarData = data;
    entries = data.entries;
    rebuildCountryFilter();
    renderMetaNotes();
    render();
    setInterval(render, 60000);
  }).catch(error => {
    loadErrorMsg = error.message;
    renderMetaNotes();
  });
}
