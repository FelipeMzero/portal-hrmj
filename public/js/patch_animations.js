const fs = require('fs');
const path = '/home/suporte/PORTALHRMJ/public/js/checklist_admin.js';
let content = fs.readFileSync(path, 'utf8');

const animFunc = `
function animateCounter(id, endVal, isPercent = false) {
  const obj = document.getElementById(id);
  if (!obj) return;
  const duration = 1500;
  const startVal = parseFloat(obj.getAttribute('data-val')) || 0;
  const target = parseFloat(endVal) || 0;
  
  obj.setAttribute('data-val', target);

  let startTime = null;
  const step = (currentTime) => {
    if (!startTime) startTime = currentTime;
    const progress = Math.min((currentTime - startTime) / duration, 1);
    const easeProgress = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
    const currentVal = startVal + (target - startVal) * easeProgress;
    
    obj.textContent = isPercent ? currentVal.toFixed(2) + '%' : Math.round(currentVal);
    
    if (progress < 1) {
      window.requestAnimationFrame(step);
    } else {
      obj.textContent = isPercent ? target.toFixed(2) + '%' : target;
    }
  };
  window.requestAnimationFrame(step);
}
`;

const targetBlock = `    // Update Summary Counters
    document.getElementById('kpi-total-audits').textContent = data.totalAuditorias;
    document.getElementById('kpi-taxa-geral').textContent = data.taxaGeral + '%';
    document.getElementById('kpi-total-conf').textContent = data.totalConformes;
    document.getElementById('kpi-total-nconf').textContent = data.totalNaoConformes;
    document.getElementById('kpi-total-na').textContent = data.totalNaoSeAplica;`;

const newBlock = `    // Update Summary Counters with Animation
    if (typeof animateCounter === 'function') {
      animateCounter('kpi-total-audits', data.totalAuditorias);
      animateCounter('kpi-taxa-geral', data.taxaGeral, true);
      animateCounter('kpi-total-conf', data.totalConformes);
      animateCounter('kpi-total-nconf', data.totalNaoConformes);
      animateCounter('kpi-total-na', data.totalNaoSeAplica);
    } else {
      document.getElementById('kpi-total-audits').textContent = data.totalAuditorias;
      document.getElementById('kpi-taxa-geral').textContent = data.taxaGeral + '%';
      document.getElementById('kpi-total-conf').textContent = data.totalConformes;
      document.getElementById('kpi-total-nconf').textContent = data.totalNaoConformes;
      document.getElementById('kpi-total-na').textContent = data.totalNaoSeAplica;
    }`;

content = content.replace(targetBlock, newBlock);
// Append animFunc to the top
content = animFunc + "\n" + content;

fs.writeFileSync(path, content, 'utf8');
console.log("Patched JS");
