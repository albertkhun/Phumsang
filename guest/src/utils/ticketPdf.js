// Turns the rendered <BookingTicket> node into a one-page PDF and downloads
// it. The libraries load only when a guest asks for the ticket.

function imagesLoaded(node) {
  const pending = [...node.querySelectorAll('img')]
    .filter((img) => !img.complete)
    .map((img) => new Promise((resolve) => {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
    }));
  return Promise.all(pending);
}

export async function downloadTicketPdf(node, bookingId) {
  const [{ toJpeg }, { jsPDF }] = await Promise.all([import('html-to-image'), import('jspdf')]);

  if (document.fonts?.ready) await document.fonts.ready;
  await imagesLoaded(node);

  const width = node.offsetWidth;
  const height = node.offsetHeight;
  const image = await toJpeg(node, {
    width,
    height,
    pixelRatio: 3,
    quality: 0.95,
    backgroundColor: '#ffffff',
    cacheBust: false,
  });

  // 1 CSS px = 0.75 pt, so the page is exactly the ticket's size.
  const w = width * 0.75;
  const h = height * 0.75;
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: [w, h], compress: true });
  pdf.addImage(image, 'JPEG', 0, 0, w, h);
  pdf.setProperties({ title: `Phumsang booking ${bookingId}` });
  pdf.save(`Phumsang-Ticket-${bookingId}.pdf`);
}

// Loads an image into a data URL so the export never trips over CORS.
// Resolves to null when it can't be fetched.
export async function toDataUrl(url) {
  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}
