import { FormEvent, useState } from 'react';

type SearchResult = { hotel: { hotelId: string; name: string; price: number; supplier: string }; supplier: string };

export function App() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState('');
  const [controller, setController] = useState<AbortController | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const abortController = new AbortController();
    setController(abortController);
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const response = await fetch('/api/search-hotels', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: abortController.signal,
        body: JSON.stringify({ city: form.get('city'), checkIn: form.get('checkIn'), checkOut: form.get('checkOut') }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Hotel search failed. Please try again.');
      setResult(data as SearchResult);
    } catch (reason) {
      if (reason instanceof Error && reason.name !== 'AbortError') setError(reason.message);
    } finally { setLoading(false); setController(null); }
  }

  return <main className="page">
    <section className="card">
      <p className="eyebrow">TRAVEL SMARTER</p>
      <h1>Find your stay</h1>
      <p className="intro">Compare live mock rates from two hotel suppliers.</p>
      <form onSubmit={submit}>
        <label>City<input name="city" placeholder="e.g. London" required maxLength={100} /></label>
        <div className="dates">
          <label>Check-in<input type="date" name="checkIn" required /></label>
          <label>Check-out<input type="date" name="checkOut" required /></label>
        </div>
        <button disabled={loading}>{loading ? 'Searching suppliers…' : 'Search hotels'}</button>
        {loading && <button type="button" className="cancel" onClick={() => controller?.abort()}>Cancel search</button>}
      </form>
      {error && <div className="message error" role="alert">{error}</div>}
      {result && <div className="message result" role="status">
        <p className="eyebrow">BEST AVAILABLE RATE · {result.supplier}</p>
        <h2>{result.hotel.name}</h2>
        <p className="price">${result.hotel.price.toFixed(2)} <span>/ night</span></p>
      </div>}
    </section>
  </main>;
}
