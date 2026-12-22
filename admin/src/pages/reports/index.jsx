import { useCallback, useEffect, useState } from 'react';
import { getReport } from '../../api/adminApi';
import Loader from '../../components/common/Loader';
import { Page, FilterPills, Notice } from '../../components/ui';
import Icon from '../../components/common/Icon';
import { SummaryCards, MonthlyChart, ReportTable, PRESETS } from '../../components/reports/ReportView';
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
      subtitle="Bookings confirmed in the selected period."
      actions={
        <>
          <button className="btn-secondary" disabled={!!exporting} onClick={() => exportAs('xlsx')}>
            <Icon name="table_view" />{exporting === 'xlsx' ? 'Exporting' : 'Excel'}</button>
          <button className="btn-secondary" disabled={!!exporting} onClick={() => exportAs('pdf')}>
            <Icon name="picture_as_pdf" />{exporting === 'pdf' ? 'Exporting' : 'PDF'}</button>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <FilterPills
          value={preset}
          onChange={choose}
          options={[{ value: 'month', label: 'This month' }, { value: 'quarter', label: 'Last 3 months' }, { value: 'year', label: 'Last 12 months' }, { value: 'custom', label: 'Custom' }]}
        />
        {preset === 'custom' && (
          <div className="flex items-center gap-2 text-sm">
            <input type="date" aria-label="From" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} className="input h-10 w-auto px-3" />
            <span className="text-ink-500">to</span>
            <input type="date" aria-label="To" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} className="input h-10 w-auto px-3" />
          </div>
        )}
      </div>

      {error && <div className="mt-4"><Notice tone="red">{error}</Notice></div>}
      {loading && !report && <Loader label="Building report..." />}
      {report && (
        <div className={`mt-5 flex flex-col gap-5 ${loading ? 'opacity-60' : ''}`}>
          <SummaryCards summary={report.summary} />
          <MonthlyChart rows={report.sections.find((s) => s.key === 'monthly').rows} />
          {report.sections.map((s) => <ReportTable key={s.key} section={s} />)}
        </div>
      )}
    </Page>
  );
}
