import { useState } from 'react';
import { History, X } from 'lucide-react';
import { BLACKSTONE_VERSION, VERSION_HISTORY } from '../version';
import { sound } from '../game/sound';

export function VersionBadge() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        data-testid="version-badge"
        onClick={() => {
          sound.playButton();
          setOpen(true);
        }}
        title="View Blackstone build version & rework notes"
        className="fixed top-2.5 left-3 z-40 flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-gradient-to-r from-[#2e1638] via-[#4a182d] to-[#2d1d12] border border-amber-400/60 text-xs font-mono font-extrabold tracking-wider shadow-[0_0_16px_rgba(168,85,247,0.35),inset_0_1px_0_rgba(255,220,160,0.28)] hover:border-amber-200 hover:brightness-115 transition-all cursor-pointer"
      >
        <History className="w-3.5 h-3.5 text-amber-300 drop-shadow" />
        <span className="bg-gradient-to-r from-amber-200 via-yellow-300 to-rose-200 bg-clip-text text-transparent">
          {BLACKSTONE_VERSION}
        </span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="wood-panel rounded-2xl w-full max-w-lg p-6 space-y-4 border-2 border-amber-500/40 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#4c392c] pb-3">
              <div>
                <h2 className="text-xl font-display font-extrabold text-amber-200 tracking-wide">
                  BLACKSTONE · {BLACKSTONE_VERSION}
                </h2>
                <p className="text-xs text-stone-400">Iterative Rework &amp; Build Log</p>
              </div>
              <button
                type="button"
                aria-label="Close version log"
                onClick={() => setOpen(false)}
                className="w-8 h-8 rounded stone-bevel-btn flex items-center justify-center text-stone-300 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto space-y-4 pr-1">
              {VERSION_HISTORY.map((entry, idx) => (
                <div
                  key={entry.version}
                  className={`p-4 rounded-xl border ${
                    idx === 0
                      ? 'bg-[#211828]/95 border-amber-500/50'
                      : 'bg-[#16111a]/90 border-[#3d2e38]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/40 text-amber-300">
                      {entry.version}
                    </span>
                    <span className="text-xs font-display font-bold text-stone-100">
                      {entry.title}
                    </span>
                  </div>
                  <p className="text-xs text-stone-300 mt-2 leading-relaxed">{entry.summary}</p>
                  <ul className="mt-2.5 space-y-1 text-[11px] text-stone-400 list-disc list-inside">
                    {entry.changes.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
