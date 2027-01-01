import { useCallback, useEffect, useState } from 'react';
import { getReport } from '../../api/adminApi';
import { CardSkeleton } from '../../components/common/Skeleton';
import { Page, Tabs, Toolbar, DateRange, Notice } from '../../components/ui';
import { Summary, MonthlyChart, ReportTable, PRESETS } from '../../components/reports/ReportView';
import { downloadFile } from '../../utils/download';

export default function Reports() {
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
      await downloadFile('/admin/reports', { ...range, format }, `phumsang-report-${range.from}-to-${range.to}.${format}`);
    } catch (err) {
      setError(err.message || 'Export failed.');
    } finally {
      setExporting('');
    }
  };

  return (
    <Page
      title="Reports"
      subtitle="Counts bookings by the day they were confirmed, not the day of the stay."
      actions={
        <>
          <button type="button" className="btn-secondary" disabled={!!exporting} onClick={() => exportAs('xlsx')}>
            {exporting === 'xlsx' ? 'Exporting…' : 'Export to Excel'}
          </button>
          <button type="button" className="btn-secondary" disabled={!!exporting} onClick={() => exportAs('pdf')}>
            {exporting === 'pdf' ? 'Exporting…' : 'Export to PDF'}
          </button>
        </>
      }
    >
      <Tabs
        label="Period"
        value={preset}
        onChange={choose}
        options={[{ value: 'month', label: 'This month' }, { value: 'quarter', label: 'Last 3 months' }, { value: 'year', label: 'Last 12 months' }, { value: 'custom', label: 'Custom' }]}
      />
      {preset === 'custom' && (
        <Toolbar>
          <DateRange
            label="Confirmed"
            from={range.from}
            to={range.to}
            onFrom={(from) => setRange((r) => ({ ...r, from }))}
            onTo={(to) => setRange((r) => ({ ...r, to }))}
          />
        </Toolbar>
      )}

      {error && <div className="mt-4"><Notice tone="bad">{error}</Notice></div>}
      {loading && !report && <div className="mt-4"><CardSkeleton /></div>}
      {report && (
        <div className={`mt-4 flex flex-col gap-4 md:gap-5 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          <Summary summary={report.summary} />
          <MonthlyChart rows={report.sections.find((s) => s.key === 'monthly').rows} />
          {report.sections.map((s) => <ReportTable key={s.key} section={s} />)}
        </div>
      )}
    </Page>
  );
}
