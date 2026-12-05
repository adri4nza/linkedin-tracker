import { useState, useMemo, useRef, useEffect } from 'react';
import { Loader2, AlertCircle, Trophy } from 'lucide-react';
import MiniCalendar from '../components/MiniCalendar/MiniCalendar';
import MonthlyTally from '../components/MonthlyTally/MonthlyTally';
import DonutChart from '../components/DonutChart/DonutChart';
import DailyResultsDrawer from '../components/DailyResultsDrawer/DailyResultsDrawer';
import ScoreBreakdownDrawer from '../components/ScoreBreakdownDrawer/ScoreBreakdownDrawer';
import GameDotRow from '../components/GameDotRow/GameDotRow';
import { useGamesData, getActiveCsvUrl } from '../hooks/useGamesData';
import { computeDailyOutcomes, computeMonthlyTally } from '../utils/dayWins';
import { usePlayerColors, TIE_COLOUR } from '../hooks/usePlayerColors';

const CSV_URL = getActiveCsvUrl();


// ── Date / time helpers ────────────────────────────────────────────────────
const MONTH_NAMES_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function formatDisplayDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  return `${MONTH_NAMES_SHORT[month - 1]} ${day}, ${year}`;
}

export default function DashboardPage() {
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [scoreSelection, setScoreSelection] = useState<{
    player: string;
    playerColor: string;
    score: string;
    dates: string[];
  } | null>(null);
  const [excludeMiniSudoku, setExcludeMiniSudoku] = useState(false);
  const carouselRef = useRef<HTMLDivElement>(null);

  // Month/year currently visible in the MiniCalendar, kept in sync via its
  // onMonthChange callback. Initialised to the current system month/year so the
  // first render's tally already matches the calendar's default month.
  const now = new Date();
  const [visibleMonth, setVisibleMonth] = useState(now.getMonth());
  const [visibleYear, setVisibleYear] = useState(now.getFullYear());

  const { data, isLoading, error } = useGamesData(CSV_URL);
  const { colors } = usePlayerColors();

  // When the toggle is active, strip Mini Sudoku records before computing
  // daily outcomes. Same data pipeline, different input — no logic changes.
  const activeData = useMemo(
    () => excludeMiniSudoku
      ? data.filter((r) => r.Juego?.trim() !== 'Mini Sudoku')
      : data,
    [data, excludeMiniSudoku],
  );

  // ── Single source of truth: per-day outcomes (días ganados) ──────────────
  const outcomes = useMemo(
    () => computeDailyOutcomes(activeData, colors, excludeMiniSudoku),
    [activeData, colors, excludeMiniSudoku],
  );

  // ── Derive calendar colours + donut data + carousel cards from outcomes ───
  const { winRateData, dateColorMap, dailyCards } = useMemo(() => {
    const dateColorMap = new Map<string, string>();
    const fBreakdown: Record<string, string[]> = {};
    const eBreakdown: Record<string, string[]> = {};
    const tieBreakdown: Record<string, string[]> = {};
    let franciscoDays = 0, enriqueDays = 0, tieDays = 0;
    const dailyCardsRaw: Array<{ fecha: string; winner: string; score: string; color: string }> = [];

    for (const o of outcomes) {
      // Every dated outcome (including 'excluded', painted as tie) colours the day.
      dateColorMap.set(o.fecha, o.color);
      if (o.outcome === 'excluded') continue; // painted tie, never counted

      const scoreKey = `${Math.max(o.franciscoWins, o.enriqueWins)}-${Math.min(o.franciscoWins, o.enriqueWins)}`;
      if (o.outcome === 'francisco') {
        franciscoDays++;
        (fBreakdown[scoreKey] ??= []).push(o.fecha);
        dailyCardsRaw.push({ fecha: o.fecha, winner: 'Francisco', score: `${o.franciscoWins} - ${o.enriqueWins}`, color: colors.francisco });
      } else if (o.outcome === 'enrique') {
        enriqueDays++;
        (eBreakdown[scoreKey] ??= []).push(o.fecha);
        dailyCardsRaw.push({ fecha: o.fecha, winner: 'Enrique', score: `${o.enriqueWins} - ${o.franciscoWins}`, color: colors.enrique });
      } else {
        tieDays++;
        (tieBreakdown[scoreKey] ??= []).push(o.fecha);
        dailyCardsRaw.push({ fecha: o.fecha, winner: 'Tie', score: `${o.franciscoWins} - ${o.enriqueWins}`, color: TIE_COLOUR });
      }
    }

    const winRateData = [
      { name: 'Francisco', value: franciscoDays, color: colors.francisco, breakdown: fBreakdown },
      { name: 'Enrique',   value: enriqueDays,   color: colors.enrique,   breakdown: eBreakdown },
      { name: 'Empates',   value: tieDays,        color: TIE_COLOUR,       breakdown: tieBreakdown },
    ].filter((e) => e.value > 0);

    const dailyCards = dailyCardsRaw.sort((a, b) => a.fecha.localeCompare(b.fecha));

    return { winRateData, dateColorMap, dailyCards };
  }, [outcomes, colors]);

  // ── Monthly tally for the month currently visible in the calendar ─────────
  const tally = useMemo(
    () => computeMonthlyTally(outcomes, visibleMonth, visibleYear),
    [outcomes, visibleMonth, visibleYear],
  );

  // Auto-scroll carousel to the rightmost (most recent) card
  useEffect(() => {
    if (carouselRef.current && dailyCards.length > 0) {
      carouselRef.current.scrollLeft = carouselRef.current.scrollWidth;
    }
  }, [dailyCards]);

  // Derive the set of dates that have any records (for handleDayClick check)
  const datesWithData = useMemo(() => new Set(dateColorMap.keys()), [dateColorMap]);

  function handleDayClick(day: number, month: number, year: number) {
    const mm  = String(month + 1).padStart(2, '0');
    const dd  = String(day).padStart(2, '0');
    const iso = `${year}-${mm}-${dd}`;
    if (datesWithData.has(iso)) setSelectedDate(iso);
  }

  // ── Loading state ────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-slate-400">
        <Loader2 size={32} className="animate-spin text-blue-400" />
        <p className="text-sm font-medium">Loading game data…</p>
      </div>
    );
  }

  // ── Error state ──────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-center">
        <AlertCircle size={32} className="text-red-400" />
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">Failed to load data</p>
        <p className="text-xs text-slate-400 max-w-xs">{error}</p>
      </div>
    );
  }

  return (
    <>
      {/* ── Mini Sudoku exclusion toggle ── */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setExcludeMiniSudoku((v) => !v)}
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-300 active:scale-95 ${
            excludeMiniSudoku
              ? 'bg-amber-500/10 border-amber-500/40 text-amber-600 dark:text-amber-400'
              : 'bg-white/60 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-700/50 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600'
          }`}
        >
          <span className={`w-2 h-2 rounded-full shrink-0 transition-colors duration-300 ${
            excludeMiniSudoku ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-600'
          }`} />
          Sin Mini Sudoku
        </button>

        {excludeMiniSudoku && (
          <span className="text-[10px] font-semibold text-amber-500/80 uppercase tracking-widest">
            Modo hipotético
          </span>
        )}
      </div>

      {/* Daily Results Carousel – newest first */}
      <div ref={carouselRef} className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-2 hide-scrollbar">
        {dailyCards.length === 0 ? (
          <div className="snap-center min-w-full bg-white/60 dark:bg-slate-900/40 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-slate-200/60 dark:border-slate-700/50 shrink-0 transition-colors duration-300">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 bg-slate-100/60 dark:bg-slate-800/60">
                <Trophy size={26} className="text-slate-300" />
              </div>
              <p className="text-sm font-medium text-slate-400">No games played yet</p>
            </div>
          </div>
        ) : (
          dailyCards.map((card) => {
            const dateRecords = data.filter((r) => r.Fecha?.trim() === card.fecha);
            return (
              <button
                key={card.fecha}
                onClick={() => setSelectedDate(card.fecha)}
                className="snap-center min-w-full bg-white/60 dark:bg-slate-900/40 backdrop-blur-sm rounded-2xl p-4 shadow-sm border border-slate-200/60 dark:border-slate-700/50 shrink-0 transition-all duration-300 hover:border-slate-300/70 dark:hover:border-slate-600/50 active:scale-[0.98] text-left"
              >
                {/* Top row: trophy icon + winner label */}
                <div className="flex items-center gap-3 mb-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: card.color + '26' }}
                  >
                    <Trophy size={20} style={{ color: card.color }} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">
                      {formatDisplayDate(card.fecha)}
                    </p>
                    {card.winner === 'Tie' ? (
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        Tied today{' '}
                        <span style={{ color: card.color }}>{card.score}</span>
                      </p>
                    ) : (
                      <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        <span className="winner-glow" style={{ color: card.color, ['--glow' as string]: card.color }}>
                          {card.winner}
                        </span>{' '}
                        won{' '}
                        <span style={{ color: card.color }}>{card.score}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Bottom row: game logos + winner dots */}
                <GameDotRow
                  dateRecords={dateRecords}
                  franciscoColor={colors.francisco}
                  enriqueColor={colors.enrique}
                  tieColor={TIE_COLOUR}
                  size="sm"
                />
              </button>
            );
          })
        )}
      </div>
      <div className="space-y-2">
        <MonthlyTally tally={tally} colors={colors} />
        <MiniCalendar
          datesWithData={datesWithData}
          dateColorMap={dateColorMap}
          onDayClick={handleDayClick}
          onMonthChange={(m, y) => { setVisibleMonth(m); setVisibleYear(y); }}
        />
      </div>
      <DonutChart
        data={winRateData.length ? winRateData : undefined}
        onScoreSelect={(player, playerColor, score, dates) =>
          setScoreSelection({ player, playerColor, score, dates })
        }
      />

      {/* Drawer 1 — Score breakdown (DonutChart → this) */}
      <ScoreBreakdownDrawer
        isOpen={scoreSelection !== null}
        onClose={() => setScoreSelection(null)}
        player={scoreSelection?.player ?? ''}
        playerColor={scoreSelection?.playerColor ?? ''}
        score={scoreSelection?.score ?? ''}
        dates={scoreSelection?.dates ?? []}
        data={data}
        onDateSelect={(fecha) => {
          // Keep ScoreBreakdownDrawer open in the background — just open daily drawer on top.
          setSelectedDate(fecha);
        }}
      />

      {/* Drawer 2 — Daily results (ScoreBreakdownDrawer card → this) */}
      <DailyResultsDrawer
        isOpen={selectedDate !== null}
        onClose={() => {
          setSelectedDate(null);
          // If coming from ScoreBreakdownDrawer, closing ✕ dismisses everything.
          setScoreSelection(null);
        }}
        onBack={
          // Only show the back arrow when this drawer was opened from ScoreBreakdownDrawer.
          scoreSelection !== null
            ? () => setSelectedDate(null)   // close daily drawer; score drawer resurfaces
            : undefined
        }
        selectedDate={selectedDate}
        data={data}
      />
    </>
  );
}
