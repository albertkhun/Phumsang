import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import { getMyHomestays } from '../../api/ownerApi';
import EmptyState from '../../components/common/EmptyState';
import PageHeader from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import { publicListingUrl } from '../../utils/format';
import { PageSkeleton } from '../../components/common/Skeleton';

// Share link & QR: the public listing link, a printable QR code, and sharing.
export default function Share() {
  const [homestays, setHomestays] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    getMyHomestays()
      .then((res) => setHomestays(res.data || []))
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="page text-sm text-red-600">{error}</p>;
  if (!homestays) return <div className="page"><PageSkeleton /></div>;

  return (
    <div className="page">
      <PageHeader
        title="Share link and QR code"
        description="Send your listing to guests so they can book online. Print the QR code for your homestay or use it in posts."
      />
      {homestays.length === 0 && (
        <div className="mt-6">
          <EmptyState
            title="No homestay yet"
            action={
              <Link to="/homestays/new" className="btn-primary">
                <Icon name="add" />
                Add homestay
              </Link>
            }
          />
        </div>
      )}
      <div className="mt-6 grid grid-cols-1 gap-6 2xl:grid-cols-2">
        {homestays.map((h) => (
          <ShareCard key={h._id} homestay={h} />
        ))}
      </div>
    </div>
  );
}

function ShareCard({ homestay }) {
  const url = publicListingUrl(homestay);
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);
  const shareText = `Book ${homestay.title} on Phumsang — a floating homestay on Loktak Lake: ${url}`;

  useEffect(() => {
    QRCode.toDataURL(url, { width: 512, margin: 2, color: { dark: '#D71A27', light: '#ffffff' } })
      .then(setQr)
      .catch(() => setQr(''));
  }, [url]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: homestay.title, text: shareText, url });
      } catch {
        /* cancelled */
      }
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener');
    }
  };

  return (
    <div className="card flex flex-col gap-6 p-5 sm:flex-row md:p-6">
      <div className="flex shrink-0 flex-col items-center gap-3">
        <div className="rounded-lg border border-line bg-white p-2">
          {qr ? (
            <img src={qr} alt={`QR code for ${homestay.title}`} className="h-44 w-44" />
          ) : (
            <div className="h-44 w-44 animate-pulse rounded-md bg-sand-100" />
          )}
        </div>
        {qr && (
          <a
            href={qr}
            download={`${homestay.title.replace(/[^\w]+/g, '-').toLowerCase()}-qr.png`}
            className="link tap inline-flex items-center gap-1.5 text-sm"
          >
            <Icon name="download" size={16} />
            Download PNG
          </a>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-medium text-ink-900">{homestay.title}</h2>
        {homestay.status !== 'active' && (
          <p className="mt-2 flex items-center gap-2 rounded-lg bg-accent-50 px-3 py-2 text-sm text-ink-900">
            <Icon name="visibility_off" size={16} className="text-accent-600" />
            This listing is inactive, so guests can't open it yet
          </p>
        )}
        <label className="field-label mt-4" htmlFor={`share-url-${homestay._id}`}>Public listing link</label>
        <div className="flex gap-2">
          <input
            id={`share-url-${homestay._id}`}
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
            className="input min-w-0 flex-1 bg-sand-50 font-mono text-xs touch:text-base"
          />
          <button type="button" className="btn-primary w-28 shrink-0" onClick={copy}>
            <Icon name={copied ? 'check' : 'content_copy'} />
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={share}>
            <Icon name="share" />
            Share
          </button>
          <a className="btn-secondary" href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer">
            WhatsApp
          </a>
          <a className="btn-ghost" href={url} target="_blank" rel="noreferrer">
            <Icon name="open_in_new" />
            View listing
          </a>
        </div>
      </div>
    </div>
  );
}
