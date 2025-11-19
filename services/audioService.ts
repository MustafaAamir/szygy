import * as Tone from 'tone';

class AudioService {
  // --- Core Audio ---
  private isInitialized = false;
  private masterGain: Tone.Gain | null = null;
  private lofiChain: Tone.Gain | null = null; // Post-fx bus

  // --- Sound Effects (Collision) ---
  private synth: Tone.PolySynth | null = null;
  private filter: Tone.Filter | null = null;
  private lastPlayTime = 0;

  // --- Custom User Sound ---
  private customBuffer: Tone.ToneAudioBuffer | null = null;
  private player: Tone.Player | null = null;

  // --- Lo-Fi Music Components ---
  private isPlayingMusic = false;
  
  // Instruments
  private keys: Tone.PolySynth | null = null;
  private kick: Tone.MembraneSynth | null = null;
  private snare: Tone.NoiseSynth | null = null;
  private hat: Tone.MetalSynth | null = null;
  private vinylNoise: Tone.Noise | null = null;

  // Effects
  private reverb: Tone.Reverb | null = null;
  private tapeWobble: Tone.Vibrato | null = null;
  private masterFilter: Tone.Filter | null = null;

  // Sequencing
  private musicParts: Tone.Part[] = [];

  async initialize() {
    if (this.isInitialized) return;
    await Tone.start();

    // 1. Master Gain
    this.masterGain = new Tone.Gain(0.9).toDestination();

    // 2. FX Chain (The "Lo-Fi" Vibe)
    // We create a chain: Instrument -> Filter -> Vibrato (Wobble) -> Reverb -> Master
    this.reverb = new Tone.Reverb({ decay: 2, wet: 0.4, preDelay: 0.2 });
    await this.reverb.generate();
    
    this.tapeWobble = new Tone.Vibrato({ frequency: 3.5, depth: 0.05, type: "sine" }); // Subtle pitch warp
    this.masterFilter = new Tone.Filter(3000, "lowpass"); // Muffled vintage sound

    this.lofiChain = new Tone.Gain(1);
    this.lofiChain.chain(this.tapeWobble, this.masterFilter, this.reverb, this.masterGain);

    // 3. Collision Synth (unchanged logic, just routed better)
    this.filter = new Tone.Filter(1200, "lowpass").connect(this.masterGain);
    this.synth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: "triangle" },
      envelope: { attack: 0.005, decay: 0.1, sustain: 0.1, release: 0.5 }
    }).connect(this.filter);
    this.synth.volume.value = -8;

    // 4. Custom Player
    this.player = new Tone.Player().connect(this.masterGain);

    // 5. Lo-Fi Instruments setup
    this.setupLofiInstruments();

    this.isInitialized = true;
  }

  private setupLofiInstruments() {
    if (!this.lofiChain) return;

    // Rhodes-ish Electric Piano (FM Synthesis)
    this.keys = new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 3,
      modulationIndex: 6,
      envelope: { attack: 0.05, decay: 0.3, sustain: 0.4, release: 2 },
      modulation: { type: "sine" },
      oscillator: { type: "sine" }
    }).connect(this.lofiChain);
    this.keys.volume.value = -12;

    // Soft, Thumpy Kick
    this.kick = new Tone.MembraneSynth({
      pitchDecay: 0.05,
      octaves: 4,
      oscillator: { type: "sine" },
      envelope: { attack: 0.001, decay: 0.4, sustain: 0.01, release: 1.4 }
    }).connect(this.masterGain); // Kick usually bypasses heavy reverb to stay tight
    this.kick.volume.value = -8;

    // Soft Noise Snare (Brushes style)
    this.snare = new Tone.NoiseSynth({
      noise: { type: "pink" },
      envelope: { attack: 0.005, decay: 0.2, sustain: 0.2 }
    }).connect(this.lofiChain);
    this.snare.volume.value = -18;

    // Clicky Hi-Hat
    this.hat = new Tone.MetalSynth({
      frequency: 200,
      envelope: { attack: 0.001, decay: 0.05, release: 0.01 },
      harmonicity: 5.1,
      modulationIndex: 32,
      resonance: 4000,
      octaves: 1.5
    }).connect(this.lofiChain);
    this.hat.volume.value = -28;

    // Background Vinyl Crackle
    this.vinylNoise = new Tone.Noise("pink").connect(this.masterFilter!);
    this.vinylNoise.volume.value = -45; // Very quiet background texture
    this.vinylNoise.fadeOut = 1;
  }

  // --- Game Interaction ---
  playCollision(speed: number, mass: number) {
    if (!this.isInitialized) return;

    const now = Date.now();
    if (now - this.lastPlayTime < 20) return; 
    this.lastPlayTime = now;

    if (this.customBuffer && this.player) {
        this.player.playbackRate = 0.8 + Math.random() * 0.2;
        this.player.start();
        return;
    }

    if (this.synth) {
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
    // Note: Ensure this is called from a user gesture
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];

    return new Promise((resolve, reject) => {
        recorder.ondataavailable = e => chunks.push(e.data);
        recorder.onstop = async () => {
            const blob = new Blob(chunks, { type: 'audio/ogg; codecs=opus' });
            const arrayBuffer = await blob.arrayBuffer();
            const audioBuffer = await Tone.context.decodeAudioData(arrayBuffer);
            this.customBuffer = new Tone.ToneAudioBuffer(audioBuffer);
            if (this.player) this.player.buffer = this.customBuffer;
            
            // Stop tracks to release microphone
            stream.getTracks().forEach(track => track.stop());
            resolve();
        };

        recorder.start();
        setTimeout(() => recorder.stop(), 1000);
    });
  }

  clearCustomSound() {
      this.customBuffer = null;
  }

  // --- Music Generation ---
  async toggleMusic(enabled: boolean) {
      if (this.isPlayingMusic === enabled) return;
      
      if (!this.isInitialized) await this.initialize();
      if (Tone.context.state !== 'running') await Tone.context.resume();

      this.isPlayingMusic = enabled;

      if (enabled) {
          this.startLofiBeat();
      } else {
          this.stopLofiBeat();
      }
  }

  private startLofiBeat() {
      this.cleanupMusic();

      // 1. Set Tempo and Swing (Crucial for Lo-Fi feel)
      Tone.getTransport().bpm.value = 80; 
      Tone.getTransport().swing = 0.3; // Adds that "drunk" / unquantized feel
      Tone.getTransport().swingSubdivision = "8n";

      // 2. Chord Progression (Jazz Voicings)
      // Progression: CMaj9 -> Am9 -> Dm9 -> G13 (ii-V-I style)
      const chordProgression = [
        { time: "0:0", chord: ["C4", "E4", "G4", "B4", "D5"], dur: "2n" }, // C Maj9
        { time: "1:0", chord: ["A3", "C4", "E4", "G4", "B4"], dur: "2n" }, // A min9
        { time: "2:0", chord: ["D4", "F4", "A4", "C5", "E5"], dur: "2n" }, // D min9
        { time: "3:0", chord: ["G3", "B3", "F4", "A4", "E5"], dur: "2n" }, // G 13
      ];

      const chordPart = new Tone.Part((time, note) => {
          if (this.keys) {
            // Randomize velocity slightly for human feel
            this.keys.triggerAttackRelease(note.chord, note.dur, time, 0.6 + Math.random() * 0.2);
          }
      }, chordProgression);
      
      chordPart.loop = true;
      chordPart.loopEnd = "4m"; // 4 measures loop

      // 3. Drums
      // Kick Pattern: Thump on 1, syncopation on off-beats
      const kickPattern = [
          { time: "0:0" }, { time: "0:3" }, 
          { time: "1:2.5" }, // Syncopated
          { time: "2:0" }, { time: "2:3.5" }, 
          { time: "3:2" }
      ];
      const kickPart = new Tone.Part((time) => {
          this.kick?.triggerAttackRelease("C1", "8n", time);
      }, kickPattern);
      kickPart.loop = true;
      kickPart.loopEnd = "4m";

      // Snare Pattern: Classic 2 and 4, plus ghost notes
      const snarePattern = [
          { time: "0:2", velocity: 1 }, 
          { time: "1:2", velocity: 1 }, 
          { time: "1:3.5", velocity: 0.3 }, // Ghost note
          { time: "2:2", velocity: 1 },
          { time: "3:2", velocity: 1 },
      ];
      const snarePart = new Tone.Part((time, val) => {
          this.snare?.triggerAttackRelease("8n", time, val.velocity);
      }, snarePattern);
      snarePart.loop = true;
      snarePart.loopEnd = "4m";

      // Hi-Hat Pattern: Constant 8ths, but we rely on Transport.swing for the feel
      const hatEvents = [];
      for (let i = 0; i < 32; i++) {
          // Every 8th note
          hatEvents.push({ 
              time: `0:0:${i * 2}`, 
              velocity: Math.random() * 0.5 + 0.2 // Drastic velocity changes
          });
      }
      const hatPart = new Tone.Part((time, val) => {
          // Occasionally skip a hat for realism
          if (Math.random() > 0.1) {
              this.hat?.triggerAttackRelease("32n", time, val.velocity);
          }
      }, hatEvents);
      hatPart.loop = true;
      hatPart.loopEnd = "4m";

      // 4. Start Everything
      this.musicParts = [chordPart, kickPart, snarePart, hatPart];
      this.musicParts.forEach(p => p.start(0));

      this.vinylNoise?.start();
      Tone.getTransport().start();
  }

  private stopLofiBeat() {
      this.cleanupMusic();
      this.vinylNoise?.stop();
      Tone.getTransport().stop();
  }

  private cleanupMusic() {
      this.musicParts.forEach(part => {
          part.stop();
          part.dispose();
      });
      this.musicParts = [];
      Tone.getTransport().cancel();
  }
}

export const audioService = new AudioService();
