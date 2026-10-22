const originalBeforePrint = window.onbeforeprint;
window.addEventListener('beforeprint', () => {
    try {
        const chart = window.myTempChart;
        if (chart) {
            const base64 = chart.toBase64Image('image/png', 1);
            let img = document.getElementById('tempChartImg');
            if (!img) {
                img = document.createElement('img');
                img.id = 'tempChartImg';
                img.className = 'print-only-chart';
                const canvas = document.getElementById('tempChart');
                canvas.parentNode.insertBefore(img, canvas);
            }
            img.src = base64;
        }
    } catch(e) {
        console.error('Erro no beforeprint do chart:', e);
    }
});
