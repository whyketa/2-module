const promise = byId('promise');
const phrases = ['общайтесь с близкими','узнавайте знакомые голоса','задавайте важные вопросы','слушайте тех, кого помните'];
let phrase = 0;
setInterval(()=>{
  if (reduced.matches || document.hidden || promise.getBoundingClientRect().bottom < 0) return;
  const out = promise.animate([{opacity:1},{opacity:0,transform:'translateY(-.38em)'}],{duration:280});
  out.onfinish=()=>{
    phrase=(phrase+1)%phrases.length;
    promise.textContent=phrases[phrase];
    promise.animate([{opacity:0,transform:'translateY(.38em)'},{opacity:1,transform:'none'}],{duration:370});
  };
},3600);

const mirrors = document.querySelector('.mirrors');
for(let i=0;i<7;i++){
  const plate=document.createElement('i');
  plate.style.setProperty('--i',i);
  mirrors.append(plate);
}

const stepTabs = [...document.querySelectorAll('.memo-tabs [role="tab"]')];

function selectStep(selected) {
  for (const tab of stepTabs) {
    const active = tab === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
  }
}

stepTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectStep(tab));
  tab.addEventListener('keydown', event => {
    const count = stepTabs.length;
    const target = {
      ArrowLeft: (index + count - 1) % count,
      ArrowRight: (index + 1) % count,
      Home: 0,
      End: count - 1
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    selectStep(stepTabs[target]);
    stepTabs[target].focus();
  });
});