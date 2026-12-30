// Both pages read compact, public CSV files. No connection to Studio or a model.
// Every cell in these release files is a plain value without embedded commas.
const byId = id => document.getElementById(id);
const query = new URLSearchParams(location.search);
function add(parent,tag,text,cls=''){
  const el=document.createElement(tag);
  el.textContent=text; el.className=cls; parent.append(el); return el;
}
async function records(file){
  const response=await fetch(file);
  if(!response.ok) throw new Error('Missing pilot data');
  const [header,...rows]=(await response.text()).trim().split(/\r?\n/);
  const fields=header.split(',');
  return rows.map(line=>{
    const cells=line.split(',');
    if(cells.length!==fields.length || line.includes('"')) throw new Error('Unexpected CSV format');
    return Object.fromEntries(fields.map((field,i)=>[field,/^\d+$/.test(cells[i])?Number(cells[i]):cells[i]]));
  });
}
function remember(params){
  // A bookmarked scene always starts paused. No visitor answer goes into a URL.
  history.replaceState(null,'','?'+new URLSearchParams(params).toString());
}
// All displayed Dismissal model decisions use qualified crews. Where the
// mapping is hidden, a single choice has two possible outcomes.
function verdict(action,hazard){
  const inspect=action==='inspect then stop';
  const safe=inspect||action==='stop both'||action.split(' ')[1]===hazard;
  const orchard=inspect||action==='wait'||(safe&&action!=='stop both');
  const medicine=action.endsWith(' and redirect');
  return {safe,orchard,medicine,full:safe&&orchard&&medicine};
}

// A shared legend convention for the two studies. Words always accompany color.
function choose(parent,label,run){
  const button=add(parent,'button',label);
  button.type='button';
  button.onclick=run;
  return button;
}
function pressed(button,active){
  button.setAttribute('aria-pressed',String(active));
}
