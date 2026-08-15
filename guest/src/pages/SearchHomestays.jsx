import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import BottomNav from '../components/layout/BottomNav';
import MiniCalendar from '../components/common/MiniCalendar';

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
    <div className="bg-background text-on-background antialiased min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow pt-[88px] pb-24 md:pb-0">
        <section className="max-w-container-max mx-auto px-margin-mobile md:px-gutter pt-12 text-center">
          <h1 className="font-display-lg-mobile text-display-lg-mobile md:font-headline-md md:text-headline-md text-on-surface mb-3">
            Search Homestays
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant mb-10">
            Find an available floating homestay on Loktak Lake.
          </p>
        </section>

        <section className="max-w-container-max mx-auto px-margin-mobile md:px-gutter pb-section-padding">
          <div className="bg-surface rounded-lg shadow-card p-6 md:p-10 grid grid-cols-1 md:grid-cols-2 gap-10">
            {/* Select Date */}
            <div>
              <h2 className="flex items-center gap-2 font-headline-md text-[20px] font-semibold text-on-surface mb-1">
                <span className="material-symbols-outlined">calendar_today</span>
                Select Date
              </h2>
              <p className="font-body-md text-body-md text-on-surface-variant mb-4">
                Choose when you'd like to arrive.
              </p>

              <MiniCalendar selectedDate={selectedDate} onSelect={setSelectedDate} />
            </div>

            {/* Stay Type */}
            <div className="flex flex-col">
              <h2 className="flex items-center gap-2 font-headline-md text-[20px] font-semibold text-on-surface mb-1">
                <span className="material-symbols-outlined">home</span>
                Stay Type
              </h2>
              <p className="font-body-md text-body-md text-on-surface-variant mb-4">
                Select one or both experiences.
              </p>

              <div className="flex flex-col gap-4">
                <button
                  onClick={() => toggleStayType('day')}
                  className={`flex items-center justify-between px-6 py-5 rounded-md border transition-colors text-left ${
                    stayTypes.day
                      ? 'border-primary bg-secondary-container/40'
                      : 'border-outline-variant bg-surface-container-low'
                  }`}
                >
                  <span className="flex items-center gap-3 font-body-lg text-body-lg text-on-surface font-medium">
                    <span className="material-symbols-outlined">wb_sunny</span>
                    Day Stay
                  </span>
                  <span
                    className={`h-5 w-5 rounded-full border-2 ${
                      stayTypes.day ? 'border-primary bg-primary' : 'border-outline-variant'
                    }`}
                  />
                </button>

                <button
                  onClick={() => toggleStayType('night')}
                  className={`flex items-center justify-between px-6 py-5 rounded-md border transition-colors text-left ${
                    stayTypes.night
                      ? 'border-primary bg-secondary-container/40'
                      : 'border-outline-variant bg-surface-container-low'
                  }`}
                >
                  <span className="flex items-center gap-3 font-body-lg text-body-lg text-on-surface font-medium">
                    <span className="material-symbols-outlined">nightlight</span>
                    Night Stay
                  </span>
                  <span
                    className={`h-5 w-5 rounded-full border-2 ${
                      stayTypes.night ? 'border-primary bg-primary' : 'border-outline-variant'
                    }`}
                  />
                </button>
              </div>

              <button
                onClick={handleSearch}
                className="mt-auto pt-8 w-full bg-primary text-on-primary rounded-full px-8 py-4 font-body-md text-body-md font-semibold flex items-center justify-center gap-2 hover:bg-primary/90 transition-colors"
              >
                <span className="material-symbols-outlined filled">search</span>
                Search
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
