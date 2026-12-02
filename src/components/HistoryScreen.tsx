import React from 'react';
import { MatchRecord } from '../types/game';
import { sound } from '../services/sound';
import { History, Trash2 } from 'lucide-react';

interface HistoryScreenProps {
  history: MatchRecord[];
  onClearHistory: () => void;
}

export const HistoryScreen: React.FC<HistoryScreenProps> = ({
  history,
  onClearHistory
}) => {
  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-200">
      <div className="card-3d rounded-[26px] p-4.5">
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <History size={20} strokeWidth={2.5} style={{ color: 'var(--accent-primary)' }} />
            <h3 className="font-display font-bold text-lg" style={{ color: 'var(--text-main)' }}>
              Recent Games
            </h3>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClearHistory();
              }}
              className="h-8 px-3 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--danger)' }}
            >
              <Trash2 size={13} strokeWidth={2.5} />
              <span>Clear</span>
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2">
          {history.length === 0 ? (
            <div className="text-center py-10 text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              No games played yet!
            </div>
          ) : (
            history.map((record) => (
              <div
                key={record.id}
                className="flex items-center justify-between p-3 rounded-2xl border"
                style={{
                  backgroundColor: 'var(--bg-surface-elevated)',
                  borderColor: 'var(--border-subtle)'
                }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate" style={{ color: 'var(--text-main)' }}>
                    vs {record.opponent}
                  </div>
                  <div className="text-[10px] font-medium mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                    {record.mode} · {record.moves} moves
                  </div>
                </div>

                <span
                  className={`font-display font-bold text-xs px-2.5 py-1 rounded-xl flex-shrink-0 ${
                    record.result === 'Win'
                      ? 'bg-emerald-500/15 text-emerald-500'
                      : record.result === 'Loss'
                      ? 'bg-rose-500/15 text-rose-500'
                      : 'bg-amber-500/15 text-amber-500'
                  }`}
                >
                  {record.result}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
