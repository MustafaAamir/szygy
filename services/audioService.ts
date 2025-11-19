import * as Tone from 'tone';

class AudioService {
  private synth: Tone.PolySynth | null = null;
  private filter: Tone.Filter | null = null;
  private isInitialized = false;
  private lastPlayTime = 0;
  
  // State Tracking
  private isPlayingMusic = false;

  // Custom Sound
  private customBuffer: Tone.ToneAudioBuffer | null = null;
  private player: Tone.Player | null = null;
  
  // Music
  private musicLoop: Tone.Loop | null = null;
  private drumSynth: Tone.MembraneSynth | null = null;
  private hatSynth: Tone.MetalSynth | null = null;
  private chordSynth: Tone.PolySynth | null = null;

  async initialize() {
    if (this.isInitialized) return;

    await Tone.start();

    this.filter = new Tone.Filter(1200, "lowpass").toDestination();
    
    // Collision Synth
    this.synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "triangle" },
      envelope: { attack: 0.005, decay: 0.1, sustain: 0.1, release: 0.5 }
    }).connect(this.filter);
    this.synth.volume.value = -10;

    // Custom Player
    this.player = new Tone.Player().toDestination();

    // Music Synths
    this.drumSynth = new Tone.MembraneSynth().toDestination();
    this.drumSynth.volume.value = -15;
    
    this.hatSynth = new Tone.MetalSynth({
      envelope: { attack: 0.001, decay: 0.05, release: 0.01 },
      harmonicity: 5.1,
      modulationIndex: 32,
      resonance: 4000,
      octaves: 1.5
    }).toDestination();
    this.hatSynth.volume.value = -25;

    this.chordSynth = new Tone.PolySynth(Tone.AMSynth).toDestination();
    this.chordSynth.volume.value = -20;
    
    this.isInitialized = true;
  }

  playCollision(speed: number, mass: number) {
    if (!this.isInitialized) return;

    // Rate limit
    const now = Date.now();
    if (now - this.lastPlayTime < 20) return; 
    this.lastPlayTime = now;

    // Custom Sound Priority
    if (this.customBuffer && this.player) {
        // Randomize playback rate slightly for variety
        this.player.playbackRate = 0.8 + Math.random() * 0.2;
        this.player.start();
        return;
    }

    if (this.synth) {
        // Map speed to pitch
        const frequency = Math.min(Math.max(200 + (speed * 30), 100), 1200);
        const velocity = Math.min(Math.max(speed / 10, 0.1), 1);
        this.synth.triggerAttackRelease(frequency, "16n", undefined, velocity);
    }
  }

  setMute(muted: boolean) {
    Tone.Destination.mute = muted;
  }

  // --- Recording ---
  async recordCustomSound(): Promise<void> {
    await Tone.start();
    const recorder = new MediaRecorder(await navigator.mediaDevices.getUserMedia({ audio: true }));
    const chunks: Blob[] = [];

    return new Promise((resolve, reject) => {
        recorder.ondataavailable = e => chunks.push(e.data);
        recorder.onstop = async () => {
            const blob = new Blob(chunks, { type: 'audio/ogg; codecs=opus' });
            const arrayBuffer = await blob.arrayBuffer();
            const audioBuffer = await Tone.context.decodeAudioData(arrayBuffer);
            this.customBuffer = new Tone.ToneAudioBuffer(audioBuffer);
            if (this.player) this.player.buffer = this.customBuffer;
            resolve();
        };

        recorder.start();
        setTimeout(() => recorder.stop(), 1000); // Record for 1 second max
    });
  }

  clearCustomSound() {
      this.customBuffer = null;
  }

  // --- Music ---
  async toggleMusic(enabled: boolean) {
      if (this.isPlayingMusic === enabled) return; // No-op if state matches
      
      if (!this.isInitialized) {
          await this.initialize();
      }

      // Ensure context is running (fix for Chrome autoplay policy issues)
      if (Tone.context.state !== 'running') {
          await Tone.context.resume();
      }

      this.isPlayingMusic = enabled;

      if (enabled) {
          // Clean up any existing loops first
          this.cleanupMusic();

          Tone.Transport.bpm.value = 80;
          
          // Simple Lo-Fi beat
          let step = 0;
          this.musicLoop = new Tone.Loop(time => {
              if (!this.drumSynth || !this.hatSynth || !this.chordSynth) return;

              // Kick on 0, 2.5
              if (step % 4 === 0) this.drumSynth.triggerAttackRelease("C1", "8n", time);
              if (step % 4 === 2.5) this.drumSynth.triggerAttackRelease("C1", "8n", time);

              // Hats every 0.5 with velocity variation
              if (step % 0.5 === 0) this.hatSynth.triggerAttackRelease("32n", time, Math.random() * 0.5 + 0.5);

              // Chords every 4
              if (step % 4 === 0) {
                  const chords = [["C4", "E4", "G4", "B4"], ["F4", "A4", "C5", "E5"], ["D4", "F4", "A4", "C5"], ["G3", "B3", "D4", "F4"]];
                  const chord = chords[Math.floor(step / 4) % 4];
                  this.chordSynth.triggerAttackRelease(chord, "1n", time);
              }

              step = (step + 0.125) % 16; // 2 bar loop
          }, "8n");
          
          this.musicLoop.start(0);
          
          // Reset transport position so it starts from the beginning of the loop
          Tone.Transport.position = 0;
          Tone.Transport.start();
      } else {
          this.cleanupMusic();
          Tone.Transport.stop();
          Tone.Transport.position = 0;
      }
  }

  private cleanupMusic() {
      if (this.musicLoop) {
          this.musicLoop.stop();
          this.musicLoop.cancel();
          this.musicLoop.dispose();
          this.musicLoop = null;
      }
      // Cancel all scheduled events on the Transport to avoid ghost beats
      Tone.Transport.cancel();
  }
}

export const audioService = new AudioService();



make this generate actually good lofi music. Please use existing repos for inspiration.
