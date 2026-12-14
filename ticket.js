// The preview and the PDF share one high-resolution drawing, including local fonts.
function drawTicket(canvas, name, date, time) {
  const scale = 3;
  canvas.width = 900 * scale;
  canvas.height = 600 * scale;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const ink = '#1b1b1d';
  const paper = '#efefeb';
  const teal = '#36d3c7';

  function label(text, x, y, size, color, weight = 500, family = 'Inter') {
    ctx.fillStyle = color;
    ctx.font = weight + ' ' + size + 'px ' + family + ', sans-serif';
    ctx.fillText(text, x, y);
  }

  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 900, 600);
  ctx.strokeStyle = paper;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(18, 18, 864, 564, 32);
  ctx.stroke();
  label('TELEMORTIS', 50, 93, 34, paper, 700, 'AKONY');
  ctx.fillStyle = teal;
  ctx.beginPath();
  ctx.roundRect(623, 49, 225, 58, 29);
  ctx.fill();
  label('демоталон', 652, 88, 30, ink, 600);

  ctx.strokeStyle = teal;
  ctx.lineWidth = 3;
  for (let layer = 0; layer < 9; layer++) {
    ctx.beginPath();
    for (let x = 0; x <= 796; x++) {
      const u = x / 796;
      const wave = Math.sin(30*u + layer*.23) + .4*Math.cos(50*u + layer*.31);
      ctx.lineTo(52+x, 194 + (layer-4)*5 + Math.sin(Math.PI*u)*wave*40);
    }
    ctx.stroke();
  }

  const words = name.split(/\s+/);
  const lines = [];
  let line = '';
  ctx.font = '700 43px Inter, sans-serif';
  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (line && ctx.measureText(next).width > 792) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  lines.push(line);
  const nameSize = Math.min(43, 125/lines.length);
  ctx.font = '700 ' + nameSize + 'px Inter, sans-serif';
  ctx.fillStyle = paper;
  lines.forEach((text, i) => {
    const center = i - (lines.length - 1)/2;
    ctx.fillText(text, 52, 342 + center*nameSize*1.12, 792);
  });

  ctx.strokeStyle = '#969694';
  ctx.setLineDash([9, 10]);
  ctx.beginPath();
  ctx.moveTo(52, 407);
  ctx.lineTo(848, 407);
  ctx.stroke();
  label('Дата сеанса', 52, 463, 26, teal);
  label('Время', 595, 463, 26, teal);
  label(date, 52, 533, 39, paper, 600);
  label(time, 595, 533, 39, paper, 600);
}

// Single-page PDF with an embedded JPEG. Byte offsets must include the binary stream.
function ticketPdf(jpeg, width, height) {
  const encoder = new TextEncoder();
  const parts = [];
  const offsets = [0];
  let length = 0;
  function append(value) {
    const bytes = typeof value === 'string' ? encoder.encode(value) : value;
    parts.push(bytes);
    length += bytes.length;
  }
  function object(content, stream) {
    offsets.push(length);
    append(offsets.length - 1 + ' 0 obj\n<< ' + content);
    if (stream) {
      append(' /Length ' + stream.length + ' >>\nstream\n');
      append(stream);
      append('\nendstream');
    } else {
      append(' >>');
    }
    append('\nendobj\n');
  }
  append('%PDF-1.4\n%âãÏÓ\n');
  object('/Type /Catalog /Pages 2 0 R');
  object('/Type /Pages /Kids [3 0 R] /Count 1');
  object('/Type /Page /Parent 2 0 R /MediaBox [0 0 540 360] /Resources << /XObject << /Ticket 4 0 R >> >> /Contents 5 0 R');
  object('/Type /XObject /Subtype /Image /Width ' + width + ' /Height ' + height +
    ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode', jpeg);
  object('', encoder.encode('q 540 0 0 360 0 0 cm /Ticket Do Q'));
  const start = length;
  append('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n');
  for (const offset of offsets.slice(1)) {
    append(String(offset).padStart(10, '0') + ' 00000 n \n');
  }
  append('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF\n');
  return new Blob(parts, {type:'application/pdf'});
}

function clearTicket() {
  const link = document.getElementById('download');
  if (link.hasAttribute('href')) URL.revokeObjectURL(link.href);
  link.removeAttribute('href');
}

async function prepareTicket(name, date, time) {
  const preview = document.getElementById('ticket-preview');
  await document.fonts.ready;
  drawTicket(preview, name, date, time);
  const image = await new Promise(resolve => preview.toBlob(resolve, 'image/jpeg', .96));
  const pdf = ticketPdf(new Uint8Array(await image.arrayBuffer()), preview.width, preview.height);
  clearTicket();
  document.getElementById('appointment').textContent = ['Демоталон Telemortis', name, date, time].join(' · ');
  document.getElementById('download').href = URL.createObjectURL(pdf);
}
