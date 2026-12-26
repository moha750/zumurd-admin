import { ICONS } from './icons.js';

const { url, key } = window.ZUMURD;
// الدخول محفوظ في التبويب وحده: عنوان github.io تشترك فيه كل صفحات الحساب، فلا يُترك في localStorage
const db = window.supabase.createClient(url, key, { auth: { flowType: 'pkce', detectSessionInUrl: true, storage: window.sessionStorage } });
const $ = (id) => document.getElementById(id);

// ===== النص =====
// كل ما يأتي من الخادم كتبته مستخدمات، فيُهرَّب كله عند وصوله ولا يدخل الصفحة خامًا
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const clean = (v) => typeof v === 'string' ? esc(v) : Array.isArray(v) ? v.map(clean)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)])) : v;
const ar = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]).replace('.', '٫');
// عدد مع معدوده: مفرد، مثنى، جمع (٣ إلى ١٠)، تمييز (١١ فأكثر)
const num = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : `${ar(n)} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`;
const icon = (n) => `<svg class="i" viewBox="0 0 256 256" aria-hidden="true">${ICONS[n]}</svg>`;

const fmt = (o) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-arab', { timeZone: 'Asia/Riyadh', ...o });
const [dayFmt, dateFmt, timeFmt] = [fmt({ weekday: 'long', day: 'numeric', month: 'long' }), fmt({ day: 'numeric', month: 'long', year: 'numeric' }), fmt({ hour: 'numeric', minute: '2-digit' })];
const dayNo = (t) => Math.floor((new Date(t).getTime() + 3 * 3600e3) / 864e5); // الرياض بلا توقيت صيفي
const day = (t) => ({ 0: 'اليوم', 1: 'غدًا', '-1': 'أمس' })[dayNo(t) - dayNo(Date.now())] ?? dayFmt.format(new Date(t));
const when = (t) => `${day(t)} ${timeFmt.format(new Date(t))}`;
const ago = (t) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 60e3)), h = Math.round(m / 60), d = dayNo(Date.now()) - dayNo(t);
  if (m < 2) return 'الآن';
  if (m < 60) return `قبل ${num(m, 'دقيقة', 'دقيقتين', 'دقائق', 'دقيقة')}`;
  if (h < 24) return `قبل ${num(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة')}`;
  return d < 2 ? 'أمس' : `قبل ${num(d, 'يوم', 'يومين', 'أيام', 'يومًا')}`;
};
const REASON = { abuse: 'محتوى مسيء', fraud: 'احتيال أو طلب مال', off_app: 'طلب التواصل خارج زمرد', other: 'سبب آخر' };
const OUTCOME = { suspended: 'أُوقف الحساب', removed: 'حُذف المحتوى' };
const CONTENT = { profile: ['ملفها', 'احذف النبذة والصورة'], photo: ['صورة من أعمالها', 'احذف الصورة'], review: ['تقييم كتبته', 'احذف التقييم'], door: ['صورة باب موعدها', 'احذف الصورة'] };
const STATUS = { sent: ['بانتظار الرد', 'w'], accepted: ['مقبول', 'p'], on_way: ['في الطريق', 'p'], arrived: ['وصلت', 'p'],
  completed: ['مكتمل', ''], declined: ['اعتذرت', ''], expired: ['انتهت مهلته', ''], cancelled: ['ملغى', ''] };
const ERRORS = { not_active: 'الحساب موقوف من قبل', not_suspended: 'الحساب مفعّل من قبل', is_admin: 'لا يُوقف حساب المدير', not_found: 'لم يعد موجودًا',
  sending_locked: 'الإرسال مقفل', nobody: 'لا أحد يصله هذا الإشعار', bad_text: 'اكتب النص أولًا' };

// ===== الخادم =====
async function call(name, args) {
  const { data, error } = await db.rpc(name, args);
  if (error) throw new Error(error.message);
  return clean(data);
}
const publicUrl = (bucket, path) => `${url}/storage/v1/object/public/${bucket}/${path}`;
const split = (s) => [s.slice(0, s.indexOf('/')), s.slice(s.indexOf('/') + 1)];
const photos = (m) => [m.image, ...(m.more ?? [])].filter(Boolean); // حتى ١٠ في الرسالة

// ===== القطع =====
const GONE = { name: 'حساب محذوف', gone: true };
const face = (a, big = '') => {
  const first = a.name.match(/^(&#\d+;|.)/u)?.[0] ?? '';
  return `<span class="face"><span class="gem ${big} ${a.suspended || a.gone ? 'off' : ''}" aria-hidden="true">${a.avatar ? `<img src="${publicUrl('avatars', a.avatar)}" alt="" loading="lazy">` : first === 'ه' ? 'هـ' : first}</span>${a.verified ? '<img class="badge" src="img/badge.svg" alt="موثّقة">' : ''}</span>`;
};
const tag = (t, k = '') => `<span class="tag ${k}">${t}</span>`;
const card = (to, a, title, sub, end = '', hot = '') => `<button class="card ${hot} ${route.kind + route.id === to[0] + to.slice(2) ? 'on' : ''}" data-open="${to}">${face(a)}<span class="txt"><strong>${title}</strong><small>${sub}</small></span>${end || icon('caret-left')}</button>`;
const about = (a) => [a.rider ? a.category : 'عميلة', a.city].filter(Boolean).join('، ');
const fresh = (a) => a.rider && Date.now() - new Date(a.joined_at) < 7 * 864e5;
const person = (a, plain) => !a ? `<div class="card">${face(GONE)}<span class="txt"><strong>${GONE.name}</strong></span></div>`
  : card(`a/${a.id}`, a, a.name, about(a), a.suspended ? tag('موقوف', 'w') : fresh(a) && !plain ? tag('جديدة', 'p') : '');
const status = (b) => b.status === 'sent' && b.quoted ? ['بانتظار العميلة', 'w'] : STATUS[b.status] ?? [b.status, ''];
const booking = (b) => card(`b/${b.id}`, b.rider ?? GONE, b.services ?? 'حجز', `${(b.rider ?? GONE).name} مع ${(b.client ?? GONE).name}<br>${when(b.starts_at)}`, tag(...status(b)));
const report = (r) => card(`p/${r.id}`, r.target ?? GONE, REASON[r.reason], `على ${(r.target ?? GONE).name}، ${ago(r.created_at)}`,
  r.closed_at ? tag(OUTCOME[r.outcome] ?? 'بلا إيقاف') : '', r.closed_at ? '' : 'hot');
const list = (items, draw, empty, fit = '') => `<div class="list ${fit}">${items.length ? items.map((x) => draw(x)).join('') : `<p class="empty">${empty}</p>`}</div>`;
const head = (t, x = '') => `<div class="head"><h2>${t}</h2>${x}</div>`;
const chips = (options, current, name, cls = 'chips') => `<div class="${cls}">${options.map(([v, t]) => `<button data-${name}="${v}" aria-pressed="${v === current}">${icon('check')}${t}</button>`).join('')}</div>`;
const row = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`;
const WAIT = '<div class="wait" role="status" aria-label="جارٍ التحميل"><i></i></div>';
const FAIL = '<p class="empty">تعذّر الاتصال. <button class="link" data-retry>أعد المحاولة</button></p>';
const PAGE = 40;

// ===== الأقسام =====
const state = { filter: 'all', past: false, q: '', closed: null };
const note = { kind: 'offer', to: 'all', months: '3', city: '', account: null, title: '', body: '', message: '', id: null }; // مسودة الإشعار، تبقى بين الأقسام
const cache = {}; // آخر ما وصل لكل قسم، فيظهر فورًا ثم يتحدّث
let route = { tab: 'home', kind: '', id: '' };
const TABS = {
  home: {
    icon: 'house', title: 'الرئيسية', load: async () => { const [h, waiting] = await Promise.all([call('admin_home'), call('admin_waiting')]); return { ...h, waiting }; },
    draw: (h) => `<img class="logo top" src="img/logo.svg" alt="زمرد"><section class="hero"><h1>أهلًا بك</h1><p>${h.reports.length ? num(h.reports.length, 'بلاغ واحد ينتظرك', 'بلاغان ينتظرانك', 'بلاغات تنتظرك', 'بلاغًا ينتظرك') : 'لا شيء ينتظرك الآن'}</p></section>
${h.reports.length ? list(h.reports, report, '', 'fit') : ''}
<section class="nums"><button data-go="accounts" data-filter="rider"><strong>${ar(h.riders)}</strong><small>الرائدات</small></button><button data-go="accounts" data-filter="client"><strong>${ar(h.clients)}</strong><small>العميلات</small></button><button data-go="bookings"><strong>${ar(h.coming)}</strong><small>حجوزات قادمة</small></button></section>
${head('انضممن هذا الأسبوع')}${list(h.joined, (a) => person(a, true), 'لم تنضم رائدة هذا الأسبوع', 'fit')}
${h.waiting.length ? `${head('ينتظرن رائدة في مدينتهن')}<ul class="cities">${h.waiting.map((w) => `<li>${w.city}<strong>${ar(w.count)}</strong></li>`).join('')}</ul>` : ''}
${head('مواعيد اليوم')}${list(h.today, booking, 'لا مواعيد اليوم', 'fit')}
${h.closed ? head('بلاغات أُغلقت', `<button class="link" data-closed aria-expanded="${!!state.closed}">${state.closed ? 'إخفاء' : `عرض ${ar(h.closed)}`}</button>`) + (state.closed ? paged(state.closed, report, '') : '') : ''}
<button class="out" data-out>تسجيل الخروج</button>`,
  },
  accounts: {
    icon: 'user', title: 'الحسابات', load: (skip = 0) => call('admin_accounts', { kind: state.filter, search: state.q, skip }),
    draw: (rows) => `<h1>الحسابات</h1><label class="search">${icon('magnifying-glass')}<input id="q" type="search" autocomplete="off" placeholder="ابحث بالاسم أو المدينة" aria-label="ابحث بالاسم أو المدينة" value="${esc(state.q)}"></label>${chips([['all', 'الكل'], ['rider', 'الرائدات'], ['client', 'العميلات'], ['off', 'الموقوفة']], state.filter, 'filter')}<div id="rows">${TABS.accounts.rows(rows)}</div>`,
    rows: (rows) => paged(rows, person, 'لا حساب بهذا الوصف'),
  },
  bookings: {
    icon: 'calendar-blank', title: 'الحجوزات', load: (skip = 0) => call('admin_bookings', { past: state.past, skip }),
    draw: (rows) => `<h1>الحجوزات</h1>${chips([['no', 'القادمة'], ['yes', 'السابقة']], state.past ? 'yes' : 'no', 'past')}${paged(rows, booking, 'لا حجوزات هنا')}`,
  },
  notices: {
    icon: 'bell', title: 'الإشعارات', load: () => call('admin_notices', { kind: note.kind, audience: note.to === 'one' ? 'all' : note.to, city: Number(note.city) || null, ...away() }),
    draw: (n) => {
      const one = note.to === 'one';
      return `<h1>الإشعارات</h1><div class="form"><div>${chips([['offer', 'عرض أو جديد'], ['service', 'إشعار خدمة']], note.kind, 'kind', 'seg')}
${head('من يصله؟')}${chips([['all', 'الجميع'], ['client', 'العميلات'], ['rider', 'الرائدات'], note.kind === 'service' ? ['one', 'حساب معيّن'] : ['away', 'من انقطعت']], note.to, 'to')}
${note.to === 'away' ? `<label class="field pick">لم تحجز منذ<select id="months">${[['1', 'شهر'], ['3', '٣ أشهر'], ['6', '٦ أشهر']].map(([v, t]) => `<option value="${v}" ${v === note.months ? 'selected' : ''}>${t}</option>`).join('')}</select>${icon('caret-down')}</label>` : ''}
${one ? `<div id="who">${chosen()}</div>` : `<label class="field pick">المدينة<select id="city"><option value="">كل المدن</option>${n.cities.map((c) => `<option value="${c.id}" ${String(c.id) === note.city ? 'selected' : ''}>${c.name}</option>`).join('')}</select>${icon('caret-down')}</label>`}
${one ? `${head('الرسالة')}<label class="field"><small>تقرؤها داخل التطبيق وحده</small><textarea data-note="message" maxlength="500" rows="3">${esc(note.message)}</textarea></label>`
    : `${head('الإشعار')}<label class="field"><small>العنوان</small><input data-note="title" maxlength="60" autocomplete="off" value="${esc(note.title)}"></label><label class="field"><small>النص</small><textarea data-note="body" maxlength="180" rows="2">${esc(note.body)}</textarea></label>`}
</div><div>${head('هكذا يظهر على الجوال')}<div id="phone">${phone()}</div>
<div id="people">${people(n)}</div></div></div>`;
    },
  },
};
const chosen = () => note.account ? `<div class="card">${face(note.account)}<span class="txt"><strong>${note.account.name}</strong><small>${about(note.account)}</small></span><button class="link" data-other>تغيير</button></div>`
  : `<label class="search">${icon('magnifying-glass')}<input id="find" type="search" autocomplete="off" placeholder="ابحث باسمها أو مدينتها" aria-label="ابحث باسمها أو مدينتها"></label><div id="found"></div>`;
const phone = () => {
  const [title, body] = note.to === 'one' ? ['لديكِ رسالة من زمرد', 'افتحي التطبيق لقراءتها.'] : [esc(note.title.trim()) || 'العنوان', esc(note.body.trim()) || 'النص'];
  return `<div class="wall"><div class="push"><img src="img/icon-180.png" alt=""><div><strong>${title}</strong><p>${body}</p><small>زمرد</small></div><time>الآن</time></div></div>`;
};
const away = () => note.to === 'away' ? { months: Number(note.months) } : {}; // تُرسل المدة مع هذا الاختيار وحده
const WHO = { all: ['حساب واحد', 'حسابين', 'حسابات', 'حسابًا', 'حساب'], client: ['عميلة واحدة', 'عميلتين', 'عميلات', 'عميلة', 'عميلة'], rider: ['رائدة واحدة', 'رائدتين', 'رائدات', 'رائدة', 'رائدة'] };
WHO.away = WHO.client;
const place = (n) => note.city ? `في ${n.cities.find((c) => String(c.id) === note.city).name}` : 'في كل المدن';
const written = () => note.to === 'one' ? note.account && note.message.trim() : note.title.trim() && note.body.trim();
const people = (n) => {
  const one = note.to === 'one', k = n.people, many = WHO[one ? 'all' : note.to];
  const said = (v, t) => `<div><strong>${n.stale ? '…' : ar(v)}</strong><small>${t}</small></div>`;
  return `${one ? '<p class="sub">لأمر يخص حسابها أو الخدمة، بلا عروض.</p>' : note.kind === 'offer' ? `<div class="nums">${said(k, 'وافقن')}${said(n.no, 'رفضن')}${said(n.silent, 'لم يُجبن بعد')}</div><p class="sub">يصل إلى من وافقن وحدهن، ${place(n)}.</p>` : `<div class="count"><strong>${n.stale ? '…' : ar(k)}</strong><span>${k >= 3 && k % 100 >= 3 && k % 100 <= 10 ? many[2] : k > 10 ? many[3] : many[4]} ${place(n)}<small>لأمر يخص الخدمة، بلا عروض ولا مميزات جديدة</small></span></div>`}
${n.open || n.stale ? '' : `<p class="note">${note.kind === 'offer' ? 'يُفتح إرسال العروض حين يصل سؤال الموافقة في نسخة التطبيق القادمة.' : 'إشعارات الخدمة مقفلة حتى تكتمل مراجعتها.'}</p>`}
<button class="btn g" data-review ${n.open && !n.stale && written() && (one || k) ? '' : 'disabled'}>راجع قبل الإرسال</button>`;
};
// من لا حالة لها لم تفتح النسخة التي تخبرنا بها
const PHONE = { on: 'مسموحة', off: 'مغلقة', unasked: 'لم يُسأل جوالها' };
// «رفضت» جوابها عن سؤال التطبيق، و«أوقفتها» من مفتاح «حسابي»
const offers = (o) => {
  if (!o) return 'لم تُجب بعد';
  const n = o.times, on = dateFmt.format(new Date(o.at)).replaceAll(' ', '\u00a0'); // التاريخ لا ينقسم على سطرين
  if (o.yes || o.off || n === 1) return `${o.yes ? 'وافقت' : o.off ? 'أوقفتها' : 'رفضت مرة'}، ${on}`;
  return `رفضت ${n === 2 ? 'مرتين' : `${ar(n)} ${n % 100 >= 3 && n % 100 <= 10 ? 'مرات' : 'مرة'}`}، آخرها\u00a0${on}`;
};
const paged = (rows, draw, empty) => list(rows, draw, empty) + (rows.length && rows.length % PAGE === 0 && !rows.end ? '<button class="link more" data-more>عرض المزيد</button>' : '');

// ===== التفاصيل: لكل نوع قراءته ورسمه وأزراره =====
const DETAILS = {
  a: {
    load: (id) => call('admin_account', { account: id }),
    draw: (a) => [`<div class="who">${face(a, 'big')}<h3>${a.name}</h3><p class="sub">${[about(a), a.district].filter(Boolean).join('، ')}</p>${a.suspended ? tag('الحساب موقوف', 'w') : a.verified ? tag('رائدة موثّقة', 'p') : ''}</div>
${a.reason ? `<p class="note">سبب الإيقاف: ${REASON[a.reason]}</p>` : ''}
<div class="box"><dl>${row(a.rider ? 'انضمت' : 'سجّلت', ago(a.joined_at))}${a.rider ? row('مواعيد مكتملة', ar(a.done)) + row('التقييم', a.rating ? ar(a.rating) : 'لم يظهر بعد') : ''}${row('العروض', offers(a.offers))}${row('إشعارات الجوال', PHONE[a.phone] ?? 'لا نعرف بعد')}${row('بلاغات عليها', ar(a.reports))}</dl></div>
${a.photos.length ? `${head('أعمالها')}<div class="works">${a.photos.map((p, i) => `<a href="${publicUrl('portfolio', p)}" target="_blank" rel="noreferrer"><img src="${publicUrl('portfolio', p)}" alt="عمل ${ar(i + 1)}" loading="lazy"></a>`).join('')}</div>` : ''}
${a.bookings.length ? head('حجوزاتها') + list(a.bookings, booking, '') : ''}`,
    (a.rider && !a.suspended ? `<button class="btn" data-badge="${a.verified ? '' : 'yes'}">${a.verified ? 'اسحب شارة «موثّقة»' : 'امنح شارة «موثّقة»'}</button>` : '')
      + (a.admin ? '' : a.suspended ? '<button class="btn" data-restore>أعد تفعيل الحساب</button>' : '<button class="btn" data-suspend>أوقف الحساب</button>')],
  },
  b: {
    load: (id) => call('admin_booking', { booking: id }),
    draw: (b) => [`<div class="who"><h3>${b.services ?? 'حجز'}</h3><p>${when(b.starts_at)}</p>${tag(...status(b))}</div>
<div class="box"><dl>${row('المجموع', b.total_sar == null ? 'لم يُحدَّد' : `<span class="price">${ar(b.total_sar)} ر.س</span>`)}${row('المكان', b.place === 'home' ? 'في منزل العميلة' : 'عند الرائدة')}${b.city ? row('المدينة', b.city) : ''}</dl></div>
${head('الرائدة')}${person(b.rider)}${head('العميلة')}${person(b.client)}${b.place === 'home' ? '<p class="note">عنوان المنزل لا يظهر هنا، حفاظًا على خصوصية العميلة.</p>' : ''}`, ''],
  },
  p: {
    load: async (id) => {
      const r = await call('admin_report', { report: id });
      const paths = r?.messages.flatMap((m) => [...photos(m), m.audio].filter(Boolean)) ?? [];
      if (paths.length) { // روابط مؤقتة لما أُبلغ عنه وحده
        const { data } = await db.storage.from('chat').createSignedUrls(paths, 600);
        r.links = Object.fromEntries((data ?? []).filter((x) => x.signedUrl).map((x) => [x.path, esc(x.signedUrl)]));
      }
      if (r?.content?.kind === 'door') { // خزانتها خاصة
        const { data } = await db.storage.from('doors').createSignedUrl(r.content.image.slice(6), 600);
        r.door = data && esc(data.signedUrl);
      }
      return r;
    },
    draw: (r) => {
      const t = r.target ?? GONE, by = r.reporter ?? GONE;
      return [`<div><h3>${REASON[r.reason]}</h3><p class="sub">من ${by.name}، ${ago(r.created_at)}</p></div>${head('البلاغ على')}${person(r.target)}
${r.content ? `${head(CONTENT[r.content.kind][0])}<div class="chat"><p class="t">${r.content.name ? `<small>${r.content.name}</small>` : ''}${r.content.rating ? `<small>${ar(r.content.rating)} من ٥</small>` : ''}${r.content.text ?? ''}${!r.content.image ? '' : r.content.kind === 'door' && !r.door ? 'صورة حُذفت' : `<img src="${r.door ?? publicUrl(...split(r.content.image))}" alt="الصورة المبلّغ عنها">`}</p></div>` : `${head('الرسائل المبلّغ عنها')}<div class="chat">${r.messages.map((m) => `<p class="${m.target ? 't' : ''}"><small>${(m.target ? t : by).name}${m.removed ? '، حذفتها' : m.past?.length ? '، عدّلتها' : ''}</small>${m.body ?? ''}${(m.past ?? []).map((x) => `<small>كانت: ${x.body}</small>`).join('')}${photos(m).map((p) => (r.links?.[p] ? `<img src="${r.links[p]}" alt="صورة مرسلة">` : 'صورة حُذفت')).join(' ')}${m.audio ? (r.links?.[m.audio] ? `<audio controls controlslist="nodownload" preload="metadata" src="${r.links[m.audio]}" aria-label="رسالة صوتية"></audio>` : 'رسالة صوتية حُذفت') : ''}</p>`).join('')}</div>`}
${r.closed_at ? `<p class="note">أُغلق البلاغ ${ago(r.closed_at)}: ${OUTCOME[r.outcome] ?? 'بلا إيقاف'}.</p>` : `<label class="box check"><input type="checkbox" id="serious" ${r.reason === 'fraud' ? 'checked' : ''}><span><strong>بلاغ جسيم</strong><br><small>تحرّش أو احتيال أو ضرر. يُحفظ ٣ سنوات بدل سنة.</small></span></label>`}
<p class="sub">يُسجَّل كل فتح لبلاغ، ولا تعرف ${t.name} من أبلغ عنها.</p>`,
      r.closed_at ? '' : `${r.target && !r.target.suspended ? `<button class="btn g" data-suspend>أوقف حساب ${t.name}</button>` : ''}${r.content ? `<button class="btn" data-remove>${CONTENT[r.content.kind][1]}</button>` : ''}<button class="btn" data-close>أغلق البلاغ بلا إيقاف</button>`];
    },
  },
};
let detail = null;

// ===== الرسم =====
function frame() {
  const waiting = cache.home?.reports.length ?? 0;
  $('nav').innerHTML = `<img class="logo" src="img/logo.svg" alt="زمرد">${Object.entries(TABS).map(([k, t]) => `<button data-go="${k}" ${route.tab === k ? 'aria-current="page"' : ''}>${icon(route.tab === k ? `${t.icon}-duo` : t.icon)}${t.title}${k === 'home' && waiting ? `<b aria-label="${ar(waiting)} بانتظارك">${ar(waiting)}</b>` : ''}</button>`).join('')}<footer><button data-out>تسجيل الخروج</button></footer>`;
}
function drawMain() {
  frame();
  $('main').innerHTML = cache[route.tab] ? TABS[route.tab].draw(cache[route.tab]) : WAIT;
}
function drawSide() {
  const open = !!route.kind, side = $('side');
  side.hidden = !open;
  $('app').classList.toggle('open', open);
  document.documentElement.style.overflow = open && innerWidth < 900 ? 'hidden' : '';
  if (!open) return;
  const [body, bar] = detail === null ? [WAIT, ''] : detail === false ? [FAIL, ''] : DETAILS[route.kind].draw(detail);
  side.innerHTML = `<div class="body"><button class="back" data-back aria-label="رجوع">${icon('caret-right')}</button>${body}</div>${bar ? `<div class="bar">${bar}</div>` : ''}`;
}
let turn = 0; // القراءة الأحدث وحدها تُرسم
async function loadMain() {
  const mine = ++turn, { tab } = route;
  try {
    const data = await TABS[tab].load();
    if (mine !== turn) return;
    cache[tab] = data;
    if (tab === 'accounts' && $('rows')) { frame(); $('rows').innerHTML = TABS.accounts.rows(data); } // لا يُعاد رسم حقل البحث أثناء الكتابة
    else if (tab === 'notices' && $('people')) $('people').innerHTML = people(data); // ولا حقول الإشعار
    else drawMain();
  } catch (e) {
    if (mine !== turn) return;
    if (e.message.includes('not_admin')) return enter('denied');
    if (cache[tab]) toast('تعذّر التحديث'); else $('main').innerHTML = FAIL;
  }
}
async function loadSide() {
  if (!route.kind) return;
  const at = location.hash;
  let got;
  try { got = await DETAILS[route.kind].load(route.id) ?? false; } catch { got = false; }
  if (at === location.hash) { detail = got; drawSide(); }
}
let loadedAt = 0;
function follow() {
  const [tab, kind, id] = location.hash.slice(1).split('/');
  const before = route;
  route = { tab: TABS[tab] ? tab : 'home', kind: DETAILS[kind] && /^[0-9a-f-]{36}$/.test(id) ? kind : '', id: id ?? '' };
  if (before.tab !== route.tab || !loadedAt) { loadedAt = Date.now(); drawMain(); loadMain(); scrollTo(0, 0); }
  else document.querySelectorAll('main .card').forEach((c) => c.classList.toggle('on', c.dataset.open === `${route.kind}/${route.id}`));
  detail = null;
  drawSide();
  if (route.kind) { $('side').querySelector('[data-back]').focus({ preventScroll: true }); loadSide(); }
}
// العلامة في سجل المتصفح: فُتحت من داخل الصفحة، فيعود زر الرجوع خطوة
const go = (hash) => { history.pushState({ inside: true }, '', `#${hash}`); follow(); };
const back = () => { if (history.state?.inside) history.back(); else { history.replaceState(null, '', `#${route.tab}`); follow(); } };
const refresh = () => { loadedAt = Date.now(); state.closed = null; return Promise.all([loadMain(), loadSide()]); };

const toast = (t) => { const e = $('toast'); e.innerHTML = t; e.classList.add('s'); clearTimeout(toast.timer); toast.timer = setTimeout(() => e.classList.remove('s'), 2800); };
async function act(button, name, args, done) {
  button.disabled = true;
  try {
    await call(name, args);
    toast(done);
    return true;
  } catch (e) {
    toast(ERRORS[Object.keys(ERRORS).find((k) => e.message.includes(k))] ?? 'لم يتم. تحقق من الاتصال وأعد المحاولة');
    return false;
  } finally { button.disabled = false; }
}

// ===== النوافذ =====
// go يعيد true إن تم الفعل، فتُغلق النافذة وتتحدّث الصفحة
function ask(title, body, ok, ready, go) {
  const d = $('dlg');
  d.innerHTML = `<form><h3 id="dt">${title}</h3>${body}<button class="btn g" type="submit" ${ready ? '' : 'disabled'}>${ok}</button><button class="btn" type="button" data-no>تراجع</button></form>`;
  const form = d.firstChild, main = form.querySelector('.g');
  form.addEventListener('change', () => { main.disabled = false; });
  form.querySelector('[data-no]').addEventListener('click', () => d.close());
  form.addEventListener('submit', async (e) => { e.preventDefault(); if (await go(main, form)) { d.close(); refresh(); } });
  d.showModal();
}
async function suspend(button) {
  const from = route.kind === 'p' ? detail : null, serious = !!$('serious')?.checked;
  let a = detail;
  if (from) { button.disabled = true; try { a = await call('admin_account', { account: from.target.id }); } catch { return toast('تعذّر الاتصال'); } finally { button.disabled = false; } }
  const cancels = a.coming ? `، و${num(a.coming, 'يُلغى موعدها القادم', 'يُلغى موعداها القادمان', 'مواعيد قادمة لها تُلغى', 'موعدًا قادمًا لها تُلغى')} مع تنبيه الطرف الآخر` : '';
  ask(`إيقاف حساب ${a.name}`, `<p>${a.rider ? 'يختفي ملفها، ولا' : 'لا'} تستطيع الحجز ولا المراسلة${cancels}. ويمكنك إعادة تفعيل حسابها متى شئت.</p><h2>السبب</h2><div class="opts">${Object.entries(REASON).map(([k, t]) => `<label><input type="radio" name="why" value="${k}" ${from?.reason === k ? 'checked' : ''}>${icon('check')}${t}</label>`).join('')}</div><p class="note">يصلها السبب، وأن لها الاعتراض خلال ١٥ يومًا.</p>`,
    'أوقف الحساب', !!from, (b, form) => act(b, 'admin_suspend', { account: a.id, reason: form.why.value, report: from?.id ?? null, serious }, `أُوقف حساب ${a.name}`));
}
const remove = () => {
  const [args, label] = [{ report: detail.id, serious: !!$('serious')?.checked }, CONTENT[detail.content.kind][1]];
  ask(label, '<p>يختفي من التطبيق عند الجميع ولا يعود، ويُغلق البلاغ. ويبقى الحساب يعمل كما هو.</p>', 'احذف', true, (b) => act(b, 'admin_remove_content', args, 'حُذف المحتوى'));
};
const badge = (give) => ask(give ? `توثيق ${detail.name}` : `سحب شارة ${detail.name}`,
  `<p>${give ? 'تظهر شارة «رائدة موثّقة» في ملفها، ويصلها إشعار. امنحها بعد أن تتحقق من هويتها بنفسك.' : 'تختفي الشارة من ملفها، ويبقى حسابها يعمل كما هو.'}</p>`,
  give ? 'امنح الشارة' : 'اسحب الشارة', true, (b) => act(b, 'admin_verify', { account: detail.id, verified: give }, give ? `${detail.name} موثّقة الآن` : 'سُحبت الشارة'));

// من يصله تغيّر، فيُعاد العد
const recount = (all) => { note.id = null; if (cache.notices) cache.notices.stale = true; if (all) drawMain(); else $('people').innerHTML = people(cache.notices); loadMain(); };
function review() {
  const n = cache.notices, one = note.to === 'one';
  note.id ??= crypto.randomUUID(); // يبقى حتى يتغير النص، فلا يتكرر الإشعار إن انقطع الاتصال وأُعيد الإرسال
  ask(one ? `إرسال إلى ${note.account.name}؟` : `إرسال إلى ${num(n.people, ...WHO[note.to])}؟`,
    `<p>${one ? 'الآن.' : `${place(n)}، الآن.`} ولا يمكن سحبه بعد إرساله.</p>${phone()}${one ? `<p class="note">${esc(note.message.trim())}</p>` : ''}`, 'أرسل الآن', true, async (b) => {
      const sent = await act(b, 'admin_send', { id: note.id, kind: note.kind, audience: note.to, city: one ? null : Number(note.city) || null, account: one ? note.account.id : null, ...away(),
        title: one ? null : note.title, body: one ? note.message : note.body }, 'أُرسل الإشعار');
      if (sent) { Object.assign(note, { id: null, account: null, title: '', body: '', message: '' }); drawMain(); }
      return sent;
    });
}

// ===== الأحداث =====
document.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b || b.closest('dialog')) return;
  const d = b.dataset;
  if (d.open) go(`${route.tab}/${d.open}`);
  else if ('back' in d) back();
  else if (d.go) {
    state.q = ''; state.past = false; state.filter = d.filter ?? 'all'; state.closed = null; delete cache.accounts; delete cache.bookings;
    if (route.tab === d.go && !route.kind) { drawMain(); loadMain(); scrollTo(0, 0); } else go(d.go);
  } else if (d.filter) { state.filter = d.filter; delete cache.accounts; b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); $('rows').innerHTML = WAIT; loadMain(); }
  else if (d.past) { state.past = d.past === 'yes'; b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); loadMain(); }
  else if (d.kind) { note.kind = d.kind; if (note.to === 'one' || note.to === 'away') note.to = 'all'; recount(true); }
  else if (d.to) { note.to = d.to; recount(true); }
  else if ('other' in d) { note.account = note.id = null; drawMain(); $('find').focus(); }
  else if (d.choose) { note.account = found.find((a) => a.id === d.choose); note.id = null; drawMain(); }
  else if ('review' in d) review();
  else if ('closed' in d) { if (state.closed) state.closed = null; else try { state.closed = await call('admin_closed_reports'); } catch { return toast('تعذّر الاتصال'); } drawMain(); }
  else if ('more' in d) {
    b.disabled = true;
    const home = route.tab === 'home', rows = home ? state.closed : cache[route.tab], y = scrollY;
    try {
      const next = home ? await call('admin_closed_reports', { skip: rows.length }) : await TABS[route.tab].load(rows.length);
      rows.push(...next); rows.end = !next.length; drawMain(); scrollTo(0, y);
    } catch { b.disabled = false; toast('تعذّر الاتصال'); }
  } else if ('retry' in d) { if (b.closest('aside')) { detail = null; drawSide(); loadSide(); } else { $('main').innerHTML = WAIT; loadMain(); } }
  else if ('suspend' in d) suspend(b);
  else if ('badge' in d) badge(d.badge === 'yes');
  else if ('restore' in d) { if (await act(b, 'admin_restore', { account: detail.id }, `عاد حساب ${detail.name}`)) refresh(); }
  else if ('remove' in d) remove();
  else if ('close' in d) { if (await act(b, 'admin_close_report', { report: detail.id, serious: !!$('serious')?.checked }, 'أُغلق البلاغ')) refresh(); }
  else if ('google' in d) {
    b.disabled = true;
    const { error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } });
    if (error) { b.disabled = false; toast('تعذّر الدخول. أعد المحاولة'); }
  } else if ('out' in d) { await db.auth.signOut({ scope: 'local' }); location.replace(location.pathname); }
});
let typing, found = [];
async function find(q) {
  try { const rows = q.trim() ? (await call('admin_accounts', { search: q })).slice(0, 5) : []; if ($('find')?.value !== q) return; found = rows; } catch { return toast('تعذّر الاتصال'); }
  $('found').innerHTML = !q.trim() ? '' : list(found, (a) => `<button class="card" data-choose="${a.id}">${face(a)}<span class="txt"><strong>${a.name}</strong><small>${about(a)}</small></span></button>`, 'لا حساب بهذا الوصف');
}
document.addEventListener('change', (e) => { if (e.target.id === 'city' || e.target.id === 'months') { note[e.target.id] = e.target.value; recount(); } });
document.addEventListener('input', (e) => {
  const { id, value, dataset } = e.target;
  if (dataset.note) { note[dataset.note] = value; note.id = null; $('phone').innerHTML = phone(); $('people').innerHTML = people(cache.notices); }
  if (id === 'find') { clearTimeout(typing); typing = setTimeout(find, 250, value); }
});
document.addEventListener('input', (e) => { if (e.target.id === 'q') { state.q = e.target.value; clearTimeout(typing); typing = setTimeout(loadMain, 250); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && route.kind && !$('dlg').open) back(); });
addEventListener('resize', () => { document.documentElement.style.overflow = route.kind && innerWidth < 900 ? 'hidden' : ''; });
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('app') && !$('dlg').open && Date.now() - loadedAt > 60e3) { loadedAt = Date.now(); loadMain(); } });

// ===== الدخول =====
function enter(why) {
  removeEventListener('popstate', follow);
  document.documentElement.style.overflow = '';
  $('root').innerHTML = `<div class="enter"><div><img class="logo" src="img/logo.svg" alt="زمرد"><h3>إدارة زمرد</h3>${why === 'denied' ? '<p>هذا الحساب ليس حساب الإدارة.</p><button class="btn" data-out>ادخل بحساب آخر</button>' : '<p>هذه الصفحة لصاحب زمرد وحده.</p><button class="btn g" data-google>الدخول بحساب Google</button>'}</div></div>`;
}
async function start() {
  const { data } = await db.auth.getSession();
  if (location.search) history.replaceState(null, '', location.pathname + location.hash);
  if (!data.session) return enter();
  $('root').innerHTML = '<div class="app" id="app"><nav id="nav" aria-label="الأقسام"></nav><main id="main"></main><aside id="side" hidden aria-label="التفاصيل"></aside></div>';
  addEventListener('popstate', follow);
  follow();
}
start();
