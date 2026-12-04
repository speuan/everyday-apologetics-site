import {examples} from './examples.mjs';
const g=id=>document.getElementById(id);
const form=g('tutor-form'), question=g('question'), count=g('count'), code=g('access-code'), mode=g('mode');
const submit=g('submit'), status=g('service'), err=g('error'), result=g('result'), copy=g('copy');
let endpoint=null,lastAnswer='';
function setError(text=''){err.hidden=!text;err.textContent=text;}
function liveUrl(raw) {
  if(!raw)return null;
  const u=new URL(raw,location.href);
  const local=['localhost','127.0.0.1','[::1]'].includes(u.hostname)&&u.origin===location.origin;
  if((u.protocol!=='https:'&&!local)||u.username||u.password||u.search||u.hash)return null;
  if(u.pathname==='/'||!u.pathname)u.pathname='/api/answer';
  return u;
}
try{
  const data=await fetch('./config.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null);
  endpoint=liveUrl(data?.apiBase);
}catch{}
g('connection').hidden=!endpoint;
status.textContent=endpoint?'Live tutor. Your question is sent to the AI provider. Please leave out identifying or sensitive details.':'Demo mode: try an example below. Live replies need the protected API connection.';
submit.textContent=endpoint?'Get a response ↗':'View an example ↗';
function refreshCount(){count.textContent=question.value.length+' / 1500'}
question.addEventListener('input',refreshCount);
function show(x,isDemo) {
  if(typeof x?.answer!=='string')throw Error('The tutor returned an invalid answer.');
  lastAnswer=x.answer;
  g('answer').replaceChildren(...x.answer.split(/\n\s*\n/).map(t=>{let p=document.createElement('p');p.textContent=t;return p}));
  g('badge').textContent=isDemo?'Written example':x.status==='limited'?'Limited coverage':x.status==='supportive'?'A personal response':'Based on the knowledge base';
  const nodes=[];
  for(const source of x.sources??[]){
    let url;try{url=new URL(source.url)}catch{continue}
    if(url.protocol!=='https:')continue;
    const li=document.createElement('li'),a=document.createElement('a');
    a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';a.textContent=source.title;
    li.append(a,source.author?' · '+source.author:'',source.preview?' (public excerpt)':'');nodes.push(li);
  }
  g('source-list').replaceChildren(...nodes);g('sources').hidden=!nodes.length;
  result.hidden=false;copy.textContent='Copy answer';
  result.scrollIntoView({block:'nearest'});
}
document.querySelectorAll('[data-example]').forEach(b=>b.addEventListener('click',()=>{
  const x=examples[b.dataset.example];question.value=x.question;refreshCount();setError();
  if(!endpoint)show(x,true);else question.focus();
}));
form.addEventListener('submit',async e=>{
  e.preventDefault();setError();
  const q=question.value.trim();
  if(!endpoint){
    const x=Object.values(examples).find(v=>v.question===q);
    if(x)show(x,true);
    else setError('Choose one of the example objections above. Live replies are not connected yet.');
    return;
  }
  if(!code.value.trim()){setError('Enter your private tutor access code.');code.focus();return}
  submit.disabled=true; result.setAttribute('aria-busy','true');submit.textContent='Thinking…';
  try{
    const r=await fetch(endpoint,{method:'POST',signal:AbortSignal.timeout(35000),headers:{'Content-Type':'application/json','Authorization':'Bearer '+code.value.trim()},body:JSON.stringify({question:q,mode:mode.value})});
    const data=await r.json();
    if(!r.ok)throw Error(typeof data.error==='string'?data.error:'Unable to get a reply.');
    show(data,false);
  }catch(e){
    setError(e.name==='TimeoutError'?'The reply took too long. Try again.':e.message||'Could not connect to the tutor.');
  }finally{
    submit.disabled=false;result.removeAttribute('aria-busy');submit.textContent='Get a response ↗';
  }
});
copy.addEventListener('click',async ()=>{
  try{await navigator.clipboard.writeText(lastAnswer);copy.textContent='Copied';}
  catch{setError('Copy isn’t available here. You can select the answer and copy it.')}
});
