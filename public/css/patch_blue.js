const fs = require('fs');
const path = '/home/suporte/PORTALHRMJ/public/css/checklist_admin_new.css';
let css = fs.readFileSync(path, 'utf8');

// Replace dark header gradient with a beautiful blue gradient
css = css.replace(
  'background: linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #0369a1 100%);',
  'background: linear-gradient(135deg, #0284c7 0%, #0ea5e9 60%, #38bdf8 100%);'
);

// Replace secondary and bg-dark variables
css = css.replace('--secondary:      #1e293b;', '--secondary:      #0c4a6e;');
css = css.replace('--bg-dark:        #0f172a;', '--bg-dark:        #082f49;');

// Replace chart-box borders and backgrounds to match light blue theme
css = css.replace('background: #f8fafc;', 'background: #f0f9ff;');
css = css.replace('border: 1px solid #e2e8f0;', 'border: 1px solid #bae6fd;');

// Replace table hover backgrounds
css = css.replace('background-color: #f8fafc;', 'background-color: #f0f9ff;');

// Replace the Export Excel button to match the blue theme instead of green
css = css.replace(
  'background: linear-gradient(135deg, #16a34a, #22c55e);',
  'background: linear-gradient(135deg, #0284c7, #0ea5e9);'
);
css = css.replace(
  'box-shadow: 0 4px 10px rgba(22,163,74,0.2);',
  'box-shadow: 0 4px 10px rgba(2, 132, 199, 0.2);'
);
css = css.replace(
  'box-shadow: 0 6px 14px rgba(22,163,74,0.3);',
  'box-shadow: 0 6px 14px rgba(2, 132, 199, 0.3);'
);

fs.writeFileSync(path, css, 'utf8');
console.log('Blue theme applied!');
