/* ===================== graph predicates ===================== */

/* A two-way link is one arrow with one label on the canvas, and two links to the grader. */
function expandEdges(edges){
  var out=[];
  (edges||[]).forEach(function(e){
    out.push({from:e.from,to:e.to,label:e.label||""});
    if(e.both)out.push({from:e.to,to:e.from,label:e.label||""});
  });
  return out;
}
function wrap(gr){
  var blocks=gr.blocks||[],edges=expandEdges(gr.edges);
  var byId={};blocks.forEach(function(b){byId[b.id]=b;});
  function typeOf(id){return byId[id]?byId[id].type:null;}
  function ids(t){return blocks.filter(function(b){return b.type===t;}).map(function(b){return b.id;});}
  var adj={};
  edges.forEach(function(e){
    var from=e.from,to=e.to;
    if(typeOf(from)==="worker"&&(typeOf(to)==="queue"||typeOf(to)==="dlq")){from=e.to;to=e.from;}
    (adj[from]=adj[from]||[]).push(to);
  });
  function reach(startIds,goalSet,blocked){
    var seen={},q=[];
    startIds.forEach(function(s){if(!blocked[s]){seen[s]=1;q.push(s);}});
    while(q.length){
      var n=q.shift();
      if(goalSet[n])return true;
      var outs=adj[n]||[];
      for(var i=0;i<outs.length;i++){
        var m=outs[i];
        if(seen[m]||blocked[m])continue;
        seen[m]=1;q.push(m);
      }
    }
    return false;
  }
  function setOf(t){var s={};ids(t).forEach(function(i){s[i]=1;});return s;}
  return {
    blocks:blocks,edges:edges,
    type:function(id){return typeOf(id);},
    has:function(t){return ids(t).length>0;},
    count:function(t){return ids(t).length;},
    edge:function(a,b,label){
      return edges.some(function(e){
        return typeOf(e.from)===a&&typeOf(e.to)===b&&(label===undefined||e.label===label);});
    },
    edgeCount:function(a,b){
      return edges.filter(function(e){return typeOf(e.from)===a&&typeOf(e.to)===b;}).length;},
    edgeIn:function(a,b,labels){
      return edges.some(function(e){
        return typeOf(e.from)===a&&typeOf(e.to)===b&&labels.indexOf(e.label)>=0;});},
    link:function(a,b,labels){
      return edges.some(function(e){
        var fwd=typeOf(e.from)===a&&typeOf(e.to)===b,
            rev=typeOf(e.from)===b&&typeOf(e.to)===a;
        if(!fwd&&!rev)return false;
        return !labels||labels.indexOf(e.label)>=0;});},
    everyOf:function(t,fn){
      var list=blocks.filter(function(b){return b.type===t;});
      return list.length>0&&list.every(function(b){return fn(b.id);});},
    outTo:function(id,t){
      return edges.some(function(e){return e.from===id&&typeOf(e.to)===t;});},
    anyLink:function(id,t){
      return edges.some(function(e){
        return (e.from===id&&typeOf(e.to)===t)||(e.to===id&&typeOf(e.from)===t);});},
    path:function(a,b){return reach(ids(a),setOf(b),{});},
    onlyVia:function(a,b,via){
      var goals=setOf(b);
      if(!reach(ids(a),goals,{}))return false;
      return !reach(ids(a),goals,setOf(via));},
    orphans:function(){
      var touched={};
      edges.forEach(function(e){touched[e.from]=1;touched[e.to]=1;});
      return blocks.filter(function(b){return !touched[b.id];}).map(function(b){return b.id;});},
    labelled:function(){return edges.filter(function(e){return !!e.label;}).length;}
  };
}

function stageTraps(st){
  var t=(st.traps||[]).slice();
  if(st.allowed)t.unshift({id:"only",hard:true,
    label:"Only the blocks this system needs.",
    test:onlyTypes(st.allowed),
    detail:function(g){
      var set={};st.allowed.forEach(function(x){set[x]=1;});
      var extra=[];
      g.blocks.forEach(function(b){if(!set[b.type]&&extra.indexOf(b.type)<0)extra.push(b.type);});
      if(!extra.length)return "";
      return "You drew "+extra.map(function(t){return TYPES[t].name;}).join(", ")+
        ". Nothing in the scenario asks for "+(extra.length>1?"them":"it")+".";}});
  return t;
}

function scoreAll(st,gr,answers){
  var g=wrap(gr);
  var needs=st.checks.concat(FUNDAMENTALS);
  var rows=needs.map(function(c){
    var pass=false;try{pass=!!c.test(g);}catch(e){}
    var near="";
    if(!pass&&c.near){try{near=c.near(g)||"";}catch(e){}}
    return {id:c.id,label:c.label,why:c.why||"",w:c.w||1,pass:pass,near:near,core:(c.w||1)>=2};
  });
  var traps=stageTraps(st).map(function(c){
    var pass=true;try{pass=!!c.test(g);}catch(e){}
    var detail="";
    if(!pass&&c.detail){try{detail=c.detail(g)||"";}catch(e){}}
    return {id:c.id,label:c.label,pass:pass,hard:!!c.hard,detail:detail};
  });
  var got=0,tot=0;
  rows.forEach(function(r){tot+=r.w;if(r.pass)got+=r.w;});
  var structure=tot?got/tot:0;
  var trapsOk=traps.every(function(t){return t.pass;});
  var coreOk=rows.every(function(r){return !r.core||r.pass;});
  var answered=!!answers&&answers.length===st.review.length&&answers.every(function(a){return a!=null;});
  var right=0;
  if(answers)st.review.forEach(function(q,i){if(answers[i]!=null&&q.options[answers[i]]&&q.options[answers[i]].ok)right++;});
  var judge=st.review.length?right/st.review.length:0;
  var jw=(st.judgeWeight==null?0.28:st.judgeWeight);
  var total=(1-jw)*structure+jw*(answered?judge:0);
  var stars=0;
  if(total>=0.92)stars=3;else if(total>=0.70)stars=2;else if(total>=0.45)stars=1;
  var hardBroken=traps.some(function(t){return t.hard&&!t.pass;});
  if(!trapsOk&&stars>2)stars=2;
  if(hardBroken&&stars>1)stars=1;
  if(!coreOk&&stars>1)stars=1;
  if(!answered&&stars>1)stars=1;
  var diagramOk=coreOk&&!hardBroken&&structure>=0.70;
  return {rows:rows,traps:traps,structure:structure,trapsOk:trapsOk,coreOk:coreOk,judge:judge,right:right,
          answered:answered,total:total,stars:stars,jw:jw,diagramOk:diagramOk};
}

/* ===================== mermaid output ===================== */

var SHAPE={client:["([","])"],cdn:["{{","}}"],lb:["[","]"],service:["[","]"],worker:["[","]"],gateway:["{{","}}"],
  proxy:["{{","}}"],
  cache:["[(",")]"],db:["[(",")]"],replica:["[(",")]"],standby:["[(",")]"],objstore:["[(",")]"],
  index:["[(",")]"],
  queue:["[[","]]"],dlq:["[[","]]"],exchange:["{{","}}"],external:["[","]"],conn:["[","]"]};
/* the canvas silhouette for each Mermaid shape, so a block looks like what it exports as */
var SHAPE_CLASS={"([":"stadium","{{":"hex","[(":"cyl","[[":"sub","[":"rect"};
function shapeOf(type){var sh=SHAPE[type]||["[","]"];return SHAPE_CLASS[sh[0]]||"rect";}
function clean(s){return String(s||"").replace(/[|\[\]{}()"<>]/g," ").replace(/\s+/g," ").trim();}
function toMermaid(gr){
  var out=["flowchart LR"];
  (gr.blocks||[]).forEach(function(b){
    var sh=SHAPE[b.type]||["[","]"];
    out.push("  "+b.id+sh[0]+(clean(b.name)||TYPES[b.type].name)+sh[1]);
  });
  expandEdges(gr.edges).forEach(function(e){
    out.push("  "+e.from+(e.label?" -->|"+clean(e.label)+"| ":" --> ")+e.to);
  });
  return out.join("\n");
}

/* ===================== state ===================== */

var KEY="designcraft.v2";
var state={xp:0,results:{},drafts:{},notes:{},seen:{},deep:{},picks:{},flags:{sized:false}};

function load(seed){
  var data=(seed&&seed.xp!==undefined)?seed:null;
  if(!data){try{data=JSON.parse(localStorage.getItem(KEY));}catch(e){}}
  if(data&&typeof data==="object"){
    state.xp=+data.xp||0;state.results=data.results||{};
    state.drafts=data.drafts||{};state.seen=data.seen||{};state.deep=data.deep||{};
    state.picks=data.picks||{};
    state.flags=data.flags||{sized:false};
    state.notes=data.notes||{};state.flow=data.flow;
  }
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}

function stageResult(id,i){
  var r=state.results[id];
  return (r&&r.stages&&r.stages[i])||null;
}
function stagePassed(id,i){var r=stageResult(id,i);return !!r&&r.stars>=2;}
function chPassed(ch){return ch.stages.every(function(st,i){return stagePassed(ch.id,i);});}
function chIndex(id){var n=-1;CHALLENGES.forEach(function(c,i){if(c.id===id)n=i;});return n;}
function tierOf(c){return c.level||"junior";}
function tier(name){return CHALLENGES.filter(function(c){return tierOf(c)===name;});}
var JUNIOR=tier("junior"), MIDS=tier("mid"), SENIORS=tier("senior");
/* An exercise opens when the one before it in its own track is passed.
   A track opens when the one below it is finished. */
function chOpen(c){
  var list=tier(tierOf(c)),i=list.indexOf(c),t=tierOf(c);
  if(t!=="junior"&&!juniorDone())return false;
  if(t==="senior"&&!midDone())return false;
  return i<=0||chPassed(list[i-1]);
}
function chUnlocked(i){return chOpen(CHALLENGES[i]);}
function prevInTier(c){
  var list=tier(tierOf(c)),i=list.indexOf(c);
  return i>0?list[i-1]:null;
}
function stageUnlocked(ch,i){return i===0||stagePassed(ch.id,i-1);}
function passedStages(){
  var n=0;
  CHALLENGES.forEach(function(c){c.stages.forEach(function(st,i){if(stagePassed(c.id,i))n++;});});
  return n;
}
function totalStages(){var n=0;CHALLENGES.forEach(function(c){n+=c.stages.length;});return n;}
/* anything at all done here before: a submitted stage, earned XP, or a diagram
   left half-drawn. Enough to call the next visit a resumption. */
function started(){
  if(state.xp>0)return true;
  var any=function(o){for(var k in o)if(Object.prototype.hasOwnProperty.call(o,k))return true;return false;};
  return any(state.results||{})||any(state.drafts||{})||any(state.picks||{});
}
function juniorDone(){return tier("junior").every(chPassed);}
function midDone(){var m=tier("mid");return m.length>0&&m.every(chPassed);}
function chStars(ch){
  var n=0;ch.stages.forEach(function(st,i){var r=stageResult(ch.id,i);if(r)n+=r.stars;});
  return n;
}

function levelFor(xp){
  var cur=LEVELS[0],next=null;
  for(var i=0;i<LEVELS.length;i++){if(xp>=LEVELS[i].xp)cur=LEVELS[i];else{next=LEVELS[i];break;}}
  return {cur:cur,next:next};
}
function starHTML(n,of){of=of||3;var s="";for(var i=0;i<of;i++)s+=(i<n?"<b>◆</b>":"◇");return s;}
function starStr(n){var s="";for(var i=0;i<3;i++)s+=(i<n?"◆":"◇");return s;}
function plural(n,w){return n+" "+w+(n===1?"":"s");}
function esc(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function clone(o){return JSON.parse(JSON.stringify(o));}

function renderRank(){
  var L=levelFor(state.xp);
  var span=L.next?(L.next.xp-L.cur.xp):1,into=L.next?(state.xp-L.cur.xp):span;
  var pct=Math.max(0,Math.min(100,Math.round(into/span*100)));
  document.getElementById("rank").innerHTML=
    '<span class="rank-name">'+L.cur.name+'</span><span class="rank-meter"><i style="width:'+pct+'%"></i></span>'+
    '<span class="rank-xp">'+state.xp+(L.next?" / "+L.next.xp:"")+' XP</span>';
}

/* ===================== mermaid render ===================== */

var mermaidReady=false,rid=0;
function cssVar(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim();}
function initMermaid(){
  if(!window.mermaid)return false;
  try{
    window.mermaid.initialize({
      startOnLoad:false,securityLevel:"loose",theme:"base",suppressErrorRendering:true,
      flowchart:{curve:"basis",padding:14,nodeSpacing:34,rankSpacing:46,useMaxWidth:true},
      themeVariables:{background:"transparent",primaryColor:cssVar("--panel-2"),primaryTextColor:cssVar("--ink"),
        primaryBorderColor:cssVar("--blueprint"),secondaryColor:cssVar("--panel"),tertiaryColor:cssVar("--panel"),
        lineColor:cssVar("--ink-faint"),textColor:cssVar("--ink"),nodeBorder:cssVar("--blueprint"),
        clusterBkg:"transparent",clusterBorder:cssVar("--line"),edgeLabelBackground:cssVar("--panel"),
        fontFamily:"'IBM Plex Mono', ui-monospace, monospace",fontSize:"13px"}
    });
    mermaidReady=true;
  }catch(e){mermaidReady=false;}
  return mermaidReady;
}
function draw(code,host){
  if(!host)return;
  if(!mermaidReady&&!initMermaid()){
    if(!host.querySelector("svg"))host.innerHTML='<p class="lbl">Renderer unavailable</p>';
    return;
  }
  window.mermaid.parse(code).then(function(){
    return window.mermaid.render("mmd"+(++rid),code);
  }).then(function(r){
    host.innerHTML=r.svg;host.classList.remove("fade");void host.offsetWidth;host.classList.add("fade");
  }).catch(function(){});
}

/* ===================== views ===================== */

var view=document.getElementById("view");
var HERO_SMALL="flowchart LR\n  U([Client]) --> APP[Service]\n  APP --> DB[(Database)]";
var HERO_BIG="flowchart LR\n  U([Client]) --> CDN{{CDN}}\n  CDN --> LB[Load balancer]\n  LB --> APP[Service x6]\n  APP --> CACHE[(Cache)]\n  APP --> REP[(Read replica)]\n  APP --> Q[[Queue]]\n  Q --> W[Worker]\n  W --> PG[(Database)]\n  PG --> REP";
var heroStage="small";

function viewHome(){
  var done=JUNIOR.filter(chPassed).length;
  var L=levelFor(state.xp);
  view.innerHTML=
  '<div class="wrap">'+
    '<div class="hero">'+
      '<div>'+
        '<span class="eyebrow">System design practice</span>'+
        '<h1 class="hero-h">Agents write the code. Someone still has to <em>design the system</em>.</h1>'+
        '<div class="hero-cta">'+
          '<a class="btn" href="#exercises">'+(started()?"Resume":"Start the Junior track")+'</a>'+
          '<a class="btn ghost" href="#faq">How it works</a>'+
        '</div>'+
        '<div class="facts">'+
          '<div class="fact"><b>'+JUNIOR.length+'</b><span>Junior exercises</span></div>'+
          '<div class="fact"><b>'+totalStages()+'</b><span>Stages</span></div>'+
          '<div class="fact"><b>'+L.cur.name+'</b><span>Your rank</span></div>'+
        '</div>'+
      '</div>'+
      '<div class="card demo">'+
        '<div class="demo-top"><span class="lbl">Same product, different numbers</span>'+
          '<div class="seg" style="margin-left:auto">'+
            '<button type="button" data-stage="small" aria-pressed="'+(heroStage==="small")+'">Stage 1</button>'+
            '<button type="button" data-stage="big" aria-pressed="'+(heroStage==="big")+'">Stage 2</button>'+
          '</div></div>'+
        '<div class="demo-stage" id="heroStage"></div>'+
        '<p class="demo-note" id="heroNote"></p>'+
      '</div>'+
    '</div>'+

    '<section class="band">'+
      '<div class="band-head"><h2>Three tracks</h2><p>What you should be able to do at each one.</p></div>'+
      '<div class="tracks">'+
        levelCard(LEVEL_DEFS[0],true,
          '<div class="track-bar"><i style="width:'+Math.round(done/JUNIOR.length*100)+'%"></i></div>'+
          '<p class="lbl">'+done+' of '+JUNIOR.length+' passed · '+passedStages()+' of '+totalStages()+' stages</p>',
          '<a class="btn sm ghost" href="#exercises" style="align-self:flex-start">Open</a>')+
        levelCard(LEVEL_DEFS[1],juniorDone(),'<p class="lbl">'+MIDS.length+' playable · '+TRACKS[0].items.length+' being written</p>',"")+
        levelCard(LEVEL_DEFS[2],midDone(),'<p class="lbl">'+SENIORS.length+' playable · '+TRACKS[1].items.length+' being written</p>',"")+
      '</div>'+
    '</section>'+
  '</div>';
  Array.prototype.forEach.call(view.querySelectorAll("[data-stage]"),function(b){
    b.addEventListener("click",function(){heroStage=b.getAttribute("data-stage");paintHero();});
  });
  paintHero();
}

function levelCard(l,open,meta,foot){
  return '<div class="track'+(open?"":" locked")+'">'+
    '<div class="track-top"><h3>'+esc(l.name)+'</h3>'+
      '<span class="pill'+(open?" on":"")+'">'+(open?"open":"locked")+'</span></div>'+
    '<p class="lvl-sub">'+esc(l.sub)+'</p>'+
    meta+
    '<p class="tdesc">'+esc(l.short)+'</p>'+
    '<p class="grp" style="margin:4px 0 0">At this level</p>'+
    '<ul class="lvl-has">'+l.has.map(function(h){return "<li>"+esc(h)+"</li>";}).join("")+'</ul>'+
    foot+'</div>';
}

function paintHero(){
  var src=heroStage==="small"?HERO_SMALL:HERO_BIG;
  var note=heroStage==="small"
    ? "<b>Stage 1.</b> Fifty users. Three blocks is the whole system."
    : "<b>Stage 2.</b> Same product, bigger numbers. Each block answers one line in the scenario.";
  var n=document.getElementById("heroNote");
  if(n)n.innerHTML=note;
  draw(src,document.getElementById("heroStage"));
}

function chCard(c,n){
  var open=chOpen(c),passed=chPassed(c),stars=chStars(c);
  var prev=prevInTier(c);
  var pips=c.stages.map(function(st,si){
    var r=stageResult(c.id,si);
    return '<span class="pip'+(r&&r.stars>=2?" on":"")+'" title="'+esc(st.name)+'">'+(si+1)+'</span>';
  }).join("");
  var why=prev?"Locked. Finish \u201C"+prev.title+"\u201D first.":"Locked until the whole Junior track is passed.";
  var inner=
    '<div class="ch-top"><div class="ch-no">'+(n<10?"0":"")+n+'</div>'+
      '<h3>'+esc(c.title)+'</h3>'+
      (passed?'<span class="done-pill">Completed</span>'
             :open?'<span class="stars">'+starHTML(stars,c.stages.length*3)+'</span>'
                  :'<span class="lockmark" aria-hidden="true">\u2715</span>')+'</div>'+
    '<p class="ch-brief">'+esc(open?c.blurb:why)+'</p>'+
    '<div class="ch-meta">'+c.tags.map(function(t){return '<span class="tag">'+esc(t)+'</span>';}).join("")+
      '<span class="pips" style="margin-left:auto">'+pips+'</span></div>';
  return open
    ? '<a class="ch'+(passed?" ch-done":"")+'" href="#'+c.id+'">'+inner+'</a>'
    : '<div class="ch ch-locked">'+inner+'</div>';
}

function soonHTML(t){
  return '<p class="grp">Written next</p>'+
    '<ul class="soon">'+t.items.map(function(i){
      return '<li><b>'+esc(i.t)+'</b><span>'+esc(i.s)+'</span></li>';
    }).join("")+'</ul>';
}

function viewExercises(){
  view.innerHTML=
  '<div class="wrap">'+
    '<section class="band">'+
      '<div class="band-head"><h2>Junior track</h2>'+
        '<p>Three stages each. Two stars on all three opens the next exercise.</p></div>'+
      '<div class="grid">'+JUNIOR.map(function(c,i){return chCard(c,i+1);}).join("")+'</div>'+
    '</section>'+
    '<section class="band">'+
      '<div class="band-head"><h2>Mid track</h2>'+
        '<p>'+esc(TRACKS[0].note)+' Opens when all '+JUNIOR.length+' Junior exercises are passed.</p></div>'+
      (MIDS.length?'<div class="grid">'+MIDS.map(function(c,i){return chCard(c,i+1);}).join("")+'</div>':"")+
      soonHTML(TRACKS[0])+
    '</section>'+
    '<section class="band">'+
      '<div class="band-head"><h2>Senior track</h2>'+
        '<p>'+esc(TRACKS[1].note)+' Opens when the Mid track is passed.</p></div>'+
      (SENIORS.length?'<div class="grid">'+SENIORS.map(function(c,i){return chCard(c,i+1);}).join("")+'</div>':"")+
      soonHTML(TRACKS[1])+
    '</section>'+
  '</div>';
}

function progressTable(name,list){
  return '<p class="grp">'+esc(name)+'</p>'+
  '<table class="ptable"><thead><tr><th>Exercise</th>'+
    list[0].stages.map(function(st,si){return '<th title="'+esc(st.name)+'">S'+(si+1)+'</th>';}).join("")+
    '<th>XP</th></tr></thead><tbody>'+
    list.map(function(c){
      var xp=c.stages.reduce(function(n,st,si){var r=stageResult(c.id,si);return n+(r?r.xp:0);},0);
      var cells=c.stages.map(function(st,si){
        var r=stageResult(c.id,si);
        return '<td>'+(r?'<span class="'+(r.stars>=2?"st-ok":"st-no")+'">'+starStr(r.stars)+'</span>':'<span class="st-none">\u2013</span>')+'</td>';
      }).join("");
      return '<tr'+(chPassed(c)?' class="row-done"':'')+'>'+
        '<td>'+(chOpen(c)?'<a href="#'+c.id+'">'+esc(c.title)+'</a>':esc(c.title)+' <span class="st-none">locked</span>')+'</td>'+
        cells+'<td>'+(xp||'')+'</td></tr>';
    }).join("")+
  '</tbody></table>';
}

function viewProgress(){
  var L=levelFor(state.xp);
  view.innerHTML=
  '<div class="wrap"><section class="band">'+
    '<div class="band-head"><h2>Progress</h2><p>Stored in this browser only.</p></div>'+
    '<div class="facts" style="margin:0 0 20px">'+
      '<div class="fact"><b>'+state.xp+'</b><span>XP</span></div>'+
      '<div class="fact"><b>'+L.cur.name+'</b><span>Rank</span></div>'+
      '<div class="fact"><b>'+JUNIOR.filter(chPassed).length+'/'+JUNIOR.length+'</b><span>Junior done</span></div>'+
      '<div class="fact"><b>'+passedStages()+'/'+totalStages()+'</b><span>Stages</span></div>'+
    '</div>'+
    progressTable("Junior",JUNIOR)+
    (MIDS.length?progressTable("Mid",MIDS):"")+
    (SENIORS.length?progressTable("Senior",SENIORS):"")+
    '<p class="grp">Badges</p><div class="badges">'+
      BADGES.map(function(b){
        var on=false;try{on=!!b.test(state);}catch(e){}
        return '<div class="badge'+(on?"":" off")+'"><span class="badge-mark">'+esc(b.mark)+'</span>'+
          '<span><b>'+esc(b.name)+'</b><small>'+esc(b.desc)+'</small></span></div>';
      }).join("")+'</div>'+
    '<p style="margin-top:22px"><button class="btn ghost sm" type="button" id="reset">Clear progress</button></p>'+
  '</section></div>';
  var rb=document.getElementById("reset");
  if(rb)rb.addEventListener("click",function(){
    if(rb.dataset.sure!=="1"){rb.dataset.sure="1";rb.textContent="Clear everything? Click again";return;}
    state={xp:0,results:{},drafts:{},notes:{},seen:{},flags:{sized:false}};save();renderRank();viewProgress();
  });
}

/* ===================== FAQ ===================== */

var STEPS_BAND=
    '<section class="band" id="how">'+
      '<div class="band-head"><h2>How a stage runs</h2></div>'+
      '<div class="steps">'+
        '<div class="step"><div class="num">00</div><h3>Read first</h3><p>Three things to know and two or three short pages. Ten to fifteen minutes.</p></div>'+
        '<div class="step"><div class="num">01</div><h3>Read the scenario</h3><p>Traffic, ratios, how fresh the data has to be, and a block budget. Start there.</p></div>'+
        '<div class="step"><div class="num">02</div><h3>Draw it</h3><p>Place blocks, link them, name the links. Nothing to type and no syntax to get wrong.</p></div>'+
        '<div class="step"><div class="num">03</div><h3>Answer why</h3><p>The canvas shows what you built. These questions ask why you built it.</p></div>'+
        '<div class="step"><div class="num">04</div><h3>Get the score</h3><p>What passed, what you missed, and one worked answer.</p></div>'+
      '</div>'+
    '</section>';

var FAQ=[
  {q:"What is this?",
   a:"System design practice. Each scenario gives you real traffic numbers, and you build the system out of blocks on a canvas. You are graded on how well the design solves that problem: whether the right parts are there, whether they are wired the right way round, and whether the compromises fit the numbers you were given."},
  {q:"Why does every exercise have three stages?",
   a:"Stage 1 is the small version. Build more than the numbers pay for and you lose marks. Stage 2 keeps the same product and raises the numbers, starting you on your own stage 1 drawing. Stage 3 changes something outside the system: a supplier changes their contract, infrastructure moves, the bill goes up, or the product grows a feature nobody designed for. That is the work most of the time."},
  {q:"How is my design graded?",
   a:"Blocks and links have types, so the grader reads a real graph instead of guessing at names. It checks that the parts the scenario needs are there, that they are wired the right way round, and that the order holds. To test the order it removes a block and sees whether anything still gets through, which is how it knows your cache is in the path and not just sitting on the canvas. Then it asks why you made the calls you made."},
  {q:"What are traps?",
   a:"Checks you pass by not doing something. A queue at ten requests a second, a CDN for files nobody downloads twice. Breaking one caps you at two stars. Building too much is the most expensive junior habit and the hardest to spot in your own work."},
  {q:"Why can I not type Mermaid directly?",
   a:"Typed blocks make the grading exact, and there is no syntax to get wrong. The Mermaid is still generated from your canvas. Open the panel under it to copy it out."},
  {q:"What do the stars mean?",
   a:"Three stars needs 92%: near-perfect structure, no traps broken, and the questions right. Two stars is a pass, and you need two stars on all three stages to open the next exercise. Rows marked REQ are required. Miss one and one star is the ceiling, however good the rest is."},
  {q:"Why is the next exercise locked?",
   a:"Each one assumes the last. Rate limiting is a different lesson once you have seen stateless services, and the queue exercise only lands if you first built the version that calls the provider inline."},
  {q:"Is the reference answer the only right answer?",
   a:"No. Several exercises take more than one answer, and in a couple of them there is a better design than the reference. The grader reads decisions, not layout. Position never counts, a worker can be drawn pulling from its queue or the queue pushing to it, and where the scenario allows two designs both get full marks."},
  {q:"Why can I pick any block in every exercise?",
   a:"So the palette never tells you the answer. Part of the grade is what you left out."},
  {q:"Do I have to do the reading?",
   a:"No, but the exercises assume it. Three things to know, two or three short pages, ten to fifteen minutes. It is the first tab in the stage bar, and there is a Read first button beside the canvas."},
  {q:"Is my progress saved?",
   a:"In this browser, and nowhere else. Clearing site data or opening it somewhere else starts you over."}
];

var LEVEL_DEFS=[
  {name:"Junior",sub:"Fundamentals, applied",
   short:"Build the obvious thing correctly, and know which component a number calls for.",
   text:"You can build the obvious thing correctly and you know what the standard components do. Given numbers, you can choose between them and justify the choice. You are graded on whether the system works, whether the parts are in the right order, and whether you left out what the numbers do not need.",
   has:["You can say what a cache, queue, replica and CDN are each for.",
        "You can read a scenario and find the number that decides the design.",
        "You can build the small version first, and defend leaving things out.",
        "You can say why you chose something, not only what you chose."]},
  {name:"Mid",sub:"One hard constraint at a time",
   short:"Design around a stated constraint, and know what every box costs to run.",
   text:"You can take one difficult requirement and design around it: idempotency, ordering, a freshness guarantee, a hot partition, an availability target. You know what each component costs to run, and you can say what breaks first.",
   has:["You can design for one stated constraint instead of a generic system.",
        "You can say what each box costs to run, not only what it does.",
        "You can name the next bottleneck before it arrives.",
        "You can decide what happens when a dependency fails, and write it down."]},
  {name:"Senior",sub:"Trade-offs with no right answer",
   short:"Pick between defensible answers, and get there from the system you already have.",
   text:"The question has more than one defensible answer, and you are judged on which you pick and how you defend it. You weigh consistency, failure domains, cost, the migration from the system that exists today, and who has to operate the result.",
   has:["You can choose a consistency model and live with what it costs.",
        "You can plan the migration, not only draw the destination.",
        "You can weigh money and operability against latency.",
        "You can explain the trade-off so the next team understands it."]}
];

function viewFaq(){
  view.innerHTML=
  '<div class="wrap">'+
    STEPS_BAND+
    '<section class="band">'+
      '<div class="band-head"><h2>What each level means</h2>'+
        '<p>The tracks follow the usual split: fundamentals first, then case studies. These are what the grading is looking for at each one.</p></div>'+
      '<div class="levels">'+LEVEL_DEFS.map(function(l){
        var open=l.name==="Junior"?true:l.name==="Mid"?juniorDone():midDone();
        return '<div class="lvl'+(open?"":" locked")+'">'+
          '<div class="lvl-top"><h3>'+esc(l.name)+'</h3><span class="pill'+(open?" on":"")+'">'+(open?"open":"locked")+'</span></div>'+
          '<p class="lvl-sub">'+esc(l.sub)+'</p>'+
          '<p class="lvl-text">'+esc(l.text)+'</p>'+
          '<p class="grp">At this level</p>'+
          '<ul class="lvl-has">'+l.has.map(function(h){return "<li>"+esc(h)+"</li>";}).join("")+'</ul></div>';
      }).join("")+'</div>'+
    '</section>'+
    '<section class="band">'+
      '<div class="band-head"><h2>Questions</h2></div>'+
      '<div class="faq">'+FAQ.map(function(f,i){
        return '<details class="fq"'+(i===0?" open":"")+'><summary>'+esc(f.q)+'</summary><p>'+esc(f.a)+'</p></details>';
      }).join("")+'</div>'+
    '</section>'+
    '<section class="band">'+
      '<div class="band-head"><h2>Where this comes from</h2>'+
        '<p>Every exercise links its own reading. These are the sources behind the whole track.</p></div>'+
      '<div class="readlist" style="max-width:78ch">'+SOURCES.map(function(r){
        return '<a class="readitem" href="'+esc(r.href)+'" target="_blank" rel="noopener">'+
          '<span class="srcpill">'+esc(r.src)+'</span><b>'+esc(r.t)+'</b><p>'+esc(r.why)+'</p></a>';
      }).join("")+'</div>'+
    '</section>'+
  '</div>';
}

/* ===================== the exercise screen ===================== */

var BW=124,BH=54,CW=780,CH=452;
var live={ch:null,si:0,st:null,gr:null,sel:null,selEdge:null,hints:0,armed:null,answers:[],seq:0,msg:null};
var lastDelta=0;

function draftKey(){return live.ch.id+":"+live.si;}

function startGraph(ch,i){
  var d=state.drafts[ch.id+":"+i];
  if(d)return clone(d);
  if(i===0)return clone(ch.seed);
  var prev=stageResult(ch.id,i-1);
  if(prev&&prev.graph)return clone(prev.graph);
  return clone(ch.stages[i-1].solution);
}

function stagebarHTML(ch,si){
  return '<div class="stagebar">'+
    '<a class="crumb" href="#exercises">\u2190 Junior track</a>'+
    '<div class="stagetabs">'+
      '<button type="button" class="stab'+(si<0?" on":"")+'" data-stage="-1">'+
        '<span class="stab-n">Prep</span><span class="stab-t">Read first</span></button>'+
      ch.stages.map(function(s2,i){
        var pass=stagePassed(ch.id,i),open=stageUnlocked(ch,i);
        return '<button type="button" class="stab'+(i===si?" on":"")+(open?"":" off")+'" data-stage="'+i+'"'+
          (open?"":' disabled title="Pass stage 1 first"')+'>'+
          '<span class="stab-n">Stage '+(i+1)+'</span><span class="stab-t">'+esc(s2.name)+'</span>'+
          (pass?'<span class="stab-ok">\u2713</span>':"")+'</button>';
      }).join("")+
    '</div>'+
    (chPassed(ch)?'<span class="done-pill">Completed</span>':"")+
  '</div>';
}
function refreshStagebar(){
  if(!live.ch)return;
  var bar=view.querySelector(".stagebar");
  if(!bar)return;
  var tmp=document.createElement("div");
  tmp.innerHTML=stagebarHTML(live.ch,live.si);
  bar.replaceWith(tmp.firstChild);
  bindStagebar(live.ch);
}
function bindStagebar(ch){
  Array.prototype.forEach.call(view.querySelectorAll(".stab"),function(b){
    b.addEventListener("click",function(){
      var i=+b.getAttribute("data-stage");
      if(i<0){viewPrep(ch);window.scrollTo(0,0);return;}
      if(stageUnlocked(ch,i)){viewChallenge(ch,i);window.scrollTo(0,0);}
    });
  });
}

function viewPrep(ch){
  live.ch=null;
  var pr=PREP[ch.id]||{need:[],read:[],tips:[]};
  var go=0;
  for(var i=0;i<ch.stages.length;i++){if(stageUnlocked(ch,i))go=i;}
  view.innerHTML=
  '<div class="wrap">'+
    stagebarHTML(ch,-1)+
    '<section class="band" style="padding-top:0">'+
      '<div class="band-head"><span class="eyebrow">Prep \u00B7 about '+(pr.mins||12)+' minutes</span>'+
        '<h2>'+esc(ch.title)+'</h2>'+
        '<p class="prep-lead">'+esc(ch.blurb)+'</p></div>'+
      '<div class="card pad" style="display:grid;gap:22px">'+
        '<div><p class="grp" style="margin-top:0">Before you start</p>'+
          '<ul class="need">'+(pr.need||[]).map(function(n){return "<li>"+esc(n)+"</li>";}).join("")+'</ul></div>'+
        '<div><p class="grp">Reading</p><div class="readlist">'+
          (pr.read||[]).map(function(r){
            return '<a class="readitem" href="'+esc(r.href)+'" target="_blank" rel="noopener">'+
              '<span class="srcpill">'+esc(r.src)+'</span><b>'+esc(r.t)+'</b>'+
              '<p>'+esc(r.why)+'</p></a>';
          }).join("")+'</div></div>'+
        '<div><p class="grp">Concepts in play</p>'+
          ch.concepts.map(conceptHTML).join("")+'</div>'+

        '<div class="prep-go"><button class="btn" type="button" id="prepGo">'+
          (state.drafts[ch.id+":"+go]||stageResult(ch.id,go)
            ?"Back to stage "+(go+1)
            :"Start stage "+(go+1)+" \u00B7 "+esc(ch.stages[go].name))+'</button>'+
          '</div>'+
      '</div>'+
    '</section>'+
  '</div>';
  bindStagebar(ch);
  document.getElementById("prepGo").addEventListener("click",function(){
    viewChallenge(ch,go);window.scrollTo(0,0);
  });
}

function canvasHTML(){
  return (
        '<div class="card" style="overflow:hidden">'+
          '<div class="studio-top"><span class="lbl">Canvas</span>'+
            '<button class="flowtog" type="button" id="flowTog" aria-pressed="'+(state.flow!==false)+'">Flow</button>'+
            '<span class="lbl" style="margin-left:auto" id="counts"></span></div>'+
          '<div class="palette" id="palette"></div>'+
          '<div class="canvas-scroll"><div class="canvas" id="canvas">'+
            '<svg class="wires" id="wires" viewBox="0 0 '+CW+' '+CH+'" preserveAspectRatio="none" aria-hidden="true">'+
              '<defs><marker id="ah" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">'+
              '<path d="M0 0 L8 4 L0 8 z" fill="var(--ink-faint)"></path></marker>'+
              '<marker id="ahs" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">'+
              '<path d="M0 0 L8 4 L0 8 z" fill="var(--signal)"></path></marker>'+
              '<marker id="ahb" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'+
              '<path d="M0 0 L8 4 L0 8 z" fill="var(--ink-faint)"></path></marker>'+
              '<marker id="ahbs" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">'+
              '<path d="M0 0 L8 4 L0 8 z" fill="var(--signal)"></path></marker></defs>'+
            '</svg>'+
            '<svg class="pkts" id="pkts" viewBox="0 0 '+CW+' '+CH+'" preserveAspectRatio="none" aria-hidden="true"></svg>'+
          '</div></div>'+
          '<div class="status" id="status"></div>'+
          '<details class="src"><summary>Generated Mermaid</summary><pre id="mmd"></pre>'+
            '<div style="padding:0 13px 13px"><button class="btn ghost sm" type="button" id="copyMmd">Copy</button></div></details>'+
        '</div>'
  );
}

function viewChallenge(ch,si){
  if(si<0){viewPrep(ch);return;}
  live.ch=ch;
  live.si=si;
  live.st=ch.stages[si];
  var st=live.st;
  live.gr=startGraph(ch,si);
  histReset();
  live.seq=live.gr.blocks.reduce(function(m,b){var n=+String(b.id).replace(/\D/g,"");return Math.max(m,n||0);},0);
  var prev=stageResult(ch.id,si);
  live.hints=prev?(prev.hints||0):0;
  live.answers=(prev&&prev.answers&&prev.answers.length===st.review.length)
    ? prev.answers.slice() : st.review.map(function(){return null;});
  live.sel=null;live.selEdge=null;live.armed=null;

  var hs=(HINTS[ch.id]||[])[si]||[];

  view.innerHTML=
  '<div class="wrap">'+
    stagebarHTML(ch,si)+
    '<div class="play">'+
      '<div class="brief card pad">'+
        '<p class="lbl">Stage '+(si+1)+' of '+ch.stages.length+' · '+esc(st.name)+'</p>'+
        '<h1>'+esc(ch.title)+'</h1>'+
        (st.scale?'<p class="scale"><span>Designed for</span><b>'+changedNote(ch,si,"scale")+'</b></p>':"")+
        '<p class="goal">'+esc(st.goal)+'</p>'+
        '<p class="scenario">'+esc(st.scenario)+'</p>'+
        numbersHTML(ch,si)+
        '<p class="note"><b>Constraint.</b> '+changedNote(ch,si,"constraint")+'</p>'+
        '<p class="grp">Concepts</p>'+ch.concepts.map(conceptHTML).join("")+
        '<p style="margin:18px 0 0"><button class="btn ghost sm" type="button" id="toPrep">Read first</button></p>'+
        '<p class="grp">What this is graded on · <span id="tally"></span></p><ul class="checks" id="rubric"></ul>'+
        '<p class="grp">Traps</p><ul class="checks" id="traps"></ul>'+
        (hs.length?'<div style="margin-top:14px;border-top:1px solid var(--line-soft);padding-top:12px">'+
          '<div id="hints"></div><button class="btn ghost sm" type="button" id="hintBtn"></button></div>':"")+
      '</div>'+

      '<div class="studio">'+
        canvasHTML()+
        '<div class="card pad notes">'+
          '<div class="notes-top"><span class="lbl">Your notes</span>'+
            '<span class="nhint">Kept in this browser. Nothing here is graded.</span></div>'+
          '<textarea id="notes" spellcheck="false" placeholder="Your working notes."></textarea></div>'+
        '<div class="card pad" id="deep"></div>'+
        '<div class="actions">'+
          '<button class="btn" type="button" id="submit">Submit design</button>'+
          '<button class="btn ghost" type="button" id="resetCode">Start over</button>'+
          '<span class="spacer"></span>'+
          '<span class="lbl">'+st.xp+' XP at three stars</span>'+
        '</div>'+
        '<div id="result"></div>'+
      '</div>'+
    '</div>'+
  '</div>';

  bindStagebar(ch);
  glossify(document.querySelector(".brief"));
  var tp=document.getElementById("toPrep");
  if(tp)tp.addEventListener("click",function(){viewPrep(ch);window.scrollTo(0,0);});

  var pal=document.getElementById("palette");
  pal.innerHTML=TYPE_GROUPS.map(function(g){
    return '<div class="palgrp" role="group" aria-label="'+esc(g.name)+'">'+
      '<span class="palgl">'+esc(g.name)+'</span><div class="palrow">'+
      g.types.map(function(t){
        return '<button class="pal" type="button" data-add="'+t+'" data-fam="'+TYPES[t].fam+'" '+
          'aria-label="Add '+esc(TYPES[t].name)+'. '+esc(TYPES[t].hint)+'">'+
          '<i></i>'+esc(TYPES[t].name)+'</button>';
      }).join("")+'</div></div>';
  }).join("");
  pal.addEventListener("click",function(e){
    var b=e.target.closest("[data-add]");if(!b)return;
    addBlock(b.getAttribute("data-add"));
  });

  var rc=document.getElementById("resetCode");
  rc.addEventListener("click",function(){
    if(rc.dataset.sure!=="1"){rc.dataset.sure="1";rc.textContent="Discard this diagram?";return;}
    rc.dataset.sure="";rc.textContent="Start over";
    delete state.drafts[draftKey()];
    live.gr=startGraph(ch,si);live.sel=null;live.selEdge=null;sync();
  });
  document.getElementById("submit").addEventListener("click",submit);
  var ft=document.getElementById("flowTog");
  ft.title="Show data moving along the links";
  ft.addEventListener("click",function(){
    state.flow=state.flow===false;save();
    ft.setAttribute("aria-pressed",String(state.flow!==false));
    paintCanvas();
  });
  syncSubmit();
  document.getElementById("copyMmd").addEventListener("click",function(){
    var btn=this;
    try{
      navigator.clipboard.writeText(toMermaid(live.gr)).then(function(){
        btn.textContent="Copied";setTimeout(function(){btn.textContent="Copy";},1400);
      },function(){btn.textContent="Select the text instead";});
    }catch(e){btn.textContent="Select the text instead";}
  });
  var hb=document.getElementById("hintBtn");
  if(hb)hb.addEventListener("click",function(){
    if(live.hints>=hs.length)return;
    live.hints++;paintHints();save();
  });
  var nt=document.getElementById("notes");
  nt.value=state.notes[draftKey()]||"";
  var ntTimer=null;
  nt.addEventListener("input",function(){
    clearTimeout(ntTimer);
    ntTimer=setTimeout(function(){
      var v=nt.value;
      if(v)state.notes[draftKey()]=v; else delete state.notes[draftKey()];
      save();
    },400);
  });
  document.getElementById("canvas").addEventListener("pointerdown",function(e){
    if(e.target===this||e.target.tagName==="svg"){live.sel=null;live.selEdge=null;live.armed=null;sync();}
  });
  document.addEventListener("keydown",onKey);

  paintHints();
  paintReview();
  sync();
  if(prev)showResult(scoreAll(st,prev.graph||live.gr,prev.answers||live.answers),0,true);
}

function onKey(e){
  if(!live.ch||!document.getElementById("canvas"))return;
  var ae=document.activeElement;
  if(e.key==="Escape"){live.armed=null;live.sel=null;live.selEdge=null;sync();return;}
  var onBlk=!!(ae&&ae.classList&&ae.classList.contains("blk"));
  var onBoard=onBlk||ae===document.body||(ae&&ae.id==="canvas");
  var onLbl=!!(ae&&ae.closest&&ae.closest(".wire-lbl"));
  var tg=ae&&ae.tagName;
  var typing=tg==="INPUT"||tg==="TEXTAREA"||tg==="SELECT"||!!(ae&&ae.isContentEditable);
  var onEditor=onBoard||onLbl;
  if((e.metaKey||e.ctrlKey)&&!e.altKey){
    var k=(e.key||"").toLowerCase();
    if(k==="z"&&onEditor&&!typing){e.preventDefault();if(e.shiftKey)redoStep();else undoStep();return;}
    if(k==="y"&&onEditor&&!typing){e.preventDefault();redoStep();return;}
    if(k==="c"&&onBlk&&live.sel){e.preventDefault();copyBlock();return;}
    if(k==="v"&&onBoard&&live.clip){e.preventDefault();pasteBlock();return;}
    if(k==="d"&&onBlk&&live.sel){e.preventDefault();copyBlock();pasteBlock();return;}
  }
  if((e.key==="Delete"||e.key==="Backspace")&&onEditor&&!typing){
    e.preventDefault();
    if(live.selEdge!=null&&live.gr.edges[live.selEdge]){
      live.gr.edges.splice(live.selEdge,1);
      live.selEdge=null;live.sel=null;sync();
    }
    else if(live.sel)removeBlock(live.sel);
    return;
  }
  if(!onBlk)return;
  if(/^Arrow/.test(e.key)&&live.sel){
    e.preventDefault();
    var b=live.gr.blocks.filter(function(x){return x.id===live.sel;})[0];if(!b)return;
    var d=e.shiftKey?26:13;
    if(e.key==="ArrowLeft")b.x-=d;
    if(e.key==="ArrowRight")b.x+=d;
    if(e.key==="ArrowUp")b.y-=d;
    if(e.key==="ArrowDown")b.y+=d;
    clampBlock(b);sync();
    var n=document.querySelector('.blk[data-id="'+b.id+'"]');if(n)n.focus();
  }
}
function clampBlock(b){
  b.x=Math.max(4,Math.min(CW-BW-4,Math.round(b.x)));
  b.y=Math.max(4,Math.min(CH-BH-4,Math.round(b.y)));
}
function isMac(){return /Mac|iPhone|iPad/.test((navigator.platform||"")+" "+(navigator.userAgent||""));}
function pasteKey(){return isMac()?"\u2318V":"Ctrl+V";}
function copyBlock(){
  var b=live.gr.blocks.filter(function(x){return x.id===live.sel;})[0];
  if(!b)return;
  live.clip={type:b.type,name:b.name||"",x:b.x,y:b.y};
  live.ok="Copied "+TYPES[b.type].name+(b.name?' "'+b.name+'"':"")+". Paste with "+pasteKey()+".";
  sync();
}
function pasteBlock(){
  var c=live.clip;if(!c)return;
  var x=c.x+18,y=c.y+18,guard=0;
  while(guard++<40&&live.gr.blocks.some(function(b){return Math.abs(b.x-x)<12&&Math.abs(b.y-y)<12;})){x+=18;y+=18;}
  var nb={id:"b"+(++live.seq),type:c.type,x:x,y:y};
  if(c.name)nb.name=c.name;
  clampBlock(nb);
  live.gr.blocks.push(nb);
  live.clip={type:c.type,name:c.name,x:nb.x,y:nb.y};
  live.sel=nb.id;live.selEdge=null;sync();
  var n=document.querySelector('.blk[data-id="'+nb.id+'"]');if(n)n.focus();
}
function addBlock(type){
  var slots=[],cols=[40,225,410,595],rows=[40,150,260,370];
  rows.forEach(function(y){cols.forEach(function(x){slots.push([x,y]);});});
  var spot=slots.filter(function(s){
    return !live.gr.blocks.some(function(b){return Math.abs(b.x-s[0])<BW&&Math.abs(b.y-s[1])<BH;});
  })[0]||[40+((live.gr.blocks.length*23)%500),40+((live.gr.blocks.length*37)%320)];
  var id="b"+(++live.seq);
  live.gr.blocks.push({id:id,type:type,x:spot[0],y:spot[1]});
  live.sel=id;live.selEdge=null;sync();
}
function removeBlock(id){
  live.gr.blocks=live.gr.blocks.filter(function(b){return b.id!==id;});
  live.gr.edges=live.gr.edges.filter(function(e){return e.from!==id&&e.to!==id;});
  live.sel=null;live.armed=null;live.selEdge=null;sync();
}
function connect(from,to){
  if(from===to){
    live.msg="A block cannot link to itself.";
    return;
  }
  live.gr.edges.push({from:from,to:to,label:""});
  live.selEdge=live.gr.edges.length-1;live.sel=null;
}
var CYW=108,CYH=64;
function halfBox(b){
  return shapeOf(b.type)==="cyl"?[CYW/2,CYH/2]:[BW/2,BH/2];
}
var SIDES=["t","r","b","l"];
function sidePt(b,side){
  var hb=halfBox(b),cx=b.x+BW/2,cy=b.y+BH/2;
  if(side==="t")return [cx,cy-hb[1]];
  if(side==="b")return [cx,cy+hb[1]];
  if(side==="l")return [cx-hb[0],cy];
  return [cx+hb[0],cy];
}
function anchorPt(a,b){return anchorTo(a,b.x+BW/2,b.y+BH/2);}
function anchorTo(a,px,py){
  var ax=a.x+BW/2,ay=a.y+BH/2;
  var dx=px-ax,dy=py-ay;
  if(!dx&&!dy)return [ax,ay];
  var hb=halfBox(a);
  var s=Math.min(dx?(hb[0]+4)/Math.abs(dx):1e9, dy?(hb[1]+4)/Math.abs(dy):1e9);
  return [ax+dx*s,ay+dy*s];
}
function clampLbl(v,max){return Math.max(12,Math.min(max-12,v));}
function repoint(i,which,id){
  var ed=live.gr.edges[i];if(!ed||!id)return;
  var from=which==="from"?id:ed.from,to=which==="to"?id:ed.to;
  if(from===to){live.msg="A block cannot link to itself.";return;}
  if(ed.both&&live.gr.edges.some(function(o,n){
    return n!==i&&((o.from===from&&o.to===to)||(o.from===to&&o.to===from));
  })){live.msg="A two-way link has to be the only arrow between those two blocks.";return;}
  ed.from=from;ed.to=to;
}
/* every arrow joining the same two blocks, in either direction, in drawing order */
function sibIndex(e){
  var grp=[],me=-1;
  live.gr.edges.forEach(function(o,n){
    if((o.from===e.from&&o.to===e.to)||(o.from===e.to&&o.to===e.from)){
      if(o===e)me=grp.length;
      grp.push(n);
    }
  });
  return [me<0?0:me,grp.length||1];
}
function edgeGeom(e){
  var byId={};live.gr.blocks.forEach(function(b){byId[b.id]=b;});
  var a=byId[e.from],b=byId[e.to];
  if(!a||!b)return null;
  var si=sibIndex(e),bow=(si[0]-(si[1]-1)/2)*26;
  var rev=!e.both&&live.gr.edges.some(function(o){return o.from===e.to&&o.to===e.from;});
  /* a bend the player dragged: the arrow is routed through this point */
  var bend=(e.bx!=null&&e.by!=null)?[e.bx,e.by]:null;
  var p1,p2,d,midx,midy,ox,oy;
  if(e.rt==="elbow"){
    var ac=[a.x+BW/2,a.y+BH/2],bc=[b.x+BW/2,b.y+BH/2];
    var dx=bc[0]-ac[0],dy=bc[1]-ac[1];
    if(Math.abs(dx)>=Math.abs(dy)){
      p1=sidePt(a,dx>0?"r":"l");p2=sidePt(b,dx>0?"l":"r");
      var gx=bend?bend[0]:(p1[0]+p2[0])/2+bow;
      d="M"+p1[0]+","+p1[1]+" L"+gx+","+p1[1]+" L"+gx+","+p2[1]+" L"+p2[0]+","+p2[1];
      midx=gx;midy=(p1[1]+p2[1])/2;ox=1;oy=0;
    }else{
      p1=sidePt(a,dy>0?"b":"t");p2=sidePt(b,dy>0?"t":"b");
      var gy=bend?bend[1]:(p1[1]+p2[1])/2+bow;
      d="M"+p1[0]+","+p1[1]+" L"+p1[0]+","+gy+" L"+p2[0]+","+gy+" L"+p2[0]+","+p2[1];
      midx=(p1[0]+p2[0])/2;midy=gy;ox=0;oy=-1;
    }
  }else if(bend){
    /* the curve passes through the point that was dragged */
    p1=anchorTo(a,bend[0],bend[1]);p2=anchorTo(b,bend[0],bend[1]);
    var kx=2*bend[0]-(p1[0]+p2[0])/2,ky=2*bend[1]-(p1[1]+p2[1])/2;
    d="M"+p1[0]+","+p1[1]+" Q"+kx+","+ky+" "+p2[0]+","+p2[1];
    midx=bend[0];midy=bend[1];
    var vx=p2[0]-p1[0],vy=p2[1]-p1[1],vl=Math.sqrt(vx*vx+vy*vy)||1;
    ox=vy/vl;oy=-vx/vl;
  }else{
    p1=anchorPt(a,b);p2=anchorPt(b,a);
    var ux=p2[0]-p1[0],uy=p2[1]-p1[1],ul=Math.sqrt(ux*ux+uy*uy)||1;
    var nx=uy/ul,ny=-ux/ul;                     /* one side of the line */
    var cx=(p1[0]+p2[0])/2+nx*bow*2,cy=(p1[1]+p2[1])/2+ny*bow*2;
    d="M"+p1[0]+","+p1[1]+" Q"+cx+","+cy+" "+p2[0]+","+p2[1];
    midx=(p1[0]+2*cx+p2[0])/4;midy=(p1[1]+2*cy+p2[1])/4;
    ox=nx;oy=ny;
  }
  /* the label sits beside the line, not on it, so the arrow and its packet stay clear */
  var dflt=bow>=0?14:-14;
  var off=(e.no==null?dflt:e.no);
  return {d:d, mx:midx, my:midy, ox:ox, oy:oy, off:off,
          lx:clampLbl(midx+ox*off,CW), ly:clampLbl(midy+oy*off,CH),
          a:a, b:b, rev:rev, both:!!e.both, elbow:e.rt==="elbow", bent:!!bend, p1:p1, p2:p2};
}

/* Labels where the answer comes straight back, so the link carries data both ways. */
var ROUND_TRIP=["","reads","polls","sends"];
function hyp(G){var dx=G.p2[0]-G.p1[0],dy=G.p2[1]-G.p1[1];return Math.sqrt(dx*dx+dy*dy);}
function flowOn(){
  if(state.flow===false)return false;
  try{if(window.matchMedia("(prefers-reduced-motion: reduce)").matches)return false;}catch(e){}
  return true;
}
function packet(pathId,dur,back,delay){
  var NS="http://www.w3.org/2000/svg";
  var g=document.createElementNS(NS,"g");
  var halo=document.createElementNS(NS,"circle");
  halo.setAttribute("r",back?"4.2":"5");
  halo.setAttribute("class","pkt halo");
  var c=document.createElementNS(NS,"circle");
  c.setAttribute("r",back?"2.4":"3.1");
  c.setAttribute("class","pkt"+(back?" back":""));
  g.appendChild(halo);g.appendChild(c);
  var m=document.createElementNS(NS,"animateMotion");
  m.setAttribute("dur",dur);
  m.setAttribute("repeatCount","indefinite");
  m.setAttribute("begin",(delay||0).toFixed(2)+"s");
  m.setAttribute("calcMode","linear");
  if(back){m.setAttribute("keyPoints","1;0");m.setAttribute("keyTimes","0;1");}
  var mp=document.createElementNS(NS,"mpath");
  mp.setAttribute("href","#"+pathId);
  mp.setAttributeNS("http://www.w3.org/1999/xlink","xlink:href","#"+pathId);
  m.appendChild(mp);
  g.appendChild(m);
  return g;
}

var histU=[],histR=[],histLast=null;
function histReset(){histU=[];histR=[];histLast=JSON.stringify(live.gr);}
/* sync() runs after every change, so the value it finds here is the one before it */
function histTrack(){
  var now=JSON.stringify(live.gr);
  if(now===histLast)return;
  if(histLast!=null){histU.push(histLast);if(histU.length>60)histU.shift();histR=[];}
  histLast=now;
}
function histStep(from,to,word){
  if(!from.length){live.msg="Nothing to "+word+".";sync();return;}
  var next=from.pop();
  to.push(JSON.stringify(live.gr));
  live.gr=JSON.parse(next);
  histLast=next;
  live.sel=null;live.selEdge=null;live.armed=null;
  live.ok=word==="undo"?"Undone.":"Redone.";
  sync();
}
function undoStep(){histStep(histU,histR,"undo");}
function redoStep(){histStep(histR,histU,"redo");}
function sync(){
  if(!live.ch)return;
  histTrack();
  state.drafts[draftKey()]=clone(live.gr);save();
  paintCanvas();
  paintRubric();
  syncSubmit();
  document.getElementById("counts").textContent=
    plural(live.gr.blocks.length,"block")+" \u00B7 "+plural(live.gr.edges.length,"link");
  document.getElementById("mmd").textContent=toMermaid(live.gr);
  var st=document.getElementById("status");
  if(live.ok){
    st.className="status ok";
    st.innerHTML='<span class="sdot"></span><span>'+esc(live.ok)+'</span>';
    live.ok=null;
    return;
  }
  if(live.msg){
    st.className="status bad";
    st.innerHTML='<span class="sdot"></span><span>'+esc(live.msg)+'</span>';
    live.msg=null;
    return;
  }
  if(live.armed){
    var an=live.gr.blocks.filter(function(b){return b.id===live.armed;})[0];
    st.className="status arm";
    st.innerHTML='<span class="sdot"></span><span>Linking from '+esc(TYPES[an.type].name)+
      '. Click the block it points to, or press Enter on it. Esc cancels.</span>';
  }else if(!live.gr.blocks.length){
    st.className="status";
    st.innerHTML='<span class="sdot"></span><span>Add a block from the palette to start.</span>';
  }else if(!live.gr.edges.length){
    st.className="status";
    st.innerHTML='<span class="sdot"></span><span>Drag a dot on the edge of one block onto another block to link them.</span>';
  }else{
    st.className="status ok";
    st.innerHTML='<span class="sdot"></span><span>'+plural(live.gr.edges.length,"link")+
      ' drawn \u00B7 drag an arrow to move its route</span>';
  }
}

function syncSubmit(){
  var b=document.getElementById("submit");
  if(!b)return;
  var ok=live.gr.edges.length>0;
  b.disabled=!ok;
  b.title=ok?"":"Link at least two blocks first";
}
/* label a link in place: double-click the pill and type */
function labelInline(i){
  var ed=live.gr.edges[i];if(!ed)return;
  var pill=document.querySelector('.canvas .wire-lbl[data-edge="'+i+'"]');
  if(!pill||pill.querySelector(".wedit"))return;
  var lab=pill.querySelector(".wlab");if(!lab)return;
  var cur=ed.label||"";
  var dl=document.getElementById("linklabels");
  if(!dl){
    dl=document.createElement("datalist");dl.id="linklabels";
    dl.innerHTML=LINK_LABELS.filter(function(l){return !!l;})
      .map(function(l){return '<option value="'+esc(l)+'"></option>';}).join("");
    document.body.appendChild(dl);
  }
  /* type anything; the arrow beside it opens the words the exercises use */
  var wrap=document.createElement("span");
  wrap.className="wbox";
  var inp=document.createElement("input");
  inp.type="text";inp.className="wedit";inp.maxLength=24;
  inp.value=cur;
  inp.placeholder="what travels here";
  inp.setAttribute("list","linklabels");
  inp.setAttribute("aria-label","What travels along this link");
  var more=document.createElement("button");
  more.type="button";more.className="wmore";more.textContent="\u25be";
  more.title="Pick from the usual words";
  more.setAttribute("aria-label","Pick from the usual link labels");
  var menu=document.createElement("div");
  menu.className="wmenu";menu.hidden=true;
  menu.innerHTML=LINK_LABELS.map(function(l){
    return '<button type="button" data-l="'+esc(l)+'">'+esc(l||"no label")+'</button>';
  }).join("");
  wrap.appendChild(inp);wrap.appendChild(more);wrap.appendChild(menu);
  pill.classList.add("editing");
  lab.parentNode.replaceChild(wrap,lab);
  inp.focus();inp.select();
  var done=false;
  function close(save){
    if(done)return;done=true;
    if(save)ed.label=String(inp.value||"").trim();
    live.selEdge=i;live.sel=null;
    sync();
  }
  wrap.addEventListener("pointerdown",function(ev){ev.stopPropagation();});
  wrap.addEventListener("click",function(ev){ev.stopPropagation();});
  wrap.addEventListener("dblclick",function(ev){ev.stopPropagation();});
  more.addEventListener("mousedown",function(ev){ev.preventDefault();});
  more.addEventListener("click",function(){menu.hidden=!menu.hidden;inp.focus();});
  menu.addEventListener("mousedown",function(ev){ev.preventDefault();});
  menu.addEventListener("click",function(ev){
    var b=ev.target.closest("[data-l]");if(!b)return;
    inp.value=b.getAttribute("data-l");
    close(true);
  });
  inp.addEventListener("keydown",function(ev){
    ev.stopPropagation();
    if(ev.key==="Enter"){ev.preventDefault();close(true);}
    else if(ev.key==="Escape"){ev.preventDefault();close(false);}
  });
  inp.addEventListener("blur",function(){
    setTimeout(function(){if(!menu.hidden&&document.activeElement!==inp)return;close(true);},120);
  });
}

/* name a block in place: double-click swaps the name line for an input */
function nameInline(id){
  var b=(typeof id==="object")?id:null;
  if(!b)live.gr.blocks.forEach(function(x){if(x.id===id)b=x;});
  if(!b)return;
  var el=document.querySelector('.blk[data-id="'+b.id+'"]');if(!el)return;
  if(el.querySelector(".bedit"))return;
  var slot=el.querySelector(".bn");if(!slot)return;
  var inp=document.createElement("input");
  inp.type="text";inp.className="bedit";inp.maxLength=28;
  inp.value=b.name||"";
  inp.placeholder="name it";
  inp.setAttribute("aria-label","Name for this "+TYPES[b.type].name);
  slot.parentNode.replaceChild(inp,slot);
  inp.focus();inp.select();
  var done=false;
  function close(save){
    if(done)return;done=true;
    if(save)b.name=inp.value.trim();
    live.sel=b.id;live.selEdge=null;
    sync();
  }
  inp.addEventListener("pointerdown",function(ev){ev.stopPropagation();});
  inp.addEventListener("click",function(ev){ev.stopPropagation();});
  inp.addEventListener("dblclick",function(ev){ev.stopPropagation();});
  inp.addEventListener("keydown",function(ev){
    ev.stopPropagation();
    if(ev.key==="Enter"){ev.preventDefault();close(true);}
    else if(ev.key==="Escape"){ev.preventDefault();close(false);}
  });
  inp.addEventListener("blur",function(){close(true);});
}
/* the short jargon a junior has not met yet, explained in place */
var GLOSS=[
 {k:"p99",re:/\bp99\b/,tip:"The slowest 1 request in 100. A p99 of 80 ms means 99 of every 100 requests finish faster than 80 ms."},
 {k:"p50",re:/\bp50\b/,tip:"The middle request. Half finish faster than this, half slower."},
 {k:"req/s",re:/\breq\/s\b/,tip:"Requests per second: how many requests arrive each second."},
 {k:"TTL",re:/\bTTL\b/,tip:"Time to live: how long a cached value is kept before it is thrown away and read again."},
 {k:"hit ratio",re:/\bhit ratio\b/i,tip:"Out of every 100 reads, how many the cache answers on its own without touching the database."},
 {k:"429",re:/\b429\b/,num:true,tip:"The HTTP status for too many requests. It tells the caller it is over the limit and should slow down."},
 {k:"Retry-After",re:/\bRetry-After\b/i,tip:"An HTTP header the server sends with a 429, saying how many seconds to wait before trying again."},
 {k:"303",re:/\b303\b/,num:true,tip:"The HTTP status that sends the caller to another URL to fetch instead."},
 {k:"DLQ",re:/\bDLQ\b/,tip:"Dead-letter queue: where a job is parked after it has failed too many times, so a person can look at it."},
 {k:"presigned",re:/\bpresigned\b/i,tip:"A link with permission and an expiry built into it, letting whoever holds it read or write one file in storage directly."},
 {k:"egress",re:/\begress\b/i,tip:"Bytes leaving your provider's network. Most clouds bill you for them."},
 {k:"fan-out",re:/\bfan-out\b/i,tip:"Delivering one message to many recipients."},
 {k:"stateless",re:/\bstateless\b/i,tip:"Any instance can answer any request, because nothing is kept in one process's memory."},
 {k:"sticky sessions",re:/\bsticky sessions\b/i,tip:"The load balancer keeps sending the same user back to the same instance, so that instance's memory still has their session."},
 {k:"backlog",re:/\bbacklog\b/i,tip:"Work piled up in a queue because it is arriving faster than it is being handled."},
 {k:"nines",re:/\bnines\b/i,tip:"Shorthand for uptime. Three nines is 99.9%, about 43 minutes down a month; four nines is about 4 minutes."},
 {k:"idempotent",re:/\bidempotent\b/i,tip:"Doing it twice has the same effect as doing it once."},
 {k:"replication lag",re:/\breplication lag\b/i,tip:"How far behind the primary a replica is, measured in time. Usually milliseconds, sometimes seconds."},
 {k:"INCR",re:/\bINCR\b/,tip:"The Redis command that adds one to a counter in a single step no other client can interrupt."},
 {k:"bytea",re:/\bbytea\b/,tip:"A PostgreSQL column type that stores raw bytes, such as a whole file."}
];
var GL_SKIP={SCRIPT:1,STYLE:1,BUTTON:1,INPUT:1,TEXTAREA:1,SELECT:1,OPTION:1,CODE:1,PRE:1,SVG:1,S:1};
/* annotate the first mention of each term inside one card */
function glossify(root){
  if(!root||!document.createTreeWalker)return;
  if(root.getAttribute&&root.getAttribute("data-glossed"))return;
  if(root.setAttribute)root.setAttribute("data-glossed","1");
  var seen={},nodes=[],n;
  var w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,null);
  while((n=w.nextNode()))nodes.push(n);
  nodes.forEach(function(node){
    if(!node.nodeValue||!node.nodeValue.trim())return;
    var p=node.parentNode,bad=false;
    while(p&&p!==root){
      if(GL_SKIP[p.nodeName]||(p.classList&&(p.classList.contains("gl")||p.classList.contains("blk")||p.classList.contains("is-gone")))){bad=true;break;}
      p=p.parentNode;
    }
    if(bad)return;
    GLOSS.forEach(function(g){
      if(seen[g.k]||!node.nodeValue)return;
      var m=g.re.exec(node.nodeValue);
      if(!m)return;
      var before=node.nodeValue.charAt(m.index-1);
      if(g.num&&(before===","||before==="."||/\d/.test(before)))return;
      seen[g.k]=1;
      var rest=node.splitText(m.index);
      rest.nodeValue=rest.nodeValue.slice(m[0].length);
      var span=document.createElement("span");
      span.className="gl";
      span.appendChild(document.createTextNode(m[0]));
      var b=document.createElement("button");
      b.type="button";b.className="gl-i";b.textContent="i";
      b.setAttribute("data-tip",g.tip);
      b.setAttribute("aria-label",g.k+": "+g.tip);
      span.appendChild(b);
      rest.parentNode.insertBefore(span,rest);
      node=rest;
    });
  });
}
document.addEventListener("click",function(ev){
  var b=ev.target&&ev.target.closest?ev.target.closest(".gl-i"):null;
  Array.prototype.forEach.call(document.querySelectorAll(".gl-i.open"),function(n){
    if(n!==b)n.classList.remove("open");});
  if(b){ev.preventDefault();ev.stopPropagation();b.classList.toggle("open");}
});
/* stages after the first show which numbers moved, and which no longer apply */
function numbersHTML(ch,si){
  var st=ch.stages[si],prev=si>0?ch.stages[si-1]:null;
  var was={},seen={},out=[];
  if(prev)prev.numbers.forEach(function(n){was[n[0]]=n[1];});
  st.numbers.forEach(function(n){
    seen[n[0]]=1;
    var cls="",pre="";
    if(prev){
      if(was[n[0]]===undefined){cls=" is-new";pre='<em class="ntag">new</em>';}
      else if(was[n[0]]!==n[1]){cls=" is-chg";pre='<s>'+esc(was[n[0]])+'</s>';}
    }
    out.push('<li class="'+cls.replace(/^ /,"")+'"><span>'+esc(n[0])+'</span><b>'+pre+esc(n[1])+'</b></li>');
  });
  if(prev)prev.numbers.forEach(function(n){
    if(seen[n[0]])return;
    out.push('<li class="is-gone"><span>'+esc(n[0])+'</span><b><em class="ntag drop">was</em><s>'+
      esc(n[1])+'</s></b></li>');
  });
  return '<ul class="numbers">'+out.join("")+'</ul>';
}
/* the old line, struck through, next to the one that replaced it */
function changedNote(ch,si,key){
  var now=ch.stages[si][key],old=si>0?ch.stages[si-1][key]:null;
  return (old&&old!==now?'<s>'+esc(old)+'</s> ':"")+esc(now);
}
/* a drag ends in a click the browser still sends: ignore just that one */
var lblDragEnd=0;
/* a concept title is the way out to the reading on it */
function conceptHTML(k){
  var head=k.link
    ? '<a class="chead" href="'+esc(k.link.href)+'" target="_blank" rel="noopener" title="'+
      esc(k.link.label)+'">'+esc(k.name)+'<span class="cout" aria-hidden="true">\u2197</span>'+
      '<span class="sr">, opens '+esc(k.link.label)+'</span></a>'
    : '<b>'+esc(k.name)+'</b>';
  return '<div class="concept">'+head+'<p>'+esc(k.text)+'</p></div>';
}
function paintCanvas(){
  var cv=document.getElementById("canvas");if(!cv)return;
  Array.prototype.forEach.call(cv.querySelectorAll(".blk,.wire-lbl,.grip,.canvas-empty"),function(n){n.remove();});
  var svg=document.getElementById("wires");
  Array.prototype.forEach.call(svg.querySelectorAll("path.wire,path.wire-hit,circle.pkt"),function(p){p.remove();});
  var pkl=document.getElementById("pkts");
  if(pkl)pkl.innerHTML="";

  live.gr.edges.forEach(function(e,i){
    var G=edgeGeom(e);if(!G)return;
    var hit=document.createElementNS("http://www.w3.org/2000/svg","path");
    hit.setAttribute("d",G.d);hit.setAttribute("class","wire-hit");
    hit.addEventListener("pointerdown",function(ev){
      if(ev.button)return;
      ev.stopPropagation();
      var r=cv.getBoundingClientRect(),sx=CW/r.width,sy=CH/r.height;
      var x0=ev.clientX,y0=ev.clientY,moved=false;
      try{hit.setPointerCapture(ev.pointerId);}catch(err){}
      function mv(e2){
        var dx=(e2.clientX-x0)*sx,dy=(e2.clientY-y0)*sy;
        if(!moved&&Math.abs(dx)<3&&Math.abs(dy)<3)return;
        if(!moved){moved=true;cv.classList.add("bending");}
        var px=(e2.clientX-r.left)*sx,py=(e2.clientY-r.top)*sy;
        e.bx=Math.max(6,Math.min(CW-6,px));
        e.by=Math.max(6,Math.min(CH-6,py));
        paintWiresOnly();
      }
      function up(){
        hit.removeEventListener("pointermove",mv);
        hit.removeEventListener("pointerup",up);
        cv.classList.remove("bending");
        live.selEdge=i;live.sel=null;sync();
      }
      hit.addEventListener("pointermove",mv);
      hit.addEventListener("pointerup",up);
    });
    svg.appendChild(hit);
    var pa=document.createElementNS("http://www.w3.org/2000/svg","path");
    pa.setAttribute("d",G.d);
    pa.setAttribute("id","w"+i);
    pa.setAttribute("class","wire"+(live.selEdge===i?" sel":""));
    pa.setAttribute("marker-end",live.selEdge===i?"url(#ahs)":"url(#ah)");
    if(e.both)pa.setAttribute("marker-start",live.selEdge===i?"url(#ahbs)":"url(#ahb)");
    svg.appendChild(pa);
    if(flowOn()&&pkl){
      /* the motion path is copied into the overlay, so the dots sit above the labels */
      var guide=document.createElementNS("http://www.w3.org/2000/svg","path");
      guide.setAttribute("d",G.d);
      guide.setAttribute("id","pw"+i);
      guide.setAttribute("fill","none");
      guide.setAttribute("stroke","none");
      pkl.appendChild(guide);
      var secs=1.1+Math.min(1.9,hyp(G)/440),dur=secs.toFixed(2)+"s";
      pkl.appendChild(packet("pw"+i,dur,false,(i%3)*0.35));
      if(e.both||(ROUND_TRIP.indexOf(e.label||"")>=0&&!G.rev))
        pkl.appendChild(packet("pw"+i,dur,true,(i%3)*0.35+secs/2));
    }
    var pill=document.createElement("div");
    pill.className="wire-lbl"+(live.selEdge===i?" sel":"");
    pill.setAttribute("data-edge",String(i));
    pill.style.left=G.lx+"px";pill.style.top=G.ly+"px";
    var an=TYPES[G.a.type].name,bn=TYPES[G.b.type].name;
    var txt=e.label||"";
    var ends=e.both?an+" and "+bn+", both ways":an+" to "+bn;
    var lab=document.createElement("button");
    lab.type="button";lab.className="wlab";
    lab.textContent=txt||"name it";
    lab.setAttribute("aria-label","Link, "+ends+(txt?", labelled "+txt:", unlabelled")+". Double-click to type a label.");
    lab.title=ends+(txt?": "+txt:"")+"\nDouble-click to type a label";
    lab.addEventListener("click",function(ev){
      ev.stopPropagation();
      if(Date.now()-lblDragEnd<300)return;
      if(live.selEdge===i){labelInline(i);return;}
      live.selEdge=i;live.sel=null;sync();});
    lab.addEventListener("dblclick",function(ev){
      ev.stopPropagation();ev.preventDefault();labelInline(i);});
    pill.appendChild(lab);
    var tools=document.createElement("div");
    tools.className="wtools";
    var fb=document.createElement("button");
    fb.type="button";fb.className="wswap";fb.textContent="\u21c4";
    fb.title="Point this arrow the other way";
    fb.setAttribute("aria-label","Reverse the link between "+an+" and "+bn);
    fb.addEventListener("click",function(ev){
      ev.stopPropagation();
      var t=e.from;e.from=e.to;e.to=t;
      if(e.no!=null)e.no=-e.no;
      live.selEdge=i;live.sel=null;sync();});
    tools.appendChild(fb);
    var bb=document.createElement("button");
    bb.type="button";bb.className="wboth"+(e.both?" on":"");
    bb.textContent="\u2194";
    bb.title=e.both?"Make this one way again":"Make this a two-way link";
    bb.setAttribute("aria-pressed",e.both?"true":"false");
    bb.setAttribute("aria-label",(e.both?"Make the link from "+an+" to "+bn+" one way":"Make the link between "+an+" and "+bn+" two way"));
    bb.addEventListener("click",function(ev){
      ev.stopPropagation();
      if(e.both){e.both=false;}
      else{
        var clash=live.gr.edges.some(function(o,n){return n!==i&&o.from===e.to&&o.to===e.from;});
        if(clash){live.msg="There is already an arrow going back the other way. Remove it first.";}
        else{e.both=true;}
      }
      live.selEdge=i;live.sel=null;sync();});
    tools.appendChild(bb);
    var rb=document.createElement("button");
    var benty=(e.bx!=null&&e.by!=null);
    rb.type="button";rb.className="wroute"+(e.rt==="elbow"||benty?" on":"");
    rb.textContent=benty?"\u2500":"\u2310";
    rb.title=benty?"Put this arrow back on its own route"
      :e.rt==="elbow"?"Draw this as a straight line":"Draw this at a right angle";
    rb.setAttribute("aria-pressed",(e.rt==="elbow"||benty)?"true":"false");
    rb.setAttribute("aria-label",benty?"Reset the route of the link between "+an+" and "+bn
      :"Right-angle route for the link between "+an+" and "+bn);
    rb.addEventListener("click",function(ev){
      ev.stopPropagation();
      if(benty){delete e.bx;delete e.by;}
      else if(e.rt==="elbow")delete e.rt;else e.rt="elbow";
      delete e.no;
      live.selEdge=i;live.sel=null;sync();});
    tools.appendChild(rb);
    var xb=document.createElement("button");
    xb.type="button";xb.className="wkill";xb.textContent="\u00d7";
    xb.setAttribute("aria-label","Remove the link between "+an+" and "+bn);
    xb.title="Remove this arrow";
    xb.addEventListener("click",function(ev){
      ev.stopPropagation();
      live.gr.edges.splice(i,1);
      live.selEdge=null;live.sel=null;sync();});
    tools.appendChild(xb);
    pill.appendChild(tools);
    pill.addEventListener("click",function(ev){
      if(ev.detail<2)return;                 /* only the second click of a double */
      if(ev.target.closest(".wbox"))return;  /* inside the editor, let it select a word */
      ev.stopPropagation();ev.preventDefault();
      labelInline(i);
    },true);
    pill.addEventListener("pointerdown",function(ev){
      if(ev.target.closest(".wtools")||ev.target.closest(".wedit"))return;
      var r=cv.getBoundingClientRect(),sx=CW/r.width,sy=CH/r.height;
      var x0=ev.clientX,y0=ev.clientY,off0=G.off,moved=false;
      try{pill.setPointerCapture(ev.pointerId);}catch(err){}
      function mv(e2){
        var dx=(e2.clientX-x0)*sx,dy=(e2.clientY-y0)*sy;
        if(!moved&&Math.abs(dx)<3&&Math.abs(dy)<3)return;
        if(!moved){moved=true;pill.classList.add("dragging");}
        /* only the distance across the arrow counts: the label stays on its own line */
        var d=dx*G.ox+dy*G.oy;
        e.no=Math.max(-72,Math.min(72,off0+d));
        pill.style.left=clampLbl(G.mx+G.ox*e.no,CW)+"px";
        pill.style.top =clampLbl(G.my+G.oy*e.no,CH)+"px";
      }
      function up(){
        pill.removeEventListener("pointermove",mv);
        pill.removeEventListener("pointerup",up);
        pill.classList.remove("dragging");
        if(moved){lblDragEnd=Date.now();live.selEdge=i;live.sel=null;sync();}
      }
      pill.addEventListener("pointermove",mv);
      pill.addEventListener("pointerup",up);
    });
    cv.appendChild(pill);
    (function(){
      var hw=pill.offsetWidth/2+3,hh=pill.offsetHeight/2+3;
      pill.style.left=Math.max(hw,Math.min(CW-hw,G.lx))+"px";
      pill.style.top =Math.max(hh,Math.min(CH-hh,G.ly))+"px";
    })();
    if(live.selEdge===i){
      [["from",G.p1],["to",G.p2]].forEach(function(pair){
        var g=document.createElement("button");
        g.type="button";g.className="grip";
        g.style.left=pair[1][0]+"px";g.style.top=pair[1][1]+"px";
        g.title="Drag onto another block to move this end";
        g.setAttribute("aria-label","Move the "+(pair[0]==="from"?"start":"end")+" of this link to another block");
        g.addEventListener("pointerdown",function(ev){
          ev.preventDefault();ev.stopPropagation();
          var r=cv.getBoundingClientRect(),sx=CW/r.width,sy=CH/r.height;
          var anchor=pair[0]==="from"?G.p2:G.p1;
          var svg2=document.getElementById("wires");
          var rub=document.createElementNS("http://www.w3.org/2000/svg","path");
          rub.setAttribute("class","wire sel");rub.setAttribute("marker-end","url(#ahs)");
          svg2.appendChild(rub);
          cv.classList.add("linking");g.classList.add("dragging");
          var moved=false;
          try{g.setPointerCapture(ev.pointerId);}catch(err){}
          function mv(e2){
            moved=true;
            var x=(e2.clientX-r.left)*sx,y=(e2.clientY-r.top)*sy;
            rub.setAttribute("d","M"+anchor[0]+","+anchor[1]+" L"+x+","+y);
          }
          function up(e2){
            g.removeEventListener("pointermove",mv);g.removeEventListener("pointerup",up);
            cv.classList.remove("linking");g.classList.remove("dragging");rub.remove();
            if(!moved){sync();return;}
            var el2=document.elementFromPoint(e2.clientX,e2.clientY);
            var target=el2&&el2.closest?el2.closest(".blk"):null;
            if(target&&target.getAttribute("data-id"))repoint(i,pair[0],target.getAttribute("data-id"));
            sync();
          }
          g.addEventListener("pointermove",mv);g.addEventListener("pointerup",up);
        });
        cv.appendChild(g);
      });
    }
  });

  live.gr.blocks.forEach(function(b){
    var el=document.createElement("div");
    el.className="blk"+(live.sel===b.id?" sel":"");
    el.setAttribute("data-fam",TYPES[b.type].fam);
    el.setAttribute("data-shape",shapeOf(b.type));
    el.setAttribute("data-id",b.id);
    el.setAttribute("tabindex","0");
    el.setAttribute("role","button");
    el.setAttribute("aria-label",TYPES[b.type].name+(b.name?", named "+b.name:", unnamed")+
      ". Arrow keys move it, Delete removes it, double-click names it.");
    el.title=b.name?b.name+"\nDouble-click to rename":
      "Double-click to name this "+TYPES[b.type].name.toLowerCase();
    el.style.left=b.x+"px";el.style.top=b.y+"px";
    el.innerHTML='<span class="bt">'+esc(TYPES[b.type].name)+'</span>'+
      '<span class="bn'+(b.name?"":" ph")+'">'+esc(b.name||"")+'</span>'+
      '<button class="kill" type="button" aria-label="Remove '+esc(TYPES[b.type].name)+'">×</button>'+
      SIDES.map(function(sd){
        return '<button class="handle'+(live.armed===b.id?" armed":"")+'" type="button" data-side="'+sd+'"'+
          (sd==="r"?'':' tabindex="-1" aria-hidden="true"')+
          ' title="Drag to another block to link them" aria-label="Link from '+esc(TYPES[b.type].name)+'"></button>';
      }).join("");

    el.querySelector(".kill").addEventListener("click",function(ev){ev.stopPropagation();removeBlock(b.id);});
    el.addEventListener("keydown",function(ev){
      if((ev.key==="Enter"||ev.key===" ")&&live.armed&&live.armed!==b.id){
        ev.preventDefault();connect(live.armed,b.id);live.armed=null;sync();}
    });
    el.addEventListener("click",function(ev){
      if(ev.target.closest(".handle")||ev.target.closest(".kill"))return;
      if(live.armed&&live.armed!==b.id){connect(live.armed,b.id);live.armed=null;sync();return;}
      live.sel=b.id;live.selEdge=null;sync();
      var n=document.querySelector('.blk[data-id="'+b.id+'"]');if(n)n.focus();
    });
    el.addEventListener("dblclick",function(ev){
      if(ev.target.closest(".handle")||ev.target.closest(".kill"))return;
      ev.preventDefault();ev.stopPropagation();
      nameInline(b);
    });
    el.addEventListener("pointerdown",function(ev){
      if(ev.target.closest(".handle")||ev.target.closest(".kill"))return;
      if(ev.target.closest(".bedit"))return;
      ev.preventDefault();
      var cv2=document.getElementById("canvas");
      var r=cv2.getBoundingClientRect();
      var sx=CW/r.width, sy=CH/r.height;
      var ox=(ev.clientX-r.left)*sx-b.x, oy=(ev.clientY-r.top)*sy-b.y;
      var moved=false;
      el.classList.add("drag");
      try{el.setPointerCapture(ev.pointerId);}catch(err){}
      function mv(e2){
        moved=true;
        b.x=(e2.clientX-r.left)*sx-ox;b.y=(e2.clientY-r.top)*sy-oy;
        clampBlock(b);
        el.style.left=b.x+"px";el.style.top=b.y+"px";
        paintWiresOnly();
      }
      function up(){
        el.removeEventListener("pointermove",mv);el.removeEventListener("pointerup",up);
        el.classList.remove("drag");
        if(moved){live.sel=b.id;live.selEdge=null;sync();}
      }
      el.addEventListener("pointermove",mv);el.addEventListener("pointerup",up);
    });

    function arm(){
      live.armed=(live.armed===b.id?null:b.id);live.sel=null;sync();
      var n=document.querySelector('.blk[data-id="'+b.id+'"] .handle[data-side="r"]');if(n)n.focus();
    }
    Array.prototype.forEach.call(el.querySelectorAll(".handle"),function(h){
      var side=h.getAttribute("data-side");
      h.addEventListener("click",function(ev){
        if(ev.detail!==0)return;
        ev.preventDefault();ev.stopPropagation();arm();
      });
      h.addEventListener("keydown",function(ev){
        if(ev.key!=="Enter"&&ev.key!==" ")return;
        ev.preventDefault();ev.stopPropagation();arm();
      });
      h.addEventListener("pointerdown",function(ev){
        ev.preventDefault();ev.stopPropagation();
        var cv2=document.getElementById("canvas");
        cv2.classList.add("linking");
        var r=cv2.getBoundingClientRect();
        var sx=CW/r.width,sy=CH/r.height;
        var svg2=document.getElementById("wires");
        var rub=document.createElementNS("http://www.w3.org/2000/svg","path");
        rub.setAttribute("class","wire sel");rub.setAttribute("marker-end","url(#ahs)");
        svg2.appendChild(rub);
        var sp=sidePt(b,side),moved=false;
        try{h.setPointerCapture(ev.pointerId);}catch(err){}
        function mv(e2){
          moved=true;
          var x=(e2.clientX-r.left)*sx,y=(e2.clientY-r.top)*sy;
          rub.setAttribute("d","M"+sp[0]+","+sp[1]+" L"+x+","+y);
        }
        function up(e2){
          h.removeEventListener("pointermove",mv);h.removeEventListener("pointerup",up);
          cv2.classList.remove("linking");rub.remove();
          if(!moved){live.armed=(live.armed===b.id?null:b.id);sync();return;}
          var el2=document.elementFromPoint(e2.clientX,e2.clientY);
          var target=el2&&el2.closest?el2.closest(".blk"):null;
          if(target&&target.getAttribute("data-id")&&target.getAttribute("data-id")!==b.id)
            connect(b.id,target.getAttribute("data-id"));
          live.armed=null;sync();
        }
        h.addEventListener("pointermove",mv);h.addEventListener("pointerup",up);
      });
    });
    cv.appendChild(el);
  });

  if(!live.gr.blocks.length){
    var em=document.createElement("div");
    em.className="canvas-empty";em.textContent="Add a block from the palette above.";
    cv.appendChild(em);
  }
}

function paintWiresOnly(){
  var svg=document.getElementById("wires");if(!svg)return;
  var paths=svg.querySelectorAll("path.wire-hit, path.wire");
  var labels=document.querySelectorAll(".wire-lbl");
  live.gr.edges.forEach(function(e,i){
    var G=edgeGeom(e);if(!G)return;
    if(paths[i*2])paths[i*2].setAttribute("d",G.d);
    if(paths[i*2+1])paths[i*2+1].setAttribute("d",G.d);
    var guide=document.getElementById("pw"+i);
    if(guide)guide.setAttribute("d",G.d);
    if(labels[i]){labels[i].style.left=G.lx+"px";labels[i].style.top=G.ly+"px";}
  });
}

function revealed(){return !!state.seen[live.ch.id+":"+live.si];}
/* The deep dive is the last step: it opens only once a submitted diagram holds up. */
function deepOpen(){
  if(!live.ch)return false;
  if(state.deep[live.ch.id+":"+live.si])return true;
  var r=state.results[live.ch.id],s=r&&r.stages&&r.stages[live.si];
  return !!(s&&s.answers&&s.answers.length&&s.answers.every(function(a){return a!=null;}));
}
function failCount(){
  if(!live.ch)return 0;
  var r=state.results[live.ch.id],s=r&&r.stages&&r.stages[live.si];
  return (s&&s.fails)||0;
}

function paintRubric(){
  var res=scoreAll(live.st,live.gr,null);
  if(!revealed()){
    var reqs=res.rows.filter(function(r){return r.core;}).length;
    document.getElementById("rubric").innerHTML=
      '<li class="hidden-row"><span class="dot">?</span><span>'+
      plural(res.rows.length,"check")+', '+reqs+' of them required. You see them after your first submission.'+
      '</span></li>';
    document.getElementById("traps").innerHTML=
      '<li class="hidden-row"><span class="dot">?</span><span>'+
      plural(res.traps.length,"thing")+' this stage is watching you not to do.</span></li>';
    document.getElementById("tally").textContent="hidden until you submit";
    return;
  }
  document.getElementById("rubric").innerHTML=res.rows.map(function(r){
    return '<li class="'+(r.pass?"met ":"")+(r.core?"core":"")+'"><span class="dot">'+(r.pass?"✓":"")+'</span>'+
      '<span>'+esc(r.label)+(r.near?'<span class="near">'+esc(r.near)+'</span>':"")+'</span></li>';
  }).join("");
  document.getElementById("traps").innerHTML=res.traps.map(function(t){
    return '<li class="avoid '+(t.pass?"met":"broke")+'"><span class="dot">'+(t.pass?"\u2713":"\u00D7")+'</span><span>'+esc(t.label)+(t.detail?'<span class="near">'+esc(t.detail)+'</span>':"")+'</span></li>';
  }).join("");
  document.getElementById("tally").textContent=
    Math.round(res.structure*100)+"% structure"+(res.coreOk?"":" \u00B7 a required row still missing");
  glossify(document.getElementById("rubric"));
  glossify(document.getElementById("traps"));
}

/* Hints are free, and stay shut until a submitted answer has fallen short.
   Try first, then ask. */
function hintsOpen(){
  var r=stageResult(live.ch.id,live.si);
  return !!r&&r.stars<2;
}
function paintHints(){
  var hs=(HINTS[live.ch.id]||[])[live.si]||[];
  var box=document.getElementById("hints"),btn=document.getElementById("hintBtn");
  if(!box||!btn)return;
  box.innerHTML=hs.slice(0,live.hints).map(function(h,i){
    return '<p class="hint"><b>Hint '+(i+1)+'.</b> '+esc(h)+'</p>';}).join("");
  if(!hintsOpen()&&!live.hints){
    btn.textContent="Hints open if a submission misses";
    btn.disabled=true;
    btn.title="Try it first. If the design does not pass, the hints unlock here.";
    return;
  }
  btn.title="";
  if(live.hints>=hs.length||!hintsOpen()){btn.textContent="No hints left";btn.disabled=true;}
  else{btn.textContent=live.hints?"Next hint":"Open a hint";btn.disabled=false;}
}

function submit(){
  if(!live.gr.edges.length){
    document.getElementById("result").innerHTML=
      '<div class="card pad result" style="border-left-color:var(--warn)"><h3>Nothing to grade</h3>'+
      '<p class="note">Link at least two blocks first.</p></div>';
    return;
  }
  var res=scoreAll(live.st,live.gr,deepOpen()?live.answers:null);
  commit(res);
  paintHints();
  showResult(res,lastDelta,false);
  var r=document.getElementById("result");
  if(r&&r.scrollIntoView)r.scrollIntoView({behavior:"smooth",block:"nearest"});
}

function commit(res){
  var ch=live.ch,si=live.si,st=live.st;
  var earned=res.stars>=2?Math.round(st.xp*res.stars/3):0;
  var r=state.results[ch.id]||(state.results[ch.id]={stages:{}});
  if(!r.stages)r.stages={};
  var prev=r.stages[si];
  lastDelta=Math.max(0,earned-(prev?prev.xp:0));
  r.stages[si]={
    fails:(prev&&prev.fails||0)+(res.diagramOk?0:1),
    stars:Math.max(res.stars,prev?prev.stars:0),
    xp:Math.max(earned,prev?prev.xp:0),
    hints:live.hints,
    answers:live.answers.slice(),
    judge:res.answered?res.judge:(prev?prev.judge:0),
    graph:clone(live.gr)
  };
  state.xp+=lastDelta;
  state.seen[ch.id+":"+si]=1;
  if(res.diagramOk)state.deep[ch.id+":"+si]=1;
  if(si===0&&res.trapsOk&&res.stars>=2)state.flags.sized=true;
  save();renderRank();refreshStagebar();paintRubric();
}

function showResult(res,delta,quiet){
  var ch=live.ch,st=live.st,si=live.si;
  var missed=res.rows.filter(function(r){return !r.pass;});
  var broke=res.traps.filter(function(t){return !t.pass;});
  var opening=!res.answered&&res.diagramOk;
  var verdict=opening?"Diagram accepted":
    res.stars===3?"Right-sized":res.stars===2?"Passed, with a gap":
    res.stars===1?(res.coreOk?"Half a system":"A required piece is missing"):"Not a system yet";
  var showRef=res.diagramOk||res.stars>=2||failCount()>=3;
  var nextStage=si+1<ch.stages.length;
  var tl=tier(tierOf(ch)),ti=tl.indexOf(ch);
  var nextCh=ti+1<tl.length?tl[ti+1]:null;
  var unlocked="";
  if(res.stars>=2){
    if(nextStage&&stagePassed(ch.id,si))
      unlocked='<div class="unlock">Stage '+(si+2)+' is open. It starts from the system you just built.'+
        ' <button class="btn sm" type="button" id="goNext">Go to stage '+(si+2)+'</button></div>';
    else if(!nextStage&&chPassed(ch)&&nextCh)
      unlocked='<div class="unlock">Exercise complete. <a class="btn sm" href="#'+nextCh.id+'">Next: '+esc(nextCh.title)+'</a></div>';
    else if(!nextStage&&chPassed(ch)&&!nextCh)
      unlocked=tierOf(ch)==="junior"&&MIDS.length
        ? '<div class="unlock">That is the whole Junior track. <a class="btn sm" href="#'+MIDS[0].id+'">Start Mid: '+esc(MIDS[0].title)+'</a></div>'
        : tierOf(ch)==="mid"&&SENIORS.length
        ? '<div class="unlock">That is the whole Mid track. <a class="btn sm" href="#'+SENIORS[0].id+'">Start Senior: '+esc(SENIORS[0].title)+'</a></div>'
        : '<div class="unlock">That is every exercise written so far. More are on the way.</div>';
  }

  document.getElementById("result").innerHTML=
  '<div class="card pad result'+(res.stars>=2?" pass":"")+'">'+
    '<div class="verdict">'+(opening?"":'<span class="bigstars">'+starHTML(res.stars)+'</span>')+'<h3>'+verdict+'</h3>'+
      (delta>0?'<span class="xp-won">+'+delta+' XP</span>':"")+'</div>'+
    '<div class="bd">'+
      '<div><b>'+Math.round(res.structure*100)+'%</b><span>Structure</span></div>'+
      '<div><b>'+(res.answered?res.right+"/"+st.review.length:"—")+'</b><span>Deep dive \u00B7 '+Math.round(res.jw*100)+'%</span></div>'+
      '<div><b>'+(res.trapsOk?"clean":broke.length+" broken")+'</b><span>Traps</span></div>'+
    '</div>'+
    unlocked+
    (res.answered?"":'<div class="unlock" style="border-color:var(--warn);background:var(--warn-soft)">'+
      (res.diagramOk
        ? '<b>The deep dive is open.</b> It is the last step of this stage. Answer it below and submit again for your grade.'
        : '<b>The deep dive opens once a submitted diagram meets the requirements.</b> Until then one star is the ceiling.')+
      '</div>')+
    (missed.length||broke.length
      ? '<p class="grp">Still missing</p><ul class="checks">'+
        broke.map(function(t){return '<li class="avoid broke"><span class="dot">\u00D7</span><span>'+esc(t.label)+(t.detail?'<span class="near">'+esc(t.detail)+'</span>':"")+'</span></li>';}).join("")+
        missed.map(function(r){return '<li><span class="dot"></span><span>'+esc(r.label)+
          (r.why?'<span class="why">'+esc(r.why)+'</span>':"")+'</span></li>';}).join("")+'</ul>'
      : '<p class="note">Every requirement met and no traps broken.</p>')+
    '<p class="note" style="margin-top:16px">'+esc(st.debrief)+'</p>'+
    (showRef
      ? '<details class="ref"><summary>Reference answer</summary>'+
          '<p class="note">One way to draw it. The grader checks the decisions, not the layout.</p>'+
          '<div class="refstage" id="refstage"></div>'+
          '<button class="btn ghost sm" type="button" id="loadRef" style="margin-top:10px">Load onto the canvas</button>'+
        '</details>'
      : "")+
    (quiet?'<p class="lbl">Your last result. Change the canvas and submit again to beat it.</p>':"")+
  '</div>';

  paintReview();
  var gn=document.getElementById("goNext");
  if(gn)gn.addEventListener("click",function(){viewChallenge(ch,si+1);window.scrollTo(0,0);});
  var det=document.querySelector(".ref");
  if(det)det.addEventListener("toggle",function(){
    if(det.open)draw(toMermaid(st.solution),document.getElementById("refstage"));
  });
  var lr=document.getElementById("loadRef");
  if(lr)lr.addEventListener("click",function(){
    if(lr.dataset.sure!=="1"){lr.dataset.sure="1";lr.textContent="This replaces your diagram. Click again";return;}
    live.gr=clone(st.solution);live.sel=null;live.selEdge=null;sync();
    window.scrollTo({top:0,behavior:"smooth"});
  });
  glossify(document.getElementById("result"));
}

function paintReview(){
  var st=live.st,box=document.getElementById("deep");
  if(!box)return;
  var head='<p class="grp" style="margin-top:0">Deep dive \u00B7 '+
      Math.round((st.judgeWeight||0.28)*100)+'% of the score</p>';
  if(!deepOpen()){
    box.innerHTML=head+
      '<p class="lbl" style="margin:-6px 0 0">Opens once a submitted diagram meets the requirements.</p>';
    return;
  }
  var all=live.answers.every(function(a){return a!=null;});
  var showWhy=revealed()&&all;
  var left=live.answers.filter(function(a){return a==null;}).length;
  box.innerHTML=head+
    '<p class="lbl" style="margin:-6px 0 14px">The last step of this stage. Submit again once these are answered.</p>'+
    st.review.map(function(q,qi){
      return '<div class="q"><h4>'+esc(q.q)+'</h4>'+q.options.map(function(o,oi){
        var chosen=live.answers[qi]===oi;
        var cls="opt";
        if(showWhy){cls+=" locked";if(o.ok)cls+=" right";else if(chosen)cls+=" wrong";}
        return '<label class="'+cls+'"><input type="radio" name="q'+qi+'" value="'+oi+'"'+
          (chosen?" checked":"")+'>'+
          '<span>'+esc(o.t)+((showWhy&&(o.ok||chosen))?'<span class="exp">'+esc(o.why)+'</span>':"")+'</span></label>';
      }).join("")+'</div>';
    }).join("")+
    (all?'':'<p class="lbl">'+left+' unanswered.</p>');

  box.addEventListener("change",function(e){
    if(!e.target.name||!/^q\d+$/.test(e.target.name))return;
    live.answers[+e.target.name.slice(1)]=+e.target.value;
    var r=state.results[live.ch.id];
    if(r&&r.stages&&r.stages[live.si])r.stages[live.si].answers=live.answers.slice();
    save();
    var note=box.querySelector("p.lbl:last-of-type");
    var n=live.answers.filter(function(a){return a==null;}).length;
    if(note&&/unanswered/.test(note.textContent))
      note.textContent=n?n+" unanswered.":"All answered. Submit when the diagram is ready.";
  });
  glossify(box);
}

/* ===================== choices =====================
   Optional sets. No stars, no XP, no unlocks: they sit outside the tracks on purpose. */

function pickById(id){
  for(var i=0;i<PICKS.length;i++)if(PICKS[i].id===id)return PICKS[i];
  return null;
}
function pickAnswers(p){
  var r=state.picks[p.id];
  return (r&&r.answers)||[];
}
function pickRight(p){
  var a=pickAnswers(p),n=0;
  p.questions.forEach(function(q,i){if(a[i]!=null&&q.options[a[i]]&&q.options[a[i]].ok)n++;});
  return n;
}
function pickAnswered(p){
  var a=pickAnswers(p),n=0;
  p.questions.forEach(function(q,i){if(a[i]!=null)n++;});
  return n;
}
function pickCard(p){
  var done=pickAnswered(p),tot=p.questions.length,right=pickRight(p);
  return '<a class="card pad pickcard" href="#choice-'+p.id+'">'+
    '<h3>'+esc(p.title)+'</h3>'+
    '<p>'+esc(p.blurb)+'</p>'+
    '<div class="pickmeta"><span>'+p.mins+' min</span><span>'+tot+' questions</span>'+
      (p.draw?'<span>+ one to draw</span>':'')+
      (pickChecked(p)?'<span class="'+(right===tot?"scored":"")+'">'+right+' / '+tot+' right</span>'
                     :(done?'<span>'+done+' / '+tot+' answered</span>':''))+
    '</div></a>';
}
function viewPicks(){
  view.innerHTML=
  '<div class="wrap"><section class="band">'+
    '<div class="band-head"><h2>Choices</h2>'+
      '<p>Short sets on picking between tools. Nothing here is graded or unlocks anything.</p></div>'+
    '<div class="grid">'+PICKS.map(pickCard).join("")+'</div>'+
  '</section></div>';
}
/* A fixed rotation per question, so the right answer is not always written first.
   The stored value stays the option's own index, so saved answers survive. */
function pickOrder(p,qi){
  var n=p.questions[qi].options.length,shift=(qi+p.id.length)%n,out=[];
  for(var k=0;k<n;k++)out.push((k+shift)%n);
  return out;
}
function pickQuestionHTML(p,qi,reveal){
  var q=p.questions[qi],chosen=pickAnswers(p)[qi];
  return '<div class="q" data-q="'+qi+'"><h4>'+esc(q.q)+'</h4>'+
    pickOrder(p,qi).map(function(oi){
      var o=q.options[oi],cls="opt";
      if(reveal){cls+=" locked";if(o.ok)cls+=" right";else if(chosen===oi)cls+=" wrong";}
      return '<label class="'+cls+'"><input type="radio" name="pq'+qi+'" value="'+oi+'"'+
        (chosen===oi?" checked":"")+(reveal?" disabled":"")+'>'+
        '<span>'+esc(o.t)+((reveal&&(o.ok||chosen===oi))?'<span class="exp">'+esc(o.why)+'</span>':"")+
        '</span></label>';
    }).join("")+'</div>';
}
function pickChecked(p){var r=state.picks[p.id];return !!(r&&r.done);}
function readsHTML(list){
  return '<div class="reads">'+list.map(function(r){
    return '<a class="readitem" href="'+esc(r.href)+'" target="_blank" rel="noopener">'+
      '<span class="srcpill">'+esc(r.src)+'</span><b>'+esc(r.t)+'</b>'+
      '<p>'+esc(r.why)+'</p></a>';
  }).join("")+'</div>';
}
function viewPick(p){
  var tot=p.questions.length,reveal=pickChecked(p);
  view.innerHTML=
  '<div class="wrap">'+
    '<section class="band">'+
      '<p class="lbl"><a href="#choices">← Choices</a></p>'+
      '<div class="band-head"><h2>'+esc(p.title)+'</h2><p>'+esc(p.blurb)+'</p></div>'+
      '<div class="card pad" id="pickbox">'+
        p.questions.map(function(q,qi){return pickQuestionHTML(p,qi,reveal);}).join("")+
      '</div>'+
      '<div class="actions">'+
        (reveal?'':'<button class="btn" type="button" id="pickSubmit">Check answers</button>')+
        '<button class="btn ghost" type="button" id="pickReset">Start over</button>'+
        '<span class="spacer"></span><span class="lbl" id="picktally"></span>'+
      '</div>'+
      (p.draw
        ? '<div class="card pad" style="margin-top:18px"><p class="grp" style="margin-top:0">Draw it</p>'+
          '<p class="note">'+esc(p.draw.goal)+'</p>'+
          '<p style="margin-top:14px"><a class="btn sm" href="#choice-'+p.id+'-draw">Open the canvas</a></p></div>'
        : '')+
      '<div class="card pad" style="margin-top:18px"><p class="grp" style="margin-top:0">Read more</p>'+
        readsHTML(p.read)+'</div>'+
    '</section>'+
  '</div>';
  var box=document.getElementById("pickbox");
  var btn=document.getElementById("pickSubmit");
  function tally(){
    var done=pickAnswered(p);
    document.getElementById("picktally").textContent=
      reveal?pickRight(p)+" of "+tot+" right"
            :(done<tot?(tot-done)+" still to answer":"all answered");
    if(btn)btn.disabled=done<tot;
  }
  tally();
  box.addEventListener("change",function(ev){
    var t=ev.target;
    if(!t.name||!/^pq\d+$/.test(t.name))return;
    var r=state.picks[p.id]||(state.picks[p.id]={answers:[]});
    r.answers[+t.name.slice(2)]=+t.value;
    save();tally();
  });
  if(btn)btn.addEventListener("click",function(){
    var r=state.picks[p.id]||(state.picks[p.id]={answers:[]});
    r.done=true;save();viewPick(p);
    var b=document.getElementById("pickbox");
    if(b&&b.scrollIntoView)b.scrollIntoView({behavior:"smooth",block:"start"});
  });
  document.getElementById("pickReset").addEventListener("click",function(){
    delete state.picks[p.id];save();viewPick(p);window.scrollTo(0,0);
  });
  glossify(box);
}

/* A drawing task on a choices set runs on the same canvas as the exercises,
   with no stars that count and nothing to unlock. */
var pickChCache={};
function pickChallengeOf(p){
  if(pickChCache[p.id])return pickChCache[p.id];
  var d=p.draw;
  pickChCache[p.id]={id:"choice-"+p.id,title:p.title,concepts:[],seed:d.seed,
    stages:[{name:d.name,xp:0,judgeWeight:0,goal:d.goal,scenario:d.scenario,numbers:d.numbers,
      constraint:d.constraint,allowed:d.allowed,checks:d.checks,traps:d.traps||[],
      review:[],solution:d.solution,debrief:d.debrief}]};
  return pickChCache[p.id];
}
function drawFails(p){var r=state.picks[p.id];return (r&&r.drawFails)||0;}
function showDrawResult(p,res){
  var st=live.st;
  var missed=res.rows.filter(function(r){return !r.pass;});
  var broke=res.traps.filter(function(t){return !t.pass;});
  var showRef=res.diagramOk||drawFails(p)>=3;
  document.getElementById("result").innerHTML=
  '<div class="card pad result'+(res.diagramOk?" pass":"")+'">'+
    '<div class="verdict"><h3>'+(res.diagramOk?"That works":"Not there yet")+'</h3></div>'+
    '<div class="bd">'+
      '<div><b>'+Math.round(res.structure*100)+'%</b><span>Structure</span></div>'+
      '<div><b>'+(res.trapsOk?"clean":broke.length+" broken")+'</b><span>Traps</span></div>'+
    '</div>'+
    (missed.length||broke.length
      ? '<p class="grp">Still missing</p><ul class="checks">'+
        broke.map(function(t){return '<li class="avoid broke"><span class="dot">×</span><span>'+esc(t.label)+(t.detail?'<span class="near">'+esc(t.detail)+'</span>':"")+'</span></li>';}).join("")+
        missed.map(function(r){return '<li><span class="dot"></span><span>'+esc(r.label)+
          (r.why?'<span class="why">'+esc(r.why)+'</span>':"")+'</span></li>';}).join("")+'</ul>'
      : '<p class="note">Every requirement met and no traps broken.</p>')+
    '<p class="note" style="margin-top:16px">'+esc(st.debrief)+'</p>'+
    (showRef
      ? '<details class="ref"><summary>Reference answer</summary>'+
          '<p class="note">One way to draw it.</p><div class="refstage" id="refstage"></div></details>'
      : '')+
  '</div>';
  var det=document.querySelector(".ref");
  if(det)det.addEventListener("toggle",function(){
    if(det.open)draw(toMermaid(st.solution),document.getElementById("refstage"));
  });
  glossify(document.getElementById("result"));
}
function submitDraw(p){
  if(!live.gr.edges.length)return;
  var res=scoreAll(live.st,live.gr,[]);
  var r=state.picks[p.id]||(state.picks[p.id]={answers:[]});
  if(!res.diagramOk)r.drawFails=(r.drawFails||0)+1;
  r.drawOk=r.drawOk||res.diagramOk;
  state.seen[live.ch.id+":0"]=1;
  save();
  paintRubric();
  showDrawResult(p,res);
  var el=document.getElementById("result");
  if(el&&el.scrollIntoView)el.scrollIntoView({behavior:"smooth",block:"nearest"});
}
function viewPickDraw(p){
  var ch=pickChallengeOf(p),st=ch.stages[0];
  live.ch=ch;live.si=0;live.st=st;
  live.gr=startGraph(ch,0);
  histReset();
  live.seq=live.gr.blocks.reduce(function(m,b){var n=+String(b.id).replace(/\D/g,"");return Math.max(m,n||0);},0);
  live.hints=0;live.answers=[];
  live.sel=null;live.selEdge=null;live.armed=null;

  view.innerHTML=
  '<div class="wrap"><div class="play">'+
    '<div class="brief card pad">'+
      '<p class="lbl"><a href="#choice-'+p.id+'">← '+esc(p.title)+'</a></p>'+
      '<h1>'+esc(st.name)+'</h1>'+
      '<p class="goal">'+esc(st.goal)+'</p>'+
      '<p class="scenario">'+esc(st.scenario)+'</p>'+
      numbersHTML(ch,0)+
      '<p class="note"><b>Constraint.</b> '+esc(st.constraint)+'</p>'+
      '<p class="grp">What this is graded on · <span id="tally"></span></p><ul class="checks" id="rubric"></ul>'+
      '<p class="grp">Traps</p><ul class="checks" id="traps"></ul>'+
    '</div>'+
    '<div class="studio">'+
      canvasHTML()+
      '<div class="actions">'+
        '<button class="btn" type="button" id="submit">Submit design</button>'+
        '<button class="btn ghost" type="button" id="resetCode">Start over</button>'+
        '<span class="spacer"></span><span class="lbl">Nothing here counts towards a track</span>'+
      '</div>'+
      '<div id="result"></div>'+
    '</div>'+
  '</div></div>';

  glossify(document.querySelector(".brief"));
  var pal=document.getElementById("palette");
  pal.innerHTML=TYPE_GROUPS.map(function(g){
    return '<div class="palgrp" role="group" aria-label="'+esc(g.name)+'">'+
      '<span class="palgl">'+esc(g.name)+'</span><div class="palrow">'+
      g.types.map(function(t){
        return '<button class="pal" type="button" data-add="'+t+'" data-fam="'+TYPES[t].fam+'" '+
          'aria-label="Add '+esc(TYPES[t].name)+'. '+esc(TYPES[t].hint)+'">'+
          '<i></i>'+esc(TYPES[t].name)+'</button>';
      }).join("")+'</div></div>';
  }).join("");
  pal.addEventListener("click",function(ev){
    var b=ev.target.closest("[data-add]");if(!b)return;
    addBlock(b.getAttribute("data-add"));
  });
  var rc=document.getElementById("resetCode");
  rc.addEventListener("click",function(){
    if(rc.dataset.sure!=="1"){rc.dataset.sure="1";rc.textContent="Discard this diagram?";return;}
    rc.dataset.sure="";rc.textContent="Start over";
    delete state.drafts[draftKey()];
    live.gr=startGraph(ch,0);live.sel=null;live.selEdge=null;sync();
  });
  document.getElementById("submit").addEventListener("click",function(){submitDraw(p);});
  var ft=document.getElementById("flowTog");
  ft.title="Show data moving along the links";
  ft.addEventListener("click",function(){
    state.flow=state.flow===false;save();
    ft.setAttribute("aria-pressed",String(state.flow!==false));
    paintCanvas();
  });
  document.getElementById("copyMmd").addEventListener("click",function(){
    var b=this;
    try{
      navigator.clipboard.writeText(toMermaid(live.gr)).then(function(){
        b.textContent="Copied";setTimeout(function(){b.textContent="Copy";},1400);
      },function(){b.textContent="Select the text instead";});
    }catch(err){b.textContent="Select the text instead";}
  });
  document.getElementById("canvas").addEventListener("pointerdown",function(ev){
    if(ev.target===this||ev.target.tagName==="svg"){live.sel=null;live.selEdge=null;live.armed=null;sync();}
  });
  document.addEventListener("keydown",onKey);
  sync();
}

/* ===================== router ===================== */

function route(){
  var h=(location.hash||"#home").replace(/^#/,"");
  var ch=null,idx=-1;
  CHALLENGES.forEach(function(c,i){if(c.id===h){ch=c;idx=i;}});
  Array.prototype.forEach.call(document.querySelectorAll("#nav a"),function(a){
    var on=a.getAttribute("href")==="#"+h||(ch&&a.getAttribute("href")==="#exercises")||
      (h.indexOf("choice")===0&&a.getAttribute("href")==="#choices");
    if(on)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");
  });
  document.removeEventListener("keydown",onKey);
  live.ch=null;
  if(ch&&!chUnlocked(idx)){
    view.innerHTML='<div class="wrap"><section class="band"><div class="card pad">'+
      '<h2>Locked</h2><p class="note">Pass <b>'+esc(CHALLENGES[idx-1].title)+'</b> first. '+
      'Each exercise assumes the one before it.</p>'+
      '<p style="margin-top:14px"><a class="btn sm" href="#'+CHALLENGES[idx-1].id+'">Go there</a></p>'+
      '</div></section></div>';
  }
  else if(ch){
    var si=0;
    for(var i=0;i<ch.stages.length;i++){if(stageUnlocked(ch,i))si=i;}
    var touched=!!state.drafts[ch.id+":0"]||!!stageResult(ch.id,0);
    viewChallenge(ch,touched?si:-1);
  }
  else if(h==="choices")viewPicks();
  else if(/^choice-.+-draw$/.test(h)&&pickById(h.slice(7,-5))&&pickById(h.slice(7,-5)).draw)
    viewPickDraw(pickById(h.slice(7,-5)));
  else if(h.indexOf("choice-")===0&&pickById(h.slice(7)))viewPick(pickById(h.slice(7)));
  else if(h==="exercises")viewExercises();
  else if(h==="progress")viewProgress();
  else if(h==="faq")viewFaq();
  else{
    if(h!=="home"&&h!=="")location.replace("#home");
    viewHome();
  }
  window.scrollTo(0,0);
  renderRank();
}

/* ===================== boot ===================== */

try{
  var savedTheme=localStorage.getItem("designcraft.theme");
  if(savedTheme)document.documentElement.setAttribute("data-theme",savedTheme);
}catch(e){}
function themeIsDark(){
  var cur=document.documentElement.getAttribute("data-theme");
  return cur?cur==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;
}
function paintThemeBtn(){
  var dark=themeIsDark(),b=document.getElementById("theme"),l=document.getElementById("themeLabel");
  if(!b||!l)return;
  l.textContent=dark?"Use light mode":"Use dark mode";
  b.setAttribute("aria-label",l.textContent);
}
paintThemeBtn();
document.getElementById("theme").addEventListener("click",function(){
  var dark=themeIsDark();
  document.documentElement.setAttribute("data-theme",dark?"light":"dark");
  try{localStorage.setItem("designcraft.theme",dark?"light":"dark");}catch(e){}
  paintThemeBtn();
  mermaidReady=false;initMermaid();
  if(document.getElementById("heroStage"))paintHero();
});
try{
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",function(){
    paintThemeBtn();
    mermaidReady=false;initMermaid();
    if(document.getElementById("heroStage"))paintHero();
  });
}catch(e){}

function start(seed){
  load(seed);initMermaid();
  window.addEventListener("hashchange",route);
  route();
}
try{
  if(window.claude&&window.claude.hot&&window.claude.hot.snapshot)
    window.claude.hot.snapshot(function(){return state;});
}catch(e){}
if(window.claude&&window.claude.hot&&window.claude.hot.ready)window.claude.hot.ready(start);
else start((window.claude&&window.claude.hot&&window.claude.hot.data)||{});

})();
</script>
</body>
</html>
