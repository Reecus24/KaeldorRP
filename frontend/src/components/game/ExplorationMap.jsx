import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, LocateFixed, Minus, Plus, Footprints, MapPin, Eye, Swords } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, errMessage } from '@/lib/api';
import { de } from '@/lib/i18n';
import '@/exploration.css';

const same = (a,b) => a && b && a[0]===b[0] && a[1]===b[1];
const number = n => Number(n).toLocaleString('de-DE',{maximumFractionDigits:1});
export const fieldLabel = p => p ? `Feld ${p[0]+1} / ${p[1]+1}` : 'Unbekannter Standort';

export default function ExplorationMap({ atlas, selected, onSelect, players=[], path=[], owner=false }) {
    const [zoom,setZoom]=useState(1), scroll=useRef(null), svg=useRef(null);
    const tiles=useMemo(()=>new Map(atlas.tiles.map(t=>[`${t.x},${t.y}`,t])),[atlas.tiles]);
    const focus=selected||atlas.position||[0,0];
    const focusRef=useRef(focus);focusRef.current=focus;
    const center=useCallback(p=>{if(!p||!scroll.current||!svg.current)return;const box=svg.current.getBoundingClientRect(),view=scroll.current;view.scrollTo({left:(p[0]+.5)/atlas.width*box.width-view.clientWidth/2,top:(p[1]+.5)/atlas.height*box.height-view.clientHeight/2,behavior:'smooth'});},[atlas.width,atlas.height]);
    useEffect(()=>{center(focusRef.current);},[atlas.generation,zoom,center]);
    const choose=(x,y)=>onSelect([Math.max(0,Math.min(atlas.width-1,x)),Math.max(0,Math.min(atlas.height-1,y))]);
    const key=e=>{const steps={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(steps[e.key]){e.preventDefault();const d=steps[e.key];choose(focus[0]+d[0],focus[1]+d[1]);}if(e.key==='Home'&&atlas.position){e.preventDefault();onSelect(atlas.position);center(atlas.position);}};
    return <section className="atlas-map" aria-label={owner?'Weltkarte im Editor':'Erkundbare Weltkarte'}>
        <div className="atlas-toolbar"><span><Compass size={17}/>{owner?'Die ganze Welt':`${number(atlas.explored/atlas.total*100)} % erkundet`}</span><div><button aria-label="Karte verkleinern" disabled={zoom<=1} onClick={()=>setZoom(z=>Math.max(1,z-.5))}><Minus size={17}/></button><span>{zoom}×</span><button aria-label="Karte vergrößern" disabled={zoom>=3} onClick={()=>setZoom(z=>Math.min(3,z+.5))}><Plus size={17}/></button><button aria-label="Zum eigenen Standort" disabled={!atlas.position} onClick={()=>{onSelect(atlas.position);center(atlas.position);}}><LocateFixed size={18}/></button></div></div>
        <div className="atlas-viewport" ref={scroll}>
            <svg ref={svg} viewBox={`0 0 ${atlas.width*24} ${atlas.height*24}`} style={{width:`${zoom*100}%`,minWidth:640*zoom}} tabIndex={0} role="img" aria-label={`Weltkarte, ${atlas.width} mal ${atlas.height} Felder. ${fieldLabel(focus)} ausgewählt. Pfeiltasten wählen ein Feld, Pos1 deinen Standort.`} onKeyDown={key} onClick={e=>{const r=e.currentTarget.getBoundingClientRect();choose(Math.floor((e.clientX-r.left)/r.width*atlas.width),Math.floor((e.clientY-r.top)/r.height*atlas.height));}}>
                <rect width="100%" height="100%" fill="#111c1d"/>
                {Array.from({length:atlas.total},(_,i)=>{const x=i%atlas.width,y=Math.floor(i/atlas.width),t=tiles.get(`${x},${y}`);return <g key={i} data-field={`${x},${y}`}>
                    <rect x={x*24} y={y*24} width={24} height={24} fill={t?.color||((x+y)%2?'#152223':'#172526')} stroke="#091b1c" strokeOpacity=".25" strokeWidth=".5"><title>{t?.name||'Unerkundetes Gelände'} · {fieldLabel([x,y])}</title></rect>
                    {!t && x%4===0 && y%4===0 && <text x={x*24+12} y={y*24+16} textAnchor="middle" fill="#677e78" opacity=".45" fontSize="12" pointerEvents="none">✧</text>}
                    {t && !t.place && ['forest','mountains','hills'].includes(t.biome) && <path d={t.biome==='forest'?`M${x*24+12} ${y*24+5}l-6 11h12z m0 4v13`:`M${x*24+4} ${y*24+18}l8-12 8 12z`} fill="#102921" stroke="#152d25" opacity=".5" strokeWidth="1.5" pointerEvents="none"/>}
                    {t?.place && <g pointerEvents="none"><path d={`M${x*24+7} ${y*24+11}l5-5 5 5v8H${x*24+7}z`} fill="#ead5a0" stroke="#3c3424" strokeWidth="1.5"/><circle cx={x*24+12} cy={y*24+15} r="1.5" fill="#4e4934"/></g>}
                </g>;})}
                {path.length>1&&<polyline points={path.map(([x,y])=>`${x*24+12},${y*24+12}`).join(' ')} fill="none" stroke="#ead59b" strokeWidth="2" strokeDasharray="4 4" pointerEvents="none"/>}
                {players.filter(p=>p.coordinates).map((p,i)=><g key={p.id} pointerEvents="none"><circle cx={p.coordinates[0]*24+16} cy={p.coordinates[1]*24+8} r="4" fill={p.online?'#b7c8e6':'#667b87'} stroke="#142125" strokeWidth="1.5"/><title>{p.name} · {fieldLabel(p.coordinates)}</title></g>)}
                {atlas.position&&<g pointerEvents="none"><circle cx={atlas.position[0]*24+12} cy={atlas.position[1]*24+12} r="8" fill="#142c29" stroke="#b7e2ba" strokeWidth="2"/><circle cx={atlas.position[0]*24+12} cy={atlas.position[1]*24+12} r="3" fill="#c6edc3"/></g>}
                <rect x={focus[0]*24+1} y={focus[1]*24+1} width="22" height="22" rx="2" fill="none" stroke="#fff0bc" strokeWidth="2" pointerEvents="none"/>
                <text x={atlas.width*24-17} y="23" textAnchor="middle" fill="#d8ccac" fontFamily="serif" fontSize="16" pointerEvents="none">N ↑</text>
            </svg>
        </div>
        <div className="atlas-legend"><span><i className="atlas-fog"/>Unerkundet</span><span><i className="atlas-site-key"/>Entdeckter Ort</span><span><i className="atlas-you"/>Du</span><span><i className="atlas-friend"/>Mitspieler</span></div>
        <form className="atlas-coordinates" onSubmit={e=>{e.preventDefault();onSelect(focus);center(focus);}}><label>X<input aria-label="Zielkoordinate X" type="number" min="1" max={atlas.width} value={focus[0]+1} onChange={e=>choose(Number(e.target.value)-1,focus[1])}/></label><label>Y<input aria-label="Zielkoordinate Y" type="number" min="1" max={atlas.height} value={focus[1]+1} onChange={e=>choose(focus[0],Number(e.target.value)-1)}/></label><button type="submit">Feld zeigen</button><small>Karte antippen oder Pfeiltasten nutzen. Zum Verschieben scrollen.</small></form>
    </section>;
}

export function ExplorationJourney({data,busy,onTravel,focusRegion}) {
    const {atlas}=data;
    const [selected,setSelected]=useState(atlas.position||[0,0]),[quote,setQuote]=useState(null),[error,setError]=useState('');
    const [positionX,positionY]=atlas.position||[0,0], [x,y]=selected;
    useEffect(()=>{setSelected([positionX,positionY]);},[atlas.generation,positionX,positionY]);
    const focusedTile=atlas.tiles.find(t=>t.region_id===focusRegion),peer=data.presence.find(p=>p.region===focusRegion||p.travel?.to===focusRegion),match=/^wild_(\d+)_(\d+)$/.exec(focusRegion);
    const [focusX,focusY]=focusedTile?[focusedTile.x,focusedTile.y]:(peer?.travel?.to===focusRegion?peer?.travel?.coordinates:peer?.coordinates)||(match&&[+match[1],+match[2]])||[];
    useEffect(()=>{if(focusRegion&&focusX!=null&&focusY!=null)setSelected([focusX,focusY]);},[focusRegion,focusX,focusY]);
    const here=same(selected,atlas.position),tile=atlas.tiles.find(t=>same([t.x,t.y],selected));
    useEffect(()=>{let active=true;setQuote(null);setError('');if(!here)api.post('/world/atlas/route',{x,y,generation:atlas.generation}).then(({data:q})=>{if(active)setQuote(q);}).catch(e=>{if(active)setError(errMessage(e));});return()=>{active=false;};},[x,y,here,atlas.generation,atlas.revision,data.blocked]);
    const reason=quote?.reason||data.blocked;
    return <div className="atlas-journey"><ExplorationMap atlas={atlas} selected={selected} onSelect={setSelected} players={data.presence} path={quote?.path||[]}/><section className="atlas-destination" aria-live="polite">
        <span className="world-eyebrow">{here?'DEIN STANDORT':tile?'DEIN NÄCHSTES ZIEL':'JENSEITS DES BEKANNTEN'}</span>
        <h2>{tile?.name||'Ins Unbekannte'}</h2><span className="atlas-location"><MapPin size={14}/>{fieldLabel(selected)}{tile&&` · ${tile.terrain_name}`}</span>
        <p>{tile?.description||'Was liegt hinter dem Horizont? Reise in diese Gegend, um ihr Gelände und verborgene Orte aufzudecken.'}</p>
        {here?<><div className="atlas-location-note"><LocateFixed size={18}/>Hier beginnt dein nächster Weg.</div><p className="atlas-help">Wähle ein beliebiges Feld. Du kannst auch außerhalb von Dörfern rasten, handeln und freie RP-Aktionen spielen.</p><Link className="atlas-combat" to="/combat"><Swords size={16}/>Begegnungen & Kämpfe</Link></>:<>
            {quote&&<dl className="atlas-estimate"><div><dt>Strecke</dt><dd>{number(quote.distance)} Felder</dd></div><div><dt>Energie</dt><dd>{number(quote.energy)}</dd></div><div><dt>Reisezeit</dt><dd>{number(quote.minutes)} Spielminuten<small>{quote.real_seconds===0?'Sofortige Ankunft':`${number(quote.real_seconds/60)} Minuten in Echtzeit`}</small></dd></div></dl>}
            {error&&<p role="alert" className="world-blocked">{de(error)}</p>}{reason&&<p className="world-blocked">{de(reason)}</p>}
            <button className="atlas-primary" disabled={busy||!quote||!!reason} onClick={()=>onTravel({x:selected[0],y:selected[1],generation:atlas.generation})}><Footprints size={17}/>{quote?(tile?'Hierhin reisen':'Aufbrechen & erkunden'):'Reise wird berechnet…'}</button>
            <p className="atlas-help">Gelände und Wetter sind eingerechnet. Ein Reiseereignis kann die Ankunft verzögern. Neue Felder und Orte deckst du bei der Ankunft auf.</p>
        </>}
        <div className="atlas-progress"><Eye size={18}/><div><strong>{atlas.explored} / {atlas.total} Felder</strong><small>{atlas.discoveries} Orte entdeckt · Deine persönliche Erkundung</small></div></div>
        {atlas.tiles.some(t=>t.place)&&<details className="atlas-discoveries"><summary>Entdeckte Orte</summary>{atlas.tiles.filter(t=>t.place).map(t=><button key={`${t.x},${t.y}`} onClick={()=>setSelected([t.x,t.y])}><span>{t.name}</span><small>{t.x+1} / {t.y+1}</small></button>)}</details>}
    </section></div>;
}
