import { useState, useEffect, useCallback, useRef } from "react";

// ── LIVE EEG HOOK ──────────────────────────────────────────────
function useLiveEEG() {
  const [connected, setConnected] = useState(false);
  const [channels, setChannels] = useState({});
  const [metrics, setMetrics] = useState(null);
  const [error, setError] = useState(null);
  const ws = useRef(null);
  const bufs = useRef({});

  const connect = useCallback(() => {
    if (ws.current?.readyState === WebSocket.OPEN) return;
    setError(null);
    const sock = new WebSocket("ws://localhost:8765");
    ws.current = sock;
    sock.onopen = () => { setConnected(true); console.log("EEG connected"); };
    sock.onmessage = (e) => {
      try {
        const d = JSON.parse(e.data);
        if (d.type !== "eeg") return;
        const updated = {};
        for (const [name, samples] of Object.entries(d.channels)) {
          if (!bufs.current[name]) bufs.current[name] = [];
          bufs.current[name].push(...samples);
          if (bufs.current[name].length > 300) bufs.current[name] = bufs.current[name].slice(-300);
          updated[name] = [...bufs.current[name]];
        }
        setChannels(updated);
        setMetrics(d.metrics);
      } catch (err) {
        console.warn("Bad EEG message from bridge:", err);
      }
    };
    sock.onerror = () => { setError("Bridge not running. Start eeg/bridge.py first."); setConnected(false); };
    sock.onclose = () => { setConnected(false); };
  }, []);

  const disconnect = useCallback(() => {
    ws.current?.close();
    setConnected(false);
    setChannels({});
    setMetrics(null);
    bufs.current = {};
  }, []);

  useEffect(() => () => ws.current?.close(), []);
  return { connected, channels, metrics, connect, disconnect, error };
}

const css = `
  @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@0,400;0,600;1,400&family=Comfortaa:wght@400;600;700&family=DM+Sans:wght@400;500;600&display=swap');
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
  body{background:#060C10;color:#E2EEF0;font-family:'Nunito',sans-serif;min-height:100vh;overflow-x:hidden;}
  ::-webkit-scrollbar{width:3px;}::-webkit-scrollbar-track{background:transparent;}::-webkit-scrollbar-thumb{background:#1A4035;border-radius:2px;}
  @keyframes fadeUp{from{opacity:0;transform:translateY(12px);}to{opacity:1;transform:translateY(0);}}
  @keyframes pulse{0%,100%{opacity:1;}50%{opacity:.3;}}
  @keyframes bounce{0%,100%{transform:translateY(0);}45%{transform:translateY(-14px);}70%{transform:translateY(-5px);}}
  @keyframes wag{0%,100%{transform:rotate(-20deg);}50%{transform:rotate(20deg);}}
  @keyframes blink{0%,85%,100%{transform:scaleY(1);}92%{transform:scaleY(0.05);}}
  @keyframes float{0%,100%{transform:translateY(0);}50%{transform:translateY(-8px);}}
  @keyframes dinoJump{0%,100%{transform:translateY(0);}40%{transform:translateY(-16px);}65%{transform:translateY(-6px);}}
  @keyframes bunnyBounce{0%,100%{transform:translateY(0);}40%{transform:translateY(-18px);}65%{transform:translateY(-7px);}}
  .fade-up{animation:fadeUp .32s ease forwards;}
  .pulse{animation:pulse 2s ease-in-out infinite;}
  .dm{font-family:'DM Sans',sans-serif;}
  .playfair{font-family:'Playfair Display',serif;}
  .comfortaa{font-family:'Comfortaa',cursive;}
  input,textarea,button,select{font-family:'Nunito',sans-serif;}
  button{cursor:pointer;border:none;outline:none;}
  textarea,input{outline:none;border:none;}
`;

const C={
  bg:"#060C10",bgCard:"#0A1420",bgEl:"#0E1E2C",bgEl2:"#132535",
  teal:"#58C8A5",tealDim:"#153528",mint:"#88DDB5",mintDim:"#112B22",
  coral:"#FF8B7B",coralDim:"#381410",blue:"#65B2D3",blueDim:"#0B2230",
  amber:"#FFD166",amberDim:"#302808",lav:"#B2A8FF",lavDim:"#181238",
  rose:"#FF98B5",roseDim:"#351020",
  border:"#102028",text:"#E2EEF0",textMuted:"#386055",textSoft:"#6EADA0",
  danger:"#FF5E5E",dangerDim:"#330A0A",
};

const genW=(o=0,n=1)=>Array.from({length:120},(_,i)=>Math.sin(i*.35+o)*28+Math.sin(i*1.1+o)*9+Math.sin(i*.7+o)*14+(Math.random()-.5)*8*n);
const MOCK={Fp1:genW(0),Fp2:genW(.5),Fz:genW(1),T3:genW(1.5,.8),T4:genW(2,.8),T5:genW(2.5,.7),T6:genW(3,.7)};

const EVENTS=[
  {id:1,time:"Today 2:14 PM",type:"seizure",conf:0.91,eeg:"Spike-wave burst, bilateral frontal",fnirs:"↑ HbO prefrontal sustained",temp:37.8,sleep:{q:2,h:5.5},sick:false,corr:"EEG+fNIRS correlated: seizure high confidence",tags:["spike-wave complex","interhemispheric coherence drop","HbO elevation prefrontal","temperature elevated: seizure risk ↑","sleep deprived: risk ↑","pre-ictal pattern"],note:"felt dizzy beforehand",marked:true,correct:true,reviewed:false},
  {id:2,time:"Today 11:42 AM",type:"overload",conf:0.78,eeg:"↑ Frontal theta Fz, alpha suppression",fnirs:"↑ HbO sustained 4min",temp:36.9,sleep:{q:4,h:8},sick:false,corr:"EEG+fNIRS correlated: overload high confidence",tags:["frontal theta surge","alpha suppression","HbO elevation prefrontal","sustained cognitive load"],note:"Math test",marked:false,correct:true,reviewed:true},
  {id:3,time:"Today 9:03 AM",type:"communication",conf:0.84,eeg:"T3/T4 asymmetry, mild alpha drop",fnirs:"normal",temp:36.8,sleep:{q:4,h:7.5},sick:false,corr:"EEG only: pattern (fNIRS normal)",tags:["T3 asymmetry","alpha suppression","sarcasm","non-literal","patient marked: confused HERE"],note:"Felt confused during class",marked:true,correct:null,reviewed:false,clip:true},
  {id:4,time:"Yesterday 3:30 PM",type:"seizure",conf:0.95,eeg:"↑ T3 spike-wave, left temporal",fnirs:"↑ HbO left temporal",temp:38.2,sleep:{q:1,h:4},sick:true,corr:"EEG+fNIRS correlated: seizure high confidence",tags:["spike-wave complex","pre-ictal pattern","HbO-HbR decoupling","temperature elevated: seizure risk ↑","sleep deprived: risk ↑","illness-triggered: elevated risk"],note:"Felt unwell all day",marked:true,correct:true,reviewed:true},
  {id:5,time:"Yesterday 9:03 AM",type:"manual",conf:null,eeg:"Mild T3 asymmetry at button press",fnirs:"normal",temp:36.7,sleep:{q:3,h:7},sick:false,corr:"Manual event — patient-triggered",tags:["manual button press","mild T3 asymmetry","patient felt confused or weird"],note:"Pressed button during lunch",marked:false,correct:null,reviewed:false},
];

const CLIPS=[
  {id:1,time:"9:03 AM Today",dur:"0:42",method:"patient",tags:["sarcasm","non-literal","T3 asymmetry","alpha drop"],transcript:"Teacher: 'Oh great, another Monday.' [3s pause] 'Things just keep getting better and better.'",eegFlag:true,similar:"Similar to 3 previous events — same T3 pattern, same 3-4s processing delay"},
  {id:2,time:"Yesterday 2:12 PM",dur:"1:15",method:"auto",tags:["idiom","implied meaning"],transcript:"Friend: 'Break a leg at the recital!' [4s silence]",eegFlag:false,similar:"First idiom event this month"},
];

const TREND=[
  {week:"Wk 1",s:4.2,l:72,sl:3.2,med:"Baseline"},{week:"Wk 2",s:3.8,l:68,sl:3.5,med:"Baseline"},
  {week:"Wk 3",s:3.1,l:61,sl:4.1,med:"Med A start"},{week:"Wk 4",s:2.4,l:55,sl:4.8,med:"Med A"},
  {week:"Wk 5",s:2.0,l:50,sl:5.2,med:"Med A"},{week:"Wk 6",s:1.8,l:44,sl:5.8,med:"Med A"},
];

const TrendChart=()=>{const mxS=Math.max(...TREND.map(d=>d.s));return(<div>
  <div style={{display:"flex",gap:16,marginBottom:10}}>{[["Seizures/wk",C.coral],["Cog load",C.blue],["Sleep quality",C.teal]].map(([l,c])=><div key={l} style={{display:"flex",alignItems:"center",gap:5}}><div style={{width:9,height:9,borderRadius:2,background:c}}/><span style={{fontSize:10,color:C.textMuted,fontWeight:600}}>{l}</span></div>)}</div>
  <div style={{display:"flex",gap:6,alignItems:"flex-end",height:90}}>{TREND.map(d=>(
    <div key={d.week} style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",gap:2}}>
      <div style={{width:"100%",display:"flex",gap:1.5,alignItems:"flex-end",height:72}}>{[[d.s/mxS,C.coral],[d.l/100,C.blue],[d.sl/5,C.teal]].map(([h,c],j)=><div key={j} style={{flex:1,background:c,borderRadius:"2px 2px 0 0",height:`${h*72}px`,transition:"height .6s",opacity:.85}}/>)}</div>
      <span style={{fontSize:8,color:C.textMuted}}>{d.week}</span>
      {d.med.includes("start")&&<span style={{fontSize:7,color:C.amber,fontWeight:700}}>↑ med</span>}
    </div>
  ))}</div>
  <div style={{marginTop:12,background:C.bgEl,borderRadius:8,padding:"10px 14px",border:`1px solid ${C.teal}30`}}>
    <div style={{color:C.teal,fontSize:11,fontWeight:700,marginBottom:3}}>Treatment correlation — 6 week trend</div>
    <div style={{color:C.textSoft,fontSize:11,lineHeight:1.6}}>Since Med A (Week 3): seizures ↓ 57% (4.2→1.8/wk), cognitive load ↓ 39%, sleep quality ↑ 81%.</div>
  </div>
</div>);};
const Card=({children,style={},...p})=><div style={{background:C.bgCard,border:`1px solid ${C.border}`,borderRadius:14,padding:16,...style}} {...p}>{children}</div>;
const Tag=({label,color=C.teal})=><span style={{background:color+"18",color,border:`1px solid ${color}28`,padding:"2px 9px",borderRadius:20,fontSize:10,fontWeight:700,whiteSpace:"nowrap"}}>{label}</span>;

const MiniW=({data,color=C.teal,h=40,live=false})=>{
  const d=data&&data.length>0?data:MOCK.Fp1;
  const mx=Math.max(...d),mn=Math.min(...d),r=mx-mn||1,W=300,H=h;
  const pts=d.slice(-80).map((v,i,a)=>`${(i/(a.length-1||1))*W},${H-((v-mn)/r)*(H-4)-2}`).join(" ");
  return <svg width="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{display:"block"}}>
    {live&&<rect width={W} height={H} fill={C.teal+"08"} rx="2"/>}
    <polyline points={pts} fill="none" stroke={color} strokeWidth={live?"2":"1.5"} strokeLinecap="round" strokeLinejoin="round" opacity={.9}/>
  </svg>;
};

const Meter=({val,label,color,note})=><div style={{marginBottom:13}}><div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}><span style={{fontSize:12,color:C.textSoft,fontWeight:700}}>{label}</span><span style={{fontSize:13,color,fontWeight:800}}>{Math.round(val*100)}%</span></div><div style={{height:5,background:C.bgEl,borderRadius:3,overflow:"hidden"}}><div style={{width:`${val*100}%`,height:"100%",background:`linear-gradient(90deg,${color}66,${color})`,borderRadius:3,transition:"width .8s"}}/></div>{note&&<div style={{fontSize:10,color:C.textMuted,marginTop:3}}>{note}</div>}</div>;
const Btn=({children,color=C.teal,onClick,style={},...p})=><button onClick={onClick} style={{background:color+"15",border:`1px solid ${color}40`,color,padding:"9px 16px",borderRadius:9,fontSize:12,fontWeight:700,transition:"all .15s",...style}} onMouseEnter={e=>e.currentTarget.style.background=color+"28"} onMouseLeave={e=>e.currentTarget.style.background=color+"15"} {...p}>{children}</button>;

// ── SVG PETS ──────────────────────────────────────────────────
const DogSVG=({body="#F4C87A",accent="#E8A840",acc=[]})=>(
  <svg viewBox="0 0 100 100" width="100%" height="100%" style={{overflow:"visible"}}>
    <style>{`.db{animation:bounce 1.4s ease-in-out infinite;transform-origin:50px 90px;}.dt{animation:wag .55s ease-in-out infinite;transform-origin:76px 62px;}.de{animation:blink 3.8s ease-in-out infinite;transform-origin:center;}`}</style>
    <g className="db">
      <ellipse cx="50" cy="72" rx="26" ry="20" fill={body}/>
      <circle cx="50" cy="42" r="22" fill={body}/>
      <ellipse cx="29" cy="28" rx="9" ry="14" fill={accent} transform="rotate(-18,29,28)"/>
      <ellipse cx="71" cy="28" rx="9" ry="14" fill={accent} transform="rotate(18,71,28)"/>
      <ellipse cx="29" cy="28" rx="5.5" ry="9" fill="#F4A0A0" transform="rotate(-18,29,28)" opacity=".55"/>
      <ellipse cx="71" cy="28" rx="5.5" ry="9" fill="#F4A0A0" transform="rotate(18,71,28)" opacity=".55"/>
      <ellipse cx="50" cy="51" rx="11" ry="8" fill={accent}/>
      <circle cx="38" cy="38" r="8" fill="white"/><circle cx="62" cy="38" r="8" fill="white"/>
      <g className="de"><circle cx="38" cy="38" r="5" fill="#1A0A05"/><circle cx="36.5" cy="36.5" r="1.8" fill="white"/></g>
      <g className="de"><circle cx="62" cy="38" r="5" fill="#1A0A05"/><circle cx="60.5" cy="36.5" r="1.8" fill="white"/></g>
      <ellipse cx="50" cy="50" rx="5" ry="3" fill="#C06040"/>
      <path d="M44 52 Q50 58 56 52" fill="none" stroke="#C06040" strokeWidth="1.5" strokeLinecap="round"/>
      <circle cx="34" cy="87" r="8" fill={body}/><circle cx="66" cy="87" r="8" fill={body}/>
      {acc.includes("hat")&&<><rect x="32" y="16" width="36" height="12" rx="5" fill="#FF6B6B"/><rect x="28" y="26" width="44" height="5" rx="2" fill="#E85555"/></>}
      {acc.includes("bow")&&<path d="M34 56 Q50 50 66 56 Q50 62 34 56Z" fill={C.rose}/>}
      {acc.includes("collar")&&<rect x="33" y="57" width="34" height="6" rx="3" fill={C.teal}/>}
      {acc.includes("glasses")&&<><circle cx="38" cy="38" r="9" fill="none" stroke={C.amber} strokeWidth="1.8"/><circle cx="62" cy="38" r="9" fill="none" stroke={C.amber} strokeWidth="1.8"/><line x1="47" y1="38" x2="53" y2="38" stroke={C.amber} strokeWidth="1.8"/></>}
    </g>
    <path className="dt" d="M74 62 Q92 48 88 32" fill="none" stroke={body} strokeWidth="7" strokeLinecap="round"/>
  </svg>
);

const CatSVG=({body="#B8A0E8",accent="#9880D0",acc=[]})=>(
  <svg viewBox="0 0 100 100" width="100%" height="100%" style={{overflow:"visible"}}>
    <style>{`.cb{animation:float 2.2s ease-in-out infinite;}.ce{animation:blink 4.5s ease-in-out infinite;transform-origin:center;}.ct{animation:wag 1.4s ease-in-out infinite;transform-origin:22px 75px;}`}</style>
    <path className="ct" d="M22 75 Q8 60 16 45 Q24 32 35 42" fill="none" stroke={body} strokeWidth="7" strokeLinecap="round"/>
    <g className="cb">
      <ellipse cx="50" cy="72" rx="24" ry="18" fill={body}/>
      <circle cx="50" cy="42" r="22" fill={body}/>
      <polygon points="28,26 22,8 36,22" fill={accent}/><polygon points="72,26 78,8 64,22" fill={accent}/>
      <polygon points="29,25 24,12 35,21" fill="#F9A0B8"/><polygon points="71,25 76,12 65,21" fill="#F9A0B8"/>
      <ellipse cx="50" cy="51" rx="10" ry="7" fill={accent}/>
      <circle cx="38" cy="38" r="8" fill="white"/><circle cx="62" cy="38" r="8" fill="white"/>
      <g className="ce"><ellipse cx="38" cy="38" rx="4" ry="5.5" fill="#150A22"/><circle cx="36.5" cy="35.5" r="1.8" fill="white"/></g>
      <g className="ce"><ellipse cx="62" cy="38" rx="4" ry="5.5" fill="#150A22"/><circle cx="60.5" cy="35.5" r="1.8" fill="white"/></g>
      <circle cx="50" cy="49" r="3.5" fill="#C06080"/>
      <path d="M44 51 Q50 57 56 51" fill="none" stroke="#C06080" strokeWidth="1.5" strokeLinecap="round"/>
      <circle cx="34" cy="86" r="7" fill={body}/><circle cx="66" cy="86" r="7" fill={body}/>
      {acc.includes("hat")&&<><rect x="32" y="17" width="36" height="11" rx="5" fill={C.amber}/><rect x="28" y="26" width="44" height="4" rx="2" fill="#E8B840"/></>}
      {acc.includes("collar")&&<rect x="34" y="57" width="32" height="6" rx="3" fill={C.amber}/>}
    </g>
  </svg>
);

const DinoSVG=({body="#58C8A5",accent="#38A882",acc=[]})=>(
  <svg viewBox="0 0 100 100" width="100%" height="100%" style={{overflow:"visible"}}>
    <style>{`.dinb{animation:dinoJump 1.7s ease-in-out infinite;transform-origin:50px 90px;}`}</style>
    <g className="dinb">
      <ellipse cx="50" cy="72" rx="25" ry="19" fill={body}/>
      <circle cx="50" cy="42" r="22" fill={body}/>
      <polygon points="32,24 36,8 40,24" fill={accent}/><polygon points="42,20 45,5 48,20" fill={accent}/>
      <polygon points="52,20 55,5 58,20" fill={accent}/><polygon points="60,24 64,8 68,24" fill={accent}/>
      <ellipse cx="50" cy="50" rx="10" ry="7" fill="white" opacity=".35"/>
      <circle cx="38" cy="38" r="8" fill="white"/><circle cx="62" cy="38" r="8" fill="white"/>
      <circle cx="38" cy="38" r="5" fill="#082818"/><circle cx="62" cy="38" r="5" fill="#082818"/>
      <circle cx="36.5" cy="36.5" r="1.8" fill="white"/><circle cx="60.5" cy="36.5" r="1.8" fill="white"/>
      <path d="M43 50 Q50 57 57 50" fill="none" stroke={accent} strokeWidth="1.8" strokeLinecap="round"/>
      <circle cx="34" cy="87" r="8" fill={body}/><circle cx="66" cy="87" r="8" fill={body}/>
      {acc.includes("glasses")&&<><circle cx="38" cy="38" r="9" fill="none" stroke={C.amber} strokeWidth="1.8"/><circle cx="62" cy="38" r="9" fill="none" stroke={C.amber} strokeWidth="1.8"/><line x1="47" y1="38" x2="53" y2="38" stroke={C.amber} strokeWidth="1.8"/></>}
      {acc.includes("hat")&&<><rect x="32" y="16" width="36" height="11" rx="5" fill={C.rose}/><rect x="28" y="25" width="44" height="4" rx="2" fill="#E87095"/></>}
    </g>
  </svg>
);

const BunnySVG=({body="#FFA0C0",accent="#E87098",acc=[]})=>(
  <svg viewBox="0 0 100 100" width="100%" height="100%" style={{overflow:"visible"}}>
    <style>{`.bunb{animation:bunnyBounce 1.25s ease-in-out infinite;transform-origin:50px 90px;}`}</style>
    <g className="bunb">
      <ellipse cx="50" cy="72" rx="23" ry="18" fill={body}/>
      <circle cx="50" cy="42" r="21" fill={body}/>
      <ellipse cx="32" cy="20" rx="7" ry="16" fill={body} transform="rotate(-10,32,20)"/>
      <ellipse cx="68" cy="20" rx="7" ry="16" fill={body} transform="rotate(10,68,20)"/>
      <ellipse cx="32" cy="20" rx="4" ry="11" fill="#F9A0C0" transform="rotate(-10,32,20)" opacity=".7"/>
      <ellipse cx="68" cy="20" rx="4" ry="11" fill="#F9A0C0" transform="rotate(10,68,20)" opacity=".7"/>
      <circle cx="38" cy="38" r="8" fill="white"/><circle cx="62" cy="38" r="8" fill="white"/>
      <circle cx="38" cy="38" r="5" fill="#15050F"/><circle cx="62" cy="38" r="5" fill="#15050F"/>
      <circle cx="36.5" cy="36.5" r="1.8" fill="white"/><circle cx="60.5" cy="36.5" r="1.8" fill="white"/>
      <circle cx="50" cy="48" r="4" fill={accent}/>
      <path d="M44 50 Q50 56 56 50" fill="none" stroke={accent} strokeWidth="1.5" strokeLinecap="round"/>
      <ellipse cx="50" cy="82" rx="10" ry="7" fill={body}/>
      {acc.includes("hat")&&<><rect x="32" y="5" width="36" height="11" rx="5" fill={C.teal}/><rect x="28" y="14" width="44" height="4" rx="2" fill="#38A880"/></>}
      {acc.includes("bow")&&<path d="M32 55 Q50 49 68 55 Q50 61 32 55Z" fill={C.lav}/>}
    </g>
  </svg>
);

const PETS=[
  {id:"dog",name:"Buddy",Svg:DogSVG,db:"#F4C87A",da:"#E8A840"},
  {id:"cat",name:"Luna",Svg:CatSVG,db:"#B8A0E8",da:"#9880D0"},
  {id:"dino",name:"Rex",Svg:DinoSVG,db:"#58C8A5",da:"#38A882"},
  {id:"bunny",name:"Mochi",Svg:BunnySVG,db:"#FFA0C0",da:"#E87098"},
];
const BODY_COLORS=["#F4C87A","#B8A0E8","#58C8A5","#FFA0C0","#FF8B7B","#FFD166","#B4A8FF","#88DDB5","#65B2D3","#FFFFFF","#C8B8A0"];
const ACCESSORIES=["hat","bow","collar","glasses"];
const PetDisplay=({petId,body,acc=[],size=80})=>{const pet=PETS.find(p=>p.id===petId)||PETS[0];return <div style={{width:size,height:size}}><pet.Svg body={body||pet.db} accent={pet.da} acc={acc}/></div>;};

const SY_BODY=["Headache","Dizzy","Aura feeling","Can't find words","Blurry vision","Tingly","Stomachache","Nausea"];
const SY_SICK=["Sick / fever","Body aches","Sore throat","Runny nose","Really hot","Chills"];
const SY_FEEL=["Sad","Anxious","Overwhelmed","Frustrated","Lonely","Scared","Excited!","Happy!","Calm","Irritable","Bored","Grateful"];

const SeizureFlow=({onClose})=>{
  const [step,setStep]=useState(0);
  const steps=[
    {title:"Seizure detected",sub:"Today 2:14 PM · 91% confidence",body:"EEG spike-wave burst detected across bilateral frontal channels. fNIRS confirms elevated HbO at prefrontal cortex. Pre-ictal pattern logged from 4 minutes prior.",color:C.coral,action:"Patient & guardian notified →"},
    {title:"Watch alert sent",sub:"Immediate — within 2 seconds",body:"Patient's watch vibrated. Screen showed: 'Go somewhere safe.' Guardian received a push notification. Analyst queued for review.",color:C.amber,action:"Seizure in progress →"},
    {title:"Event in progress",sub:"Duration: ~45 seconds",body:"Device continued recording. Rolling buffer captured 60 seconds of pre-ictal EEG. Temperature sensor logged 37.8°C — elevated.",color:C.rose,action:"Event resolved →"},
    {title:"Event resolved",sub:"Recovery logged automatically",body:"Seizure ended. Patient's watch prompted: 'How are you feeling?' Patient tapped 'Tired'. Post-ictal EEG pattern logged.",color:C.teal,action:"ML first pass →"},
    {title:"ML first pass complete",sub:"Automatic — within 30 seconds",body:"ML model tagged: spike-wave complex, pre-ictal pattern, coherence drop, temperature co-occurrence. Confidence: 91%.",color:C.blue,action:"Analyst second review →"},
    {title:"Analyst second review",sub:"Dr. Chen reviewed at 4:30 PM",body:"Analyst confirmed ML tags, added note: 'Consistent with prior 3 events — same T3 lateralization. Consider medication review.' Sent summary to guardian.",color:C.lav,action:"Done — view in app"},
  ];
  const s=steps[step];
  return(
    <div style={{position:"fixed",inset:0,background:"#000D",zIndex:300,display:"flex",alignItems:"center",justifyContent:"center",padding:20}}>
      <Card style={{width:"100%",maxWidth:480,border:`1px solid ${s.color}44`}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
          <div style={{display:"flex",gap:6}}>{steps.map((_,i)=><div key={i} style={{width:i===step?20:6,height:6,borderRadius:3,background:i===step?s.color:C.bgEl2,transition:"all .3s"}}/>)}</div>
          <button onClick={onClose} style={{color:C.textMuted,background:"none",fontSize:18}}>×</button>
        </div>
        <div className="playfair" style={{fontSize:20,color:C.text,marginBottom:4}}>{s.title}</div>
        <div style={{fontSize:11,color:s.color,marginBottom:14,fontWeight:700}}>{s.sub}</div>
        <div style={{background:C.bgEl,borderRadius:10,padding:"14px 16px",fontSize:12,color:C.textSoft,lineHeight:1.7,marginBottom:20}}>{s.body}</div>
        <div style={{display:"flex",gap:8}}>
          {step>0&&<Btn color={C.textMuted} onClick={()=>setStep(s=>s-1)} style={{padding:"10px 16px"}}>← Back</Btn>}
          <Btn color={s.color} onClick={()=>step<steps.length-1?setStep(s=>s+1):onClose()} style={{flex:1,padding:"10px"}}>{s.action}</Btn>
        </div>
      </Card>
    </div>
  );
};

const SleepView=()=>{
  const nights=[
    {date:"Last night",h:5.5,q:2,deep:18,rem:12,light:70,events:1,risk:"↑ elevated today"},
    {date:"2 nights ago",h:8.2,q:4,deep:28,rem:22,light:50,events:0,risk:"normal"},
    {date:"3 nights ago",h:7.5,q:3,deep:22,rem:18,light:60,events:0,risk:"normal"},
    {date:"4 nights ago",h:4.0,q:1,deep:10,rem:8,light:82,events:2,risk:"↑ elevated next day"},
    {date:"5 nights ago",h:8.8,q:5,deep:32,rem:25,light:43,events:0,risk:"low"},
  ];
  return(
    <div style={{padding:20,maxWidth:880,margin:"0 auto",display:"grid",gap:16}}>
      <div className="playfair" style={{fontSize:22,color:C.text}}>Sleep Monitor</div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:12}}>
        {[["Last night","5.5 hrs",C.amber,"Sleep deprived — seizure risk elevated"],["Avg this week","6.6 hrs",C.blue,"Below recommended 8-9hrs"],["Seizure correlation","74%",C.coral,"of seizures preceded by poor sleep"]].map(([l,v,col,note])=>(
          <Card key={l} style={{borderLeft:`3px solid ${col}`}}>
            <div style={{fontSize:10,color:C.textMuted,fontWeight:700,marginBottom:6}}>{l.toUpperCase()}</div>
            <div style={{fontSize:22,color:col,fontWeight:800,marginBottom:4}}>{v}</div>
            <div style={{fontSize:10,color:C.textSoft,lineHeight:1.5}}>{note}</div>
          </Card>
        ))}
      </div>
      <Card>
        <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:14,fontWeight:700}}>NIGHTLY BREAKDOWN — PASSIVE DETECTION</div>
        {nights.map(n=>(
          <div key={n.date} style={{background:C.bgEl,borderRadius:10,padding:"12px 14px",marginBottom:8}}>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:6}}>
              <span style={{fontSize:11,color:C.text,fontWeight:700,width:120}}>{n.date}</span>
              <span style={{color:n.q<=2?C.amber:C.teal,fontSize:12,fontWeight:800}}>{n.h}hrs</span>
              <div style={{flex:1,height:4,background:C.bgEl2,borderRadius:2,display:"flex",overflow:"hidden",gap:1}}>
                <div style={{width:`${n.deep}%`,height:"100%",background:C.lav}}/><div style={{width:`${n.rem}%`,height:"100%",background:C.teal}}/><div style={{width:`${n.light}%`,height:"100%",background:C.blue,opacity:.5}}/>
              </div>
              <span style={{fontSize:10,color:n.risk.includes("↑")?C.amber:C.textMuted,fontWeight:700,width:130,textAlign:"right"}}>{n.risk}</span>
            </div>
            <div style={{display:"flex",gap:12}}>
              {[["Deep",n.deep+"%",C.lav],["REM",n.rem+"%",C.teal],["Light",n.light+"%",C.blue],["Events",n.events.toString(),n.events>0?C.coral:C.textMuted]].map(([l,v,c])=>(
                <div key={l}><span style={{fontSize:9,color:C.textMuted}}>{l} </span><span style={{fontSize:10,color:c,fontWeight:700}}>{v}</span></div>
              ))}
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
};

const SparkView=()=>{
  const [tab,setTab]=useState("home");
  const [tokens,setTokens]=useState(47);const [streak]=useState(5);
  const [mood,setMood]=useState(null);const [syms,setSyms]=useState([]);const [journal,setJournal]=useState("");
  const [alert,setAlert]=useState(null);const [petHappy,setPetHappy]=useState(82);
  const [petId,setPetId]=useState("dog");const [bodyColor,setBodyColor]=useState("#F4C87A");
  const [acc,setAcc]=useState(["collar"]);const [logged,setLogged]=useState(false);
  const [customizing,setCustomizing]=useState(false);const [manualPressed,setManualPressed]=useState(false);
  const [showSeizure,setShowSeizure]=useState(false);const [battery]=useState(78);

  const triggerAlert=useCallback(t=>{setAlert(t);setTimeout(()=>setAlert(null),9000);},[]);
  useEffect(()=>{const t=setTimeout(()=>triggerAlert("sarcasm"),2200);return()=>clearTimeout(t);},[triggerAlert]);

  const pet=PETS.find(p=>p.id===petId)||PETS[0];
  const hoursLeft=Math.round((battery/100)*16);
  const batColor=battery>50?C.teal:battery>20?C.amber:C.danger;
  const TABS=[{id:"home",icon:"🏠"},{id:"how-i-feel",icon:"💭"},{id:"moments",icon:"✨"},{id:"garden",icon:"🌱"}];

  return(
    <div style={{maxWidth:400,margin:"0 auto",minHeight:"calc(100vh - 58px)",display:"flex",flexDirection:"column",position:"relative"}}>
      {showSeizure&&<SeizureFlow onClose={()=>setShowSeizure(false)}/>}
      {alert&&<div className="fade-up" style={{position:"fixed",top:72,left:"50%",transform:"translateX(-50%)",zIndex:200,width:350,background:C.bgCard,border:`2px solid ${C.lav}50`,borderRadius:18,padding:18,boxShadow:`0 12px 40px ${C.lav}20`}}>
        <div style={{display:"flex",gap:12,alignItems:"flex-start"}}>
          <div style={{fontSize:26}}>💬</div>
          <div style={{flex:1}}>
            <div className="comfortaa" style={{color:C.lav,fontWeight:700,fontSize:14,marginBottom:4}}>Hmm, confusing moment?</div>
            <div style={{color:C.textSoft,fontSize:12,lineHeight:1.6}}>Something just said might have been tricky to understand. Want to save it to look at later?</div>
            <div style={{display:"flex",gap:8,marginTop:12}}>
              <Btn color={C.lav} style={{flex:1,padding:"8px",fontSize:11}} onClick={()=>{setTokens(t=>t+5);setAlert(null);}}>Yes, save it 💾</Btn>
              <Btn color={C.textMuted} style={{flex:1,padding:"8px",fontSize:11}} onClick={()=>setAlert(null)}>I understood 👍</Btn>
            </div>
          </div>
        </div>
      </div>}
      {customizing&&<div style={{position:"fixed",inset:0,background:"#000C",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
        <Card style={{width:"100%",maxWidth:380,maxHeight:"88vh",overflowY:"auto"}}>
          <div className="comfortaa" style={{color:C.teal,fontSize:16,fontWeight:700,marginBottom:12,textAlign:"center"}}>Customize your friend!</div>
          <div style={{color:C.textMuted,fontSize:10,fontWeight:700,letterSpacing:.5,marginBottom:8}}>CHOOSE YOUR PET</div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6,marginBottom:16}}>
            {PETS.map(p=><button key={p.id} onClick={()=>{setPetId(p.id);setBodyColor(p.db);}} style={{background:petId===p.id?p.db+"22":C.bgEl,border:`2px solid ${petId===p.id?p.db:C.border}`,borderRadius:10,padding:"6px 2px",cursor:"pointer"}}>
              <div style={{width:44,height:44,margin:"0 auto"}}><p.Svg body={p.db} accent={p.da} acc={[]}/></div>
              <div style={{fontSize:8,color:petId===p.id?p.db:C.textMuted,fontWeight:700,marginTop:3,textAlign:"center"}}>{p.name}</div>
            </button>)}
          </div>
          <div style={{color:C.textMuted,fontSize:10,fontWeight:700,letterSpacing:.5,marginBottom:8}}>BODY COLOR</div>
          <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:16}}>{BODY_COLORS.map(col=><button key={col} onClick={()=>setBodyColor(col)} style={{width:26,height:26,borderRadius:"50%",background:col,border:`2.5px solid ${bodyColor===col?"white":"transparent"}`,cursor:"pointer"}}/>)}</div>
          <div style={{color:C.textMuted,fontSize:10,fontWeight:700,letterSpacing:.5,marginBottom:8}}>ACCESSORIES</div>
          <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:16}}>{ACCESSORIES.map(a=><button key={a} onClick={()=>setAcc(prev=>prev.includes(a)?prev.filter(x=>x!==a):[...prev,a])} style={{background:acc.includes(a)?C.tealDim:C.bgEl,border:`1px solid ${acc.includes(a)?C.teal:C.border}`,color:acc.includes(a)?C.teal:C.textSoft,padding:"5px 12px",borderRadius:20,fontSize:11,cursor:"pointer",fontFamily:"inherit",fontWeight:700,textTransform:"capitalize"}}>{a}</button>)}</div>
          <div style={{textAlign:"center",padding:"8px 0 14px"}}><div style={{width:80,height:80,margin:"0 auto"}}><PetDisplay petId={petId} body={bodyColor} acc={acc} size={80}/></div></div>
          <Btn color={C.teal} style={{width:"100%"}} onClick={()=>setCustomizing(false)}>Save ✨</Btn>
        </Card>
      </div>}

      <div style={{flex:1,overflowY:"auto",padding:"16px 16px 78px"}}>
        {tab==="home"&&<div className="fade-up" style={{display:"grid",gap:14}}>
          <div style={{textAlign:"center",paddingTop:4}}>
            <div className="playfair" style={{fontSize:22,color:C.text,marginBottom:2}}>Good afternoon ✨</div>
            <div style={{fontSize:12,color:C.textMuted}}>{streak} day streak 🔥</div>
          </div>
          <Card style={{textAlign:"center",background:`linear-gradient(150deg,${C.tealDim},${C.bgCard})`,border:`1px solid ${C.teal}30`,position:"relative"}}>
            <button onClick={()=>setCustomizing(true)} style={{position:"absolute",top:10,right:10,background:C.bgEl,border:`1px solid ${C.border}`,color:C.textMuted,padding:"3px 9px",borderRadius:20,fontSize:10,cursor:"pointer",fontFamily:"inherit"}}>customize ✦</button>
            <div style={{width:80,height:80,margin:"8px auto 6px"}}><PetDisplay petId={petId} body={bodyColor} acc={acc} size={80}/></div>
            <div className="comfortaa" style={{color:bodyColor,fontSize:14,fontWeight:700,marginBottom:2}}>{pet.name} is {petHappy>75?"super happy!":petHappy>50?"doing great!":"a little lonely!"}</div>
            <div style={{margin:"6px auto",width:130,height:4,background:C.bgEl,borderRadius:2}}><div style={{width:`${petHappy}%`,height:"100%",background:`linear-gradient(90deg,${bodyColor}66,${bodyColor})`,borderRadius:2,transition:"width .8s"}}/></div>
            <div style={{marginTop:8,display:"flex",justifyContent:"center",gap:8}}>
              <span style={{background:C.tealDim,color:C.teal,padding:"3px 11px",borderRadius:20,fontSize:11,fontWeight:700}}>✨ {tokens}</span>
              <span style={{background:C.amberDim,color:C.amber,padding:"3px 11px",borderRadius:20,fontSize:11,fontWeight:700}}>🔥 {streak} days</span>
            </div>
          </Card>
          <Card>
            <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:12,fontWeight:700}}>RIGHT NOW</div>
            <Meter val={0.12} label="Brain watch 🧠" color={C.teal} note="All calm — you're doing great ✓"/>
            <Meter val={0.38} label="Energy level ⚡" color={C.blue} note="Medium — take breaks if needed"/>
            <div style={{display:"flex",alignItems:"center",gap:10,padding:"9px 12px",background:C.bgEl,borderRadius:8}}>
              <div style={{flex:1}}><div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}><span style={{fontSize:11,color:C.textSoft,fontWeight:700}}>Device battery 🔋</span><span style={{fontSize:11,color:batColor,fontWeight:800}}>{battery}%</span></div><div style={{height:4,background:C.bgEl2,borderRadius:2}}><div style={{width:`${battery}%`,height:"100%",background:batColor,borderRadius:2}}/></div></div>
              <div style={{textAlign:"right",minWidth:55}}><div style={{fontSize:11,color:batColor,fontWeight:700}}>~{hoursLeft}h</div><div style={{fontSize:9,color:C.textMuted}}>left</div></div>
            </div>
          </Card>
          <button onClick={()=>{setManualPressed(true);setTokens(t=>t+5);setTimeout(()=>setManualPressed(false),3000);}} style={{background:manualPressed?C.amber+"22":C.bgEl,border:`2px solid ${manualPressed?C.amber:C.border}`,borderRadius:14,padding:"14px",cursor:"pointer",fontFamily:"inherit",transition:"all .2s"}}>
            <div style={{fontSize:26,marginBottom:4}}>🆘</div>
            <div className="comfortaa" style={{color:manualPressed?C.amber:C.textSoft,fontSize:13,fontWeight:700,marginBottom:2}}>{manualPressed?"Logged! Your analyst will follow up ✓":"Tap if confused or off"}</div>
            <div style={{fontSize:10,color:C.textMuted}}>Your team will check in</div>
          </button>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
            {[{icon:"💭",l:"How I'm feeling",color:C.mint,t:"how-i-feel"},{icon:"🌬️",l:"Take a breath",color:C.blue,t:null},{icon:"✨",l:"My moments",color:C.lav,t:"moments"},{icon:"🌱",l:"My garden",color:C.teal,t:"garden"}].map(({icon,l,color,t})=>(
              <button key={l} onClick={()=>t&&setTab(t)} style={{background:C.bgEl,border:`1px solid ${C.border}`,borderRadius:12,padding:"14px 8px",textAlign:"center",cursor:t?"pointer":"default",fontFamily:"inherit"}}
                onMouseEnter={e=>t&&(e.currentTarget.style.borderColor=color+"55")} onMouseLeave={e=>e.currentTarget.style.borderColor=C.border}>
                <div style={{fontSize:24,marginBottom:5}}>{icon}</div>
                <div style={{color:C.textSoft,fontSize:11,fontWeight:700}}>{l}</div>
              </button>
            ))}
          </div>
          <div style={{display:"flex",gap:8}}>
            <button onClick={()=>triggerAlert("sarcasm")} style={{flex:1,background:"transparent",border:`1px dashed ${C.border}`,borderRadius:8,padding:"7px",color:C.textMuted,fontSize:10,fontFamily:"inherit"}}>⚡ [DEMO] NLP alert</button>
            <button onClick={()=>setShowSeizure(true)} style={{flex:1,background:"transparent",border:`1px dashed ${C.border}`,borderRadius:8,padding:"7px",color:C.textMuted,fontSize:10,fontFamily:"inherit"}}>⚡ [DEMO] Seizure flow</button>
          </div>
        </div>}

        {tab==="how-i-feel"&&<div className="fade-up" style={{display:"grid",gap:14}}>
          <div className="playfair" style={{fontSize:20,color:C.text}}>How are you feeling?</div>
          <Card>
            <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:12,fontWeight:700}}>PICK YOUR VIBE</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8}}>
              {[["😊","Great"],["🙂","Good"],["😐","Okay"],["😔","Low"],["😰","Anxious"],["🤕","Unwell"],["😴","Tired"],["😵","A lot"]].map(([e,l])=>(
                <button key={l} onClick={()=>setMood(l)} style={{background:mood===l?C.tealDim:C.bgEl,border:`2px solid ${mood===l?C.teal:C.border}`,borderRadius:12,padding:"10px 4px",cursor:"pointer",fontFamily:"inherit"}}>
                  <div style={{fontSize:22,marginBottom:3}}>{e}</div>
                  <div style={{fontSize:9,color:mood===l?C.teal:C.textMuted,fontWeight:700}}>{l}</div>
                </button>
              ))}
            </div>
          </Card>
          {[["Body feelings 🤕",SY_BODY,C.coral],["Feeling sick? 🤧",SY_SICK,C.amber],["Emotions 💙",SY_FEEL,C.lav]].map(([title,list,col])=>(
            <Card key={title}>
              <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:10,fontWeight:700}}>{title.toUpperCase()}</div>
              <div style={{display:"flex",flexWrap:"wrap",gap:6}}>{list.map(s=><button key={s} onClick={()=>setSyms(p=>p.includes(s)?p.filter(x=>x!==s):[...p,s])} style={{background:syms.includes(s)?col+"20":C.bgEl,border:`1px solid ${syms.includes(s)?col:C.border}`,color:syms.includes(s)?col:C.textSoft,padding:"5px 10px",borderRadius:20,fontSize:11,cursor:"pointer",fontFamily:"inherit",fontWeight:700}}>{s}</button>)}</div>
            </Card>
          ))}
          <Card>
            <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:10,fontWeight:700}}>ANYTHING ELSE? (optional)</div>
            <textarea value={journal} onChange={e=>setJournal(e.target.value)} placeholder="What happened today?" style={{width:"100%",height:80,background:C.bgEl,border:`1px solid ${C.border}`,borderRadius:8,padding:"10px 12px",color:C.text,fontSize:12,resize:"none",lineHeight:1.6,fontFamily:"inherit"}}/>
          </Card>
          <Btn color={C.teal} onClick={()=>{if(!mood)return;setTokens(t=>t+10);setPetHappy(h=>Math.min(100,h+8));setLogged(true);setTimeout(()=>setLogged(false),2500);}} style={{width:"100%",padding:"13px",fontSize:13}}>{logged?`✓ ${pet.name} loved that! +10 ✨`:"Save how I feel ✨"}</Btn>
        </div>}

        {tab==="moments"&&<div className="fade-up" style={{display:"grid",gap:12}}>
          <div className="playfair" style={{fontSize:20,color:C.text}}>Your moments</div>
          {EVENTS.slice(0,4).map(ev=>(
            <Card key={ev.id} style={{borderLeft:`3px solid ${ev.type==="seizure"?C.coral:ev.type==="overload"?C.amber:ev.type==="manual"?C.amber:C.lav}`}}>
              <div style={{display:"flex",gap:10,alignItems:"center",marginBottom:8}}>
                <span style={{fontSize:20}}>{ev.type==="seizure"?"⚡":ev.type==="overload"?"🧠":ev.type==="manual"?"🆘":"💬"}</span>
                <div style={{flex:1}}><div style={{fontSize:12,color:C.text,fontWeight:700}}>{ev.type==="seizure"?"Something happened":ev.type==="overload"?"High brain load":ev.type==="manual"?"You pressed the button":"Confusing moment"}</div><div style={{fontSize:10,color:C.textMuted}}>{ev.time}</div></div>
                {ev.conf&&<div style={{fontSize:11,color:ev.conf>.8?C.teal:C.amber,fontWeight:800}}>{Math.round(ev.conf*100)}%</div>}
              </div>
              {ev.note&&<div style={{background:C.bgEl,borderRadius:8,padding:"8px 10px",fontSize:11,color:C.textSoft,fontStyle:"italic",marginBottom:10}}>"{ev.note}"</div>}
              {ev.type!=="manual"&&<div style={{display:"flex",gap:6}}><Btn color={C.teal} style={{flex:1,padding:"7px",fontSize:11}}>👍 That's right</Btn><Btn color={C.textMuted} style={{flex:1,padding:"7px",fontSize:11}}>🤔 Not quite</Btn></div>}
            </Card>
          ))}
        </div>}

        {tab==="garden"&&<div className="fade-up" style={{display:"grid",gap:14,textAlign:"center"}}>
          <div className="playfair" style={{fontSize:20,color:C.text}}>Your garden 🌱</div>
          <Card style={{background:`linear-gradient(150deg,${C.tealDim},${C.bgCard})`,border:`1px solid ${C.teal}33`,padding:24}}>
            <div style={{width:90,height:90,margin:"0 auto 10px"}}><PetDisplay petId={petId} body={bodyColor} acc={acc} size={90}/></div>
            <div className="comfortaa" style={{color:bodyColor,fontSize:16,fontWeight:700,marginBottom:4}}>{pet.name} says hi! 👋</div>
          </Card>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:10}}>
            {[["✨","Sparks",tokens],["🔥","Day streak",streak],["📝","This week",12]].map(([icon,label,val])=>(
              <Card key={label} style={{padding:12}}><div style={{fontSize:24,marginBottom:4}}>{icon}</div><div style={{fontSize:18,color:C.teal,fontWeight:800}}>{val}</div><div style={{fontSize:10,color:C.textMuted}}>{label}</div></Card>
            ))}
          </div>
          <Card>
            <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:12,fontWeight:700}}>UNLOCK WITH SPARKS</div>
            {[["🌸","Cherry Blossom theme",30,C.rose],["🌊","Ocean vibes",30,C.blue],["🎭","New pet slot",50,C.amber],["🏝️","Tropical island",80,C.teal]].map(([icon,label,cost,col])=>(
              <div key={label} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 0",borderBottom:`1px solid ${C.border}`}}>
                <span style={{fontSize:22}}>{icon}</span><span style={{flex:1,fontSize:12,color:C.textSoft,fontWeight:600}}>{label}</span>
                <Btn color={tokens>=cost?col:C.textMuted} style={{padding:"5px 12px",fontSize:11}}>✨ {cost}</Btn>
              </div>
            ))}
          </Card>
        </div>}
      </div>
      <div style={{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:400,background:C.bgCard,borderTop:`1px solid ${C.border}`,display:"flex",padding:"8px 0 12px",zIndex:100}}>
        {TABS.map(({id,icon})=><button key={id} onClick={()=>setTab(id)} style={{flex:1,background:"none",color:tab===id?C.teal:C.textMuted,fontSize:22,padding:"4px 0",border:"none",cursor:"pointer",transition:"color .15s"}}>{icon}</button>)}
      </div>
    </div>
  );
};

const GuardianView=()=>{
  const [sel,setSel]=useState(null);const [notepad,setNotepad]=useState("");const [msg,setMsg]=useState("");const [showSleep,setShowSleep]=useState(false);
  if(showSleep)return <div><div style={{padding:"16px 20px",background:C.bgCard,borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:10}}><button onClick={()=>setShowSleep(false)} style={{background:"none",color:C.textMuted,fontSize:20}}>←</button><div className="playfair" style={{fontSize:16,color:C.text}}>Sleep Data</div></div><SleepView/></div>;
  return(
    <div style={{padding:20,maxWidth:880,margin:"0 auto",display:"grid",gap:16}}>
      <div className="playfair" style={{fontSize:22,color:C.text}}>Guardian Dashboard</div>
      <div style={{background:C.dangerDim,border:`1px solid ${C.danger}44`,borderRadius:12,padding:"14px 18px",display:"flex",alignItems:"center",gap:12}}>
        <span style={{fontSize:22}}>⚡</span>
        <div style={{flex:1}}><div className="comfortaa" style={{color:C.danger,fontWeight:700,fontSize:13}}>Seizure detected — Today 2:14 PM</div><div style={{color:C.textMuted,fontSize:11,marginTop:2}}>91% confidence · Temp 37.8°C · Poor sleep (5.5hrs) · Alex is stable · Analyst notified</div></div>
        <Btn color={C.danger} style={{padding:"7px 14px",fontSize:11}}>View →</Btn>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
        <Card>
          <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:14,fontWeight:700}}>ALEX RIGHT NOW</div>
          <Meter val={0.12} label="Seizure Watch" color={C.teal} note="EEG stable, temperature normal"/>
          <Meter val={0.38} label="Mental Load" color={C.blue} note="Moderate — post-school"/>
          <Meter val={0.78} label="Device Battery" color={C.teal}/>
          <button onClick={()=>setShowSleep(true)} style={{width:"100%",marginTop:10,background:C.bgEl,border:`1px solid ${C.border}`,borderRadius:8,padding:"8px 12px",color:C.textSoft,fontSize:11,cursor:"pointer",fontFamily:"inherit",textAlign:"left",display:"flex",justifyContent:"space-between"}}>
            <span>😴 Last night: 5.5hrs (poor)</span><span style={{color:C.amber}}>View sleep →</span>
          </button>
        </Card>
        <Card>
          <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:10,fontWeight:700}}>GUARDIAN NOTEPAD</div>
          <textarea value={notepad} onChange={e=>setNotepad(e.target.value)} placeholder="Observations — missed medication, stressful event, illness..." style={{width:"100%",height:110,background:C.bgEl,border:`1px solid ${C.border}`,borderRadius:8,padding:"10px 12px",color:C.text,fontSize:11,resize:"none",lineHeight:1.6,fontFamily:"inherit"}}/>
          <Btn color={C.teal} style={{width:"100%",marginTop:8,padding:"8px"}} onClick={()=>{}}>Save note</Btn>
        </Card>
      </div>
      <Card>
        <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:14,fontWeight:700}}>RECENT EVENTS</div>
        <div style={{display:"grid",gap:8}}>
          {EVENTS.map(ev=>(
            <div key={ev.id} onClick={()=>setSel(sel===ev.id?null:ev.id)} style={{background:C.bgEl,borderRadius:10,padding:"12px 14px",cursor:"pointer",border:`1px solid ${sel===ev.id?C.teal:C.border}`,transition:"border .2s"}}>
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:sel===ev.id?12:0}}>
                <div style={{width:8,height:8,borderRadius:2,background:ev.type==="seizure"?C.coral:ev.type==="overload"?C.amber:ev.type==="manual"?C.amber:C.lav,flexShrink:0}}/>
                <div style={{flex:1}}><span style={{fontSize:12,color:C.text,fontWeight:700}}>{ev.type==="seizure"?"Seizure":ev.type==="overload"?"Cognitive overload":ev.type==="manual"?"Manual button press":"Communication event"}</span><span style={{fontSize:10,color:C.textMuted,marginLeft:8}}>{ev.time}</span></div>
                {ev.conf&&<span style={{color:ev.conf>.8?C.teal:C.amber,fontSize:12,fontWeight:800}}>{Math.round(ev.conf*100)}%</span>}
                <span style={{color:C.textMuted}}>{sel===ev.id?"▲":"▼"}</span>
              </div>
              {sel===ev.id&&<div className="fade-up">
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10}}>
                  <div><div style={{color:C.textMuted,fontSize:9,marginBottom:4}}>EEG</div><MiniW color={C.teal}/><div style={{color:C.teal,fontSize:10,marginTop:3}}>{ev.eeg}</div></div>
                  <div><div style={{color:C.textMuted,fontSize:9,marginBottom:4}}>fNIRS</div><MiniW data={MOCK.T3} color={C.blue}/><div style={{color:C.blue,fontSize:10,marginTop:3}}>{ev.fnirs}</div></div>
                </div>
                <div style={{display:"flex",gap:5,flexWrap:"wrap",marginBottom:8}}>
                  {ev.temp&&<Tag label={`Temp: ${ev.temp}°C${ev.temp>37.5?" ⚠️":""}`} color={ev.temp>37.5?C.amber:C.teal}/>}
                  {ev.sleep&&<Tag label={`Sleep: ${ev.sleep.h}hrs${ev.sleep.q<=2?" ⚠️":""}`} color={ev.sleep.q<=2?C.amber:C.blue}/>}
                  {ev.sick&&<Tag label="Illness logged" color={C.coral}/>}
                </div>
                <div style={{display:"flex",flexWrap:"wrap",gap:4}}>{ev.tags.slice(0,4).map(t=><Tag key={t} label={t} color={C.teal}/>)}</div>
              </div>}
            </div>
          ))}
        </div>
      </Card>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:16}}>
        <Card>
          <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:10,fontWeight:700}}>MESSAGE ANALYST</div>
          <textarea value={msg} onChange={e=>setMsg(e.target.value)} placeholder="Ask Dr. Chen about today's events..." style={{width:"100%",height:80,background:C.bgEl,border:`1px solid ${C.border}`,borderRadius:8,padding:"10px 12px",color:C.text,fontSize:11,resize:"none",fontFamily:"inherit"}}/>
          <Btn color={C.blue} style={{width:"100%",marginTop:8,padding:"8px"}} onClick={()=>setMsg("")}>Send →</Btn>
        </Card>
        <Card>
          <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:10,fontWeight:700}}>BOOK APPOINTMENT</div>
          {[["Dr. Sarah Chen","Neurologist","Thu",C.teal],["Alex Kim","Speech Therapist","Fri",C.lav],["Jordan Lee","Psychologist","Mon",C.blue]].map(([name,role,avail,col])=>(
            <div key={name} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 0",borderBottom:`1px solid ${C.border}`}}>
              <div style={{width:28,height:28,borderRadius:"50%",background:col+"22",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,color:col,fontWeight:700}}>Dr</div>
              <div style={{flex:1}}><div style={{fontSize:11,color:C.text,fontWeight:700}}>{name}</div><div style={{fontSize:10,color:C.textMuted}}>{role} · Available {avail}</div></div>
              <Btn color={col} style={{padding:"4px 10px",fontSize:10}}>Book</Btn>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
};

const AnalystView=()=>{
  const {connected,channels,metrics,connect,disconnect,error}=useLiveEEG();
  const [sel,setSel]=useState(1);const [win,setWin]=useState("eeg");const [notes,setNotes]=useState("");const [showSleep,setShowSleep]=useState(false);
  const ev=EVENTS.find(e=>e.id===sel)||EVENTS[0];
  const isLive=connected&&Object.keys(channels).length>0;
  const CH_NAMES=["Fp1","Fp2","Fz","T3","T4","T5","T6"];
  const getChannel=name=>channels[name]||MOCK[name]||MOCK.Fp1;
  const cohFp=metrics?.coherence?.["Fp1-Fp2"]??0.31;
  const cohT=metrics?.coherence?.["T3-T4"]??0.44;
  const cohTP=metrics?.coherence?.["T5-T6"]??0.38;
  const eyesClosed=metrics?.eyes_closed??false;
  const cogLoad=metrics?.cognitive_load??false;

  if(showSleep)return <div><div style={{padding:"16px 20px",background:C.bgCard,borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",gap:10}}><button onClick={()=>setShowSleep(false)} style={{background:"none",color:C.textMuted,fontSize:20}}>←</button><div className="playfair" style={{fontSize:16,color:C.text}}>Sleep Analysis</div></div><SleepView/></div>;


  return(
    <div style={{display:"grid",gridTemplateColumns:"255px 1fr",minHeight:"calc(100vh - 58px)"}}>
      <div style={{background:C.bgCard,borderRight:`1px solid ${C.border}`,padding:16,overflowY:"auto"}}>
        <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:12,fontWeight:700}}>EVENT QUEUE · SIMULATED</div>
        {EVENTS.map(e=>(
          <div key={e.id} onClick={()=>setSel(e.id)} style={{background:sel===e.id?C.bgEl:"transparent",border:`1px solid ${sel===e.id?C.teal:C.border}`,borderRadius:10,padding:"10px 12px",cursor:"pointer",marginBottom:8,transition:"all .15s"}}>
            <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}>
              <div style={{width:8,height:8,borderRadius:2,background:e.type==="seizure"?C.coral:e.type==="overload"?C.amber:e.type==="manual"?C.amber:C.lav}}/>
              <span style={{fontSize:11,color:C.text,fontWeight:700,flex:1}}>{e.type==="seizure"?"Seizure":e.type==="overload"?"Overload":e.type==="manual"?"Manual flag":"Comm event"}</span>
              {!e.reviewed&&<div className="pulse" style={{width:5,height:5,borderRadius:"50%",background:C.teal}}/>}
            </div>
            <div style={{fontSize:10,color:C.textMuted,marginBottom:6}}>{e.time}</div>
            {e.conf?<><div style={{height:3,background:C.bgEl2,borderRadius:2}}><div style={{width:`${e.conf*100}%`,height:"100%",background:e.conf>.8?C.teal:C.amber,borderRadius:2}}/></div><div style={{display:"flex",justifyContent:"space-between",marginTop:3}}><span style={{fontSize:9,color:C.textMuted}}>ML confidence</span><span style={{fontSize:9,color:e.conf>.8?C.teal:C.amber,fontWeight:700}}>{Math.round(e.conf*100)}%</span></div></>:<div style={{fontSize:9,color:C.amber}}>Patient-triggered</div>}
            <div style={{display:"flex",gap:3,marginTop:5,flexWrap:"wrap"}}>
              {e.temp>37.5&&<div style={{background:C.amberDim,color:C.amber,padding:"1px 6px",borderRadius:3,fontSize:8,fontWeight:700}}>temp ↑</div>}
              {e.sleep?.q<=2&&<div style={{background:C.lavDim,color:C.lav,padding:"1px 6px",borderRadius:3,fontSize:8,fontWeight:700}}>poor sleep</div>}
              {e.sick&&<div style={{background:C.coralDim,color:C.coral,padding:"1px 6px",borderRadius:3,fontSize:8,fontWeight:700}}>illness</div>}
            </div>
          </div>
        ))}
        <button onClick={()=>setShowSleep(true)} style={{width:"100%",background:C.bgEl,border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 12px",color:C.textSoft,fontSize:11,cursor:"pointer",fontFamily:"inherit",textAlign:"left",marginTop:4}}>😴 Sleep analysis →</button>
      </div>

      <div style={{padding:20,overflowY:"auto",display:"grid",gap:14,alignContent:"start"}}>
        <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
          <div style={{width:10,height:10,borderRadius:2,background:ev.type==="seizure"?C.coral:ev.type==="overload"?C.amber:ev.type==="manual"?C.amber:C.lav,flexShrink:0}}/>
          <div className="playfair" style={{fontSize:18,color:C.text}}>{ev.type==="seizure"?"Seizure Event":ev.type==="overload"?"Cognitive Overload":ev.type==="manual"?"Manual Flag":"Communication Event"}</div>
          <span style={{color:C.textMuted,fontSize:12}}>{ev.time}</span>
          <div style={{flex:1}}/>
          {/* LIVE EEG CONNECT BUTTON */}
          <button onClick={connected?disconnect:connect} style={{
            background:connected?C.teal+"20":C.bgEl,
            border:`1px solid ${connected?C.teal:error?C.coral:C.border}`,
            color:connected?C.teal:error?C.coral:C.textMuted,
            padding:"6px 14px",borderRadius:7,cursor:"pointer",fontSize:11,
            fontFamily:"inherit",fontWeight:700,transition:"all .2s",
          }}>
            {connected?"● LIVE EEG":error?"⚠ Bridge not running":"Connect Live EEG"}
          </button>
          <div style={{display:"flex",gap:3,flexWrap:"wrap"}}>
            {["eeg","fnirs","combined","nlp","trends","export"].map(w=>(
              <button key={w} onClick={()=>setWin(w)} style={{background:win===w?C.tealDim:"transparent",border:`1px solid ${win===w?C.teal:C.border}`,color:win===w?C.teal:C.textMuted,padding:"5px 10px",borderRadius:6,cursor:"pointer",fontSize:10,fontFamily:"inherit",fontWeight:600,letterSpacing:.3,transition:"all .12s"}}>{w.toUpperCase()}</button>
            ))}
          </div>
        </div>

        {error&&<div style={{background:C.coralDim,border:`1px solid ${C.coral}44`,borderRadius:8,padding:"10px 14px",fontSize:11,color:C.coral}}>⚠ {error} — run: python3 ~/Downloads/na_bridge.py in a terminal</div>}

        {isLive&&<div style={{background:C.tealDim,border:`1px solid ${C.teal}44`,borderRadius:8,padding:"10px 14px",display:"flex",gap:10,alignItems:"center"}}>
          <div className="pulse" style={{width:8,height:8,borderRadius:"50%",background:C.teal,flexShrink:0}}/>
          <div style={{fontSize:11,color:C.teal,fontWeight:700}}>Live EEG streaming from bridge (events and ML scores remain simulated)</div>
          {eyesClosed&&<Tag label="Eyes closed — α elevated" color={C.teal}/>}
          {cogLoad&&<Tag label="Cognitive load ↑" color={C.amber}/>}
        </div>}

        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          {ev.temp&&<div style={{background:ev.temp>37.5?C.amberDim:C.bgEl,border:`1px solid ${ev.temp>37.5?C.amber:C.border}`,color:ev.temp>37.5?C.amber:C.textMuted,padding:"4px 10px",borderRadius:6,fontSize:11,fontWeight:600}}>Temp: {ev.temp}°C{ev.temp>37.5?" — fever trigger":""}</div>}
          {ev.sleep&&<div style={{background:ev.sleep.q<=2?C.lavDim:C.bgEl,border:`1px solid ${ev.sleep.q<=2?C.lav:C.border}`,color:ev.sleep.q<=2?C.lav:C.textMuted,padding:"4px 10px",borderRadius:6,fontSize:11,fontWeight:600}}>Sleep: {ev.sleep.h}hrs / Q{ev.sleep.q}/5{ev.sleep.q<=2?" — deprived":""}</div>}
          {ev.sick&&<div style={{background:C.coralDim,border:`1px solid ${C.coral}44`,color:C.coral,padding:"4px 10px",borderRadius:6,fontSize:11,fontWeight:600}}>Illness logged</div>}
        </div>

        {!ev.reviewed&&ev.conf&&<div style={{background:C.blueDim,border:`1px solid ${C.blue}40`,borderRadius:10,padding:"12px 16px",display:"flex",alignItems:"center",gap:10}}>
          <div style={{width:8,height:8,borderRadius:"50%",background:C.blue,flexShrink:0}}/>
          <div style={{flex:1,fontSize:11,color:C.textSoft}}>ML: <span style={{color:C.blue,fontWeight:700}}>{ev.type} — {Math.round(ev.conf*100)}% confidence</span> · Est. 82–87% sensitivity (Sirpal 2019) · Awaiting analyst review</div>
          <Btn color={C.teal} style={{padding:"6px 12px",fontSize:10}}>Confirm</Btn>
          <Btn color={C.coral} style={{padding:"6px 12px",fontSize:10}}>Override</Btn>
        </div>}

        {(win==="eeg"||win==="combined")&&<Card>
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:14}}>
            <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,fontWeight:700}}>EEG — ALL 7 CHANNELS · 250 Hz {isLive&&<span style={{color:C.teal,marginLeft:6}}>● LIVE</span>}</div>
            <div style={{color:C.teal,fontSize:10}}>{ev.eeg}</div>
          </div>
          <div style={{display:"grid",gap:7}}>
            {CH_NAMES.map((ch,i)=>(
              <div key={ch} style={{display:"flex",alignItems:"center",gap:10}}>
                <span style={{color:C.textMuted,fontSize:10,width:26,fontWeight:700}}>{ch}</span>
                <div style={{flex:1,height:34}}><MiniW data={getChannel(ch)} color={i<3?C.teal:i<5?C.blue:C.mint} h={34} live={isLive}/></div>
                <span style={{fontSize:9,color:C.textMuted,width:52,textAlign:"right"}}>{i<3?"frontal":i<5?"temporal":"TPJ"}</span>
              </div>
            ))}
          </div>
          <div style={{marginTop:14,paddingTop:14,borderTop:`1px solid ${C.border}`}}>
            <div style={{color:C.textMuted,fontSize:9,letterSpacing:.5,marginBottom:10,fontWeight:700}}>INTERHEMISPHERIC COHERENCE — ACC BIOMARKER (Koeda et al. 1995, PMID 8536568) {isLive&&<span style={{color:C.teal}}>● LIVE</span>}</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
              {[[cohFp,"Fp1–Fp2",C.coral,isLive?"α-band, Welch":"↓ Below typical (ACC signature)"],[cohT,"T3–T4",C.teal,isLive?"α-band, Welch":"Within neurotypical range"],[cohTP,"T5–T6",C.amber,isLive?"α-band, Welch":"Borderline — monitor"]].map(([val,label,col,note])=>(
                <div key={label} style={{background:C.bgEl,borderRadius:8,padding:10}}>
                  <div style={{color:C.textMuted,fontSize:9,marginBottom:6,fontWeight:700}}>{label}</div>
                  <div style={{height:4,background:C.bgEl2,borderRadius:2,marginBottom:5}}><div style={{width:`${(typeof val==="number"?val:0)*100}%`,height:"100%",background:col,borderRadius:2,transition:"width .3s"}}/></div>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
                    <span style={{color:col,fontSize:13,fontWeight:800}}>{typeof val==="number"?val.toFixed(2):"—"}</span>
                    <span style={{color:C.textMuted,fontSize:9}}>{note}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>}

        {(win==="fnirs"||win==="combined")&&<Card>
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:14}}>
            <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,fontWeight:700}}>fNIRS — PREFRONTAL HbO / HbR · Fp1, Fp2</div>
            <div style={{color:C.blue,fontSize:10}}>{ev.fnirs}</div>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14}}>
            {[["HbO — oxygenated Hb",C.coral,"↑ correlates with neural activation"],["HbR — deoxygenated Hb",C.blue,"↓ expected during activation"]].map(([label,col,note])=>(
              <div key={label}><div style={{color:C.textMuted,fontSize:9,marginBottom:5}}>{label}</div><MiniW data={MOCK.Fz.map(v=>Math.abs(v)+20)} color={col} h={50}/><div style={{color:col,fontSize:9,marginTop:3}}>{note}</div></div>
            ))}
          </div>
        </Card>}

        {win==="combined"&&<Card style={{border:`1px solid ${C.teal}30`}}>
          <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:12,fontWeight:700}}>MULTI-MODAL SIGNAL CORRELATION</div>
          <div style={{background:C.bgEl,borderRadius:8,padding:"12px 14px",marginBottom:12}}>
            <div style={{color:C.teal,fontSize:12,fontWeight:700,marginBottom:5}}>{ev.corr}</div>
            <div style={{color:C.textSoft,fontSize:11,lineHeight:1.7}}>Combined EEG+fNIRS: 89.7% sensitivity / 95.5% specificity (Sirpal et al. 2019). Wearable adjustment: est. 82–87% / 88–93%. False alarms ~0.5–1.5/day. Warning window: 15–60 min pre-ictal in ~65% of patients.</div>
          </div>
          <div style={{display:"flex",flexWrap:"wrap",gap:4}}>{ev.tags.map(t=><Tag key={t} label={t} color={t.includes("correlated")?C.teal:t.includes("patient")||t.includes("logged")?C.coral:t.includes("temp")||t.includes("sleep")||t.includes("illness")?C.amber:C.blue}/>)}</div>
        </Card>}

        {win==="nlp"&&<div style={{display:"grid",gap:12}}>
          <Card>
            <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:10,fontWeight:700}}>ML COMMUNICATION PATTERN — THIS PATIENT</div>
            <div style={{color:C.textSoft,fontSize:11,lineHeight:1.6}}>T3/T4 asymmetry consistently precedes patient-logged confusion by 2–4 seconds across 3 events this week. Alpha suppression at Fz correlates with non-literal language events at 84% rate for this patient.</div>
          </Card>
          {CLIPS.map(c=>(
            <Card key={c.id}>
              <div style={{display:"flex",gap:10,alignItems:"center",marginBottom:12}}>
                <div style={{width:8,height:8,borderRadius:2,background:c.method==="patient"?C.teal:C.lav,flexShrink:0}}/>
                <div style={{flex:1}}><div style={{fontSize:12,color:C.text,fontWeight:700}}>{c.time} · {c.dur}</div><div style={{fontSize:10,color:C.textMuted}}>{c.method==="patient"?"Patient-clipped":"Auto-detected"}</div></div>
                <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>{c.tags.map(t=><Tag key={t} label={t} color={C.lav}/>)}</div>
              </div>
              <div style={{background:C.bgEl,borderRadius:8,padding:"10px 14px",fontSize:11,color:C.textSoft,lineHeight:1.7,fontStyle:"italic",marginBottom:10}}>"{c.transcript}"</div>
              {c.similar&&<div style={{background:c.similar.includes("Similar")?C.tealDim:C.bgEl,border:`1px solid ${c.similar.includes("Similar")?C.teal:C.border}`,borderRadius:6,padding:"7px 10px",fontSize:10,color:c.similar.includes("Similar")?C.teal:C.textMuted,marginBottom:10}}>{c.similar}</div>}
              <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:12}}>
                <button style={{width:28,height:28,borderRadius:"50%",background:C.tealDim,color:C.teal,fontSize:12,border:`1px solid ${C.teal}44`,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center"}}>▶</button>
                <div style={{flex:1,height:3,background:C.bgEl2,borderRadius:2}}><div style={{width:"35%",height:"100%",background:C.teal,borderRadius:2}}/></div>
                <span style={{fontSize:10,color:C.textMuted}}>{c.dur}</span>
              </div>
              {c.eegFlag&&<div style={{marginBottom:10}}><div style={{color:C.textMuted,fontSize:9,marginBottom:4}}>EEG DURING CLIP</div><MiniW data={MOCK.T3} color={C.coral} h={34}/></div>}
              <div style={{display:"flex",gap:8}}>
                <Btn color={C.teal} style={{flex:1,padding:"7px",fontSize:11}}>Archive</Btn>
                <Btn color={C.lav} style={{flex:1,padding:"7px",fontSize:11}}>Send to guardian</Btn>
                <Btn color={C.textMuted} style={{flex:1,padding:"7px",fontSize:11}}>Discard</Btn>
              </div>
            </Card>
          ))}
        </div>}

        {win==="trends"&&<div style={{display:"grid",gap:14}}>
          <Card><div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:14,fontWeight:700}}>TREATMENT RESPONSE — 6-WEEK OVERVIEW</div><TrendChart/></Card>
          <Card>
            <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:14,fontWeight:700}}>SEIZURE TRIGGER CORRELATION</div>
            <div style={{display:"grid",gap:8}}>
              {[["Poor sleep (≤2/5)","74% of seizures preceded by poor sleep","HIGH",C.lav],["Elevated temperature","68% of seizures co-occur with fever ≥37.5°C","HIGH",C.amber],["Illness logged","82% of illness days had ≥1 seizure","HIGH",C.coral],["High cognitive load day","41% correlation with next-day seizure","MOD",C.blue]].map(([trigger,stat,level,col])=>(
                <div key={trigger} style={{background:C.bgEl,borderRadius:8,padding:"10px 14px",display:"flex",gap:10,alignItems:"flex-start"}}>
                  <div style={{background:col+"20",color:col,border:`1px solid ${col}40`,padding:"2px 7px",borderRadius:4,fontSize:9,fontWeight:700,flexShrink:0}}>{level}</div>
                  <div><div style={{fontSize:11,color:C.text,fontWeight:700,marginBottom:2}}>{trigger}</div><div style={{fontSize:10,color:C.textSoft}}>{stat}</div></div>
                </div>
              ))}
            </div>
          </Card>
        </div>}

        {win==="export"&&<Card>
          <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:14,fontWeight:700}}>EXPORT & CLINICAL HANDOFF</div>
          <div style={{display:"grid",gap:10}}>
            {[["PDF Report — full event summary with EEG/fNIRS plots",C.teal,"Export PDF"],["CSV — raw EEG data for this event window",C.blue,"Export CSV"],["FHIR-compatible JSON — for EHR integration",C.lav,"Export FHIR"],["Anonymized research export",C.amber,"Export for research"]].map(([label,col,action])=>(
              <div key={label} style={{display:"flex",alignItems:"center",gap:12,background:C.bgEl,borderRadius:8,padding:"12px 14px"}}>
                <div style={{flex:1,fontSize:11,color:C.textSoft}}>{label}</div>
                <Btn color={col} style={{padding:"6px 14px",fontSize:11,flexShrink:0}}>{action}</Btn>
              </div>
            ))}
          </div>
          <div style={{marginTop:14,paddingTop:14,borderTop:`1px solid ${C.border}`}}>
            <div style={{color:C.textMuted,fontSize:9,letterSpacing:.5,marginBottom:10,fontWeight:700}}>ICD-10 CODING</div>
            <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
              {[["G40.309","Epilepsy, unspecified"],["Q04.3","Agenesis of corpus callosum"],["F84.0","Autism spectrum"],["R56.9","Unspecified convulsions"]].map(([code,label])=>(
                <div key={code} style={{background:C.bgEl,border:`1px solid ${C.border}`,borderRadius:6,padding:"6px 10px"}}><div style={{color:C.teal,fontSize:10,fontWeight:700}}>{code}</div><div style={{color:C.textMuted,fontSize:9,marginTop:1}}>{label}</div></div>
              ))}
            </div>
          </div>
        </Card>}

        <Card>
          <div style={{color:C.textMuted,fontSize:10,letterSpacing:.5,marginBottom:10,fontWeight:700}}>ANALYST NOTES</div>
          <textarea value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Clinical observations, medication adjustments, recommendations..." style={{width:"100%",height:90,background:C.bgEl,border:`1px solid ${C.border}`,borderRadius:8,padding:"10px 12px",color:C.text,fontSize:11,resize:"none",lineHeight:1.6,fontFamily:"inherit"}}/>
          <div style={{display:"flex",gap:8,marginTop:10}}>
            <Btn color={C.teal} style={{flex:1,padding:"9px",fontSize:11}}>Save + Send to guardian</Btn>
            <Btn color={C.lav} style={{flex:1,padding:"9px",fontSize:11}}>Flag for review</Btn>
            <Btn color={C.coral} style={{flex:1,padding:"9px",fontSize:11}}>Override ML</Btn>
          </div>
        </Card>
      </div>
    </div>
  );
};

const NAV=[{id:"spark",label:"Spark ✨"},{id:"guardian",label:"Guardian"},{id:"analyst",label:"Analyst"}];
export default function App(){
  const [view,setView]=useState("spark");
  return(
    <>
      <style>{css}</style>
      <div style={{background:C.bgCard,borderBottom:`1px solid ${C.border}`,padding:"10px 20px",display:"flex",alignItems:"center",gap:8,position:"sticky",top:0,zIndex:100}}>
        <div className="playfair" style={{color:C.teal,fontSize:15,fontWeight:600,marginRight:14}}>NeuroAssist</div>
        {NAV.map(n=><button key={n.id} onClick={()=>setView(n.id)} style={{background:view===n.id?C.tealDim:"transparent",border:`1px solid ${view===n.id?C.teal:C.border}`,color:view===n.id?C.teal:C.textMuted,padding:"6px 14px",borderRadius:9,cursor:"pointer",fontSize:11,fontFamily:"inherit",fontWeight:700,transition:"all .12s"}}>{n.label}</button>)}
        <div style={{marginLeft:"auto",display:"flex",alignItems:"center",gap:6}}>
          <div style={{width:6,height:6,borderRadius:"50%",background:C.amber}}/>
          <span style={{color:C.textMuted,fontSize:10,letterSpacing:.5}} title="Events, ML scores, vitals and fNIRS are simulated. EEG and coherence are live when the bridge is connected.">DEMO DATA</span>
        </div>
      </div>
      <div className="fade-up" key={view}>
        {view==="spark"&&<SparkView/>}
        {view==="guardian"&&<GuardianView/>}
        {view==="analyst"&&<AnalystView/>}
      </div>
    </>
  );
}
