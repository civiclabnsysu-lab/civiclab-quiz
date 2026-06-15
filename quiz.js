/* ============================================================================
   兩岸知識刷題 — 引擎（純前端，無後端）
   功能：客製化（主題/題型/難度/題數皆可複選）→ 隨機抽題 → 五種題型作答
        → 個別錯誤回饋 → 結算與錯題複習 → 錯題本(localStorage，本機保留)
   ============================================================================ */
(function () {
  "use strict";

  var META = window.QUIZ_META || {cats:[],types:[],levels:[]};
  var BANK = window.QUIZ_QUESTIONS || [];
  var app = document.getElementById("q-app");

  // ── 本機儲存（錯題本＋累計統計；不上傳、不記名） ──
  var STORE_KEY = "civiclab_quiz_v1";
  function loadStore(){
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || {}; }
    catch(e){ return {}; }
  }
  function saveStore(s){ try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch(e){} }
  var store = loadStore();
  if(!store.wrong) store.wrong = {};          // { id: true }
  if(!store.stats) store.stats = {ans:0, ok:0};

  // ── 工具 ──
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function shuffle(a){ a=a.slice(); for(var i=a.length-1;i>0;i--){ var j=Math.floor(Math.random()*(i+1)); var t=a[i]; a[i]=a[j]; a[j]=t; } return a; }
  function name(list,k){ for(var i=0;i<list.length;i++) if(list[i].k===k) return list[i].name; return k; }
  function typeName(k){ return name(META.types,k); }
  function catName(k){ return name(META.cats,k); }

  // ── 客製化選擇狀態（預設全選） ──
  var sel = {
    cats:  new Set(META.cats.map(function(c){return c.k;})),
    types: new Set(META.types.map(function(t){return t.k;})),
    levels:new Set(META.levels.map(function(l){return l.k;})),
    count: 10,
    wrongOnly: false
  };

  function matches(q){
    if(sel.wrongOnly && !store.wrong[q.id]) return false;
    return sel.cats.has(q.cat) && sel.types.has(q.type) && sel.levels.has(q.level);
  }
  function avail(){ return BANK.filter(matches).length; }
  function wrongCount(){ return Object.keys(store.wrong).length; }

  // ── 進行中狀態 ──
  var pool=[], idx=0, score=0, roundWrong=[];

  /* ════════════════ 開始畫面 ════════════════ */
  function renderStart(){
    var s = store.stats;
    var rate = s.ans ? Math.round(s.ok/s.ans*100) : 0;
    var wc = wrongCount();

    var h = '<div class="q-card"><div class="q-head">'
      + '<h1>🧭 兩岸知識刷題</h1>'
      + '<p>自己選主題、題型、難度與題數，開始客製化練習！</p>'
      + '</div><div class="q-body">';

    if(s.ans){
      h += '<div class="q-statline" style="text-align:left;margin:0 0 4px">📊 你在這台裝置已累計作答 '+s.ans+' 題，答對率 '+rate+'%</div>';
    }

    // 錯題本
    if(wc){
      h += '<div class="q-lab">錯題本</div><div class="q-chips" id="g-wrong">'
        + '<button class="q-chip'+(sel.wrongOnly?' on':'')+'" data-k="1">📌 只練我的錯題（'+wc+'）</button>'
        + '</div>';
    }

    h += chipGroup("① 主題（可複選）", "g-cats", META.cats, sel.cats, true);
    h += chipGroup("② 題型（可複選）", "g-types", META.types, sel.types, true);
    h += chipGroup("③ 難度（可複選）", "g-levels", META.levels, sel.levels, true);

    // 題數
    h += '<div class="q-lab">④ 題數</div><div class="q-chips" id="g-count">';
    [10,20,30,0].forEach(function(n){
      h += '<button class="q-chip'+(sel.count===n?' on':'')+'" data-k="'+n+'">'+(n===0?'全部':n+' 題')+'</button>';
    });
    h += '</div>';

    h += '<button class="q-start" id="q-go">🚀 開始刷題</button>'
      + '<div class="q-statline" id="q-avail"></div>'
      + '</div></div>';

    app.innerHTML = h;
    bindStart();
    updateAvail();
  }

  function chipGroup(label, id, items, set, multi){
    var h = '<div class="q-lab">'+label+'<span class="mini" data-all="'+id+'">全選 / 清除</span></div><div class="q-chips" id="'+id+'">';
    items.forEach(function(it){
      h += '<button class="q-chip'+(set.has(it.k)?' on':'')+'" data-k="'+esc(it.k)+'">'+esc(it.name)+'</button>';
    });
    return h + '</div>';
  }

  function bindStart(){
    bindMulti("g-cats", sel.cats);
    bindMulti("g-types", sel.types);
    bindMulti("g-levels", sel.levels);

    document.querySelectorAll(".mini[data-all]").forEach(function(m){
      m.addEventListener("click", function(){
        var id = m.getAttribute("data-all");
        var set = id==="g-cats"?sel.cats : id==="g-types"?sel.types : sel.levels;
        var list = id==="g-cats"?META.cats : id==="g-types"?META.types : META.levels;
        var allOn = list.every(function(it){ return set.has(it.k); });
        set.clear();
        if(!allOn) list.forEach(function(it){ set.add(it.k); });
        renderStart();
      });
    });

    var gc = document.getElementById("g-count");
    gc.querySelectorAll(".q-chip").forEach(function(b){
      b.addEventListener("click", function(){
        sel.count = parseInt(b.getAttribute("data-k"),10);
        gc.querySelectorAll(".q-chip").forEach(function(x){ x.classList.remove("on"); });
        b.classList.add("on");
      });
    });

    var gw = document.getElementById("g-wrong");
    if(gw){
      var wb = gw.querySelector(".q-chip");
      wb.addEventListener("click", function(){
        sel.wrongOnly = !sel.wrongOnly;
        wb.classList.toggle("on", sel.wrongOnly);
        updateAvail();
      });
    }

    document.getElementById("q-go").addEventListener("click", startRound);
  }

  function bindMulti(id, set){
    var box = document.getElementById(id);
    if(!box) return;
    box.querySelectorAll(".q-chip").forEach(function(b){
      b.addEventListener("click", function(){
        var k = b.getAttribute("data-k");
        if(set.has(k)) set.delete(k); else set.add(k);
        b.classList.toggle("on", set.has(k));
        updateAvail();
      });
    });
  }

  function updateAvail(){
    var n = avail();
    var el = document.getElementById("q-avail");
    if(el) el.textContent = "符合條件的題目：" + n + " 題（題庫共 " + BANK.length + " 題）";
    var go = document.getElementById("q-go");
    if(go) go.disabled = (n === 0);
  }

  /* ════════════════ 開始一輪 ════════════════ */
  function startRound(){
    var src = shuffle(BANK.filter(matches));
    if(!src.length){ alert("這個組合目前沒有題目，換個條件試試！"); return; }
    pool = (sel.count>0) ? src.slice(0, sel.count) : src;
    idx=0; score=0; roundWrong=[];
    renderQuestion();
  }

  /* ════════════════ 題目畫面 ════════════════ */
  function shell(stageHtml, actionLabel, actionEnabled){
    var h = '<div class="q-card"><div class="q-head">'
      + '<h1>🧭 兩岸知識刷題</h1>'
      + '<p>第 '+(idx+1)+' / '+pool.length+' 題</p>'
      + '<div class="q-bar"><i id="q-prog" style="width:'+(idx/pool.length*100)+'%"></i></div>'
      + '</div><div class="q-body" id="q-stage">'+stageHtml+'</div>'
      + '<div class="q-foot"><div class="q-score">得分 <b>'+score+'</b> / '+pool.length+'</div>'
      + '<button class="q-btn" id="q-action"'+(actionEnabled?'':' disabled')+'>'+actionLabel+'</button>'
      + '</div></div>';
    app.innerHTML = h;
  }

  function metaHtml(item){
    var lv = item.level||"基礎";
    var code = item.code ? '<span class="q-code">'+esc(item.code)+'</span>' : '';
    return '<div class="q-meta"><span class="q-tags">'
      + '<span class="q-tag">'+esc(catName(item.cat))+' · '+esc(item.topic||"")+'</span>'
      + '<span class="q-type">'+esc(typeName(item.type))+'</span>'
      + '<span class="q-lv '+(lv==="素養"?"adv":"basic")+'">'+esc(lv)+'</span>'
      + code + '</span></div>';
  }
  function stimHtml(item){ return item.stim ? '<div class="q-stim"><span class="lbl">📄 閱讀材料</span>'+esc(item.stim)+'</div>' : ''; }
  function qHtml(item, hint){
    return '<div class="q-q">'+esc(item.q)+'</div>' + (hint?'<div class="q-hint">'+hint+'</div>':'');
  }
  function expBox(){ return '<div class="q-exp" id="q-exp"></div>'; }

  function isLast(){ return idx === pool.length-1; }
  function nextLabel(){ return isLast() ? "看結果 🎉" : "下一題 →"; }

  function renderQuestion(){
    var item = pool[idx];
    switch(item.type){
      case "single":
      case "tf":    renderChoice(item); break;
      case "multi": renderMulti(item);  break;
      case "order": renderOrder(item);  break;
      case "match": renderMatch(item);  break;
      default:      renderChoice(item);
    }
  }

  /* ── 單選 / 是非 ── */
  function renderChoice(item){
    var opts = shuffle(item.options.map(function(o,i){ return {o:o, oi:i}; }));
    var body = metaHtml(item) + stimHtml(item) + qHtml(item);
    opts.forEach(function(e,i){
      body += '<button class="q-opt" data-i="'+i+'">'+esc(e.o.text)
        + '<span class="mk"></span><span class="fb">'+esc(e.o.fb||"")+'</span></button>';
    });
    body += expBox();
    shell(body, nextLabel(), false);

    var btns = app.querySelectorAll(".q-opt");
    btns.forEach(function(b){
      b.addEventListener("click", function(){
        var chosen = opts[parseInt(b.getAttribute("data-i"),10)];
        btns.forEach(function(x,xi){
          x.disabled = true;
          var e = opts[xi];
          if(e.o.correct){ x.classList.add("ok"); x.querySelector(".mk").textContent="✓"; }
          if(e===chosen && !e.o.correct){ x.classList.add("no"); x.querySelector(".mk").textContent="✗"; }
          if(e===chosen || e.o.correct){ x.classList.add("show-fb"); }
        });
        finishQuestion(item, chosen.o.correct);
      });
    });
  }

  /* ── 多選 ── */
  function renderMulti(item){
    var opts = shuffle(item.options.map(function(o,i){ return {o:o, oi:i}; }));
    var picked = new Set();
    var body = metaHtml(item) + stimHtml(item) + qHtml(item, "可複選，選好後按「送出答案」");
    opts.forEach(function(e,i){
      body += '<button class="q-opt" data-i="'+i+'">'+esc(e.o.text)
        + '<span class="mk"></span><span class="fb">'+esc(e.o.fb||"")+'</span></button>';
    });
    body += expBox();
    shell(body, "送出答案", true);

    var btns = app.querySelectorAll(".q-opt");
    btns.forEach(function(b){
      b.addEventListener("click", function(){
        var i = parseInt(b.getAttribute("data-i"),10);
        if(picked.has(i)){ picked.delete(i); b.classList.remove("sel"); }
        else { picked.add(i); b.classList.add("sel"); }
      });
    });

    document.getElementById("q-action").onclick = function(){
      var ok = true;
      opts.forEach(function(e,i){
        if(e.o.correct !== picked.has(i)) ok = false;
      });
      btns.forEach(function(x,i){
        x.disabled = true;
        x.classList.remove("sel");
        var e = opts[i];
        if(e.o.correct){ x.classList.add("ok"); x.querySelector(".mk").textContent="✓"; x.classList.add("show-fb"); }
        else if(picked.has(i)){ x.classList.add("no"); x.querySelector(".mk").textContent="✗"; x.classList.add("show-fb"); }
      });
      finishQuestion(item, ok);
    };
  }

  /* ── 排序 ── */
  function renderOrder(item){
    var n = item.items.length;
    var order = shuffle(item.items.map(function(_,i){ return i; }));
    // 避免一開始就全對
    var sorted = order.every(function(v,i){ return v===i; });
    if(sorted && n>1){ var t=order[0]; order[0]=order[1]; order[1]=t; }

    function draw(locked){
      var html = metaHtml(item) + stimHtml(item) + qHtml(item, "用 ▲▼ 調整順序（由上到下＝由先到後），完成後按「送出答案」")
        + '<div id="q-order">';
      order.forEach(function(it, p){
        var cls = "";
        if(locked){ cls = (order[p]===p) ? " ok" : " no"; }
        html += '<div class="q-order-item'+cls+'"><span class="txt">'+(p+1)+'. '+esc(item.items[it])+'</span>'
          + '<span class="q-order-btns">'
          + '<button data-up="'+p+'"'+((p===0||locked)?' disabled':'')+'>▲</button>'
          + '<button data-dn="'+p+'"'+((p===n-1||locked)?' disabled':'')+'>▼</button>'
          + '</span></div>';
      });
      html += '</div>' + expBox();
      shell(html, locked?nextLabel():"送出答案", true);

      if(!locked){
        app.querySelectorAll("[data-up]").forEach(function(b){
          b.addEventListener("click", function(){ var p=+b.getAttribute("data-up"); swap(p,p-1); draw(false); });
        });
        app.querySelectorAll("[data-dn]").forEach(function(b){
          b.addEventListener("click", function(){ var p=+b.getAttribute("data-dn"); swap(p,p+1); draw(false); });
        });
        document.getElementById("q-action").onclick = function(){
          var ok = order.every(function(v,i){ return v===i; });
          draw(true);
          finishQuestion(item, ok);
        };
      }
    }
    function swap(a,b){ var t=order[a]; order[a]=order[b]; order[b]=t; }
    draw(false);
  }

  /* ── 配對 ── */
  function renderMatch(item){
    var rights = shuffle(item.pairs.map(function(p){ return p.right; }));
    var body = metaHtml(item) + stimHtml(item) + qHtml(item, "為每個項目挑出正確的說明，完成後按「送出答案」");
    item.pairs.forEach(function(p, i){
      var optsHtml = '<option value="">— 請選擇 —</option>';
      rights.forEach(function(r){ optsHtml += '<option value="'+esc(r)+'">'+esc(r)+'</option>'; });
      body += '<div class="q-match-row" id="mr'+i+'"><div class="q-match-left">'+esc(p.left)+'</div>'
        + '<div class="q-match-sel"><select data-i="'+i+'">'+optsHtml+'</select></div></div>';
    });
    body += expBox();
    shell(body, "送出答案", true);

    document.getElementById("q-action").onclick = function(){
      var ok = true;
      item.pairs.forEach(function(p, i){
        var sels = app.querySelector('select[data-i="'+i+'"]');
        var right = (sels.value === p.right);
        if(!right) ok = false;
        sels.disabled = true;
        document.getElementById("mr"+i).classList.add(right ? "ok" : "no");
      });
      finishQuestion(item, ok);
    };
  }

  /* ── 答完一題：顯示解析、計分、記錄、設定「下一題」 ── */
  function finishQuestion(item, correct){
    if(correct) score++;
    else roundWrong.push(item);

    // 記錄到本機（錯題本＋統計）
    store.stats.ans++;
    if(correct){ store.stats.ok++; if(store.wrong[item.id]) delete store.wrong[item.id]; }
    else { store.wrong[item.id] = true; }
    saveStore(store);

    var exp = document.getElementById("q-exp");
    if(exp){
      exp.innerHTML = '<b>'+(correct?"答對了！":"再想想～")+'</b> ' + esc(item.exp||"");
      exp.classList.add("show");
    }
    document.querySelector(".q-score").innerHTML = '得分 <b>'+score+'</b> / '+pool.length;

    var act = document.getElementById("q-action");
    act.disabled = false;
    act.textContent = nextLabel();
    act.onclick = goNext;
  }

  function goNext(){ if(idx < pool.length-1){ idx++; renderQuestion(); } else { finish(); } }

  /* ════════════════ 結算 ════════════════ */
  function correctText(item){
    if(item.type==="order") return item.items.map(function(x,i){ return (i+1)+". "+x; }).join("　");
    if(item.type==="match") return item.pairs.map(function(p){ return p.left+" → "+p.right; }).join("；");
    var oks = (item.options||[]).filter(function(o){ return o.correct; }).map(function(o){ return o.text; });
    return oks.join("、");
  }

  function finish(){
    var rate = score/pool.length;
    var ranks = [
      {min:0,   e:"🌱", t:"知識萌芽中", n:"沒關係，看完解析就更懂了！"},
      {min:0.5, e:"🧐", t:"時事觀察員", n:"基礎不錯，再多刷幾輪就很穩。"},
      {min:0.8, e:"🦉", t:"地緣政治達人", n:"很厲害！掌握度很高。"},
      {min:1,   e:"🏆", t:"兩岸知識小天才", n:"全對！你可以去開講座了。"}
    ];
    var r = ranks[0];
    ranks.forEach(function(x){ if(rate>=x.min) r=x; });

    var h = '<div class="q-card"><div class="q-head"><h1>🧭 兩岸知識刷題</h1><p>本輪結果</p></div>'
      + '<div class="q-result"><div class="big">'+r.e+'</div><h2>'+r.t+'</h2>'
      + '<p>本輪答對 <b style="color:#5b6ef5;font-size:20px">'+score+'</b> / '+pool.length+' 題</p>'
      + '<p>'+esc(r.n)+'</p>';

    if(roundWrong.length){
      h += '<div class="q-review"><h3>📌 錯題複習（'+roundWrong.length+' 題，已收進錯題本）</h3>';
      roundWrong.forEach(function(it){
        h += '<div class="q-rv">'
          + (it.stim ? '<div class="stm">📄 '+esc(it.stim)+'</div>' : '')
          + '<div class="qq">'+esc(it.q)+'</div>'
          + '<div class="aa">✓ 正解：'+esc(correctText(it))+'</div>'
          + '<div class="ee">'+esc(it.exp||"")+'</div></div>';
      });
      h += '</div>';
    }

    h += '<div class="q-resbtns">'
      + '<button class="q-btn" id="q-again">🔄 再刷一輪</button>'
      + '<button class="q-btn q-ghost" id="q-home">⚙ 重設條件</button>'
      + '</div></div></div>';
    app.innerHTML = h;
    document.getElementById("q-again").addEventListener("click", startRound);
    document.getElementById("q-home").addEventListener("click", renderStart);
  }

  // ── 啟動 ──
  if(!BANK.length){ app.innerHTML = '<p style="text-align:center;color:#888">題庫尚未載入（questions.js）。</p>'; }
  else { renderStart(); }
})();
