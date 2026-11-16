import { memo, useId, useMemo } from 'react';
import { FIELD_SIZE as S, inkNoise, landContour, landscapeLayers, placeLabels, washColor } from '@/lib/atlasArt';

function Pine({x,y,scale=1}) {
    return <g transform={`translate(${x} ${y}) scale(${scale})`} stroke="#3d533b" strokeWidth="1" strokeLinejoin="round"><path d="M0 5v6m-5 1q5-2 10 0" fill="none" opacity=".6"/><path d="M0-15 5-6 3-6 8 2 5 1 10 7Q0 11-10 7L-5 1-8 2-3-6-5-6Z" fill="#58734c"/><path d="M0-13 0 7-7 6-3 1-5 0-1-7-3-6Z" fill="#a2ad79" opacity=".65" stroke="none"/><path d="M1-7 4-4M1 0 6 3" fill="none" opacity=".6"/></g>;
}

function TerrainMark({tile}) {
    const {x,y,biome,place}=tile,n=inkNoise(x,y),dx=(n-.5)*9,dy=(inkNoise(x,y,5)-.5)*8;
    if(place)return null;
    const transform=`translate(${(x+.5)*S+dx} ${(y+.5)*S+dy})`;
    if(biome==='forest')return <g transform={transform}><Pine x={-9} y={-5} scale={.75+n*.18}/><Pine x={9} y={-3} scale={.83}/><Pine x={-2} y={9} scale={.95}/></g>;
    if(biome==='mountains')return <g transform={transform} stroke="#6c6654" strokeWidth="1.2" strokeLinejoin="round"><path d="M-25 16-10-11-2 1 8-24 28 17Q2 22-25 16Z" fill="#b3ae91"/><path d="M8-24 5-7 12-3 11 4 22 14 28 17Z" fill="#817f6d" stroke="none"/><path d="M-10-11-15 2-9-1-5 6-2 1M8-24 0-4 6-7 11-3 15-5Z" fill="#ede3c6"/><path d="M7 0 1 11M9 7 5 16M-11 5-18 15M15 5 20 15" fill="none" opacity=".6"/></g>;
    if(biome==='hills')return <g transform={transform} fill="none" stroke="#777750" strokeWidth="1" opacity=".8"><path d="M-23 11Q-9-12 7 10M-1 9Q11-8 24 12M-18 15q7-4 15-1m9 1 10 2"/><path d="M-8 1-12 8M-3 4-7 11M13 3 10 9" opacity=".5"/></g>;
    if(biome==='shore')return <g transform={transform} fill="none" stroke="#528482" strokeWidth="1.3" opacity=".8"><path d="M-17-7q8-5 17 0t17 0M-20 0q10-5 20 0t16 0M-14 7q6-4 13 0t17 0M-7 13q7-3 14 0"/></g>;
    if(biome==='marsh')return <g transform={transform} fill="none" stroke="#667952" strokeWidth="1" opacity=".75"><path d="M-12 10v-14m0 6-4-5m4 3 5-7M7 8v-18m0 9 5-7m-5 10-4-5M-21 12q12-3 18 0m5-2 18 1M-13-4v-5m20-1v-5"/><ellipse cx="2" cy="15" rx="17" ry="2" opacity=".4"/></g>;
    return <g transform={transform} fill="none" stroke="#7c8651" strokeWidth="1" opacity=".55"><path d={n>.5?'M-10 4q1-5-2-7m2 7 4-5M7-5q1-4-1-6m1 6 3-3M-1 15l-2-4m2 4 3-5':'M-15 0h4m16 11h5M0-11h3'}/></g>;
}

function Settlement({kind='hamlet'}) {
    if(kind==='ruins')return <g stroke="#62523d" strokeWidth="1.2" strokeLinejoin="round"><path d="M-17 12V-7h4v-7h6v8h5V5h7V-9h5v-5h4v26Z" fill="#c8bea0"/><path d="M-13-5h6M7-6h4M-16 2h5m18 3h5M-18 15h35"/><path d="M-7 12V3q6-7 11 0v9" fill="#7c745d"/><path d="M-20 12q-5-7-3-12m2 8-7-3m7-1 4-7" fill="none" stroke="#738152"/></g>;
    if(kind==='camp')return <g stroke="#674e38" strokeWidth="1.2" strokeLinejoin="round"><path d="M-22 12-10-12 3 12Z" fill="#d4b27a"/><path d="m-10-12 8-2 14 26H3Z" fill="#a98d61"/><path d="m-10-2-6 14h12Z" fill="#5b503b"/><path d="m13 9 9 5m-10 0 10-5"/><path d="M16 10q-6-5 1-12-1 6 4 7l-2 6Z" fill="#b76837"/></g>;
    if(kind==='grove')return <g><Pine x={-9} y={3}/><Pine x={11} y={4} scale={.8}/><path d="M-4 16q-8-7-1-12 2 3 2 7 6-7 9-3-1 8-10 8Z" fill="#93a05c" stroke="#53653e"/><ellipse cy="19" rx="22" ry="3" fill="#748350" opacity=".25"/></g>;
    if(kind==='crossroads')return <g stroke="#634d35" strokeWidth="1.2" strokeLinejoin="round"><path d="M-17-4h31v17h-31Z" fill="#d7bf87"/><path d="M-21-3-14-16H11L18-3Z" fill="#a56543"/><path d="M-17-3v16m14-16v16M10-3v16M-19 7h35" fill="none"/><path d="M-8-16-11-3M3-16 5-3" stroke="#ecd4a3" strokeWidth="4"/><circle cx="-10" cy="15" r="3" fill="#66583c"/><circle cx="10" cy="15" r="3" fill="#66583c"/></g>;
    if(['keep','fortress','castle'].includes(kind))return <g stroke="#5e513c" strokeWidth="1.2" strokeLinejoin="round"><path d="M-20 14V-15h5v5h5v-5h5v10H5v-10h5v5h5v-5h5v29Z" fill="#c7b990"/><path d="M-5 14V3Q0-3 5 3v11M-15-4v6m30-6v6" fill="#5a5140"/><path d="M-23 17h46"/></g>;
    return <g stroke="#674f35" strokeWidth="1.1" strokeLinejoin="round"><path d="M-22 1h15v13h-15ZM3-5h18v19H3ZM-8-9H7v23H-8Z" fill="#e9d1a0"/><path d="m-25 1 11-9 10 9Zm25-6 12-10L24-5ZM-11-9l10-12 11 12Z" fill="#996344"/><path d="M-4 14V5h6v9m-19-9h3m27-4h4M-26 17q26-6 53 0" fill="none"/><path d="M-1-20v-10l10 4-10 3" fill="#486c57"/></g>;
}

export default memo(function AtlasIllustration({atlas,focus,showNames=true}) {
    const id=useId().replace(/:/g,''),w=atlas.width*S,h=atlas.height*S;
    const layers=useMemo(()=>landscapeLayers(atlas),[atlas]);
    const known=useMemo(()=>landContour(atlas.tiles,atlas.width,atlas.height),[atlas]);
    const labels=useMemo(()=>placeLabels(atlas.tiles,focus,atlas.position,atlas.width),[atlas,focus]);
    return <g className="cartography" pointerEvents="none" aria-hidden="true">
        <defs>
            <radialGradient id={`${id}-paper`}><stop stopColor="#e4d1a2"/><stop offset=".68" stopColor="#d6bf8a"/><stop offset="1" stopColor="#b59663"/></radialGradient>
            <pattern id={`${id}-grain`} width="71" height="67" patternUnits="userSpaceOnUse"><path d="M3 9h8m18 18h3m18 28h8M13 61h2M64 16h4M4 42h3" stroke="#685534" strokeWidth=".5" opacity=".14"/><path d="M17 13h2m25 8h7m-22 29h5" stroke="#fff8dc" strokeWidth="1" opacity=".25"/></pattern>
            <pattern id={`${id}-hatching`} width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><path d="M0 0V9" stroke="#8d7956" strokeWidth=".6" opacity=".12"/></pattern>
        </defs>
        <rect width={w} height={h} fill={`url(#${id}-paper)`}/>
        <rect width={w} height={h} fill={`url(#${id}-hatching)`}/>
        <g stroke="#856d44" fill="none" opacity=".13" strokeWidth="1"><path d={`M0 ${h*.6}Q${w*.2} ${h*.1} ${w*.6} ${h*.45}T${w} ${h*.15}M0 ${h*.7}Q${w*.2} ${h*.2} ${w*.6} ${h*.55}T${w} ${h*.25}`}/><ellipse cx={w*.7} cy={h*.35} rx={w*.36} ry={h*.4}/><path d={`M0 0 ${w} ${h}M${w} 0 0 ${h}`}/></g>
        {atlas.explored/atlas.total<.7&&<g fill="#88704b" opacity=".5" textAnchor="middle" transform={`translate(${w*.67} ${h*.7}) rotate(-12)`}><text fontFamily="Georgia,serif" fontStyle="italic" fontSize="29" letterSpacing="3">Unkartiertes Land</text><path d="M-100 17h75m50 0h75m-104 0 4-4 4 4-4 4Z" fill="none" stroke="currentColor" strokeWidth="1"/></g>}
        <path d={known} fill="#ece0b9" fillRule="evenodd" stroke="#806e4b" strokeWidth="5" strokeOpacity=".18"/>
        {layers.map(g=><path key={g.id} data-landscape={g.id} d={g.path} fill={washColor(g.color)} fillRule="evenodd" stroke={washColor(g.color,'#8e8b61',.4)} strokeOpacity=".28" strokeWidth="2"/>)}
        {atlas.tiles.map(t=><TerrainMark key={`${t.x},${t.y}`} tile={t}/>)}
        <rect width={w} height={h} fill={`url(#${id}-grain)`}/>
        {atlas.tiles.filter(t=>t.place).map(t=><g key={t.region_id} data-place-symbol={t.place_kind||'hamlet'} transform={`translate(${(t.x+.5)*S} ${(t.y+.5)*S})`}><ellipse cy="15" rx="25" ry="6" fill="#695533" opacity=".14"/><Settlement kind={t.place_kind}/></g>)}
        {showNames&&labels.map(t=><text key={t.region_id} x={t.x} y={Math.min(h-10,t.y)} textAnchor="middle" fontFamily="Georgia,serif" fontSize="14" fontStyle="italic" fontWeight="600" fill="#493e2b" stroke="#e9d9b2" strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">{t.name}</text>)}
        <rect x="5" y="5" width={w-10} height={h-10} rx="3" fill="none" stroke="#79603b" strokeWidth="1.3" opacity=".5"/>
        <rect x="10" y="10" width={w-20} height={h-20} fill="none" stroke="#79603b" strokeWidth=".6" opacity=".3"/>
    </g>;
});
