const fs = require('fs');
let css = fs.readFileSync('/home/suporte/PORTALHRMJ/public/css/checklist_admin_new.css', 'utf8');

css = css.replace('.kpi-card:nth-child(1) .kpi-num {\n  background: linear-gradient(135deg, #0ea5e9, #0369a1);', '.kpi-card:nth-child(1) .kpi-num {\n  background: linear-gradient(135deg, #10b981, #047857);');
css = css.replace('.kpi-card:nth-child(2) .kpi-num {\n  background: linear-gradient(135deg, #10b981, #047857);', '.kpi-card:nth-child(2) .kpi-num {\n  background: linear-gradient(135deg, #0ea5e9, #0369a1);');
css = css.replace('.kpi-card:nth-child(3) .kpi-num {\n  background: linear-gradient(135deg, #ef4444, #b91c1c);', '.kpi-card:nth-child(3) .kpi-num {\n  background: linear-gradient(135deg, #10b981, #047857);');
css = css.replace('.kpi-card:nth-child(4) .kpi-num {\n  background: linear-gradient(135deg, #64748b, #334155);', '.kpi-card:nth-child(4) .kpi-num {\n  background: linear-gradient(135deg, #ef4444, #b91c1c);');
css = css.replace('.kpi-card:nth-child(5) .kpi-num {\n  background: linear-gradient(135deg, #8b5cf6, #5b21b6);', '.kpi-card:nth-child(5) .kpi-num {\n  background: linear-gradient(135deg, #64748b, #334155);');

fs.writeFileSync('/home/suporte/PORTALHRMJ/public/css/checklist_admin_new.css', css, 'utf8');
console.log('Fixed CSS gradient colors');
