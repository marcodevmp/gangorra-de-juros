import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { AudioFX, AudioStateSnapshot } from '../audio/audioFx';

interface AudioControlsProps {
  compact?: boolean;
}

/**
 * Controles independentes de Música (com ícone de barras de equalizador animadas)
 * e Efeitos Sonoros (SFX), persistidos em localStorage.
 */
export const AudioControls: React.FC<AudioControlsProps> = ({ compact = false }) => {
  const [audioSnap, setAudioSnap] = useState<AudioStateSnapshot>(() =>
    AudioFX.getSnapshot()
  );

  useEffect(() => {
    return AudioFX.subscribe(setAudioSnap);
  }, []);

  return (
    <div className="flex items-center gap-1.5 shrink-0">
      {/* Botão Música com mini equalizador animado */}
      <button
        type="button"
        onClick={() => {
          AudioFX.unlockAndStartMusic();
          AudioFX.toggleMusic();
        }}
        aria-label={audioSnap.musicEnabled ? 'Desativar música' : 'Ativar música'}
        title={audioSnap.musicEnabled ? 'Música ligada' : 'Música desligada'}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
          audioSnap.musicEnabled
            ? 'bg-[#0F172A]/90 border-slate-700 hover:border-amber-500/60 text-slate-100'
            : 'bg-[#0F172A]/75 border-slate-800 hover:border-slate-700 text-slate-400'
        }`}
      >
        <span className="inline-flex items-end gap-[2px] h-3.5 w-3.5 justify-center" aria-hidden="true">
          <span
            className={`w-[2.5px] rounded-sm transition-all ${
              audioSnap.musicPlaying
                ? 'bg-emerald-400 animate-[eqBar1_0.85s_ease-in-out_infinite]'
                : audioSnap.musicEnabled
                ? 'bg-amber-400 h-2'
                : 'bg-slate-600 h-1'
            }`}
          />
          <span
            className={`w-[2.5px] rounded-sm transition-all ${
              audioSnap.musicPlaying
                ? 'bg-emerald-400 animate-[eqBar2_0.65s_ease-in-out_infinite]'
                : audioSnap.musicEnabled
                ? 'bg-amber-400 h-3'
                : 'bg-slate-600 h-1'
            }`}
          />
          <span
            className={`w-[2.5px] rounded-sm transition-all ${
              audioSnap.musicPlaying
                ? 'bg-emerald-400 animate-[eqBar3_0.95s_ease-in-out_infinite]'
                : audioSnap.musicEnabled
                ? 'bg-amber-400 h-1.5'
                : 'bg-slate-600 h-1'
            }`}
          />
        </span>
        <span>{compact ? 'Música' : audioSnap.musicEnabled ? 'Música' : 'Sem Música'}</span>
      </button>

      {/* Botão Efeitos (SFX) */}
      <button
        type="button"
        onClick={() => {
          AudioFX.unlockAndStartMusic();
          AudioFX.toggleSfx();
        }}
        aria-label={audioSnap.sfxEnabled ? 'Desativar efeitos sonoros' : 'Ativar efeitos sonoros'}
        title={audioSnap.sfxEnabled ? 'Efeitos (SFX) ligados' : 'Efeitos (SFX) desligados'}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
          audioSnap.sfxEnabled
            ? 'bg-[#0F172A]/90 border-slate-700 hover:border-amber-500/60 text-slate-100'
            : 'bg-[#0F172A]/75 border-slate-800 hover:border-slate-700 text-slate-400'
        }`}
      >
        {audioSnap.sfxEnabled ? (
          <Volume2 className="w-3.5 h-3.5 text-amber-400" />
        ) : (
          <VolumeX className="w-3.5 h-3.5 text-slate-500" />
        )}
        <span>SFX</span>
      </button>
    </div>
  );
};
