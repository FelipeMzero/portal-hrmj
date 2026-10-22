const fs = require('fs');
const path = '/home/suporte/PORTALHRMJ/public/css/checklist_admin_new.css';
let css = fs.readFileSync(path, 'utf8');

// Replace body font-family
css = css.replace(
  "font-family: 'Outfit', 'DM Sans', system-ui, sans-serif;",
  "font-family: 'Outfit', system-ui, sans-serif;"
);

// Remove specific font from kpi-num
css = css.replace(
  "font-family: 'DM Sans', sans-serif;",
  "font-family: 'Outfit', sans-serif;"
);

// Ensure input, button, select use Outfit
const addGlobal = `
input, select, textarea, button {
  font-family: 'Outfit', system-ui, sans-serif;
}
`;

css += addGlobal;

fs.writeFileSync(path, css, 'utf8');
console.log('Font Outfit applied globally!');
