(function(){
  const root = document.getElementById('quiz-root');
  const submitBtn = document.getElementById('submit-btn');
  const reloadBtn = document.getElementById('reload-btn');
  const scoreEl = document.getElementById('score');
  const titleEl = document.getElementById('quiz-title');

  let quiz = null;
  let userAns = {}; // {partIdx: {qIdx: value}}
  let submitted = false;

  function h(tag, props={}, children=[]) {
    const el = document.createElement(tag);
    Object.entries(props).forEach(([k,v])=>{
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') el[k.toLowerCase()] = v;
      else el.setAttribute(k, v);
    });
    (Array.isArray(children) ? children : [children]).filter(Boolean).forEach(c=>{
      if (typeof c === 'string') el.appendChild(document.createTextNode(c)); else el.appendChild(c);
    });
    return el;
  }

  function toRoman(n) {
    const map = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
    let out = '';
    for(const [v,s] of map){ while(n>=v){ out += s; n-=v; } }
    return out;
  }

  function scorePart(part, idx) {
    if (!userAns[idx]) return 0;
    let correct = 0;
    switch(part.type) {
      case 'match':
      case 'fill_blank':
        part.answers.forEach((ans, i) => {
          const ua = (userAns[idx]||{})[i];
          if ((ua??'').toString().trim().toLowerCase() === ans.toString().trim().toLowerCase()) correct++;
        });
        return correct;
      case 'true_false':
        part.answers.forEach((ans, i) => {
          const ua = (userAns[idx]||{})[i];
          if (ua === ans) correct++;
        });
        return correct;
      case 'reading':
      case 'translate':
        part.answers.forEach((ans, i) => {
          if(!ans) return; // translate often no strict answer
          const ua = (userAns[idx]||{})[i]||'';
          if (ua && (ua.toLowerCase().includes(ans.split(' ')[0].toLowerCase()) || ans.toLowerCase().includes((ua.split(' ')[0]||'').toLowerCase()))) correct++;
        });
        return correct;
      default:
        return 0;
    }
  }

  function render() {
    root.innerHTML = '';
    if (!quiz) {
      root.appendChild(h('div',{class:'loading'},'Loading quiz...'));
      return;
    }
    titleEl.textContent = quiz.name;

    quiz.parts.forEach((part, pIdx) => {
      const box = h('div',{class:'part'});
      box.appendChild(h('div',{class:'section-title'},`${toRoman(pIdx+1)}. ${labelPart(part.type)}`));

      if (part.type === 'match') {
        // BẢNG A/B
        const table = h('table',{class:'match-table'});
        const thead = h('thead');
        const trh = h('tr');
        trh.appendChild(h('th',{},'A'));
        trh.appendChild(h('th',{},'B'));
        thead.appendChild(trh);
        table.appendChild(thead);

        const tbody = h('tbody');
        const maxRows = Math.max(part.A.length, part.B.length);
        for(let i=0;i<maxRows;i++){
          const tr = h('tr');
          tr.appendChild(h('td',{}, i<part.A.length ? part.A[i] : ''));
          tr.appendChild(h('td',{}, i<part.B.length ? part.B[i] : ''));
          tbody.appendChild(tr);
        }
        table.appendChild(tbody);
        box.appendChild(table);

        // Vùng nhập đáp án giống đề
        const ansWrap = h('div',{class:'answers'});
        part.A.forEach((q,i)=>{
          const row = h('div',{class:'answer-row'});
          row.appendChild(h('div',{},`${i+1}. Đáp án:`));
          const input = h('input',{type:'text'});
          input.value = (userAns[pIdx]?.[i]||'');
          input.disabled = submitted;
          input.oninput = e=>{ if(!userAns[pIdx]) userAns[pIdx] = {}; userAns[pIdx][i] = e.target.value; };
          row.appendChild(input);
          if (submitted) {
            const ok = ((userAns[pIdx]?.[i]||'').toLowerCase()===part.answers[i].toLowerCase());
            row.appendChild(h('span',{class: ok? 'correct':'wrong'}, part.answers[i]));
          }
          ansWrap.appendChild(row);
        });
        box.appendChild(ansWrap);
        box.appendChild(h('div',{class:'hint'},`Tổng đúng: ${scorePart(part,pIdx)}/${part.answers.length}`));
        box.appendChild(h('div',{class:'dotted'}));
      }

      if (part.type === 'fill_blank') {
        box.appendChild(h('div',{class:'subtitle'},'Choose suitable word(s) to fill in the blank.'));
        box.appendChild(h('div',{class:'choices'},`Từ lựa chọn: ${part.choices.join(', ')}`));
        part.questions.forEach((q,i)=>{
          const line = h('div',{class:'item'});
          line.appendChild(h('div',{},q));
          const input = h('input',{type:'text'});
          input.value = (userAns[pIdx]?.[i]||'');
          input.disabled = submitted;
          input.oninput = e=>{ if(!userAns[pIdx]) userAns[pIdx] = {}; userAns[pIdx][i] = e.target.value; };
          line.appendChild(input);
          if (submitted) {
            const ok = ((userAns[pIdx]?.[i]||'').toLowerCase()===part.answers[i].toLowerCase());
            line.appendChild(h('span',{class: ok? 'correct':'wrong'}, part.answers[i]));
          }
          box.appendChild(line);
        });
        box.appendChild(h('div',{class:'hint'},`Tổng đúng: ${scorePart(part,pIdx)}/${part.answers.length}`));
      }

      if (part.type === 'reading') {
        box.appendChild(h('div',{class:'subtitle'},'Read the following passage and answer the questions.'));
        box.appendChild(h('div',{class:'item', html: `<div style="background:#fcfcde;border-radius:6px;padding:10px;line-height:1.5">${part.paragraph}</div>`}));
        part.questions.forEach((q,i)=>{
          const line = h('div',{class:'item'});
          line.appendChild(h('div',{},q));
          const ta = h('textarea');
          ta.value = (userAns[pIdx]?.[i]||'');
          ta.disabled = submitted;
          ta.oninput = e=>{ if(!userAns[pIdx]) userAns[pIdx] = {}; userAns[pIdx][i] = e.target.value; };
          line.appendChild(ta);
          if (submitted && part.answers[i]) {
            line.appendChild(h('div',{class:'hint'},`Đáp án gợi ý: ${part.answers[i]}`));
          }
          box.appendChild(line);
        });
        box.appendChild(h('div',{class:'hint'},`Điểm tham chiếu: ${scorePart(part,pIdx)}/${part.answers.length}`));
      }

      if (part.type === 'true_false') {
        box.appendChild(h('div',{class:'subtitle'},'Decide whether the statements are True (T) or False (F).'));
        part.questions.forEach((q,i)=>{
          const line = h('div',{class:'item'});
          line.appendChild(h('div',{},q));
          const yes = h('label',{},[h('input',{type:'radio', name:`tf-${pIdx}-${i}`}), ' Đúng']);
          const no  = h('label',{style:'margin-left:8px;'},[h('input',{type:'radio', name:`tf-${pIdx}-${i}`}), ' Sai']);

          const setVal = (v)=>{ if(!userAns[pIdx]) userAns[pIdx]={}; userAns[pIdx][i]=v; render(); };
          yes.querySelector('input').checked = (userAns[pIdx]?.[i]===true);
          no.querySelector('input').checked  = (userAns[pIdx]?.[i]===false);
          yes.querySelector('input').disabled = submitted;
          no.querySelector('input').disabled  = submitted;
          yes.querySelector('input').addEventListener('change',()=>setVal(true));
          no.querySelector('input').addEventListener('change',()=>setVal(false));

          line.appendChild(yes); line.appendChild(no);
          if (submitted) {
            const ok = (userAns[pIdx]?.[i]===part.answers[i]);
            line.appendChild(h('span',{class: ok? 'correct':'wrong'}, `[${part.answers[i] ? 'Đúng' : 'Sai'}]`));
          }
          box.appendChild(line);
        });
        box.appendChild(h('div',{class:'hint'},`Tổng đúng: ${scorePart(part,pIdx)}/${part.answers.length}`));
      }

      if (part.type === 'translate') {
        box.appendChild(h('div',{class:'subtitle'},'Translate into Vietnamese.'));
        part.questions.forEach((q,i)=>{
          const line = h('div',{class:'item'});
          line.appendChild(h('div',{},q));
          const ta = h('textarea');
          ta.value = (userAns[pIdx]?.[i]||'');
          ta.disabled = submitted;
          ta.oninput = e=>{ if(!userAns[pIdx]) userAns[pIdx] = {}; userAns[pIdx][i] = e.target.value; };
          line.appendChild(ta);
          box.appendChild(line);
        });
      }

      root.appendChild(box);
    });

    // Score
    if (submitted) {
      const total = quiz.parts.map(p=>Array.isArray(p.answers)?p.answers.length:0).reduce((a,b)=>a+b,0);
      const got = quiz.parts.reduce((acc, p, i)=>acc+scorePart(p,i),0);
      scoreEl.textContent = `Tổng điểm: ${got} / ${total}`;
      submitBtn.disabled = true;
    } else {
      scoreEl.textContent = '';
      submitBtn.disabled = false;
    }
  }

  function labelPart(t) {
    if (t==='match') return 'Match the terms (A) with the appropriate definitions (B).';
    if (t==='fill_blank') return 'Choose suitable word(s) to fill in the blank.';
    if (t==='reading') return 'Read the following passage and answer the questions.';
    if (t==='true_false') return 'Decide whether the statements are True (T) or False (F).';
    return 'Translate into Vietnamese.';
  }

  // Events
  submitBtn.addEventListener('click', ()=>{ submitted = true; render(); });
  reloadBtn.addEventListener('click', ()=>{ window.location.reload(); });

  // Boot
  fetch('questions.json')
    .then(r=>r.json())
    .then(json => {
      const idx = Math.floor(Math.random()*json.tests.length);
      quiz = json.tests[idx];
      userAns = {};
      submitted = false;
      render();
    })
    .catch(err=>{
      root.innerHTML = `<div class="loading">Không thể tải câu hỏi. Đảm bảo questions.json nằm cùng thư mục. (${err})</div>`;
    });
})();
