(function () {
  function mount() {
    document.querySelectorAll("[data-flow-explorer]").forEach(function(root) {
      if (root.dataset.mounted || !window.COURSE_FLOW) return;
      root.dataset.mounted = "true";
      root.querySelectorAll("[data-flow-fallback], noscript").forEach(e=>e.remove());
      const data = window.COURSE_FLOW;
      let scenario = 0, step = 0;
      const create = (tag, text, cls) => { const e=document.createElement(tag); if(text)e.textContent=text;if(cls)e.className=cls;return e; };
      const hint=create("p","源码流程示意。这里按所选条件展示数据交接，不执行模型请求或集群操作。","flow-hint");
      const label=create("label","选择一条流程");
      const select=create("select"); select.setAttribute("aria-label","选择一条源码流程");
      data.scenarios.forEach((s,i)=>{const o=create("option",s.label);o.value=String(i);select.append(o);});
      label.append(select);
      const tabs=create("div","","flow-tabs");tabs.setAttribute("role","group");tabs.setAttribute("aria-label","流程模块");
      const panel=create("div","","flow-panel");panel.id=data.id+"-module-panel";panel.setAttribute("role","region");panel.setAttribute("aria-label","当前模块说明");panel.setAttribute("aria-live","polite");panel.setAttribute("aria-atomic","true");
      const controls=create("div","","flow-controls"),prev=create("button","上一步"),counter=create("span","","flow-counter"),next=create("button","下一步");
      prev.type=next.type="button";controls.append(prev,counter,next);root.append(hint,label,tabs,panel,controls);
      function render() {
        const route=data.scenarios[scenario], ids=route.steps, node=data.nodes[ids[step]];
        tabs.replaceChildren();
        ids.forEach((id,i)=>{const b=create("button",data.nodes[id].name);b.type="button";b.setAttribute("aria-pressed",String(i===step));b.setAttribute("aria-controls",panel.id);b.onclick=()=>{step=i;render();tabs.querySelectorAll("button")[i].focus({preventScroll:true});};tabs.append(b);});
        panel.replaceChildren(create("h3",node.name),create("p",node.description));
        const dl=create("dl");
        [["输入",node.input],["处理",node.process],["输出",node.output],["去向",step+1<ids.length?data.nodes[ids[step+1]].name+"："+(node.next||"交给下一个模块。"):route.end]].forEach(([a,b])=>{dl.append(create("dt",a),create("dd",b));});
        panel.append(dl);
        const p=create("p","","flow-source"), a=create("a",node.sourceLabel);a.href=node.source;p.append(create("span","源码事实 · "),a);panel.append(p);
        counter.textContent=(step+1)+" / "+ids.length;prev.disabled=step===0;next.disabled=step===ids.length-1;
      }
      select.onchange=()=>{scenario=Number(select.value);step=0;render();};
      prev.onclick=()=>{if(step>0){step--;render();}};next.onclick=()=>{if(step+1<data.scenarios[scenario].steps.length){step++;render();}};
      if(data.quiz){
        const quiz=create("div","","course-quiz"),fieldset=create("fieldset"),legend=create("legend",data.quiz.question),feedback=create("p","","quiz-feedback");
        feedback.setAttribute("role","status");fieldset.append(legend);
        data.quiz.options.forEach((s,i)=>{const l=create("label"),radio=create("input");radio.type="radio";radio.name="course-check-"+data.id;radio.value=String(i);radio.onchange=()=>{feedback.textContent=(i===data.quiz.answer?"判断正确。":"再核对一下。")+data.quiz.explanation;};l.append(radio,create("span",s));fieldset.append(l);});
        quiz.append(fieldset,feedback);root.append(quiz);
      }
      render();
    });
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
  if(typeof document$!=="undefined")document$.subscribe(mount);
})();
