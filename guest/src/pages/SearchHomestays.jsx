import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import MiniCalendar from '../components/common/MiniCalendar';
import { PageHeader } from '../components/common/PageBits';

function toISODate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function SearchHomestays() {
  const navigate = useNavigate();

  const [selectedDate, setSelectedDate] = useState(new Date());
  const [stayTypes, setStayTypes] = useState({ day: false, night: false });

  const toggleStayType = (key) => {
    setStayTypes((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSearch = () => {
    const types = Object.entries(stayTypes)
      .filter(([, v]) => v)
      .map(([k]) => k);
    const params = new URLSearchParams();
    params.set('date', toISODate(selectedDate));
    if (types.length) params.set('types', types.join(','));
    navigate(`/search/results?${params.toString()}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-background text-on-background antialiased">
      <Header />
      <main className="flex-grow pb-24 pt-[72px] md:pb-0">
        <section className="mx-auto max-w-container-max px-margin-mobile pb-section-padding pt-12 md:px-gutter md:pt-20">
          <PageHeader eyebrow="Plan your stay" title={<>When will you <em>arrive?</em></>} text="Find an available floating homestay on Loktak Lake." />

          <div className="card grid grid-cols-1 overflow-hidden md:grid-cols-[1.1fr_1fr]">
            {/* Select Date */}
            <div className="border-b border-outline-variant/70 p-6 md:border-b-0 md:border-r md:p-10">
              <p className="mb-1 text-[15px] text-tertiary font-bold">Step 01</p>
              <h2 className="mb-1 font-headline-md text-[24px] font-bold text-on-surface">Select a date</h2>
              <p className="mb-6 font-body-md text-[15px] text-on-surface-variant">Choose when you'd like to arrive.</p>

              <MiniCalendar selectedDate={selectedDate} onSelect={setSelectedDate} className="!border-0 !p-0 !shadow-none" />
            </div>

            {/* Stay Type */}
            <div className="flex flex-col bg-surface-container-low/50 p-6 md:p-10">
              <p className="mb-1 text-[15px] text-tertiary font-bold">Step 02</p>
              <h2 className="mb-1 font-headline-md text-[24px] font-bold text-on-surface">Choose your stay</h2>
              <p className="mb-6 font-body-md text-[15px] text-on-surface-variant">Select one or both experiences.</p>

              <div className="flex flex-col gap-3">
                {[
                  ['day', 'Day Stay', 'light_mode', 'Spend the day on the water'],
                  ['night', 'Night Stay', 'dark_mode', 'Sleep on the lake overnight'],
                ].map(([key, label, icon, hint]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={stayTypes[key]}
                    onClick={() => toggleStayType(key)}
                    className={`flex items-center gap-4 rounded-md border px-5 py-4 text-left transition-all ${
                      stayTypes[key]
                        ? 'border-primary bg-surface-bright shadow-soft ring-1 ring-primary'
                        : 'border-outline-variant bg-surface-bright hover:border-on-surface/30'
                    }`}
                  >
                    <span
                      className={`flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full ${
                        stayTypes[key] ? 'bg-primary text-on-primary' : 'bg-surface-container text-on-surface-variant'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[22px]">{icon}</span>
                    </span>
                    <span className="flex-1">
                      <span className="block font-body-lg text-[16px] font-semibold text-on-surface">{label}</span>
                      <span className="block font-body-md text-[13px] text-on-surface-variant">{hint}</span>
                    </span>
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition-colors ${
                        stayTypes[key] ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant'
                      }`}
                    >
                      {stayTypes[key] && <span className="material-symbols-outlined text-[16px]">check</span>}
                    </span>
                  </button>
                ))}
              </div>

              <button type="button" onClick={handleSearch} className="btn-accent mt-8 w-full py-4 text-[16px] md:mt-auto">
                <span className="material-symbols-outlined text-[20px]">search</span>
                Search homestays
              </button>
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <div className="h-16 md:hidden" />
      <BottomNav />
    </div>
  );
}
