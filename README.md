# Esoteric Calendar & Calculator Dashboard

A futuristic dashboard integrating astronomical positions, calendar events, a gematria calculator, news aggregations, journal keeping, and universal search.

## Features

- **Interactive Calendar:** View date details, day of year (DOY), distance to vernal/autumnal/solstice anchors, and date number equations.
- **Gematria Calculator:** Compute word/phrase values across ciphers (Ordinal, Reduction, Primes, Septenary, Reverse, etc.) and search the local SQLite database for matching terms.
- **Journal App:** Keep a daily diary with astronomical metadata and mood states.
- **Astronomical Wheel:** Visualize celestial alignments, zodiac houses, and planetary transits for any chosen date.
- **Global News:** Aggregated headlines and keyword searches powered by NewsAPI.
- **Academic Research:** Query arXiv for latest academic and esoteric papers.
- **Universal Search:** Unified search query over your journal database, historical archives, and cached news stories.

## Requirements

- Python 3.12+ (tested with 3.14)
- Node.js (for frontend Three.js package installation)

## Setup & Running

1. **Clone & Navigate:**
   ```bash
   cd calendar-dashboard
   ```

2. **Configure Environment:**
   Create a `.env` file in the root directory (one is pre-configured for your local environment):
   ```ini
   GOOGLE_API_KEY=your_gemini_key
   NEWSAPI_KEY=your_news_key
   NYT_API_KEY=your_nyt_key
   ```

3. **Install Dependencies:**
   ```bash
   python -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   npm install
   ```

4. **Launch the Server:**
   ```bash
   python run.py
   ```

5. **Open Browser:**
   Open [http://127.0.0.1:5000](http://127.0.0.1:5000) in your web browser.
