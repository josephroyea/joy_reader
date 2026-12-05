"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Upload, Play, Pause, Square, SkipBack, SkipForward, Volume2, VolumeX, Search, FileText, Sparkles, Brain, Bookmark, Moon, Sun, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Download, Copy, RotateCcw, HelpCircle, X, Menu, Clock3 } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { extractPdf } from "@/lib/pdf";
import { downloadText, offlineQA, offlineSummary } from "@/lib/study";
import type { QA, Summary } from "@/types";

declare global { interface Window { webkitSpeechSynthesis?: SpeechSynthesis } }
type Voice = SpeechSynthesisVoice;

export default function Home() {
  const store=useAppStore();
  const [pdf,setPdf]=useState<any>(null), [pages,setPages]=useState<{page:number;text:string}[]>([]);
  const [uploading,setUploading]=useState(false), [uploadPct,setUploadPct]=useState(0), [error,setError]=useState("");
  const [activeChar,setActiveChar]=useState(0);
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const [playing,setPlaying]=useState(false), [voices,setVoices]=useState<Voice[]>([]);
  const [view,setView]=useState<"reader"|"pdf">("reader"), [query,setQuery]=useState("");
  const [summaryLength,setSummaryLength]=useState<"Short"|"Medium"|"Detailed">("Medium");
  const [qaCount,setQaCount]=useState(10), [busy,setBusy]=useState(""), [studyIndex,setStudyIndex]=useState(0), [reveal,setReveal]=useState(false);
  const [showHelp,setShowHelp]=useState(false), [sidebar,setSidebar]=useState(true), [activeTab,setActiveTab]=useState("listen");
  const [zoom,setZoom]=useState(100), [selectedOnly,setSelectedOnly]=useState(false), [selection,setSelection]=useState("");
  const [history,setHistory]=useState<string[]>([]);
  const speech=useRef<SpeechSynthesis|null>(null), utterance=useRef<SpeechSynthesisUtterance|null>(null);
  const readerRef=useRef<HTMLDivElement>(null), fileInput=useRef<HTMLInputElement>(null);
  const sentences=store.sentences, current=store.currentSentence;
  const currentItem=sentences[current];
  const progress=sentences.length?Math.round((current+1)/sentences.length*100):0;
  const totalWords=sentences.reduce((n,s)=>n+s.text.split(/\s+/).length,0);
  const minutes=Math.max(1,Math.ceil(totalWords/220));
  const matches=useMemo(()=>query.trim()?pages.filter(p=>p.text.toLowerCase().includes(query.toLowerCase())):[],[query,pages]);

  useEffect(()=>{
    const s=window.speechSynthesis||window.webkitSpeechSynthesis;
    if(s){speech.current=s; const load=()=>setVoices(s.getVoices()); load(); s.onvoiceschanged=load;}
    const raw=localStorage.getItem("pdf-study-settings");
    if(raw){try{const v=JSON.parse(raw);store.updateSettings(v);}catch{}}
    setHistory(JSON.parse(localStorage.getItem("pdf-study-history")||"[]"));
    return ()=>{s?.cancel();};
  },[]);
  useEffect(()=>{localStorage.setItem("pdf-study-settings",JSON.stringify(store.settings));},[store.settings]);
  useEffect(()=>{if(currentItem){store.updateSettings({lastSentence:current,lastPage:currentItem.page});}},[current]);
  useEffect(()=>{if(readerRef.current){const el=readerRef.current.querySelector(`[data-sentence="${current}"]`);el?.scrollIntoView({behavior:"smooth",block:"center"});}},[current,view]);
  useEffect(()=>{
    let cancelled=false;
    async function renderPage(){
      if(view!=="pdf"||!pdf||!canvasRef.current)return;
      try{
        const page=await pdf.getPage(store.page);
        const viewport=page.getViewport({scale:1.25*zoom/100});
        const canvas=canvasRef.current; const context=canvas.getContext("2d");
        if(!context||cancelled)return;
        canvas.width=viewport.width;canvas.height=viewport.height;
        await page.render({canvasContext:context,viewport}).promise;
      }catch(e){if(!cancelled)setError("This PDF page could not be rendered. Try Reader view.");}
    }
    renderPage();return()=>{cancelled=true;};
  },[pdf,store.page,zoom,view]);
  useEffect(()=>{document.documentElement.dataset.theme=store.settings.theme;},[store.settings.theme]);

  async function handleFile(file?:File) {
    if(!file)return;
    setError("");
    if(!file.name.toLowerCase().endsWith(".pdf")&&file.type!=="application/pdf"){setError("Please choose a PDF file. Other file types are not supported.");return;}
    if(file.size>100*1024*1024){setError("This PDF is larger than 100 MB. Try a smaller file for reliable browser performance.");return;}
    stop();setUploading(true);setUploadPct(0);
    try{
      const result=await extractPdf(file,setUploadPct);
      setPdf(result.pdf);setPages(result.pages);store.set({fileName:file.name,pageCount:result.pageCount,sentences:result.sentences,currentSentence:0,page:1,summary:null,qa:[]});
      if(!result.sentences.length){setError("This PDF contains no selectable text. It may be scanned or image-only; OCR is required before read-aloud and study tools can work.");}
      const next=[file.name,...history.filter(x=>x!==file.name)].slice(0,6);setHistory(next);localStorage.setItem("pdf-study-history",JSON.stringify(next));
    }catch(e:any){
      const msg=String(e?.message||e);
      setError(msg.toLowerCase().includes("password")?"This PDF is password-protected. Remove its password and upload it again.":`Could not open this PDF. It may be corrupted, unsupported, or password-protected. ${msg.slice(0,140)}`);
    }finally{setUploading(false);}
  }
  function speak(index=current){
    if(!speech.current||!sentences.length){setError("Speech synthesis is unavailable in this browser. Try a recent version of Chrome, Edge, Safari, or Firefox.");return;}
    const item=sentences[index];if(!item)return;
    speech.current.cancel();
    const u=new SpeechSynthesisUtterance(item.text);
    u.volume=store.settings.volume;u.rate=store.settings.rate;
    const voice=voices.find(v=>v.voiceURI===store.settings.voiceURI)||voices.find(v=>v.lang.toLowerCase().startsWith("en"));
    if(voice)u.voice=voice;
    u.onboundary=(event)=>{if(event.name==="word")setActiveChar(event.charIndex);};
    u.onend=()=>{if(index<sentences.length-1){store.set({currentSentence:index+1});speak(index+1);}else setPlaying(false);};
    u.onerror=(event)=>{if(event.error!=="canceled"&&event.error!=="interrupted"){setPlaying(false);setError("Speech playback was interrupted. Press Play to continue.");}};
    utterance.current=u;store.set({currentSentence:index,page:item.page});speech.current.speak(u);setPlaying(true);
  }
  function pause(){speech.current?.pause();setPlaying(false);}
  function resume(){speech.current?.resume();setPlaying(true);}
  function stop(){speech.current?.cancel();utterance.current=null;setPlaying(false);}
  function step(delta:number){stop();const next=Math.max(0,Math.min(sentences.length-1,current+delta));store.set({currentSentence:next});speak(next);}
  function restart(){stop();store.set({currentSentence:0});speak(0);}
  function setVolume(v:number){store.updateSettings({volume:v});}
  async function generate(kind:"summary"|"qa"){
    if(!sentences.length){setError("Upload a text-based PDF first.");return;}
    setBusy(kind);setError("");
    try{
      const text=sentences.map(s=>s.text).join("\n").slice(0,90000);
      const response=await fetch("/api/ai",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind,text,length:summaryLength,count:qaCount})});
      const data=await response.json();
      if(response.ok&&data.result){if(kind==="summary")store.set({summary:{...data.result,source:"AI"}});else store.set({qa:data.result});}
      else if(data.fallback){if(kind==="summary")store.set({summary:offlineSummary(sentences,summaryLength)});else store.set({qa:offlineQA(sentences,qaCount)});}
      else throw new Error(data.error||"AI request failed");
    }catch(e:any){
      if(kind==="summary")store.set({summary:offlineSummary(sentences,summaryLength)});
      else store.set({qa:offlineQA(sentences,qaCount)});
      setError(`Using offline ${kind}: ${e.message||"AI service unavailable"}`);
    }finally{setBusy("");}
  }
  function summaryMarkdown(s:Summary){return `# Summary: ${store.fileName}\n\n## Executive summary\n${s.executive}\n\n## Key takeaways\n${s.takeaways.map(x=>`- ${x}`).join("\n")}\n\n## Important terms\n${s.terms.map(x=>`- **${x.term}:** ${x.definition}`).join("\n")}\n\n_Source: ${s.source}_`;}
  function qaMarkdown(q:QA[]){return `# Questions & Answers: ${store.fileName}\n\n${q.map((x,i)=>`## ${i+1}. ${x.question}\n\n${x.answer}\n\n${x.page?`Source: page ${x.page}`:""}`).join("\n\n")}`;}
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{const tag=(e.target as HTMLElement)?.tagName;if(["INPUT","TEXTAREA","SELECT"].includes(tag))return;
      if(e.code==="Space"){e.preventDefault();playing?pause():speak(current);}
      if(e.key==="ArrowRight")step(1);if(e.key==="ArrowLeft")step(-1);if(e.key==="Escape")stop();
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="f"){e.preventDefault();document.getElementById("pdf-search")?.focus();}
    };window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);
  },[playing,current,sentences,store.settings,voices]);

  const activePage=pages.find(p=>p.page===store.page);
  const selectedVoice=voices.find(v=>v.voiceURI===store.settings.voiceURI);
  return <main className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><BookOpen size={21}/></div><div><strong>Readwise PDF</strong><span>READ ALOUD & STUDY ASSISTANT</span></div></div>
      <div className="top-actions"><span className="privacy"><span className="dot"/> Your PDFs stay in this browser</span><button className="icon-btn" aria-label="Help" onClick={()=>setShowHelp(true)}><HelpCircle/></button><button className="icon-btn" aria-label="Toggle theme" onClick={()=>store.updateSettings({theme:store.settings.theme==="light"?"dark":"light"})}>{store.settings.theme==="light"?<Moon/>:<Sun/>}</button></div>
    </header>
    <div className="workspace">
      <aside className={`sidebar ${sidebar?"":"collapsed"}`}>
        <div className="side-head"><div><span className="eyebrow">WORKSPACE</span><h2>Study desk</h2></div><button className="icon-btn mobile-only" onClick={()=>setSidebar(false)}><X/></button></div>
        <input ref={fileInput} type="file" accept="application/pdf,.pdf" hidden onChange={e=>handleFile(e.target.files?.[0])}/>
        <button className="upload-button" onClick={()=>fileInput.current?.click()}><Upload size={18}/> Upload PDF</button>
        <div className="dropzone" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();handleFile(e.dataTransfer.files?.[0]);}}><Upload size={18}/><span>Or drag & drop a PDF here</span><small>PDF up to 100 MB</small></div>
        {uploading&&<div className="progress-wrap"><div className="progress-label"><span>Processing PDF…</span><b>{uploadPct}%</b></div><div className="progress"><i style={{width:`${uploadPct}%`}}/></div></div>}
        {error&&<div className="alert" role="alert">{error}<button onClick={()=>setError("")} aria-label="Dismiss"><X size={14}/></button></div>}
        <div className="file-card"><div className="file-icon"><FileText/></div><div className="file-info"><b>{store.fileName||"No document selected"}</b><span>{store.fileName?`${store.pageCount} pages · ${minutes} min read`:"Upload a PDF to get started"}</span></div></div>
        <nav className="side-nav" aria-label="Study tools">
          <button className={activeTab==="listen"?"selected":""} onClick={()=>setActiveTab("listen")}><Volume2/> Read aloud</button>
          <button className={activeTab==="summary"?"selected":""} onClick={()=>setActiveTab("summary")}><Sparkles/> AI summary</button>
          <button className={activeTab==="qa"?"selected":""} onClick={()=>setActiveTab("qa")}><Brain/> Questions & answers</button>
          <button className={activeTab==="notes"?"selected":""} onClick={()=>setActiveTab("notes")}><Bookmark/> Bookmarks & notes</button>
        </nav>
        {activeTab==="listen"&&<section className="side-section">
          <div className="section-title"><span>PLAYBACK</span><span className="live-dot"/></div>
          <div className="player-controls">
            <button className="round-control" onClick={()=>step(-1)} disabled={!sentences.length} aria-label="Previous sentence"><SkipBack/></button>
            <button className="play-control" onClick={()=>playing?pause():speech.current?.paused?resume():speak(current)} disabled={!sentences.length} aria-label={playing?"Pause":"Play"}>{playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</button>
            <button className="round-control" onClick={()=>stop()} aria-label="Stop"><Square/></button>
            <button className="round-control" onClick={()=>step(1)} disabled={!sentences.length} aria-label="Next sentence"><SkipForward/></button>
          </div>
          <button className="text-link restart" onClick={restart}><RotateCcw size={13}/> Restart from beginning</button>
          <div className="progress-label"><span>Reading progress</span><b>{progress}%</b></div><div className="progress"><i style={{width:`${progress}%`}}/></div>
          <div className="muted-row"><span>Sentence {sentences.length?current+1:0} of {sentences.length}</span><span>~{Math.max(0,Math.ceil((sentences.length-current)*8/60/store.settings.rate))} min left</span></div>
          <div className="control-block"><div className="control-label"><span><Volume2 size={15}/> Volume</span><b>{Math.round(store.settings.volume*100)}%</b></div><div className="slider-line"><button className="tiny-btn" onClick={()=>setVolume(Math.max(0,store.settings.volume-.1))}><VolumeX size={14}/></button><input aria-label="Volume" type="range" min="0" max="1" step=".05" value={store.settings.volume} onChange={e=>setVolume(Number(e.target.value))}/><button className="tiny-btn" onClick={()=>setVolume(Math.min(1,store.settings.volume+.1))}><Volume2 size={14}/></button></div></div>
          <div className="control-block"><div className="control-label"><span>Reading speed</span><b>{store.settings.rate.toFixed(2).replace(/0$/,"")}x</b></div><input className="full-slider" aria-label="Reading speed" type="range" min=".5" max="2" step=".05" value={store.settings.rate} onChange={e=>store.updateSettings({rate:Number(e.target.value)})}/><div className="speed-presets">{[.75,1,1.25,1.5,2].map(v=><button key={v} className={store.settings.rate===v?"active":""} onClick={()=>store.updateSettings({rate:v})}>{v}x</button>)}</div></div>
          <div className="control-block"><div className="control-label"><span>Voice</span></div><select className="select" aria-label="Select speech voice" value={store.settings.voiceURI} onChange={e=>store.updateSettings({voiceURI:e.target.value})}><option value="">Auto · English</option>{voices.map(v=><option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}</select><small className="voice-note">{selectedVoice?`${selectedVoice.name} · ${selectedVoice.lang}`:`${voices.length} system voices available`}</small></div>
        </section>}
        {activeTab==="summary"&&<section className="side-section"><div className="section-title">DOCUMENT SUMMARY</div><p className="helper">Create an executive summary, key takeaways and important terms.</p><label className="field-label">Summary length</label><select className="select" value={summaryLength} onChange={e=>setSummaryLength(e.target.value as any)}><option>Short</option><option>Medium</option><option>Detailed</option></select><button className="primary-wide" disabled={!!busy||!sentences.length} onClick={()=>generate("summary")}>{busy==="summary"?"Generating…":"✦ Summarize PDF"}</button>{store.summary&&<div className="result-actions"><button onClick={()=>navigator.clipboard.writeText(summaryMarkdown(store.summary!))}><Copy size={14}/> Copy</button><button onClick={()=>downloadText("pdf-summary.md",summaryMarkdown(store.summary!))}><Download size={14}/> Download MD</button></div>}</section>}
        {activeTab==="qa"&&<section className="side-section"><div className="section-title">ACTIVE RECALL</div><p className="helper">Turn the document into concise study flashcards.</p><label className="field-label">Number of questions</label><select className="select" value={qaCount} onChange={e=>setQaCount(Number(e.target.value))}><option value={5}>5 questions</option><option value={10}>10 questions</option><option value={20}>20 questions</option></select><button className="primary-wide" disabled={!!busy||!sentences.length} onClick={()=>generate("qa")}>{busy==="qa"?"Creating…":"✦ Create Questions & Answers"}</button>{store.qa.length>0&&<button className="secondary-wide" onClick={()=>downloadText("pdf-qa.md",qaMarkdown(store.qa))}><Download size={15}/> Download Markdown</button>}</section>}
        {activeTab==="notes"&&<section className="side-section"><div className="section-title">BOOKMARKS</div><button className="secondary-wide" onClick={()=>store.set({bookmarks:[...store.bookmarks,{page:store.page,label:`Page ${store.page}`} ]})}><Bookmark size={15}/> Bookmark current page</button>{store.bookmarks.map((b,i)=><button className="bookmark-row" key={i} onClick={()=>store.set({page:b.page})}>{b.label}<span>Page {b.page}</span></button>)}<div className="section-title notes-heading">PAGE {store.page} NOTES</div><textarea className="notes-area" placeholder="Write a note for this page…" value={store.notes[store.page]||""} onChange={e=>store.set({notes:{...store.notes,[store.page]:e.target.value}})}/><small className="voice-note">Notes and bookmarks are kept in this session.</small></section>}
        <div className="sidebar-bottom"><div className="privacy-card"><div className="privacy-icon">⌁</div><div><b>Private by design</b><p>PDF processing happens locally in your browser. Files are not uploaded or stored.</p></div></div><span className="version">PDF READ ALOUD · VERSION 1.0</span></div>
      </aside>
      <section className="main-panel">
        <div className="mobile-toolbar"><button className="icon-btn" onClick={()=>setSidebar(!sidebar)}><Menu/></button><b>{store.fileName||"Your reading space"}</b></div>
        {!store.fileName?<div className="welcome"><div className="welcome-art"><div className="art-sheet"><BookOpen size={42}/><span/><span/><span/></div><div className="art-spark">✦</div></div><span className="eyebrow">YOUR PERSONAL STUDY SPACE</span><h1>Make every PDF<br/><em>worth listening to.</em></h1><p>Listen, follow along, and turn your documents into knowledge. Upload a PDF to begin your focused reading session.</p><button className="upload-button welcome-upload" onClick={()=>fileInput.current?.click()}><Upload size={18}/> Upload your first PDF</button><div className="feature-row"><span><Volume2/> Listen at your pace</span><span><Sparkles/> AI-powered insights</span><span><Brain/> Study smarter</span></div></div>:<>
          <div className="document-toolbar"><div className="document-heading"><div className="doc-badge"><FileText/></div><div><h1>{store.fileName}</h1><span>{store.pageCount} pages <i/> {minutes} min estimated read</span></div></div><div className="toolbar-actions"><div className="view-switch"><button className={view==="reader"?"active":""} onClick={()=>setView("reader")}>Reader view</button><button className={view==="pdf"?"active":""} onClick={()=>setView("pdf")}>PDF view</button></div><button className="icon-btn" title="Bookmark page" onClick={()=>store.set({bookmarks:[...store.bookmarks,{page:store.page,label:`Page ${store.page}`} ]})}><Bookmark/></button></div></div>
          <div className="reading-area">
            <div className="reading-top"><div><span className="eyebrow">{view==="reader"?"DISTRACTION-FREE READER":"DOCUMENT PREVIEW"}</span><h2>{view==="reader"?"Follow the text as you listen":"PDF document"}</h2></div><div className="page-controls"><button className="icon-btn" onClick={()=>store.set({page:Math.max(1,store.page-1)})} disabled={store.page<=1}><ChevronLeft/></button><span>Page <b>{store.page}</b> of {store.pageCount}</span><button className="icon-btn" onClick={()=>store.set({page:Math.min(store.pageCount,store.page+1)})} disabled={store.page>=store.pageCount}><ChevronRight/></button></div></div>
            <div className="reader-toolbar"><div className="search-box"><Search size={16}/><input id="pdf-search" placeholder="Search in this document…" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button onClick={()=>setQuery("")}><X size={14}/></button>}</div><div className="zoom-controls"><button className="icon-btn" onClick={()=>setZoom(Math.max(60,zoom-10))}><ZoomOut/></button><span>{zoom}%</span><button className="icon-btn" onClick={()=>setZoom(Math.min(160,zoom+10))}><ZoomIn/></button></div></div>
            {query&&<div className="search-results">{matches.length?`${matches.length} page(s) contain “${query}”`: "No matching pages found"}{matches.map(m=><button key={m.page} onClick={()=>store.set({page:m.page})}>Page {m.page}: {m.text.slice(0,100)}…</button>)}</div>}
            {view==="reader"?<div className="reader-paper" ref={readerRef} style={{fontSize:`${zoom}%`}}>{sentences.map((s,i)=>{
              const words=[...s.text.matchAll(/\\S+/g)];
              return <span key={i} data-sentence={i} onClick={()=>{stop();store.set({currentSentence:i,page:s.page});}} className={`sentence ${i===current?"current-sentence":""}`}>
                {words.map((w,j)=>{const start=w.index||0;const end=start+w[0].length;return <span key={j} className={i===current&&activeChar>=start&&activeChar<end?"active-word":""}>{w[0]} </span>;})}
              </span>;
            })}</div>:<div className="pdf-paper canvas-paper"><canvas ref={canvasRef} aria-label={`PDF page ${store.page}`} />{!activePage?.text&&<small>Page text unavailable or this page is image-only.</small>}</div>}
            <div className="reader-footer"><span><Clock3 size={14}/> {sentences.length?`${progress}% completed`:"Ready when you are"}</span><span>Tip: press <kbd>Space</kbd> to play or pause</span></div>
          </div>
          <div className="bottom-player"><div className="now-reading"><div className="sound-wave"><i/><i/><i/><i/></div><div><b>{playing?"Now reading":"Ready to read"}</b><span>{currentItem?currentItem.text.slice(0,75)+(currentItem.text.length>75?"…":""):"Select a PDF to begin"}</span></div></div><div className="bottom-controls"><button onClick={()=>step(-1)} disabled={!sentences.length}><SkipBack/></button><button className="bottom-play" onClick={()=>playing?pause():speak(current)} disabled={!sentences.length}>{playing?<Pause fill="currentColor"/>:<Play fill="currentColor"/>}</button><button onClick={()=>step(1)} disabled={!sentences.length}><SkipForward/></button></div><div className="bottom-progress"><span>{progress}%</span><div className="progress"><i style={{width:`${progress}%`}}/></div></div></div>
          {store.summary&&<section className="output-panel"><div className="output-head"><h3><Sparkles/> Summary</h3><span className="source-tag">{store.summary.source} summary</span></div><p>{store.summary.executive}</p><ul>{store.summary.takeaways.map((x,i)=><li key={i}>{x}</li>)}</ul><div className="result-actions"><button onClick={()=>navigator.clipboard.writeText(summaryMarkdown(store.summary!))}><Copy size={14}/> Copy</button><button onClick={()=>downloadText("pdf-summary.md",summaryMarkdown(store.summary!))}><Download size={14}/> Download</button></div></section>}
          {store.qa.length>0&&<section className="output-panel"><div className="output-head"><h3><Brain/> Study questions</h3><span className="source-tag">Offline / AI generated</span></div>{store.qa.map((q,i)=><details className="qa-card" key={i}><summary>{i+1}. {q.question}</summary><p>{q.answer}</p>{q.page&&<small>Source page {q.page}</small>}</details>)}<div className="study-controls"><b>Study mode</b><span>{studyIndex+1} / {store.qa.length}</span><button onClick={()=>{setStudyIndex((studyIndex+store.qa.length-1)%store.qa.length);setReveal(false);}}>Previous</button><button onClick={()=>setReveal(!reveal)}>{reveal?"Hide answer":"Reveal answer"}</button><button onClick={()=>{setStudyIndex((studyIndex+1)%store.qa.length);setReveal(false);}}>Next</button><button onClick={()=>{setStudyIndex(Math.floor(Math.random()*store.qa.length));setReveal(false);}}>Shuffle</button>{reveal&&<p>{store.qa[studyIndex]?.answer}</p>}</div></section>}
        </>}
      </section>
    </div>
    {showHelp&&<div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="help-title"><div className="help-modal"><button className="icon-btn close-modal" onClick={()=>setShowHelp(false)}><X/></button><div className="modal-icon"><HelpCircle/></div><h2 id="help-title">Your reading companion</h2><p>Upload a text-based PDF, then use the sidebar to listen, change voices and speed, create a summary, or generate study questions.</p><ul><li><b>Listen:</b> Play, pause, skip sentences and follow the highlighted sentence.</li><li><b>Reader view:</b> Reliable sentence-level tracking; browser speech word events vary.</li><li><b>Study:</b> Generate summaries and Q&A with AI or local offline fallbacks.</li><li><b>Privacy:</b> The PDF stays in your browser. Only extracted text is sent to the AI route when configured.</li></ul><button className="primary-wide" onClick={()=>setShowHelp(false)}>Got it</button></div></div>}
    <footer className="app-footer">Made for focused reading <span>·</span> Your document remains on your device unless you request AI processing</footer>
  </main>;
}
