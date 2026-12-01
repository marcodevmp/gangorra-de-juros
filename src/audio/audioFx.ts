/**
 * AudioFX
 * Motor procedural de Áudio (Web Audio API):
 * - Trilha sonora ambiente procedural (Ambient Strategy / Lo-fi Synth)
 * - Camada dinâmica de tensão quando indicadores entram em zona crítica
 * - Efeitos sonoros (SFX) táteis para menu, decisões do comitê e alertas
 * - Preferências persistidas em localStorage (música e SFX independentes)
 */

const STORAGE_MUSIC_KEY = 'gangorra_music_enabled';
const STORAGE_SFX_KEY = 'gangorra_sfx_enabled';
const STORAGE_MUSIC_VOLUME_KEY = 'gangorra_music_volume';
const DEFAULT_MUSIC_VOLUME = 75;
// Aos 75% padrão, 0.60 * (0.75^1.4) ≈ 0.401 (2,5x acima do ganho anterior de 0.16), sem distorção até 100%.
const MAX_MUSIC_MASTER_GAIN = 0.60;

export interface AudioStateSnapshot {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  musicPlaying: boolean;
  musicVolume: number;
}

class AudioFXController {
  private ctx: AudioContext | null = null;
  private musicMasterGain: GainNode | null = null;
  private tensionGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;

  private musicEnabled: boolean = true;
  private sfxEnabled: boolean = true;
  private musicVolume: number = DEFAULT_MUSIC_VOLUME;
  private isUnlocked: boolean = false;
  private isPlayingMusic: boolean = false;
  private isTensionActive: boolean = false;
  private inGameplay: boolean = false;

  private schedulerTimer: number | null = null;
  private stepIndex: number = 0;
  private listeners: Set<(snap: AudioStateSnapshot) => void> = new Set();

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const savedMusic = localStorage.getItem(STORAGE_MUSIC_KEY);
        const savedSfx = localStorage.getItem(STORAGE_SFX_KEY);
        const savedVol = localStorage.getItem(STORAGE_MUSIC_VOLUME_KEY);
        if (savedMusic !== null) this.musicEnabled = savedMusic === 'true';
        if (savedSfx !== null) this.sfxEnabled = savedSfx === 'true';
        if (savedVol !== null) {
          const parsed = Number(savedVol);
          if (Number.isFinite(parsed)) {
            this.musicVolume = Math.max(0, Math.min(100, Math.round(parsed)));
          }
        }
      } catch {
        // ignore storage errors
      }
    }
  }

  public subscribe(listener: (snap: AudioStateSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  public getSnapshot(): AudioStateSnapshot {
    return {
      musicEnabled: this.musicEnabled,
      sfxEnabled: this.sfxEnabled,
      musicPlaying: this.musicEnabled && this.isPlayingMusic,
      musicVolume: this.musicVolume,
    };
  }

  private computeTargetMusicGain(): number {
    if (this.musicVolume <= 0) return 0.0001;
    const normalized = this.musicVolume / 100;
    return Math.max(0.0001, MAX_MUSIC_MASTER_GAIN * Math.pow(normalized, 1.4));
  }

  private initContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Barramento da trilha ambiente com filtro passa-baixa suave e limitador leve anti-clipping
      this.musicFilter = this.ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 920;
      this.musicFilter.Q.value = 0.7;

      this.musicMasterGain = this.ctx.createGain();
      this.musicMasterGain.gain.value = 0.0001;

      this.tensionGain = this.ctx.createGain();
      this.tensionGain.gain.value = 0.0001;

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 12;
      compressor.ratio.value = 3;
      compressor.attack.value = 0.02;
      compressor.release.value = 0.2;

      this.musicFilter.connect(this.musicMasterGain);
      this.tensionGain.connect(this.musicMasterGain);
      this.musicMasterGain.connect(compressor);
      compressor.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.isUnlocked = true;
    return this.ctx;
  }

  /**
   * Chamado na primeira interação do usuário para desbloquear AudioContext
   * e iniciar a trilha ambiente com fade-in suave.
   */
  public unlockAndStartMusic(): void {
    const ctx = this.initContext();
    if (!ctx) return;
    if (this.musicEnabled && !this.isPlayingMusic) {
      this.startAmbientLoop();
    }
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    try {
      localStorage.setItem(STORAGE_MUSIC_KEY, String(enabled));
    } catch {
      // ignore
    }

    if (enabled) {
      const ctx = this.initContext();
      if (ctx) {
        this.startAmbientLoop();
      }
    } else {
      this.stopAmbientLoop();
    }
    this.emit();
  }

  public toggleMusic(): boolean {
    this.setMusicEnabled(!this.musicEnabled);
    return this.musicEnabled;
  }

  public setSfxEnabled(enabled: boolean): void {
    this.sfxEnabled = enabled;
    try {
      localStorage.setItem(STORAGE_SFX_KEY, String(enabled));
    } catch {
      // ignore
    }
    this.emit();
  }

  public toggleSfx(): boolean {
    this.setSfxEnabled(!this.sfxEnabled);
    if (this.sfxEnabled) {
      this.playSelect();
    }
    return this.sfxEnabled;
  }

  public setMusicVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(volume)));
    this.musicVolume = clamped;
    try {
      localStorage.setItem(STORAGE_MUSIC_VOLUME_KEY, String(clamped));
    } catch {
      // ignore
    }

    if (this.ctx && this.musicMasterGain && this.musicEnabled && this.isPlayingMusic) {
      const now = this.ctx.currentTime;
      const target = this.computeTargetMusicGain();
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setTargetAtTime(target, now, 0.06);
    }
    this.emit();
  }

  /**
   * Ajusta dinâmica da trilha conforme tela e estado crítico dos indicadores.
   */
  public setMusicContext(inGameplay: boolean, isCritical: boolean): void {
    this.inGameplay = inGameplay;
    this.isTensionActive = inGameplay && isCritical;

    if (!this.ctx || !this.tensionGain || !this.musicFilter) return;
    const now = this.ctx.currentTime;

    const targetTension = this.isTensionActive ? 0.55 : 0.0001;
    const targetCutoff = this.isTensionActive ? 1320 : inGameplay ? 980 : 880;

    this.tensionGain.gain.cancelScheduledValues(now);
    this.tensionGain.gain.setTargetAtTime(targetTension, now, 0.8);

    this.musicFilter.frequency.cancelScheduledValues(now);
    this.musicFilter.frequency.setTargetAtTime(targetCutoff, now, 0.9);
  }

  private startAmbientLoop(): void {
    if (!this.ctx || !this.musicMasterGain) return;
    if (this.isPlayingMusic) return;

    const now = this.ctx.currentTime;
    const targetGain = this.computeTargetMusicGain();
    this.musicMasterGain.gain.cancelScheduledValues(now);
    this.musicMasterGain.gain.setValueAtTime(Math.max(0.0001, this.musicMasterGain.gain.value), now);
    this.musicMasterGain.gain.exponentialRampToValueAtTime(targetGain, now + 1.4);

    this.isPlayingMusic = true;
    this.stepIndex = 0;

    // Loop de compasso calmo (~76 BPM -> 1 semínima a cada ~790ms)
    this.scheduleStep();
    this.schedulerTimer = window.setInterval(() => {
      this.scheduleStep();
    }, 790);

    this.emit();
  }

  private stopAmbientLoop(): void {
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.ctx && this.musicMasterGain) {
      const now = this.ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setTargetAtTime(0.0001, now, 0.25);
    }
    this.isPlayingMusic = false;
    this.emit();
  }

  private scheduleStep(): void {
    if (!this.ctx || !this.musicFilter || !this.tensionGain || !this.musicEnabled) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const barStep = this.stepIndex % 16;
    const chordIdx = Math.floor(barStep / 4); // 4 acordes x 4 tempos

    // Progressão harmônica quente / introspectiva: Dm9 -> Bbmaj7 -> Fmaj7 -> Am7
    const chords = [
      { bass: 73.42, pad: [220.0, 261.63, 329.63, 349.23], melody: [523.25, 440.0, 587.33, 659.25] }, // Dm9
      { bass: 58.27, pad: [233.08, 293.66, 349.23, 440.0], melody: [587.33, 523.25, 440.0, 523.25] }, // Bbmaj7
      { bass: 87.31, pad: [220.0, 261.63, 329.63, 392.0], melody: [659.25, 587.33, 523.25, 440.0] }, // Fmaj7
      { bass: 110.0, pad: [196.0, 246.94, 293.66, 329.63], melody: [493.88, 440.0, 392.0, 523.25] }, // Am7/Em
    ];

    const currentChord = chords[chordIdx];

    // 1. Acorde Pad no início de cada compasso (4 tempos)
    if (barStep % 4 === 0) {
      // Sub-baixo quente
      this.playPadVoice(currentChord.bass, now, 3.05, 0.16, 'sine');
      // Vozes do acorde com leve desafinação analógica
      currentChord.pad.forEach((freq, idx) => {
        this.playPadVoice(freq * (idx % 2 === 0 ? 0.9985 : 1.0015), now + idx * 0.04, 2.95, 0.065, 'triangle');
      });
    }

    // 2. Notas melódicas espaçadas estilo Lo-fi / Ambient Strategy
    if (barStep % 2 === 0 || (this.inGameplay && barStep % 4 === 3)) {
      const note = currentChord.melody[(barStep + chordIdx) % currentChord.melody.length];
      if (barStep % 8 !== 6) {
        this.playBellNote(note, now, 1.35, 0.052);
      }
    }

    // 3. Pulso discreto de camada rítmica/tensão quando indicadores entram em zona crítica
    if (this.isTensionActive) {
      const pulseNote = currentChord.pad[barStep % currentChord.pad.length] * 0.5;
      this.playTensionPulse(pulseNote, now, 0.24);
      this.playTensionPulse(pulseNote * 1.5, now + 0.395, 0.18);
    }

    this.stepIndex = (this.stepIndex + 1) % 64;
  }

  private playPadVoice(
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    type: OscillatorType
  ): void {
    if (!this.ctx || !this.musicFilter) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.65);
    gain.gain.setValueAtTime(peakGain * 0.85, startTime + duration * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.musicFilter);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private playBellNote(
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number
  ): void {
    if (!this.ctx || !this.musicFilter) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.musicFilter);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.05);
  }

  private playTensionPulse(freq: number, startTime: number, duration: number): void {
    if (!this.ctx || !this.tensionGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, startTime);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(640, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(0.075, startTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.tensionGain);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.03);
  }

  private ensureSfxContext(): AudioContext | null {
    if (!this.sfxEnabled) return null;
    if (!this.isUnlocked) {
      return this.initContext();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /**
   * Som curto e suave de hover nas cartas de cenário e botões do menu.
   */
  public playHover(): void {
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.03);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.036, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /**
   * Som tátil agradável ao selecionar cenário ou confirmar opção de menu.
   */
  public playSelect(): void {
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.055);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /**
   * Clique tátil sutil ao mover o seletor de taxa básica de juros.
   */
  public playTick(pitchFactor: number = 1): void {
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    const baseFreq = 460 + Math.min(260, Math.max(0, pitchFactor * 10));
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.65, now + 0.032);

    gain.gain.setValueAtTime(0.068, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.04);
  }

  /**
   * Som de carimbo / martelo institucional suave ao encerrar reunião do comitê.
   */
  public playGavel(): void {
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    const bodyOsc = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(165, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(58, now + 0.14);

    bodyGain.gain.setValueAtTime(0.22, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    bodyOsc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    bodyOsc.start(now);
    bodyOsc.stop(now + 0.16);

    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(520, now + 0.05);
    clickOsc.frequency.exponentialRampToValueAtTime(310, now + 0.11);

    clickGain.gain.setValueAtTime(0.075, now + 0.05);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    clickOsc.connect(clickGain);
    clickGain.connect(ctx.destination);
    clickOsc.start(now + 0.05);
    clickOsc.stop(now + 0.13);
  }

  /**
   * Alerta sonoro discreto quando um Cartão Pedagógico Crítico é acionado.
   */
  public playCriticalAlert(): void {
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25];

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.115, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
  }

  /**
   * Acorde final de encerramento de mandato.
   */
  public playEndChord(victory: boolean): void {
    const ctx = this.ensureSfxContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freqs = victory ? [261.63, 329.63, 392.0, 523.25] : [220.0, 261.63, 311.13];

    freqs.forEach((freq, idx) => {
      const start = now + idx * 0.06;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.75);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.8);
    });
  }
}

export const AudioFX = new AudioFXController();
