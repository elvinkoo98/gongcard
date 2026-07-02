function setupSignaturePad(canvas) {
  const ctx = canvas.getContext('2d');
  let isDrawing = false;
  let dirty = false;

  function drawImage(dataUrl) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!dataUrl) return;

    const image = new Image();
    image.onload = () => ctx.drawImage(image, 0, 0);
    image.src = dataUrl;
  }

  function pointerPosition(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY
    };
  }

  function startDrawing(event) {
    isDrawing = true;
    dirty = true;
    const point = pointerPosition(event);
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
  }

  function draw(event) {
    if (!isDrawing) return;
    const point = pointerPosition(event);
    ctx.lineTo(point.x, point.y);
    ctx.strokeStyle = '#17211d';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  function stopDrawing() {
    isDrawing = false;
  }

  canvas.addEventListener('pointerdown', startDrawing);
  canvas.addEventListener('pointermove', draw);
  canvas.addEventListener('pointerup', stopDrawing);
  canvas.addEventListener('pointerleave', stopDrawing);

  return {
    drawImage,
    clear() {
      dirty = false;
      drawImage('');
    },
    isDirty() {
      return dirty;
    },
    setDirty(value) {
      dirty = Boolean(value);
    },
    getDataUrl() {
      return dirty ? canvas.toDataURL('image/png') : '';
    }
  };
}

export { setupSignaturePad };
