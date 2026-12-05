import type { QA, Sentence, Summary } from "@/types";

const stop = new Set("the and for that with this from are was were have has had not but you your their they them then than into about would could should there here which when what where who".split(" "));
export function offlineSummary(sentences: Sentence[], length: "Short"|"Medium"|"Detailed" = "Medium"): Summary {
  const all = sentences.map(s=>s.text);
  const freq: Record<string,number> = {};
  all.join(" ").toLowerCase().match(/[a-z][a-z'-]{3,}/g)?.forEach(w=>{ if(!stop.has(w)) freq[w]=(freq[w]||0)+1; });
  const scored = all.map((text,i)=>({text,i,score:(text.toLowerCase().match(/[a-z][a-z'-]{3,}/g)||[]).reduce((a,w)=>a+(freq[w]||0),0)/(text.split(" ").length+2)})).sort((a,b)=>b.score-a.score);
  const count = length==="Short"?3:length==="Detailed"?8:5;
  const chosen = scored.slice(0,count).sort((a,b)=>a.i-b.i).map(x=>x.text);
  const terms = Object.entries(freq).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([term])=>({term,definition:`Frequently occurring term in this document: ${term}.`}));
  return { executive: chosen.slice(0,3).join(" "), takeaways:chosen, terms, source:"Offline" };
}
export function offlineQA(sentences: Sentence[], count: number): QA[] {
  const picks = sentences.filter(s=>s.text.split(" ").length>7).slice(0,count);
  return picks.map((s,i)=> {
    const words=s.text.split(" "); const answer=s.text;
    const key=words.find(w=>w.length>6 && !/^[A-Z]/.test(w)) || words[Math.min(2,words.length-1)];
    return { question:`What does the document explain about “${key.replace(/[.,;:!?]/g,"")}”?`, answer, page:s.page };
  });
}
export function downloadText(name:string, content:string, type="text/markdown") {
  const blob=new Blob([content],{type}); const url=URL.createObjectURL(blob);
  const a=document.createElement("a"); a.href=url; a.download=name; a.click(); URL.revokeObjectURL(url);
}
