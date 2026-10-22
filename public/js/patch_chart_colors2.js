const fs = require('fs');
let js = fs.readFileSync('/home/suporte/PORTALHRMJ/public/js/checklist_admin.js', 'utf8');

js = js.replace(
  "backgroundColor: ['#16a34a', '#dc2626', '#64748b'],",
  "backgroundColor: ['#0ea5e9', '#ef4444', '#cbd5e1'],"
);

js = js.replace(
  "backgroundColor: 'rgba(220, 38, 38, 0.85)',",
  "backgroundColor: 'rgba(2, 132, 199, 0.85)',"
);
js = js.replace(
  "borderColor: '#b91c1c',",
  "borderColor: '#0369a1',"
);

fs.writeFileSync('/home/suporte/PORTALHRMJ/public/js/checklist_admin.js', js, 'utf8');
