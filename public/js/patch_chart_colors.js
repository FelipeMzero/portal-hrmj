const fs = require('fs');
let js = fs.readFileSync('/home/suporte/PORTALHRMJ/public/js/checklist_admin.js', 'utf8');

// Chart 1: Conformidade por Meta
js = js.replace(
  "backgroundColor: 'rgba(30, 132, 73, 0.85)',",
  "backgroundColor: 'rgba(14, 165, 233, 0.85)',"
);
js = js.replace(
  "borderColor: '#15803d',",
  "borderColor: '#0284c7',"
);

// Chart 2: Ranking de Setores (Let's assume it has similar color)
js = js.replace(
  "backgroundColor: 'rgba(14, 165, 233, 0.85)', // wait, let's just do a generic replace if it exists",
  "backgroundColor: 'rgba(14, 165, 233, 0.85)',"
);

// Actually let's just find and replace the specific known colors
js = js.replace(/rgba\(30, 132, 73, 0\.85\)/g, 'rgba(14, 165, 233, 0.85)');
js = js.replace(/#15803d/g, '#0284c7');

js = js.replace(/rgba\(59, 130, 246, 0\.85\)/g, 'rgba(56, 189, 248, 0.85)');
js = js.replace(/#2563eb/g, '#0ea5e9');

// Chart 3: Distribuição
// It likely has an array of colors: ['#16a34a', '#dc2626', '#94a3b8']
js = js.replace(/backgroundColor: \['#16a34a', '#dc2626', '#94a3b8'\]/g, "backgroundColor: ['#0ea5e9', '#ef4444', '#cbd5e1']");

// Chart 4: Top NC
js = js.replace(/backgroundColor: 'rgba\(220, 38, 38, 0\.8\)'/g, "backgroundColor: 'rgba(2, 132, 199, 0.8)'");
js = js.replace(/borderColor: '#dc2626'/g, "borderColor: '#0369a1'");

fs.writeFileSync('/home/suporte/PORTALHRMJ/public/js/checklist_admin.js', js, 'utf8');
console.log('Fixed Chart JS colors');
