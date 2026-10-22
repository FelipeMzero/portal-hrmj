const fs = require('fs');
const path = '/home/suporte/PORTALHRMJ/public/js/checklist_admin.js';
let content = fs.readFileSync(path, 'utf8');

const target1 = `      const sumAvaliados = sumConf + sumNaoConf;
      const mediaTaxa = sumAvaliados > 0 ? ((sumConf / sumAvaliados) * 100).toFixed(2) : '0.00';`;

const replace1 = `      const mediaTaxa = countValidas > 0 ? (sumTaxa / countValidas).toFixed(2) : '0.00';`;

content = content.replace(target1, replace1);

const target2 = `      const tbodySetores = document.getElementById('setoresDesempenhoBody');
      if (tbodySetores && data.rankingSetores) {
        let htmlSetores = '';
        data.rankingSetores.forEach(s => {
          const sAvaliados = s.conforme + s.nao_conforme;
          const sBadgeClass = s.taxaMedia >= 90 ? 'badge-meta-success' : 'badge-meta-danger';
          htmlSetores += \`
            <tr>
              <td><strong>\${s.setor}</strong></td>
              <td class="num-col" style="text-align: center;">\${s.conforme}</td>
              <td class="num-col" style="text-align: center;">\${s.nao_conforme}</td>
              <td class="num-col" style="text-align: center;">\${s.nao_se_aplica}</td>
              <td class="num-col" style="text-align: center;">\${sAvaliados}</td>
              <td style="text-align: center;">
                <span class="badge-meta-taxa \${sBadgeClass}">\${s.taxaMedia.toFixed(2)}%</span>
              </td>
            </tr>
          \`;
        });
        tbodySetores.innerHTML = htmlSetores;
      }`;

const replace2 = `      const tbodySetores = document.getElementById('setoresDesempenhoBody');
      const tfootSetores = document.getElementById('setoresDesempenhoFoot');
      if (tbodySetores && data.rankingSetores) {
        let htmlSetores = '';
        let s_sumConf = 0;
        let s_sumNaoConf = 0;
        let s_sumNA = 0;
        let s_sumTaxa = 0;
        let s_countValidas = 0;

        data.rankingSetores.forEach(s => {
          const sAvaliados = s.conforme + s.nao_conforme;
          const sBadgeClass = s.taxaMedia >= 90 ? 'badge-meta-success' : 'badge-meta-danger';
          
          s_sumConf += s.conforme;
          s_sumNaoConf += s.nao_conforme;
          s_sumNA += s.nao_se_aplica;
          if (sAvaliados > 0) {
            s_sumTaxa += s.taxaMedia;
            s_countValidas++;
          }

          htmlSetores += \`
            <tr>
              <td><strong>\${s.setor}</strong></td>
              <td class="num-col" style="text-align: center;">\${s.conforme}</td>
              <td class="num-col" style="text-align: center;">\${s.nao_conforme}</td>
              <td class="num-col" style="text-align: center;">\${s.nao_se_aplica}</td>
              <td class="num-col" style="text-align: center;">\${sAvaliados}</td>
              <td style="text-align: center;">
                <span class="badge-meta-taxa \${sBadgeClass}">\${s.taxaMedia.toFixed(2)}%</span>
              </td>
            </tr>
          \`;
        });
        tbodySetores.innerHTML = htmlSetores;

        if (tfootSetores) {
          const mediaTaxaSetor = s_countValidas > 0 ? (s_sumTaxa / s_countValidas).toFixed(2) : '0.00';
          const setFootBadgeClass = mediaTaxaSetor >= 90 ? 'badge-meta-success' : 'badge-meta-danger';
          tfootSetores.innerHTML = \`
            <tr>
              <td>RESULTADO GERAL</td>
              <td class="num-col" style="text-align: center; color:#0f172a;">\${s_sumConf}</td>
              <td class="num-col" style="text-align: center; color:#0f172a;">\${s_sumNaoConf}</td>
              <td class="num-col" style="text-align: center; color:#0f172a;">\${s_sumNA}</td>
              <td class="num-col" style="text-align: center; color:#0f172a;">\${s_sumConf + s_sumNaoConf}</td>
              <td style="text-align: center;">
                <span class="badge-meta-taxa \${setFootBadgeClass}" style="box-shadow: 0 2px 4px rgba(0,0,0,0.1);">\${mediaTaxaSetor}%</span>
              </td>
            </tr>
          \`;
        }
      }`;

content = content.replace(target2, replace2);

fs.writeFileSync(path, content, 'utf8');
console.log('Patched JS table calculations!');
