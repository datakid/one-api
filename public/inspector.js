function oneApiInspect(){
const previous=document.querySelector('[data-one-api-inspector]')
if(previous)previous.remove()
const TOP=48
const SKIP=/^(none|normal|auto|0px|0s|0ms|revert|initial|inherit|unset|transparent|rgba\(0, 0, 0, 0\))$/
const tidy=value=>{const s=String(value||'').trim();return !s||SKIP.test(s)||s.indexOf('url(')>-1?'':s.replace(/\s+/g,' ').slice(0,150)}
const rgb=value=>{const m=/^rgba?\(([^)]+)\)$/.exec(String(value||'').trim());if(!m)return null;const p=m[1].split(/[,\s/]+/).filter(Boolean).map(Number);if(p.length<3||p.some(n=>!isFinite(n)))return null;return{r:p[0],g:p[1],b:p[2],a:p.length>3?p[3]:1}}
const hex=n=>{const h=v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0');return '#'+h(n.r)+h(n.g)+h(n.b)}
const ink=value=>{const c=rgb(value);if(!c||c.a===0)return '';return hex(c)+(c.a<1?' / '+Math.round(c.a*100)+'%':'')}
const bump=(map,key)=>{if(!key)return;map.set(key,(map.get(key)||0)+1)}
const top=(map,limit)=>{const out=[];for(const [value,count] of map)out.push({value:value,count:count});out.sort((a,b)=>b.count-a.count);return out.slice(0,limit||TOP)}
const backdrop=node=>{let n=node;while(n&&n.nodeType===1){const c=rgb(getComputedStyle(n).backgroundColor);if(c&&c.a>.5)return c;n=n.parentElement}return{r:255,g:255,b:255,a:1}}
const lum=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(c.r)+.7152*f(c.g)+.0722*f(c.b)}
const ratio=(a,b)=>{const x=lum(a),y=lum(b);return Math.round(((Math.max(x,y)+.05)/(Math.min(x,y)+.05))*100)/100}
const grade=r=>r>=7?'AAA':r>=4.5?'AA':r>=3?'AA large':'below AA'

const all=document.body?Array.prototype.slice.call(document.body.getElementsByTagName('*')).filter(el=>!/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|LINK|META|IFRAME|HEAD|TITLE)$/.test(el.tagName)).slice(0,4000):[]
const colors=new Map(),surfaces=new Map(),lines=new Map(),fills=new Map(),family=new Map(),size=new Map(),weight=new Map(),leading=new Map(),tracking=new Map(),padding=new Map(),gaps=new Map(),radius=new Map(),shadow=new Map(),edges=new Map(),motion=new Map(),widths=new Map()
for(const node of all){
const box=node.getBoundingClientRect()
if(!box.width||!box.height)continue
const cs=getComputedStyle(node)
bump(colors,ink(cs.color))
bump(surfaces,ink(cs.backgroundColor))
bump(fills,tidy(cs.backgroundImage))
if(parseFloat(cs.borderTopWidth)>0)bump(lines,ink(cs.borderTopColor))
if(cs.borderTopLeftRadius!=='0px')bump(radius,cs.borderTopLeftRadius)
bump(shadow,tidy(cs.boxShadow))
bump(widths,tidy(cs.maxWidth))
if(cs.borderTopWidth!=='0px')bump(edges,cs.borderTopStyle+' '+cs.borderTopWidth+' '+(ink(cs.borderTopColor)||'currentColor'))
if(cs.transitionDuration&&cs.transitionDuration!=='0s')bump(motion,cs.transitionProperty+' '+cs.transitionDuration+' '+cs.transitionTimingFunction)
for(const side of ['Top','Right','Bottom','Left'])bump(padding,cs['padding'+side]==='0px'?'':cs['padding'+side])
if(/flex|grid/.test(cs.display)){
bump(gaps,cs.rowGap!=='normal'&&cs.rowGap!=='0px'?cs.rowGap:'')
bump(gaps,cs.columnGap!=='normal'&&cs.columnGap!=='0px'&&cs.columnGap!==cs.rowGap?cs.columnGap:'')
}
if(Array.prototype.some.call(node.childNodes,n=>n.nodeType===3&&n.textContent.trim())){
bump(family,cs.fontFamily)
bump(size,cs.fontSize)
bump(weight,cs.fontWeight)
bump(leading,cs.lineHeight)
bump(tracking,cs.letterSpacing!=='normal'?cs.letterSpacing:'')
}
}
const headings=[]
for(const node of document.querySelectorAll('h1,h2,h3,h4')){
if(headings.length>=8)break
if(!node.getBoundingClientRect().width)continue
const cs=getComputedStyle(node)
headings.push({tag:node.tagName.toLowerCase(),size:cs.fontSize,leading:cs.lineHeight,weight:cs.fontWeight,family:cs.fontFamily,color:ink(cs.color),tracking:cs.letterSpacing,sample:node.tagName.toLowerCase()})
}
const buttons=[],buttonKeys=new Set()
for(const node of document.querySelectorAll('button,[role=button],a[class*=btn],a[class*=button]')){
if(buttons.length>=6)break
const cs=getComputedStyle(node)
const key=[cs.backgroundColor,cs.color,cs.borderTopLeftRadius,cs.padding,cs.fontSize,cs.fontWeight,cs.borderTopWidth,cs.boxShadow].join('|')
if(buttonKeys.has(key))continue
buttonKeys.add(key)
buttons.push({sample:node.tagName.toLowerCase(),background:ink(cs.backgroundColor)||undefined,color:ink(cs.color),radius:cs.borderTopLeftRadius,padding:cs.padding,size:cs.fontSize,weight:cs.fontWeight,border:cs.borderTopWidth+' '+cs.borderTopStyle+' '+(ink(cs.borderTopColor)||'none'),shadow:tidy(cs.boxShadow)||undefined})
}
const fields=[],fieldKeys=new Set()
for(const node of document.querySelectorAll('input,textarea,select')){
if(fields.length>=4)break
if(node.type==='hidden')continue
const cs=getComputedStyle(node)
const key=[cs.backgroundColor,cs.borderTopLeftRadius,cs.borderTopWidth,cs.padding,cs.fontSize].join('|')
if(fieldKeys.has(key))continue
fieldKeys.add(key)
fields.push({tag:node.tagName.toLowerCase(),background:ink(cs.backgroundColor)||'transparent',border:cs.borderTopWidth+' '+cs.borderTopStyle+' '+(ink(cs.borderTopColor)||'none'),radius:cs.borderTopLeftRadius,padding:cs.padding,size:cs.fontSize})
}
const links=[],linkKeys=new Set()
for(const node of document.querySelectorAll('a[href]')){
if(links.length>=3)break
const cs=getComputedStyle(node)
const key=[cs.color,cs.textDecorationLine,cs.fontWeight].join('|')
if(linkKeys.has(key))continue
linkKeys.add(key)
links.push({color:ink(cs.color),decoration:cs.textDecorationLine,weight:cs.fontWeight})
}
const structure=[]
for(const node of document.querySelectorAll('header,nav,main,footer,aside,section,article')){
if(structure.length>=16)break
const h=node.querySelector('h1,h2,h3')
const item={landmark:node.tagName.toLowerCase()}
const label=h?h.tagName.toLowerCase():''
if(label)item.heading=label
structure.push(item)
}
const tokens={}
try{
const rootStyle=getComputedStyle(document.documentElement)
for(const prop of rootStyle){
if(prop.slice(0,2)!=='--')continue
if(Object.keys(tokens).length>=100)break
const value=rootStyle.getPropertyValue(prop).trim()
if(value&&value.indexOf('url(')===-1&&value.length<=100)tokens[prop]=value
}
}catch(error){}
const breakpoints=[],modes=new Set()
const collect=media=>{
const found=media.match(/(?:min|max)-(?:width|height)\s*:\s*[\d.]+(?:px|em|rem)/g)||[]
for(const step of found)if(breakpoints.length<28&&breakpoints.indexOf(step)===-1)breakpoints.push(step)
if(/prefers-color-scheme\s*:\s*dark/.test(media))modes.add('dark scheme styles')
if(/prefers-color-scheme\s*:\s*light/.test(media))modes.add('light scheme styles')
if(/prefers-reduced-motion/.test(media))modes.add('reduced motion styles')
if(/prefers-contrast/.test(media))modes.add('contrast preference styles')
if(/\bprint\b/.test(media))modes.add('print styles')
if(/hover\s*:\s*none/.test(media))modes.add('touch-only styles')
}
for(const sheet of document.styleSheets){
let rules
try{rules=sheet.cssRules}catch(error){continue}
if(!rules)continue
const walk=list=>{for(const rule of list){try{if(rule.media&&rule.media.mediaText)collect(rule.media.mediaText);if(rule.cssRules)walk(rule.cssRules)}catch(error){}}}
walk(rules)
}
const fonts=[]
try{for(const face of document.fonts){const label=face.family+' '+face.weight+' '+face.style;if(fonts.indexOf(label)===-1&&fonts.length<12)fonts.push(label)}}catch(error){}
const contrast=[]
const audit=(role,node)=>{
if(!node||contrast.length>=6)return
const cs=getComputedStyle(node),fg=rgb(cs.color),bg=backdrop(node)
if(!fg)return
const r=ratio(fg,bg)
contrast.push({role:role,foreground:ink(cs.color),background:hex(bg),ratio:r,grade:grade(r)})
}
audit('body text',document.body)
audit('h1',document.querySelector('h1'))
audit('h2',document.querySelector('h2'))
audit('button',document.querySelector('button,[role=button]'))
audit('link',document.querySelector('a[href]'))
const bodyStyle=document.body?getComputedStyle(document.body):null
const out={
app:'one-api-inspector',
version:1,
url:location.origin,
title:location.hostname,
captured:new Date().toISOString(),
viewport:{width:innerWidth,height:innerHeight,dpr:Math.round((devicePixelRatio||1)*100)/100},
elements:all.length,
body:bodyStyle?{family:bodyStyle.fontFamily,size:bodyStyle.fontSize,leading:bodyStyle.lineHeight,color:ink(bodyStyle.color),background:ink(bodyStyle.backgroundColor)||'transparent'}:undefined,
tokens:tokens,
palette:{text:top(colors,24),surfaces:top(surfaces,24),borders:top(lines,14),gradients:top(fills,10)},
typography:{families:top(family,8),sizes:top(size,16),weights:top(weight,8),lineHeights:top(leading,12),letterSpacing:top(tracking,8)},
spacing:{padding:top(padding,20),gap:top(gaps,12),contentWidth:top(widths,10)},
shape:{radius:top(radius,14),shadow:top(shadow,10),border:top(edges,10)},
motion:top(motion,8),
headings:headings.length?headings:undefined,
buttons:buttons.length?buttons:undefined,
fields:fields.length?fields:undefined,
links:links.length?links:undefined,
structure:structure.length?structure:undefined,
breakpoints:breakpoints.length?breakpoints:undefined,
modes:modes.size?Array.from(modes):undefined,
fonts:fonts.length?fonts:undefined,
contrast:contrast.length?contrast:undefined
}
let json=JSON.stringify(out,null,1)
if(json.length>260000){
delete out.structure
delete out.motion
json=JSON.stringify(out,null,1)
}
window.__oneApiReport=json
const mk=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node}
const host=document.createElement('div')
host.setAttribute('data-one-api-inspector','')
const root=host.attachShadow({mode:'open'})
const rules=':host{all:initial}.wrap{position:fixed;inset:0;background:rgba(12,26,48,.45);display:flex;align-items:flex-start;justify-content:center;padding:4vh 3vw;overflow:auto;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif;color:#101828}.panel{box-sizing:border-box;width:min(760px,100%);max-height:90vh;display:flex;flex-direction:column;background:#fcfcfa;border:1px solid #c9d3e2;border-radius:4px;box-shadow:0 24px 70px rgba(15,26,51,.3);overflow:hidden}.top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px;border-bottom:1px solid #e7ecf3}.top strong{font-size:16px;letter-spacing:-.01em}.meta{margin:0;padding:12px 20px 0;color:#5c6a80;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}.report{flex:1;min-height:220px;width:100%;box-sizing:border-box;margin:10px 0 0;border:0;border-top:1px solid #e7ecf3;border-bottom:1px solid #e7ecf3;padding:14px 20px;resize:vertical;background:#f4f6fa;color:#1d2939;font:12px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}.bottom{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px 16px}.note{margin-right:auto;color:#5c6a80;font-size:12px}.actions{display:flex;gap:8px;margin-left:auto}.btn{font:inherit;font-size:13px;font-weight:600;color:#2b3a52;background:#fff;border:1px solid #cfd8e6;border-radius:3px;padding:9px 14px;cursor:pointer}.btn.primary{background:#1b45d7;border-color:#1639b8;color:#fff}.btn:hover{border-color:#8fa4c2}'
try{
const sheet=new CSSStyleSheet()
sheet.replaceSync(rules)
root.adoptedStyleSheets=[sheet]
}catch(error){
const style=document.createElement('style')
style.textContent=rules
root.append(style)
}
const wrap=mk('div','wrap')
const panel=mk('section','panel')
const head=mk('header','top')
head.append(mk('strong',null,'One API inspector'))
const shut=mk('button','btn',"Close")
shut.type='button'
head.append(shut)
const meta=mk('p','meta',all.length+' elements measured · '+json.length.toLocaleString()+' characters · nothing uploaded')
const area=mk('textarea','report')
area.readOnly=true
area.spellcheck=false
area.value=json
area.setAttribute('aria-label','One API report JSON')
const foot=mk('footer','bottom')
const note=mk('span','note','Copy or download, then paste it into One API.')
const actions=mk('div','actions')
const copyButton=mk('button','btn primary','Copy report')
copyButton.type='button'
const saveButton=mk('button','btn','Download .json')
saveButton.type='button'
actions.append(copyButton,saveButton)
foot.append(note,actions)
panel.append(head,meta,area,foot)
wrap.append(panel)
root.append(wrap)
const close=()=>{host.remove();document.removeEventListener('keydown',onKey)}
shut.onclick=close
const onKey=event=>{if(event.key==='Escape')close()}
document.addEventListener('keydown',onKey)
copyButton.onclick=()=>{
const done=label=>{copyButton.textContent=label;setTimeout(()=>{copyButton.textContent='Copy report'},1800)}
if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(json).then(()=>done('Copied'),()=>{area.focus();area.select();done('Selected')})}
else{area.focus();area.select();done('Selected')}
}
saveButton.onclick=()=>{
const link=document.createElement('a')
link.href=URL.createObjectURL(new Blob([json],{type:'application/json'}))
link.download='one-api-report.json'
link.click()
setTimeout(()=>URL.revokeObjectURL(link.href),4000)
}
area.onfocus=()=>area.select()
document.documentElement.appendChild(host)
try{console.log('%cOne API report is ready. Copy it from the panel over the page.','font-weight:bold')}catch(error){}
return {elements:all.length,characters:json.length}
}
oneApiInspect();
