import { useCallback, useEffect, useState } from 'react';
import { getReport } from '../../api/ownerApi';
import Loader from '../../components/common/Loader';
import PageHeader from '../../components/common/PageHeader';
import Icon from '../../components/common/Icon';
import { SummaryCards, MonthlyChart, ReportTable, PRESETS } from '../../components/reports/ReportView';
import { downloadFile } from '../../utils/download';
import { usePlanReadOnly } from '../../components/common/ProGate';

const OPTIONS = [
  { value: 'month', label: 'This month' },
  { value: 'quarter', label: 'Last 3 months' },
  { value: 'year', label: 'Last 12 months' },
  { value: 'custom', label: 'Custom' },
];

// Reports: bookings, monthly, customers, payments & payouts, offline bookings.
export default function Reports() {
  // View-only after Pro ends: exports are a Pro feature.
  const readOnly = usePlanReadOnly();
  const [preset, setPreset] = useState('year');
  const [range, setRange] = useState(PRESETS.year());
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    getReport(range)
      .then((res) => setReport(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [range]);
  useEffect(load, [load]);

  const choose = (p) => {
    setPreset(p);
    if (PRESETS[p]) setRange(PRESETS[p]());
  };
  const exportAs = async (format) => {
    setExporting(format);
    try {
      await downloadFile('/owner/reports', { ...range, format }, `phumsang-owner-report-${range.from}-to-${range.to}.${format}`);
    } catch (err) {
      setError(err.message || 'Export failed.');
    } finally {
      setExporting('');
    }
  };

  return (
    <div className="page">
      <PageHeader
        title="Reports"
        description="Bookings confirmed in the selected period, including payouts from Phumsang"
        actions={
          <>
            <button className="btn-secondary" disabled={!!exporting || readOnly} onClick={() => exportAs('xlsx')}>
              <Icon name="download" />
              {exporting === 'xlsx' ? 'Exporting' : 'Export Excel'}
            </button>
            <button className="btn-secondary" disabled={!!exporting || readOnly} onClick={() => exportAs('pdf')}>
              <Icon name="download" />
              {exporting === 'pdf' ? 'Exporting' : 'Export PDF'}
            </button>
          </>
        }
      />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <div className="segmented max-w-full overflow-x-auto" role="tablist" aria-label="Period">
          {OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              role="tab"
              aria-selected={preset === o.value}
              onClick={() => choose(o.value)}
              className={`segmented-item ${preset === o.value ? 'segmented-item-active' : ''}`}
            >
              {o.label}
            </button>
          ))}
        </div>
        {preset === 'custom' && (
          <div className="flex w-full items-center gap-2 text-sm md:w-auto">
            <input
              type="date"
              aria-label="From"
              value={range.from}
              onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))}
              className="input h-10 w-auto min-w-0 flex-1 touch:h-11 touch:px-3 md:flex-none"
            />
            <span className="text-ink-500">to</span>
            <input
              type="date"
              aria-label="To"
              value={range.to}
              onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))}
              className="input h-10 w-auto min-w-0 flex-1 touch:h-11 touch:px-3 md:flex-none"
            />
          </div>
        )}
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {loading && !report && <Loader label="Building report" />}
      {report && (
        <div className={`mt-6 flex flex-col gap-6 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          <SummaryCards summary={report.summary} />
          <MonthlyChart rows={report.sections.find((s) => s.key === 'monthly').rows} />
          {report.sections.map((s) => (
            <ReportTable key={s.key} section={s} />
          ))}
        </div>
      )}
    </div>
  );
}
