import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, LocateFixed, Minus, Plus, Footprints, MapPin, Eye, Swords, Grid3X3, Tags } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, errMessage } from '@/lib/api';
import { de } from '@/lib/i18n';
import '@/exploration.css';
import '@/cartography.css';
import AtlasIllustration from './AtlasIllustration';
import { FIELD_SIZE as S } from '@/lib/atlasArt';

const same = (a,b) => a && b && a[0]===b[0] && a[1]===b[1];
const number = n => Number(n).toLocaleString('de-DE',{maximumFractionDigits:1});
export const fieldLabel = p => p ? `Feld ${p[0]+1} / ${p[1]+1}` : 'Unbekannter Standort';

export default function ExplorationMap({ atlas, selected, onSelect, players=[], path=[], owner=false }) {
    const [zoom,setZoom]=useState(1), [showGrid,setShowGrid]=useState(owner), [showNames,setShowNames]=useState(true);
    const scroll=useRef(null), svg=useRef(null), pan=useRef(null), suppressClick=useRef(false);
    const tiles=useMemo(()=>new Map(atlas.tiles.map(t=>[`${t.x},${t.y}`,t])),[atlas.tiles]);
    const focus=selected||atlas.position||[0,0];
    const focusRef=useRef(focus);focusRef.current=focus;
    const center=useCallback(p=>{if(!p||!scroll.current||!svg.current)return;const box=svg.current.getBoundingClientRect(),view=scroll.current;view.scrollTo({left:(p[0]+.5)/atlas.width*box.width-view.clientWidth/2,top:(p[1]+.5)/atlas.height*box.height-view.clientHeight/2,behavior:window.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});},[atlas.width,atlas.height]);
    useEffect(()=>{center(focusRef.current);},[atlas.generation,zoom,center]);
    const choose=(x,y)=>onSelect([Math.max(0,Math.min(atlas.width-1,x)),Math.max(0,Math.min(atlas.height-1,y))]);
    const key=e=>{const steps={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};if(steps[e.key]){e.preventDefault();const d=steps[e.key];choose(focus[0]+d[0],focus[1]+d[1]);}if(e.key==='Home'&&atlas.position){e.preventDefault();onSelect(atlas.position);center(atlas.position);}};
    const down=e=>{if(e.pointerType==='touch'||e.button!==0)return;pan.current={x:e.clientX,y:e.clientY,left:scroll.current.scrollLeft,top:scroll.current.scrollTop,moved:false};suppressClick.current=false;e.currentTarget.setPointerCapture?.(e.pointerId);};
    const move=e=>{const p=pan.current;if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;if(Math.hypot(dx,dy)>5)p.moved=true;if(p.moved){scroll.current.scrollLeft=p.left-dx;scroll.current.scrollTop=p.top-dy;}};
    const up=e=>{suppressClick.current=!!pan.current?.moved;pan.current=null;if(e.currentTarget.hasPointerCapture?.(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);};
    const targetX=(focus[0]+.5)*S,targetY=(focus[1]+.5)*S;
    return <section className="atlas-map illustrated-atlas" aria-label={owner?'Weltkarte im Editor':'Erkundbare Weltkarte'}>
        <div className="atlas-toolbar"><div className="cartography-heading"><Compass size={24}/><div><strong>{owner?'Der Atlas des Reiches':'Deine Weltkarte'}</strong><small>{owner?'Vollständige Kartographie':`${number(atlas.explored/atlas.total*100)} % der Welt erkundet`}</small></div></div><div className="cartography-tools"><button aria-label="Raster anzeigen" title="Raster ein- oder ausblenden" aria-pressed={showGrid} onClick={()=>setShowGrid(v=>!v)}><Grid3X3 size={17}/></button><button aria-label="Ortsnamen anzeigen" title="Ortsnamen ein- oder ausblenden" aria-pressed={showNames} onClick={()=>setShowNames(v=>!v)}><Tags size={17}/></button><span className="cartography-tool-divider"/><button aria-label="Karte verkleinern" disabled={zoom<=1} onClick={()=>setZoom(z=>Math.max(1,z-.5))}><Minus size={17}/></button><span className="cartography-zoom">{number(zoom)}×</span><button aria-label="Karte vergrößern" disabled={zoom>=3} onClick={()=>setZoom(z=>Math.min(3,z+.5))}><Plus size={17}/></button><button aria-label="Zum eigenen Standort" title="Zum eigenen Standort" disabled={!atlas.position} onClick={()=>{onSelect(atlas.position);center(atlas.position);}}><LocateFixed size={18}/></button></div></div>
        <div className="cartography-frame"><div className="atlas-viewport" ref={scroll}>
            <svg ref={svg} viewBox={`0 0 ${atlas.width*S} ${atlas.height*S}`} style={{width:`${zoom*100}%`,minWidth:800*zoom}} tabIndex={0} role="img" aria-label={`Weltkarte, ${atlas.width} mal ${atlas.height} Felder. ${fieldLabel(focus)} ausgewählt. Pfeiltasten wählen ein Feld, Pos1 deinen Standort.`} onKeyDown={key} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={e=>{if(suppressClick.current){suppressClick.current=false;return;}const r=e.currentTarget.getBoundingClientRect();choose(Math.floor((e.clientX-r.left)/r.width*atlas.width),Math.floor((e.clientY-r.top)/r.height*atlas.height));}}>
                <AtlasIllustration atlas={atlas} focus={focus} showNames={showNames}/>
                {path.length>1&&<g pointerEvents="none"><polyline points={path.map(([x,y])=>`${x*S+S/2},${y*S+S/2}`).join(' ')} fill="none" stroke="#f5e6bf" strokeWidth="6" strokeLinecap="round"/><polyline data-travel-path points={path.map(([x,y])=>`${x*S+S/2},${y*S+S/2}`).join(' ')} fill="none" stroke="#8f4134" strokeWidth="2.5" strokeDasharray="5 7" strokeLinecap="round"/></g>}
                {Array.from({length:atlas.total},(_,i)=>{const x=i%atlas.width,y=Math.floor(i/atlas.width),t=tiles.get(`${x},${y}`);return <rect key={i} data-field={`${x},${y}`} className="cartography-field" x={x*S} y={y*S} width={S} height={S} fill="transparent" stroke={showGrid?'#6e5738':'none'} strokeOpacity=".28" strokeWidth="1"><title>{t?.name||'Unerkundetes Gelände'} · {fieldLabel([x,y])}</title></rect>;})}
                {players.filter(p=>p.coordinates).map(p=><g key={p.id} data-companion-marker transform={`translate(${(p.coordinates[0]+.5)*S+14} ${(p.coordinates[1]+.5)*S-15})`} pointerEvents="none"><path d="M0 0V-16l17 3-4 5 4 5H0" fill={p.online?'#4d7185':'#838079'} stroke="#f0dfb4" strokeWidth="2"/><title>{p.name} · {fieldLabel(p.coordinates)}</title></g>)}
                <g data-selected-marker transform={`translate(${targetX} ${targetY})`} pointerEvents="none" stroke="#8f4134" fill="none"><circle r="22" strokeWidth="1.5" strokeDasharray="3 3"/><path d="M-28 0h9m38 0h9M0-28v9m0 38v9" strokeWidth="2"/>{showGrid&&<rect x={-S/2} y={-S/2} width={S} height={S} strokeWidth="2"/>}</g>
                {atlas.position&&<g data-current-marker transform={`translate(${(atlas.position[0]+.5)*S-14} ${(atlas.position[1]+.5)*S-17})`} pointerEvents="none"><path d="M0 13C-4 5-12 1-12-7a12 12 0 1 1 24 0C12 1 4 5 0 13Z" fill="#874235" stroke="#f6e5bb" strokeWidth="2.5"/><circle cy="-7" r="4" fill="#f3dfaf"/><title>Dein Standort</title></g>}
            </svg>
        </div><div className="cartography-compass" aria-hidden="true"><svg viewBox="0 0 100 112"><circle cx="50" cy="57" r="30" fill="#e8d6a6" fillOpacity=".55" stroke="currentColor" strokeWidth=".7"/><circle cx="50" cy="57" r="24" fill="none" stroke="currentColor" strokeWidth=".5"/><path d="M50 16 57 50 91 57 57 64 50 98 43 64 9 57 43 50Z" fill="#f1e2ba" stroke="currentColor" strokeWidth="1"/><path d="M50 16V57L57 50ZM91 57H50L57 64ZM50 98V57L43 64ZM9 57H50L43 50Z" fill="currentColor"/><circle cx="50" cy="57" r="4" fill="#e8d5a7" stroke="currentColor"/><text x="50" y="12" textAnchor="middle" fill="currentColor" fontSize="13" fontFamily="Georgia">N</text></svg></div></div>
        <div className="cartography-footer"><span>KAELDOR <b>·</b> AUFZEICHNUNGEN EINES REISENDEN</span><span>{atlas.width} × {atlas.height} Felder</span></div>
        <div className="atlas-legend"><span><i className="atlas-fog"/>Unerkundet</span><span><i className="atlas-site-key"/>Entdeckter Ort</span><span><i className="atlas-you"/>Du</span><span><i className="atlas-friend"/>Mitspieler</span></div>
        <form className="atlas-coordinates" onSubmit={e=>{e.preventDefault();onSelect(focus);center(focus);}}><label>X<input aria-label="Zielkoordinate X" type="number" min="1" max={atlas.width} value={focus[0]+1} onChange={e=>choose(Number(e.target.value)-1,focus[1])}/></label><label>Y<input aria-label="Zielkoordinate Y" type="number" min="1" max={atlas.height} value={focus[1]+1} onChange={e=>choose(focus[0],Number(e.target.value)-1)}/></label><button type="submit">Feld zeigen</button><small>Ein Ziel antippen. Zum Verschieben ziehen oder scrollen. Pfeiltasten wählen ein Feld.</small></form>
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
