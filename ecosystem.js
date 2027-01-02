import { ecosystemUrl, parseEcosystem, activityLabel } from './ecosystem-contract.mjs?v=20261014-evidence';
const root = document.querySelector('[data-ecosystem]');
if (root) {
  const i18n = window.GPAI18n;
  const isEn = () => Boolean(i18n?.isEn());
  const form = root.querySelector('[data-filters]');
  const field = (name) => form.elements.namedItem(name);
  const results = root.querySelector('[data-ecosystem-results]');
  const count = root.querySelector('[data-result-count]');
  const error = root.querySelector('[data-ecosystem-error]');
  const retry = root.querySelector('[data-retry]');
  const snapshot = root.querySelector('[data-snapshot]');
  let data;
  let lastError = null;
  let host = null;
  const statusLabels = {
    zh: { verified: '已核身份', partial: '部分核实', historical: '历史记录', planned: '拟建', source_unavailable: '来源暂不可核' },
    en: { verified: 'Verified identity', partial: 'Partially verified', historical: 'Historical record', planned: 'Planned', source_unavailable: 'Source unavailable' },
  };
  const make = (tag, text) => { const el = document.createElement(tag); el.textContent = text; return el; };
  const source = (label, url) => { const a = document.createElement('a'); a.textContent = label; a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; return a; };
  const navigate = (label, kind, id) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', () => { form.reset(); field('kind').value = kind; host = id; render(); form.scrollIntoView({ block: 'start' }); });
    return button;
  };

  if (i18n) {
    i18n.registerStatic([
      { title: 'Game Research Organizations & Degree Programs · Game Program Atlas' },
      { selector: '.ecosystem-heading .plain-label', en: 'Research Ecosystem' },
      { selector: '.ecosystem-heading h1', en: 'Research Centres, Institutions & Degree Programs' },
      { selector: '.ecosystem-heading > p:nth-of-type(2)', en: 'Find research centres by topic, then inspect related institutions and degree routes. Listing does not mean open admissions, and a centre does not necessarily award degrees.' },
      { selector: '.ecosystem-heading > p:nth-of-type(3)', en: 'The directory includes labs, research groups, research networks, and departments or archives with explicit game-research mandates. Distinct units within one university may appear separately; entry count does not equal university count.' },
      { selector: '[data-filters]', attr: 'aria-label', en: 'Research ecosystem filters' },
      { selector: '#ecosystem-kind-label', en: 'View' },
      { selector: 'select[name="kind"] option[value="centres"]', en: 'Research Centres' },
      { selector: 'select[name="kind"] option[value="organizations"]', en: 'Institutions & Degree Programs' },
      { selector: '.ecosystem-query', textNodeIndex: 0, en: 'Search' },
      { selector: '.ecosystem-query input', attr: 'placeholder', en: 'Centre, institution, or research topic' },
      { selector: '#ecosystem-country-label', en: 'Country / Region' },
      { selector: '#ecosystem-topic-label', en: 'Centre Topic' },
      { selector: '[data-filters] button[type="reset"]', en: 'Clear filters' },
      { selector: '[data-retry]', en: 'Reload directory' },
      { selector: '.ecosystem-notes p:nth-of-type(1)', en: 'Maintained by Game Program Atlas using the same public data as the institution map and application calendar.' },
      { selector: '.ecosystem-notes p:nth-of-type(2)', en: '"Verified identity" means an official page supports the organization\'s identity; it does not confirm recent activity, complete rosters, PhD supervision, or open admissions. Dated activity material does not confirm current activity; unreviewed records remain unknown. Historical, planned, and source-unavailable records are labeled separately. Topic tags are for browsing and do not indicate personal suitability.' },
      { selector: '.ecosystem-notes a[href^="research-ecosystem.json"]', en: 'Download public dataset' },
      { selector: '.ecosystem-notes a[href^="data-sources.html"]', en: 'Sources & inclusion criteria' },
      { selector: '.ecosystem-notes a[href^="index.html"]', en: 'Institution map ↗' },
    ]);
  }

  function updateSnapshotText() {
    const en = isEn();
    if (data) {
      snapshot.textContent = en
        ? `Cataloging ${data.centres.length} centres, ${data.organizations.length} institutions, and ${data.programs.length} degree programs. Centres published ${data.generated_at.slice(0, 10)}; degree catalog ${data.catalog_generated_at.slice(0, 10)}. This is not a complete global total.`
        : `已收录 ${data.centres.length} 个中心、${data.organizations.length} 个机构、${data.programs.length} 个学位项目。中心发布 ${data.generated_at.slice(0, 10)}；学位目录 ${data.catalog_generated_at.slice(0, 10)}。这不是全球总量。`;
    } else if (lastError !== null) {
      snapshot.textContent = en ? 'Public directory unavailable; data version unknown.' : '公共目录暂不可用，数据版本未知。';
      count.textContent = en ? 'Directory unavailable; record count unknown.' : '目录暂不可用，收录数量未知。';
      error.textContent = en
        ? `Failed to load public directory (${lastError}). Retry or use the data links below.`
        : `公开目录读取失败（${lastError}），请重试或使用下方数据入口。`;
    } else {
      snapshot.textContent = en ? 'Loading public directory...' : '正在读取公共目录…';
      count.textContent = en ? 'Loading public directory...' : '正在读取公共目录…';
    }
  }

  function updateSelectLabels() {
    const en = isEn();
    const countrySelect = field('country');
    if (countrySelect?.options[0]) countrySelect.options[0].textContent = en ? 'All regions' : '全部地区';
    const topicSelect = field('topic');
    if (topicSelect?.options[0]) topicSelect.options[0].textContent = en ? 'All topics' : '全部方向';
  }

  function render() {
    if (!data) return;
    const en = isEn();
    const status = en ? statusLabels.en : statusLabels.zh;
    const isCentre = field('kind').value === 'centres';
    field('topic').disabled = !isCentre;
    const q = field('q').value.trim().toLocaleLowerCase();
    const country = field('country').value;
    const topic = field('topic').value;
    const fragment = document.createDocumentFragment();
    let shown = 0;
    if (isCentre) for (const row of data.centres) {
      const displayName = i18n ? i18n.translateCentreName(row.name) : row.name;
      const displayHost = i18n ? i18n.translateCentreHost(row.host_label) : row.host_label;
      const hay = [row.name, displayName, row.host_label, displayHost, row.country, ...row.topics].join(' ').toLocaleLowerCase();
      if ((host && row.host_organization_id !== host) || (country && row.country !== country) || (topic && !row.topics.includes(topic)) || !hay.includes(q)) continue;
      shown++;
      const card = make('article', '');
      card.dataset.centreId = row.id;
      const countryText = en && i18n ? i18n.translateCountry(row.country) : row.country;
      card.append(make('p', `${countryText} · ${status[row.identity_status]}`), make('h2', displayName));
      card.append(make('p', displayHost));
      card.append(make('p', activityLabel(row, en ? 'en' : 'zh')));
      if (row.activity_source_url) {
        card.append(source(
          en ? `Activity material${row.activity_as_of ? ` · ${row.activity_as_of}` : ''} ↗` : `活动材料${row.activity_as_of ? ` · ${row.activity_as_of}` : ''} ↗`,
          row.activity_source_url,
        ));
      }
      if (row.research_character === 'game_related_interdisciplinary') {
        card.append(make('p', en ? 'Interdisciplinary game-related research' : '游戏相关交叉研究'));
      }
      if (row.topics.length) card.append(make('p', row.topics.map((t) => t.replaceAll('_', ' ')).join(' / ')));
      card.append(
        source(en ? 'Official source ↗' : '官方来源 ↗', row.source_url),
        make('p', en
          ? `Identity checked: ${row.verified_at.slice(0, 10)}; does not verify recent activity; check admissions and degree routes separately.`
          : `身份核查：${row.verified_at.slice(0, 10)}；不代表近期活动已核；招生与学位承接需另核。`),
      );
      if (row.host_organization_id) {
        card.append(navigate(en ? 'View linked institution & degree programs' : '查看关联机构与学位项目', 'organizations', row.host_organization_id));
      } else {
        card.append(make('p', en ? 'Not yet linked to the public degree catalog; does not mean no degree route exists.' : '尚未关联公开学位目录；不表示没有学位路径。'));
      }
      fragment.append(card);
    }
    else for (const row of data.organizations) {
      const memberIds = new Set(data.organizations.filter((o) => o.id === row.id || o.root_id === row.id).map((o) => o.id));
      const programs = data.programs.filter((p) => p.organization_ids.some((id) => memberIds.has(id)));
      const displayName = i18n ? i18n.translateOrgName(row.name) : row.name;
      const hay = [row.name, displayName, row.country, ...programs.flatMap((p) => [p.name, i18n ? i18n.translateProgramName(p.name) : ''])].join(' ').toLocaleLowerCase();
      if ((host && row.id !== host) || (country && row.country !== country) || !hay.includes(q)) continue;
      shown++;
      const card = make('article', '');
      card.dataset.organizationId = row.id;
      const countryText = row.country ? (en && i18n ? i18n.translateCountry(row.country) : row.country) : (en ? 'Region pending verification' : '地区待核');
      card.append(make('p', countryText), make('h2', displayName));
      const centres = data.centres.filter((c) => c.host_organization_id === row.id);
      if (centres.length) {
        card.append(navigate(
          en ? `View ${centres.length} linked centre${centres.length === 1 ? '' : 's'}` : `查看 ${centres.length} 个关联中心`,
          'centres',
          row.id,
        ));
      }
      if (programs.length) {
        const details = document.createElement('details');
        details.append(make('summary', en ? `${programs.length} cataloged degree program${programs.length === 1 ? '' : 's'}` : `${programs.length} 个已收录学位项目`));
        const list = make('ul', '');
        for (const program of programs) {
          const li = make('li', '');
          const deg = program.degree_level === 'phd' ? (en ? 'PhD' : '博士') : program.degree_level === 'master' ? (en ? "Master's" : '硕士') : program.degree_level;
          const progName = i18n ? i18n.translateProgramName(program.name) : program.name;
          li.append(source(`${deg} · ${progName}`, program.official_url));
          list.append(li);
        }
        details.append(list);
        card.append(details);
      } else {
        card.append(make('p', en ? 'No degree programs directly linked to this organization record; does not mean none exist.' : '本机构记录未直接关联学位项目，不代表没有学位。'));
      }
      fragment.append(card);
    }
    results.replaceChildren(fragment);
    count.textContent = en
      ? `Showing ${shown} / ${isCentre ? data.centres.length : data.organizations.length} ${isCentre ? 'centres' : 'institutions'}${host ? ' · Filtered to linked institution; clear filters to reset' : ''}`
      : `显示 ${shown} / ${isCentre ? data.centres.length : data.organizations.length} ${isCentre ? '个中心' : '个机构'}${host ? ' · 已限定关联机构，可清除筛选' : ''}`;
    if (!shown) {
      results.append(make('p', en ? 'No matching records for the current filters. Clear filters to view the full catalog.' : '当前筛选没有匹配记录；可清除筛选查看完整收录范围。'));
    }
  }

  async function load() {
    retry.hidden = true;
    error.hidden = true;
    lastError = null;
    updateSnapshotText();
    try {
      const response = await fetch(ecosystemUrl, { cache: 'no-cache', referrerPolicy: 'no-referrer', credentials: 'omit', signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      data = parseEcosystem(await response.json());
      const countries = [...new Set([...data.centres, ...data.organizations].map((r) => r.country).filter(Boolean))].sort();
      const topics = [...new Set(data.centres.flatMap((c) => c.topics))].sort();
      const en = isEn();
      for (const [name, values, label] of [['country', countries, en ? 'All regions' : '全部地区'], ['topic', topics, en ? 'All topics' : '全部方向']]) {
        const select = field(name);
        select.replaceChildren(new Option(label, ''), ...values.map((v) => new Option(v.replaceAll('_', ' '), v)));
      }
      updateSnapshotText();
      render();
    } catch (reason) {
      data = undefined;
      results.replaceChildren();
      lastError = reason instanceof Error ? reason.message : (isEn() ? 'Unknown error' : '未知错误');
      updateSnapshotText();
      error.hidden = false;
      retry.hidden = false;
    }
  }

  if (i18n) {
    i18n.onChange(() => {
      updateSelectLabels();
      updateSnapshotText();
      render();
    });
  }
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', () => { host = null; render(); });
  // The reset default action runs after this event; render in the next task.
  form.addEventListener('reset', () => { host = null; setTimeout(render, 0); });
  retry.addEventListener('click', load);
  void load();
}
