import { htmlPage } from "./styles.js";
import {
	formatCurrency,
	formatNumber,
	formatPercent,
	escapeHtml,
} from "./utils.js";

interface CandleData {
	timestamp?: string;
	open?: number;
	high?: number;
	low?: number;
	close?: number;
	volume?: number;
	[key: string]: unknown;
}

export function renderChartView(
	symbol: string,
	candles: CandleData[],
	period: string,
): string {
	const candlesJson = JSON.stringify(candles.slice(-100));

	const body = `
  <div class="card">
    <div class="flex-between mb-4">
      <div>
        <h1 style="margin:0">${escapeHtml(symbol)}</h1>
        <span class="text-sm text-muted">${escapeHtml(period)} • ${candles.length} candlesticks</span>
      </div>
      <div style="display:flex;gap:4px">
        <span class="badge badge-blue">1m</span>
        <span class="badge badge-blue">5m</span>
        <span class="badge badge-blue">15m</span>
        <span class="badge badge-green">1D</span>
        <span class="badge badge-blue">1W</span>
        <span class="badge badge-blue">1M</span>
      </div>
    </div>

    <div id="chart" style="width:100%;height:400px;background:#0f172a;border-radius:8px;position:relative;overflow:hidden">
      <!-- Canvas-based candlestick chart will render here -->
      <canvas id="candlestickCanvas" style="width:100%;height:100%"></canvas>
    </div>

    ${
			candles.length > 0
				? (
						() => {
							const latest = candles[candles.length - 1];
							if (!latest.close) return "";
							const high = Math.max(...candles.map((c) => c.high ?? 0));
							const low = Math.min(...candles.map((c) => c.low ?? Infinity));
							const vol = candles.reduce((s, c) => s + (c.volume ?? 0), 0);
							const avgVol = Math.round(vol / candles.length);
							return `
    <div class="grid-4 mt-4">
      <div class="stat">
        <div class="stat-label">Latest Close</div>
        <div class="stat-value">${formatCurrency(latest.close)}</div>
      </div>
      <div class="stat">
        <div class="stat-label">Period High</div>
        <div class="stat-value" style="color:#22c55e">${formatCurrency(high)}</div>
      </div>
      <div class="stat">
        <div class="stat-label">Period Low</div>
        <div class="stat-value" style="color:#ef4444">${formatCurrency(low)}</div>
      </div>
      <div class="stat">
        <div class="stat-label">Avg Volume</div>
        <div class="stat-value">${formatNumber(avgVol)}</div>
      </div>
    </div>`;
						}
					)()
				: ""
		}

    <div class="card" style="margin-top:16px;text-align:center">
      <p class="text-sm text-muted">Chart data from Longbridge • ${candles.length} data points</p>
    </div>
  </div>

  <script>
    (function() {
      const candles = ${candlesJson};
      if (candles.length === 0) return;

      const canvas = document.getElementById('candlestickCanvas');
      const ctx = canvas.getContext('2d');

      function resize() {
        const rect = canvas.parentElement.getBoundingClientRect();
        canvas.width = rect.width * devicePixelRatio;
        canvas.height = rect.height * devicePixelRatio;
        ctx.scale(devicePixelRatio, devicePixelRatio);
        draw(rect.width, rect.height);
      }

      function draw(w, h) {
        const pad = { top: 20, right: 20, bottom: 50, left: 60 };
        const chartW = w - pad.left - pad.right;
        const chartH = h - pad.top - pad.bottom;

        const prices = candles.flatMap(c => [c.high ?? 0, c.low ?? 0]);
        const minPrice = Math.min(...prices);
        const maxPrice = Math.max(...prices);
        const priceRange = maxPrice - minPrice || 1;
        const vols = candles.map(c => c.volume ?? 0);
        const maxVol = Math.max(...vols) || 1;

        ctx.clearRect(0, 0, w, h);

        // Background grid
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1;
        ctx.font = '11px -apple-system, sans-serif';
        ctx.fillStyle = '#64748b';

        for (let i = 0; i <= 5; i++) {
          const y = pad.top + (chartH / 5) * i;
          ctx.beginPath();
          ctx.moveTo(pad.left, y);
          ctx.lineTo(w - pad.right, y);
          ctx.stroke();
          const price = maxPrice - (priceRange / 5) * i;
          ctx.fillText(formatPrice(price), 4, y + 4);
        }

        const candleW = Math.max(2, chartW / candles.length - 1);
        const halfW = Math.max(1, candleW / 2 - 1);

        candles.forEach((c, i) => {
          const x = pad.left + (chartW / candles.length) * i + (chartW / candles.length - candleW) / 2;
          const open = c.open ?? 0;
          const close = c.close ?? 0;
          const high = c.high ?? 0;
          const low = c.low ?? 0;
          const vol = c.volume ?? 0;

          const isGreen = close >= open;
          const color = isGreen ? '#22c55e' : '#ef4444';

          // Volume bar
          const volH = (vol / maxVol) * (chartH * 0.2);
          const volY = h - pad.bottom + 10;
          ctx.fillStyle = color + '40';
          ctx.fillRect(x, volY - volH, candleW, volH);

          // Wick
          const highY = pad.top + (1 - (high - minPrice) / priceRange) * chartH;
          const lowY = pad.top + (1 - (low - minPrice) / priceRange) * chartH;
          const openY = pad.top + (1 - (open - minPrice) / priceRange) * chartH;
          const closeY = pad.top + (1 - (close - minPrice) / priceRange) * chartH;

          ctx.strokeStyle = color;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x + halfW, highY);
          ctx.lineTo(x + halfW, Math.min(openY, closeY));
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(x + halfW, Math.max(openY, closeY));
          ctx.lineTo(x + halfW, lowY);
          ctx.stroke();

          // Body
          ctx.fillStyle = color;
          ctx.fillRect(x, Math.min(openY, closeY), candleW, Math.abs(closeY - openY) || 1);

          // X-axis labels
          if (i % Math.max(1, Math.floor(candles.length / 8)) === 0) {
            ctx.fillStyle = '#64748b';
            ctx.font = '10px -apple-system, sans-serif';
            const ts = c.timestamp || '';
            ctx.fillText(ts.slice(5, 16), x, h - pad.bottom + 30);
          }
        });
      }

      function formatPrice(p) {
        return p >= 1000 ? p.toFixed(2) : p >= 10 ? p.toFixed(2) : p.toFixed(4);
      }

      window.addEventListener('resize', resize);
      resize();
    })();
  </script>`;

	return htmlPage(`${symbol} Chart`, body);
}
