const fs = require('fs');
const path = '/home/suporte/PORTALHRMJ/public/css/checklist_admin_new.css';
let css = fs.readFileSync(path, 'utf8');

// Colors replacement
const map = {
  '#0ea5e9': '#9c384f', // primary
  '#38bdf8': '#a85062', // primary-light
  '#0369a1': '#6b1d29', // primary-dark
  '#0284c7': '#7c2538', // slightly lighter dark
  '#0c4a6e': '#4a111b', // secondary
  '#082f49': '#380b13', // bg-dark
  'rgba(14, 165, 233': 'rgba(156, 56, 79',
  'rgba(2, 132, 199': 'rgba(124, 37, 56',
  '#f0f9ff': '#fdf2f4', // very light bg
  '#bae6fd': '#f3d9df', // light border
  '#e0f2fe': '#fce7eb'  // another light bg
};

for (const [blue, vinho] of Object.entries(map)) {
  css = css.split(blue).join(vinho);
}

// Chart color replacements in JS
const jsPath = '/home/suporte/PORTALHRMJ/public/js/checklist_admin.js';
let js = fs.readFileSync(jsPath, 'utf8');
for (const [blue, vinho] of Object.entries(map)) {
  js = js.split(blue).join(vinho);
}
// Fix chart specific
js = js.replace(/rgba\(14, 165, 233, 0\.85\)/g, 'rgba(156, 56, 79, 0.85)');
js = js.replace(/rgba\(56, 189, 248, 0\.85\)/g, 'rgba(168, 80, 98, 0.85)');

fs.writeFileSync(path, css, 'utf8');
fs.writeFileSync(jsPath, js, 'utf8');
console.log('Vinho theme applied to CSS and JS!');
