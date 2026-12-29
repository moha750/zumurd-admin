import { ICONS } from './icons.js';

const { url, key } = window.ZUMURD;
// عنوان github.io تشترك فيه كل صفحات الحساب، فالدخول فيه للتبويب وحده. وفي عنوان خاص بالصفحة يبقى محفوظًا
const store = location.hostname.endsWith('.github.io') ? window.sessionStorage : window.localStorage;
const db = window.supabase.createClient(url, key, { auth: { flowType: 'pkce', detectSessionInUrl: true, storage: store } });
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
const CONTENT = { profile: ['ملفها', 'احذف النبذة والصورة'], photo: ['صورة من أعمالها', 'احذف الصورة'], review: ['تقييم كتبته', 'احذف التقييم'], reply: ['رد كتبته على تقييم', 'احذف الرد'], door: ['صورة باب موعدها', 'احذف الصورة'] };
const STATUS = { sent: ['بانتظار الرد', 'w'], accepted: ['مقبول', 'p'], on_way: ['في الطريق', 'p'], arrived: ['وصلت', 'p'],
  completed: ['مكتمل', ''], declined: ['اعتذرت', ''], expired: ['انتهت مهلته', ''], cancelled: ['ملغى', ''] };
const ERRORS = { not_active: 'الحساب موقوف من قبل', not_suspended: 'الحساب مفعّل من قبل', is_admin: 'لا يُوقف حساب المدير', not_found: 'لم يعد موجودًا',
  sending_locked: 'الإرسال مقفل', nobody: 'لا أحد يصله هذا الإشعار', bad_text: 'اكتب النص أولًا',
  new_message: 'وصلت منها رسالة جديدة. اقرأها أولًا', too_many: 'حتى ١٠ صور في الرسالة',
  already_reported: 'لها بلاغ مفتوح على هذا الحساب. أغلقه أولًا', appeal_waiting: 'احكم في اعتراضها أولًا', no_appeal: 'لا اعتراض ينتظر حكمك' };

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
const message = (a) => `<button class="card msg ${state.box === 'waiting' ? 'hot' : ''} ${route.kind + route.id === `s${a.id}` ? 'on' : ''}" data-open="s/${a.id}">${face(a)}<span class="txt"><span class="l"><strong>${a.name}</strong><small>${ago(a.at)}</small></span><small class="cut">${a.text ?? (a.audio_seconds ? `رسالة صوتية، ${ar(`${Math.floor(a.audio_seconds / 60)}:${String(a.audio_seconds % 60).padStart(2, '0')}`)}` : 'صورة')}</small></span></button>`;
const list = (items, draw, empty, fit = '') => `<div class="list ${fit}">${items.length ? items.map((x) => draw(x)).join('') : `<p class="empty">${empty}</p>`}</div>`;
const head = (t, x = '') => `<div class="head"><h2>${t}</h2>${x}</div>`;
const chips = (options, current, name, cls = 'chips') => `<div class="${cls}">${options.map(([v, t]) => `<button data-${name}="${v}" aria-pressed="${v === current}">${icon('check')}${t}</button>`).join('')}</div>`;
const row = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`;
const SEARCH = `<label class="search">${icon('magnifying-glass')}<input id="find" type="search" autocomplete="off" placeholder="ابحث باسمها أو مدينتها" aria-label="ابحث باسمها أو مدينتها"></label><div id="found"></div>`; // تبحث فيه find
const first = (a) => a.name.split(' ')[0];
const WAIT = '<div class="wait" role="status" aria-label="جارٍ التحميل"><i></i></div>';
const FAIL = '<p class="empty">تعذّر الاتصال. <button class="link" data-retry>أعد المحاولة</button></p>';
const PAGE = 40;

// ===== الأقسام =====
const state = { filter: 'all', past: false, q: '', closed: null, box: 'waiting', waiting: 0 };
const note = { kind: 'offer', to: 'all', months: '3', city: '', account: null, title: '', body: '', message: '', id: null }; // مسودة الإشعار، تبقى بين الأقسام
const cache = {}; // آخر ما وصل لكل قسم، فيظهر فورًا ثم يتحدّث
let route = { tab: 'home', kind: '', id: '' };
const TABS = {
  home: {
    icon: 'house', title: 'الرئيسية', load: async () => { const [h, waiting] = await Promise.all([call('admin_home'), call('admin_waiting'), TABS.support.load(0, 'waiting').catch(() => {})]); return { ...h, waiting }; },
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
  support: {
    icon: 'headset', title: 'الدعم', load: async (skip = 0, box = state.box) => { const r = await call('admin_support', { state: box, skip }); state.waiting = r.waiting; return r.rows; },
    draw: (rows) => `<h1>الدعم</h1><div id="bell">${bell()}</div>${chips([['waiting', 'تنتظر ردك'], ['answered', 'رددت عليها'], ['solved', 'حُلّت']], state.box, 'box')}<div id="msgs">${paged(rows, message, { waiting: 'لا رسالة تنتظر ردك', answered: 'لا محادثات هنا', solved: 'لا محادثات هنا' }[state.box])}</div>`,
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
  : SEARCH;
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

// ===== الملفات الخاصة: روابط مؤقتة =====
// ما حُذف فعلًا غير ما تعذّر فتحه لانقطاع، فلا يُظن أن شكوى ضاعت
async function sign(bucket, paths, seconds) {
  const { data } = await db.storage.from(bucket).createSignedUrls(paths, seconds).catch(() => ({}));
  return Object.fromEntries((data ?? []).flatMap((x, i) => x.signedUrl ? [[paths[i], { url: esc(x.signedUrl) }]] : /not (exist|found)/i.test(x.error ?? '') ? [[paths[i], { gone: true }]] : []));
}
const again = (kind) => `<span class="lost">تعذّر فتح ${kind === 'audio' ? 'الرسالة' : 'الصورة'}. <button class="link" data-again>حاول من جديد</button></span>`;
const file = (l, kind, path = '') => l?.gone ? `<span class="lost">${kind === 'audio' ? 'رسالة صوتية حُذفت' : 'صورة حُذفت'}</span>` : !l?.url ? again(kind)
  : kind === 'audio' ? `<audio controls controlslist="nodownload" preload="metadata" src="${l.url}" data-file="${path}" aria-label="رسالة صوتية"></audio>`
    : path ? `<a href="${l.url}" target="_blank" rel="noreferrer"><img src="${l.url}" data-file="${path}" alt="صورة مرسلة"></a>` : `<img src="${l.url}" data-file="" alt="صورة مرسلة">`;
document.addEventListener('error', ({ target: e }) => {
  if (e.dataset?.file === undefined) return;
  delete links[e.dataset.file]; // رابطه من جديد في التحديث التالي
  (e.closest('a') ?? e).outerHTML = again(e.localName);
}, true);
async function openAgain() {
  const serious = $('serious')?.checked;
  if ($('th')) $('th').drawn = null;
  await loadSide();
  if ($('serious')) $('serious').checked = serious;
}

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
  // محادثة الدعم: رسمها في drawChat، لأن ما يُكتب فيها لا يُعاد رسمه مع كل تحديث
  s: {
    load: async (id) => {
      const c = await call('admin_support_chat', { account: id });
      const paths = c?.messages.flatMap((m) => [...m.images, m.audio].filter(Boolean)).filter((x) => !(links[x]?.until > Date.now())) ?? [];
      if (paths.length) {
        for (const [p, l] of Object.entries(await sign('support', paths, 3600))) links[p] = { ...l, until: Date.now() + 3000e3 };
      }
      return c;
    },
  },
  p: {
    load: async (id) => {
      const r = await call('admin_report', { report: id });
      const paths = r?.messages.flatMap((m) => [...photos(m), m.audio].filter(Boolean)) ?? [];
      if (paths.length) { // روابط مؤقتة لما أُبلغ عنه وحده
        r.links = await sign(r.from_support ? 'support' : 'chat', paths, 600);
      }
      if (r?.content?.kind === 'door') { // خزانتها خاصة
        const p = r.content.image.slice(6);
        r.door = (await sign('doors', [p], 600))[p] ?? {};
      }
      return r;
    },
    draw: (r) => {
      const t = r.target ?? GONE, by = r.reporter ?? GONE;
      return [`<div><h3>${REASON[r.reason]}</h3><p class="sub">من ${by.name}، ${ago(r.created_at)}</p></div>${head('البلاغ على')}${person(r.target)}
${r.content ? `${head(CONTENT[r.content.kind][0])}<div class="chat"><p class="t">${r.content.name ? `<small>${r.content.name}</small>` : ''}${r.content.rating ? `<small>${ar(r.content.rating)} من ٥</small>` : ''}${r.content.text ?? ''}${!r.content.image ? '' : r.door ? file(r.door, 'image') : `<img src="${publicUrl(...split(r.content.image))}" alt="الصورة المبلّغ عنها">`}</p></div>` : `${head(r.from_support ? 'شكواها في الدعم' : 'الرسائل المبلّغ عنها')}<div class="chat">${r.messages.map((m) => `<p class="${m.target ? 't' : ''}"><small>${(m.target ? t : by).name}${m.removed ? '، حذفتها' : m.past?.length ? '، عدّلتها' : ''}</small>${m.body ?? ''}${(m.past ?? []).map((x) => `<small>كانت: ${x.body}</small>`).join('')}${photos(m).map((p) => file(r.links[p], 'image')).join(' ')}${m.audio ? file(r.links[m.audio], 'audio') : ''}</p>`).join('')}</div>`}
${r.closed_at ? `<p class="note">أُغلق البلاغ ${ago(r.closed_at)}: ${OUTCOME[r.outcome] ?? 'بلا إيقاف'}.</p>` : `<label class="box check"><input type="checkbox" id="serious" ${r.reason === 'fraud' ? 'checked' : ''}><span><strong>بلاغ جسيم</strong><br><small>تحرّش أو احتيال أو ضرر. يُحفظ ٣ سنوات بدل سنة.</small></span></label>`}
<p class="sub">يُسجَّل كل فتح لبلاغ، ولا تعرف ${t.name} من أبلغ عنها.</p>`,
      r.closed_at ? '' : `${r.target && !r.target.suspended ? `<button class="btn g" data-suspend>أوقف حساب ${t.name}</button>` : ''}${r.content ? `<button class="btn" data-remove>${CONTENT[r.content.kind][1]}</button>` : ''}<button class="btn" data-close>أغلق البلاغ بلا إيقاف</button>`];
    },
  },
};
let detail = null;
const links = {}; // روابط صور الدعم وصوته المؤقتة، فلا يُحمّل الملف من جديد مع كل تحديث

// ===== محادثة الدعم =====
const drafts = {}; // ما كُتب ولم يُرسل، لكل حساب
const draft = () => drafts[route.id] ??= { text: '', files: [], id: null, busy: false };
const put = (id, html) => { const e = $(id); if (e.drawn !== html) { e.innerHTML = html; e.drawn = html; return true; } };
function drawChat() {
  const side = $('side'), c = detail;
  if (!c) { side.innerHTML = `<div class="body"><button class="back" data-back aria-label="رجوع">${icon('caret-right')}</button>${c === null ? WAIT : FAIL}</div>`; return; }
  if ($('words')?.dataset.of !== c.id) {
    side.innerHTML = `<header class="ch" id="ch"></header><div class="facts" id="facts"></div><div class="th" id="th" tabindex="0" role="log" aria-label="الرسائل"></div>
<div class="write" id="w"><div class="thumbs" id="thumbs"></div><button class="sq" data-pick aria-label="أرفق صورًا">${icon('image')}</button><input type="file" id="files" accept="image/*" multiple hidden><label class="field"><textarea id="words" data-of="${c.id}" rows="1" maxlength="2000" placeholder="اكتب ردك" aria-label="اكتب ردك"></textarea></label><button class="btn g" data-send></button></div>`;
    $('words').value = draft().text;
  }
  put('ch', `<button class="back" data-back aria-label="رجوع">${icon('caret-right')}</button>${face(c)}<span class="txt"><strong>${c.name}</strong><small>${about(c)}</small></span>${c.suspended ? tag('موقوف', 'w') : ''}<div class="acts">${c.appeal ? '<button class="btn g" data-restore>أعد حسابها</button><button class="btn" data-refuse>ارفض الاعتراض</button>'
    : `<button class="btn ${c.solved_at ? '' : 'g'}" data-solve="${c.solved_at ? '' : 'yes'}">${c.solved_at ? 'أعد فتحها' : 'حُلّت'}</button><button class="btn" data-report>حوّلها إلى بلاغ</button>`}<button class="btn" data-open="a/${c.id}">افتح حسابها</button></div>`);
  put('facts', [['الجوال', c.device], ['نسخة التطبيق', c.app_version]].map(([t, v]) => `<div><small>${t}</small><strong dir="auto">${v ?? 'لا نعرف'}</strong></div>`).join(''));
  let last;
  const thread = c.messages.map((m) => {
    const d = dayNo(m.at), first = d !== last; last = d;
    return `${first ? `<span class="day">${day(m.at)}</span>` : ''}<div class="m ${m.zumurd ? 'z' : ''}">${m.images.map((p) => file(links[p], 'image', p)).join('')}${m.audio ? file(links[m.audio], 'audio', m.audio) : ''}${m.body ? `<p>${m.body}</p>` : ''}<small>${m.zumurd ? 'زمرد، ' : ''}${timeFmt.format(new Date(m.at))}</small></div>`;
  }).join('');
  const th = $('th'), low = th.scrollHeight - th.scrollTop - th.clientHeight < 80;
  const heard = [...th.querySelectorAll('audio')].filter((a) => a.currentTime > 0 && !a.ended).map((a) => [a, !a.paused]); // ما يسمعه لا يقطعه وصول رسالة
  const redrawn = put('th', thread + (c.solved_at ? `<span class="solved">${icon('check-circle')}حُلّت ${when(c.solved_at)}</span>` : ''));
  if (redrawn) for (const [a, playing] of heard) { th.querySelector(`audio[data-file="${a.dataset.file}"]`)?.replaceWith(a); if (playing) a.play().catch(() => {}); }
  if (redrawn && low) {
    const down = () => { th.scrollTop = th.scrollHeight; };
    down(); th.querySelectorAll('img').forEach((i) => i.complete || i.addEventListener('load', down, { once: true }));
  }
  $('w').hidden = !!c.solved_at;
  drawDraft();
}
function drawDraft() {
  const d = draft(), b = $('side').querySelector('[data-send]');
  if (!b) return;
  put('thumbs', d.files.map((f, i) => `<span><img src="${f.shown}" alt="صورة ${ar(i + 1)}"><button data-unpick="${i}" aria-label="أزل الصورة">${icon('x')}</button></span>`).join(''));
  $('words').readOnly = d.busy;
  b.disabled = d.busy || !(d.text.trim() || d.files.length);
  const html = d.busy ? 'نرسلها…' : `${icon('paper-plane-tilt')}أرسل`;
  if (b.drawn !== html) { b.innerHTML = html; b.drawn = html; }
}
// تُعاد كتابة الصورة، فلا يبقى فيها موقع ولا بيانات
async function picture(file) {
  const bitmap = await createImageBitmap(file), k = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height)), c = document.createElement('canvas');
  c.width = Math.round(bitmap.width * k); c.height = Math.round(bitmap.height * k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bitmap, 0, 0, c.width, c.height);
  return { bytes: await (await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85))).arrayBuffer(), shown: c.toDataURL('image/jpeg', 0.5), path: null };
}
async function pick(files) {
  const d = draft();
  if (d.busy) return;
  for (const f of files) {
    if (d.files.length >= 10) { toast(ERRORS.too_many); break; }
    try { const p = await picture(f); if (d.files.length < 10) d.files.push(p); d.id = null; } catch { toast('لم نستطع فتح هذه الصورة'); }
  }
  if (route.kind === 's') drawDraft();
}
async function send() {
  const account = route.id, d = draft();
  if (d.busy || !(d.text.trim() || d.files.length)) return;
  d.busy = true; d.id ??= crypto.randomUUID(); // الرقم نفسه عند الإعادة، فلا تصلها مرتين
  drawDraft();
  try {
    for (const f of d.files) if (!f.path) {
      const path = `${account}/${crypto.randomUUID()}.jpg`;
      const { error } = await db.storage.from('support').upload(path, f.bytes, { contentType: 'image/jpeg' });
      if (error) throw error;
      f.path = path;
    }
    await call('admin_support_reply', { id: d.id, account, body: d.text, images: d.files.map((f) => f.path) });
    delete drafts[account];
    if (route.kind === 's' && route.id === account) { $('words').value = ''; $('th').scrollTop = $('th').scrollHeight; }
    await refresh();
  } catch { toast('لم يُرسل ردك. أعد المحاولة'); }
  finally { d.busy = false; if (route.kind === 's') drawDraft(); }
}
// ===== إشعار الدعم على هذا الجوال =====
// الآيفون لا يسمح به إلا للصفحة المضافة إلى الشاشة الرئيسية، فيُرشد إليها أولًا
const phoneBell = { on: null }; // null: لم نعرف بعد، فلا يظهر الزر ثم يختفي
const canRing = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
function bell() {
  if (!matchMedia('(pointer:coarse)').matches || phoneBell.on !== false) return '';
  const [title, text, button] = !canRing() ? ['يرن جوالك مع كل رسالة دعم', 'أضف الصفحة أولًا: زر المشاركة في المتصفح، ثم «إضافة إلى الشاشة الرئيسية». وافتحها من أيقونتها.']
    : Notification.permission === 'denied' ? ['إشعارات هذه الصفحة مغلقة', 'اسمح بها من إعدادات الجوال، ثم افتح الصفحة من جديد.']
      : ['يرن جوالك مع كل رسالة دعم', 'ولو كانت الصفحة مغلقة', true];
  return `<div class="wall ask"><div><strong>${title}</strong><small>${text}</small></div>${button ? '<button class="btn g" data-ring>فعّل الإشعارات</button>' : ''}</div>`;
}
const drawBell = () => { if ($('bell')) $('bell').innerHTML = bell(); };
async function savePhone(sub) {
  const { endpoint, keys } = sub.toJSON();
  await call('admin_add_phone', { endpoint, p256dh: keys.p256dh, auth: keys.auth, page: location.origin + location.pathname });
}
async function checkBell() {
  let on = false;
  try {
    if (canRing()) {
      const sub = await (await navigator.serviceWorker.register('sw.js')).pushManager.getSubscription();
      if (sub && Notification.permission === 'granted') { on = true; await savePhone(sub); } // عنوان الجوال قد يتغير، فيُحفظ مع كل فتح
    }
  } catch { /* يُعاد في الفتح التالي */ }
  phoneBell.on = on;
  drawBell();
}
async function ringHere(b) {
  b.disabled = true;
  try {
    if (await Notification.requestPermission() !== 'granted') return drawBell();
    let key = null;
    for (let i = 0; i < 6 && !(key = await call('admin_push_key')); i++) await new Promise((r) => setTimeout(r, 1500)); // أول مرة يولّده الخادم
    if (!key) throw new Error('no key');
    const { pushManager } = await navigator.serviceWorker.ready;
    await (await pushManager.getSubscription())?.unsubscribe();
    await savePhone(await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
    phoneBell.on = true;
    drawBell();
    toast('فُعّلت الإشعارات على هذا الجوال');
  } catch { b.disabled = false; toast('لم تُفعّل. أعد المحاولة'); }
}
// من يخرج من الصفحة لا يبقى جواله يرن
async function silence() {
  try {
    const sub = canRing() && await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
    if (sub) { await call('admin_drop_phone', { endpoint: sub.endpoint }); await sub.unsubscribe(); }
  } catch { /* الخروج يتم ولو انقطع الاتصال */ }
}
navigator.serviceWorker?.addEventListener('message', (e) => {
  if (!$('app') || typeof e.data?.open !== 'string') return;
  if (location.hash === e.data.open) refresh(); else go(e.data.open.slice(1));
});

// والقسم مفتوح أمامه: ما يصل يظهر وحده
async function watch() {
  if (document.hidden || route.tab !== 'support' || !$('msgs') || $('dlg').open || (cache.support?.length ?? 0) > PAGE) return;
  const { box } = state, at = turn;
  try {
    const rows = await TABS.support.load();
    if (route.tab !== 'support' || state.box !== box || turn !== at) return;
    if (JSON.stringify(rows) !== JSON.stringify(cache.support)) { cache.support = rows; drawMain(); }
  } catch { return; }
  if (route.kind === 's') loadSide();
}
setInterval(watch, 15e3);

// ===== الرسم =====
function frame() {
  const waiting = { home: cache.home?.reports.length, support: state.waiting };
  $('nav').innerHTML = `<img class="logo" src="img/logo.svg" alt="زمرد">${Object.entries(TABS).map(([k, t]) => `<button data-go="${k}" ${route.tab === k ? 'aria-current="page"' : ''}>${icon(route.tab === k ? `${t.icon}-duo` : t.icon)}${t.title}${waiting[k] ? `<b aria-label="${ar(waiting[k])} بانتظارك">${ar(waiting[k])}</b>` : ''}</button>`).join('')}<footer><button data-out>تسجيل الخروج</button></footer>`;
}
function drawMain() {
  frame();
  $('main').innerHTML = cache[route.tab] ? TABS[route.tab].draw(cache[route.tab]) : WAIT;
}
function drawSide() {
  const open = !!route.kind, side = $('side');
  side.hidden = !open;
  const chat = route.kind === 's';
  $('app').classList.toggle('open', open);
  $('app').classList.toggle('sup', chat);
  document.documentElement.style.overflow = open && innerWidth < 900 ? 'hidden' : '';
  if (!open) return;
  if (chat) return drawChat();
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
  try { got = await DETAILS[route.kind].load(route.id) ?? false; } catch { got = route.kind === 's' && detail ? detail : false; } // انقطاع عابر لا يمحو ما يكتبه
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

const toast = (t) => { const e = $('toast'); if ($('dlg').open) $('dlg').append(e); e.innerHTML = t; e.classList.add('s'); clearTimeout(toast.timer); toast.timer = setTimeout(() => e.classList.remove('s'), 2800); };
async function act(button, name, args, done, got) {
  button.disabled = true;
  try {
    const data = await call(name, args);
    got?.(data);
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
  d.addEventListener('close', () => document.body.append($('toast')), { once: true }); // التنبيه يظهر فوق النافذة، ويبقى بعدها
}
async function suspend(button) {
  const from = route.kind === 'p' ? detail : null, serious = !!$('serious')?.checked;
  let a = detail;
  if (from) { button.disabled = true; try { a = await call('admin_account', { account: from.target.id }); } catch { return toast('تعذّر الاتصال'); } finally { button.disabled = false; } }
  const cancels = a.coming ? `، و${num(a.coming, 'يُلغى موعدها القادم', 'يُلغى موعداها القادمان', 'مواعيد قادمة لها تُلغى', 'موعدًا قادمًا لها تُلغى')} مع تنبيه الطرف الآخر` : '';
  ask(`إيقاف حساب ${a.name}`, `<p>${a.rider ? 'يختفي ملفها، ولا' : 'لا'} تستطيع الحجز ولا المراسلة${cancels}. ويمكنك إعادة تفعيل حسابها متى شئت.</p><h2>السبب</h2><div class="opts">${Object.entries(REASON).map(([k, t]) => `<label><input type="radio" name="why" value="${k}" ${from?.reason === k ? 'checked' : ''}>${icon('check')}${t}</label>`).join('')}</div><p class="note">يصلها السبب، وأن لها الاعتراض خلال ١٥ يومًا.</p>`,
    'أوقف الحساب', !!from, (b, form) => act(b, 'admin_suspend', { account: a.id, reason: form.why.value, report: from?.id ?? null, serious }, `أُوقف حساب ${a.name}`));
}
// شكواها على مستخدمة أخرى تصير بلاغًا مع بقية البلاغات
function toReport() {
  const c = detail;
  let who = null, made = null;
  ask(`بلاغ من شكوى ${first(c)}`, `<h2>على من؟</h2><div id="who"></div><h2>السبب</h2><div class="opts">${Object.entries(REASON).map(([k, t]) => `<label><input type="radio" name="why" value="${k}">${icon('check')}${t}</label>`).join('')}</div><p class="note">يصل ${first(c)}: «وصلنا بلاغكِ، وسنراجعه. ونحفظ معه نسخة من رسائلكِ هنا.»</p>`,
    'افتح البلاغ', false, async (b, form) => {
      const ok = await act(b, 'admin_support_report', { account: c.id, target: who.id, why: form.why.value }, 'فُتح البلاغ', (id) => { made = id; });
      if (ok) go(`home/p/${made}`);
      return ok;
    });
  const form = $('dlg').firstChild, main = form.querySelector('.g');
  const ready = () => { main.disabled = !(who && form.why.value); };
  const choose = (a) => {
    who = a;
    $('who').innerHTML = a ? `<div class="card">${face(a)}<span class="txt"><strong>${a.name}</strong><small>${about(a)}</small></span><button type="button" class="link" data-other>تغيير</button></div>` : SEARCH;
    ready();
    if (!a) $('find').focus();
  };
  form.addEventListener('change', ready);
  form.addEventListener('click', (e) => { const b = e.target.closest('[data-choose],[data-other]'); if (b) choose(found.find((a) => a.id === b.dataset.choose) ?? null); });
  choose(null);
}
function refuse() {
  const c = detail, last = c.messages.at(-1)?.id;
  let id = crypto.randomUUID(); // الرقم نفسه عند الإعادة، فلا يصلها الرفض مرتين
  ask(`ارفض اعتراض ${first(c)}`, `<p>تقرأ ${first(c)} ما تكتبه هنا.</p><label class="field why"><textarea name="why" rows="3" maxlength="2000" placeholder="اكتب السبب" aria-label="سبب الرفض"></textarea></label>`,
    'أرسل الرفض', false, (b, form) => act(b, 'admin_refuse_appeal', { id, account: c.id, body: form.why.value, last }, 'أُرسل الرفض'));
  const form = $('dlg').firstChild, ready = () => { form.querySelector('.g').disabled = !form.why.value.trim(); };
  form.addEventListener('input', () => { id = crypto.randomUUID(); ready(); });
  form.addEventListener('change', ready);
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
  else if (d.box) { state.box = d.box; delete cache.support; b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', x === b)); $('msgs').innerHTML = WAIT; loadMain(); }
  else if ('pick' in d) $('files').click();
  else if (d.unpick) { if (!draft().busy) { draft().files.splice(Number(d.unpick), 1); draft().id = null; drawDraft(); } }
  else if ('send' in d) send();
  else if ('ring' in d) ringHere(b);
  else if ('again' in d) { b.disabled = true; openAgain(); }
  else if ('solve' in d) { await act(b, 'admin_support_solve', { account: detail.id, solved: d.solve === 'yes', last: detail.messages.at(-1)?.id }, d.solve ? 'حُلّت' : 'عادت مفتوحة'); refresh(); }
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
  else if ('report' in d) toReport();
  else if ('refuse' in d) refuse();
  else if ('remove' in d) remove();
  else if ('close' in d) { if (await act(b, 'admin_close_report', { report: detail.id, serious: !!$('serious')?.checked }, 'أُغلق البلاغ')) refresh(); }
  else if ('google' in d) {
    b.disabled = true;
    store.setItem('at', location.hash); // من جاء من إشعار يعود إلى قسمه بعد الدخول
    const { error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } } });
    if (error) { b.disabled = false; toast('تعذّر الدخول. أعد المحاولة'); }
  } else if ('out' in d) { b.disabled = true; await silence(); await db.auth.signOut({ scope: 'local' }); location.replace(location.pathname); }
});
document.addEventListener('change', (e) => { if (e.target.id === 'files') { pick([...e.target.files]); e.target.value = ''; } });
let typing, found = [];
async function find(q) {
  try { const rows = q.trim() ? (await call('admin_accounts', { search: q })).filter((a) => route.kind !== 's' || a.id !== route.id).slice(0, 5) : []; if ($('find')?.value !== q) return; found = rows; } catch { return toast('تعذّر الاتصال'); }
  $('found').innerHTML = !q.trim() ? '' : list(found, (a) => `<button type="button" class="card" data-choose="${a.id}">${face(a)}<span class="txt"><strong>${a.name}</strong><small>${about(a)}</small></span></button>`, 'لا حساب بهذا الوصف');
}
document.addEventListener('change', (e) => { if (e.target.id === 'city' || e.target.id === 'months') { note[e.target.id] = e.target.value; recount(); } });
document.addEventListener('input', (e) => {
  const { id, value, dataset } = e.target;
  if (id === 'words') { Object.assign(draft(), { text: value, id: null }); drawDraft(); }
  if (dataset.note) { note[dataset.note] = value; note.id = null; $('phone').innerHTML = phone(); $('people').innerHTML = people(cache.notices); }
  if (id === 'find') { clearTimeout(typing); typing = setTimeout(find, 250, value); }
});
document.addEventListener('input', (e) => { if (e.target.id === 'q') { state.q = e.target.value; clearTimeout(typing); typing = setTimeout(loadMain, 250); } });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && route.kind && !$('dlg').open) back(); if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.id === 'words') send(); });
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
  if (location.hash.length < 2) history.replaceState(null, '', store.getItem('at') || location.pathname);
  store.removeItem('at');
  $('root').innerHTML = '<div class="app" id="app"><nav id="nav" aria-label="الأقسام"></nav><main id="main"></main><aside id="side" hidden aria-label="التفاصيل"></aside></div>';
  addEventListener('popstate', follow);
  follow();
  checkBell();
}
start();
