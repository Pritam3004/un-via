import { Fragment, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Content, MapData, Room } from './data';
import { nearest, plan, where } from './engine';
import ErrorBoundary from './ErrorBoundary';
import { Ico, Illus, type IconName } from './icons';
import { go, useHash } from './router';
import { setPrefs, setSel, useStore, type Prefs } from './store';
import { S } from './strings';

const BASE = import.meta.env.BASE_URL;
const CampusMap = lazy(() => import('./map3d')); // MapLibre is large, so it only loads when the map opens
const mins = (s: number) => Math.max(1, Math.round(s / 60));
const findRoom = (c: Content, id: string) => c.rooms.find((r) => r.id === id);

/** The planned route for the current start, destination and route type. */
function useRoute(c: Content) {
  const { prefs, sel } = useStore();
  return useMemo(() => (sel.from && sel.to ? plan(c, sel.from, sel.to, prefs.profile) : null), [c, sel.from, sel.to, prefs.profile]);
}

/* ---------- shared pieces ---------- */

/** One screen: sets the page title, announces it to screen readers and moves focus to the first heading. */
function Screen({ title, header, children }: { title: string; header?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null), hash = useHash();
  useEffect(() => {
    document.title = title + ' | VIA UN';
    const h = ref.current?.querySelector<HTMLElement>('h1'); h?.setAttribute('tabindex', '-1'); h?.focus({ preventScroll: true });
    if (window.scrollY) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    document.getElementById('live')!.textContent = title;
  }, [title, hash]);
  return <>{header}<main className="screen" ref={ref}>{children}</main></>;
}

function Redirect({ to }: { to: string }) { useEffect(() => go(to), [to]); return null; }

function Emblem({ small = false }: { small?: boolean }) {
  const [failed, setFailed] = useState(false);
  return failed ? null : <img className={'emblem' + (small ? ' sm' : '')} src={BASE + 'brand/un-emblem.svg'} alt="United Nations emblem" onError={() => setFailed(true)} />;
}
const Lock = ({ children }: { children: ReactNode }) => <span className="lock"><Emblem small /><span>{children}</span></span>;
const Spacer = ({ wide = false }: { wide?: boolean }) => <span className={'sp' + (wide ? ' wide' : '')} />;

function AppBar({ left, mid, right, wide = false }: { left?: ReactNode; mid: ReactNode; right?: ReactNode; wide?: boolean }) {
  return <header className="appbar"><div className="in">{left ?? <Spacer wide={wide} />}<div className="mid">{mid}</div>{right ?? <Spacer wide={wide} />}</div></header>;
}
const IconButton = ({ icon, label, onClick }: { icon: IconName; label: string; onClick: () => void }) =>
  <button type="button" className="ibtn" aria-label={label} title={label} onClick={onClick}><Ico name={icon} /></button>;

interface ActionProps { label: string; icon: IconName; onClick: () => void; className?: string; iconAfter?: boolean; disabled?: boolean; describedBy?: string }
const Action = ({ label, icon, onClick, className = '', iconAfter = false, disabled, describedBy }: ActionProps) =>
  <button type="button" className={'btn ' + className} onClick={onClick} disabled={disabled} aria-describedby={describedBy}>
    {!iconAfter && <Ico name={icon} />}<span>{label}</span>{iconAfter && <Ico name={icon} />}
  </button>;

const Brand = () => <AppBar wide
  mid={<span className="lock big"><Emblem /><span className="brand">{S.appName}</span></span>}
  right={<div className="tools"><IconButton icon="map" label={S.mapShow} onClick={() => go('/3d/0')} /><IconButton icon="sliders" label={S.prefs} onClick={() => go('/prefs')} /></div>} />;
const SubBar = ({ title, to }: { title: string; to: string }) => <AppBar left={<IconButton icon="arrow-left" label={S.back} onClick={() => go(to)} />} mid={<Lock>{title}</Lock>} />;

interface RadiosProps<T extends string> { legend: string; name: string; options: [T, string, IconName?][]; value: T; onChange: (v: T) => void; className?: string }
function Radios<T extends string>({ legend, name, options, value, onChange, className = 'opts' }: RadiosProps<T>) {
  return (
    <fieldset className={className}>
      <legend>{legend}</legend>
      {options.map(([v, label, icon]) => (
        <label className="opt" key={v}>
          <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} />
          <span className="tile">{icon && <Ico name={icon} />}{label}</span>
        </label>
      ))}
    </fieldset>
  );
}
function ProfileRadios({ className }: { className?: string }) {
  const { prefs } = useStore();
  return <Radios<Prefs['profile']> legend={S.routeType} name="profile" className={className} value={prefs.profile} onChange={(profile) => setPrefs({ profile })}
    options={[['standard', S.standard, 'route'], ['accessible', S.accessible, 'wheelchair']]} />;
}
const Unverified = () => <p className="warn" role="note"><Ico name="warn" /><span><b>{S.unverified}. </b>{S.unverifiedText}</span></p>;

/* ---------- screens ---------- */

function Slot({ icon, label, room, placeholder, kind }: { icon: 'pin' | 'flag'; label: string; room?: Room; placeholder: string; kind: 'from' | 'to' }) {
  return (
    <button type="button" className="slot" onClick={() => go('/select/' + kind)}>
      <span className="slot-ic"><Ico name={icon} /></span>
      <span className="slot-tx"><small>{label}</small><b>{room ? room.name : placeholder}</b></span>
      <Ico name="chevron" />
    </button>
  );
}

export function Home({ c }: { c: Content }) {
  const { prefs, sel } = useStore(), from = findRoom(c, sel.from), to = findRoom(c, sel.to), ready = !!(from && to);
  const nearestToilet = () => {
    const w = from && nearest(c, from.id, (r) => r.type === 'Toilet', prefs.profile);
    if (w) { setSel({ to: w.id }); go('/step/0'); } else { setSel({ to: '' }); go('/noroute'); }
  };
  return (
    <Screen title="Home" header={<Brand />}>
      <section className="hero"><h1>{S.hello}</h1><p className="mut">{S.tagline}</p></section>
      <section className="card plan">
        <Slot icon="pin" label={S.from} room={from} placeholder={S.pickStart} kind="from" />
        <div className="swaprow"><hr /><IconButton icon="swap" label={S.swap} onClick={() => setSel({ from: sel.to, to: sel.from })} /><hr /></div>
        <Slot icon="flag" label={S.to} room={to} placeholder={S.pickDest} kind="to" />
      </section>
      <ProfileRadios className="seg" />
      <Action label={S.start} icon="arrow-right" iconAfter className="primary big" disabled={!ready} describedBy="hint" onClick={() => go('/step/0')} />
      {from && <Action label={S.nearestWc} icon="toilet" onClick={nearestToilet} />}
      {!ready && <p id="hint" className="mut center">{S.chooseBoth}</p>}
      <p className="mut small center">{`${S.updated}: ${c.updated}. ${S.offline}`}</p>
    </Screen>
  );
}

export function Select({ c, kind }: { c: Content; kind: 'from' | 'to' }) {
  const { sel } = useStore(), [query, setQuery] = useState('');
  const other = kind === 'from' ? sel.to : sel.from, title = kind === 'from' ? S.pickStart : S.pickDest;
  const groups = useMemo(() => {
    const q = query.toLowerCase().trim();
    const hit = c.rooms.filter((r) => (kind === 'from' ? r.start : r.dest) && r.id !== other && [r.name, r.number, r.type, ...r.aliases, where(c, r.floor)].join(' ').toLowerCase().includes(q));
    const order = (id: string) => c.buildings.findIndex((b) => b.id === id);
    return [...c.floors].sort((a, b) => order(a.building) - order(b.building) || a.level - b.level)
      .map((f) => ({ f, rooms: hit.filter((r) => r.floor === f.id) })).filter((g) => g.rooms.length);
  }, [c, kind, other, query]);
  return (
    <Screen title={title} header={<SubBar title={title} to="/" />}>
      <h1 className="sr">{title}</h1>
      <label className="search">
        <Ico name="search" />
        <input type="search" aria-label={S.search} placeholder={S.search} value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <div className="groups">
        {groups.length === 0 && <p className="mut">{S.none}</p>}
        {groups.map(({ f, rooms }) => (
          <Fragment key={f.id}>
            <h2><Ico name="building" />{where(c, f.id)}</h2>
            {rooms.map((r) => (
              <button type="button" className="room" key={r.id} aria-current={r.id === sel[kind] ? 'true' : undefined} onClick={() => { setSel({ [kind]: r.id }); go('/'); }}>
                <span className="rt"><b>{r.name}</b><small>{[r.number, r.type, r.capacity ? r.capacity + ' seats' : '', r.notes].filter(Boolean).join(' · ')}</small></span>
                {r.accessible && <span className="badge"><Ico name="wheelchair" /><span className="sr">{S.stepFree}</span></span>}
                <Ico name="chevron" />
              </button>
            ))}
          </Fragment>
        ))}
      </div>
    </Screen>
  );
}

export function PrefsView() {
  const { prefs } = useStore();
  return (
    <Screen title={S.prefs} header={<SubBar title={S.prefs} to="/" />}>
      <h1 className="sr">{S.prefs}</h1>
      <ProfileRadios />
      <Radios<Prefs['hand']> legend={S.layout} name="hand" value={prefs.hand} onChange={(hand) => setPrefs({ hand })} options={[['right', S.rightHand], ['left', S.leftHand]]} />
      <Radios<Prefs['size']> legend={S.textSize} name="size" value={prefs.size} onChange={(size) => setPrefs({ size })} options={[['s', S.small], ['m', S.medium], ['l', S.large]]} />
      <Action label={S.done} icon="check" className="primary big" onClick={() => go('/')} />
    </Screen>
  );
}

function ConfirmExit({ onCancel }: { onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-labelledby="dt" onClose={onCancel}>
      <h2 id="dt">{S.leave}</h2>
      <div className="row">
        <Action label={S.leaveNo} icon="arrow-left" onClick={onCancel} />
        <Action label={S.leaveYes} icon="x" className="primary" onClick={() => go('/')} />
      </div>
    </dialog>
  );
}

export function NoRoute() {
  const { prefs } = useStore();
  return (
    <Screen title={S.noRoute} header={<SubBar title={S.noRoute} to="/" />}>
      <h1>{S.noRoute}</h1>
      <p>{prefs.profile === 'accessible' ? S.noAccessible : S.noRouteText}</p>
      <Action label={S.prefs} icon="sliders" onClick={() => go('/prefs')} />
      <Action label={S.back} icon="home" className="primary" onClick={() => go('/')} />
    </Screen>
  );
}

export function Step({ c, index }: { c: Content; index: number }) {
  const { sel } = useStore(), p = useRoute(c), [confirming, setConfirming] = useState(false);
  if (!sel.from || !sel.to) return <Redirect to="/" />;
  if (!p || !p.steps.length) return <NoRoute />;
  const n = p.steps.length; if (index >= n) return <Redirect to="/arrived" />;
  const s = p.steps[index];
  return (
    <Screen title={`${index + 1}/${n}: ${s.title}`} header={
      <AppBar left={<IconButton icon="x" label={S.exit} onClick={() => setConfirming(true)} />}
        mid={<span className="count" aria-label={`Step ${index + 1} of ${n}`}>{index + 1} / {n}</span>}
        right={<div className="tools"><IconButton icon="list" label={S.steps} onClick={() => go('/map/' + index)} /><IconButton icon="map" label={S.mapShow} onClick={() => go('/3d/' + index)} /></div>} />}>
      <div className="prog" role="progressbar" aria-label="Route progress" aria-valuemin={1} aria-valuemax={n} aria-valuenow={index + 1}>
        <span className="fill" style={{ width: ((index + 1) / n) * 100 + '%' }} />
      </div>
      <p className="chip"><Ico name="building" />{s.where}</p>
      {!s.verified && <Unverified />}
      <div className="stepbody">
        {s.image ? <img className="photo" src={BASE + s.image} alt={s.alt ?? ''} /> : s.icon ? <div className="hero-ic" aria-hidden="true"><Illus name={s.icon} /></div> : null}
        <div className="tx">
          <h1>{s.title}</h1>
          {s.text.map((t, k) => <p key={k}>{t}</p>)}
          <p className="mut small meta"><Ico name="clock" />≈ {s.meters} m</p>
        </div>
      </div>
      <nav className="bottom" aria-label="Step navigation">
        <Action label={S.back} icon="arrow-left" onClick={() => go(index === 0 ? '/' : '/step/' + (index - 1))} />
        <Action label={S.next} icon="arrow-right" iconAfter className="primary" onClick={() => go(index === n - 1 ? '/arrived' : '/step/' + (index + 1))} />
      </nav>
      {confirming && <ConfirmExit onCancel={() => setConfirming(false)} />}
    </Screen>
  );
}

/** The route as a list of steps. */
export function Overview({ c, index }: { c: Content; index: number }) {
  const { prefs } = useStore(), p = useRoute(c);
  if (!p) return <Redirect to="/" />;
  return (
    <Screen title={S.overview} header={<AppBar left={<IconButton icon="arrow-left" label={S.back} onClick={() => go('/step/' + index)} />} mid={<Lock>{S.overview}</Lock>} right={<IconButton icon="map" label={S.mapShow} onClick={() => go('/3d/' + index)} />} />}>
      <h1>{S.overview}</h1>
      {!p.verified && <Unverified />}
      <p className="mut">{`${p.meters} m · ≈ ${mins(p.seconds)} min · ${prefs.profile === 'accessible' ? S.accessible : S.standard}`}</p>
      <ol className="timeline">
        {p.steps.map((s, k) => (
          <li key={k}>
            <button type="button" className={'tl' + (k === index ? ' now' : '')} aria-current={k === index ? 'step' : undefined} onClick={() => go('/step/' + k)}>
              <span className="dot">{k + 1}</span><span className="rt"><b>{s.title}</b><small>{s.where}</small></span>
            </button>
          </li>
        ))}
      </ol>
    </Screen>
  );
}

export function Arrived({ c }: { c: Content }) {
  const { sel } = useStore(), p = useRoute(c);
  if (!p) return <Redirect to="/" />;
  return (
    <Screen title={S.arrived} header={<AppBar mid={S.appName} />}>
      <div className="hero-ic ok" aria-hidden="true"><Illus name="arrive" /></div>
      <h1>{S.arrived}</h1>
      <p className="center">{`${S.arrivedText} ${findRoom(c, sel.to)?.name ?? ''}`.trim()}</p>
      <Action label={S.confirm} icon="check" className="primary big" onClick={() => { setSel({ from: sel.to, to: '' }); go('/'); }} />
      <Action label={S.startNew} icon="home" onClick={() => { setSel({ from: '', to: '' }); go('/'); }} />
      <Action label={S.back} icon="arrow-left" onClick={() => go('/step/' + (p.steps.length - 1))} />
    </Screen>
  );
}

export function MapScreen({ c, md, index }: { c: Content; md: MapData | null; index: number }) {
  const p = useRoute(c), hasRoute = !!p;
  const route = useMemo(() => {
    const ns = new Map(c.nodes.map((n) => [n.id, n]));
    return (p?.nodes ?? []).map((id) => ns.get(id)).filter((n) => n?.lng != null).map((n) => [n!.lng!, n!.lat!] as [number, number]);
  }, [c, p]);
  return (
    <Screen title={S.mapTitle} header={
      <AppBar left={<IconButton icon="arrow-left" label={S.back} onClick={() => go(hasRoute ? '/step/' + index : '/')} />} mid={<Lock>{S.mapTitle}</Lock>}
        right={hasRoute ? <IconButton icon="list" label={S.steps} onClick={() => go('/map/' + index)} /> : null} />}>
      <h1 className="sr">{S.mapTitle}</h1>
      {md ? (
        <ErrorBoundary fallback={<div className="map3d">{S.mapFail}</div>}>
          <Suspense fallback={null}><CampusMap md={md} route={route} focus={p?.steps[index]?.at} /></Suspense>
        </ErrorBoundary>
      ) : <div className="map3d">{S.mapMissing}</div>}
      <p className="mut small">{S.floorHint}</p>
      <p className="mut small">{S.mapNote}</p>
    </Screen>
  );
}
