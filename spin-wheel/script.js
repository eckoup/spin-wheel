// Edit these sample prizes to match your boss's rewards.
const prizes = ['Prize 1', 'Prize 2', 'Prize 3', 'Prize 4', 'Prize 5', 'Prize 6'];
const colors = ['#be185d', '#1d4ed8', '#047857', '#b45309', '#6d28d9', '#0e7490'];
const wheel = document.querySelector('#wheel');
const ctx = wheel.getContext('2d');
const form = document.querySelector('#spin-form');
const employee = document.querySelector('#employee');
const button = document.querySelector('#spin-button');
const result = document.querySelector('#result');
const history = document.querySelector('#history');
const slice = 360 / prizes.length;
let rotation = 0;
let spinning = false;
let records = [];
try { records = JSON.parse(localStorage.getItem('spin-history') || '[]'); if (!Array.isArray(records)) records = []; } catch { records = []; }

function drawWheel() {
  const radius = wheel.width / 2;
  prizes.forEach((prize, i) => {
    const start = (i * slice - 90) * Math.PI / 180;
    const end = start + slice * Math.PI / 180;
    ctx.beginPath();
    ctx.moveTo(radius, radius);
    ctx.arc(radius, radius, radius, start, end);
    ctx.closePath();
    ctx.fillStyle = colors[i % colors.length];
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.save();
    ctx.translate(radius, radius);
    ctx.rotate((start + end) / 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(prize, radius - 25, 0, radius - 55);
    ctx.restore();
  });
}

function renderHistory() {
  history.replaceChildren();
  records.forEach(record => {
    const row = history.insertRow();
    [record.name, record.prize, new Date(record.created_at).toLocaleString()].forEach(value => {
      row.insertCell().textContent = value;
    });
  });
}

// Replace this function with a Supabase insert when the database is ready.
async function saveSpin(record) {
  records.unshift(record);
  renderHistory();
  localStorage.setItem('spin-history', JSON.stringify(records));
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const name = employee.value.trim();
  if (!name || spinning) return;
  spinning = true;
  button.disabled = true;
  employee.disabled = true;
  result.textContent = 'Spinning…';
  const winner = Math.floor(Math.random() * prizes.length);
  const target = (360 - (winner + 0.5) * slice) % 360;
  const delta = (target - rotation % 360 + 360) % 360;
  rotation += 360 * 5 + delta;
  wheel.style.transform = `rotate(${rotation}deg)`;
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 30 : 4100;
  setTimeout(async () => {
    const record = { name, prize: prizes[winner], created_at: new Date().toISOString() };
    result.textContent = `${name} won ${record.prize}!`;
    try { await saveSpin(record); } catch { result.textContent += ' (History could not be saved permanently.)'; }
    spinning = false;
    button.disabled = false;
    employee.disabled = false;
  }, duration);
});

drawWheel();
renderHistory();
