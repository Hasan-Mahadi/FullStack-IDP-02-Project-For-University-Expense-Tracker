// Web Audio API Synthesizer & Reminder Alarm System

const ALARM_SYSTEM = (() => {
  let alarmIntervalId = null;
  let activeProfile = 'digital_watch';

  // Master Audio Context Initializer (safe for browser auto-play policies)
  function getAudioContext() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      console.warn('Web Audio API is not supported in this browser.');
      return null;
    }
    return new AudioContextClass();
  }

  // Synthesize Digital Watch Beep (Double high-pitch beep)
  function synthesizeDigitalWatch(ctx, now) {
    const playSingleBeep = (startTime) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2000, startTime); // High pitch watch beep
      
      gainNode.gain.setValueAtTime(0, startTime);
      gainNode.gain.linearRampToValueAtTime(0.2, startTime + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + 0.15);
      
      osc.start(startTime);
      osc.stop(startTime + 0.18);
    };

    playSingleBeep(now);
    playSingleBeep(now + 0.25);
    playSingleBeep(now + 0.5);
  }

  // Synthesize Analog Bell (Long decay, metallic tone using multiple frequencies)
  function synthesizeAnalogBell(ctx, now) {
    const frequencies = [440, 554.37, 659.25, 880]; // Major chord tones
    
    frequencies.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      
      gainNode.gain.setValueAtTime(0, now);
      // Volume scales down for higher frequencies to mimic realistic harmonics
      const maxVolume = 0.1 / (idx + 1);
      gainNode.gain.linearRampToValueAtTime(maxVolume, now + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
      
      osc.start(now);
      osc.stop(now + 1.6);
    });
  }

  // Synthesize Retro Synth Alarm (frequency sweep siren)
  function synthesizeRetroSynth(ctx, now) {
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    
    // Sweep frequency up and down
    osc.frequency.linearRampToValueAtTime(600, now + 0.3);
    osc.frequency.linearRampToValueAtTime(150, now + 0.6);
    osc.frequency.linearRampToValueAtTime(600, now + 0.9);
    osc.frequency.linearRampToValueAtTime(150, now + 1.2);
    
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(0.15, now + 0.1);
    gainNode.gain.linearRampToValueAtTime(0.15, now + 1.0);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 1.3);
    
    osc.start(now);
    osc.stop(now + 1.4);
  }

  // Master Sound Playback router
  function triggerSound(profile = activeProfile) {
    const ctx = getAudioContext();
    if (!ctx) return;
    
    console.log(`%c[ALARM] Sound triggered: ${profile}`, 'color: #f59e0b; font-weight: bold;');
    
    const now = ctx.currentTime;
    
    if (profile === 'digital_watch') {
      synthesizeDigitalWatch(ctx, now);
    } else if (profile === 'analog_bell') {
      synthesizeAnalogBell(ctx, now);
    } else if (profile === 'synthesizer_alarm') {
      synthesizeRetroSynth(ctx, now);
    }
  }

  // Start the background interval scheduler
  function start(intervalHours, profile) {
    stop(); // Avoid duplicate intervals
    
    activeProfile = profile || 'digital_watch';
    
    // Convert hours to milliseconds
    // Note: 0.00277 hours = ~10 seconds (for Demo presentation)
    let intervalMs = parseFloat(intervalHours) * 60 * 60 * 1000;
    if (isNaN(intervalMs) || intervalMs <= 0) {
      intervalMs = 60 * 60 * 1000; // Default to 1 hour
    }
    
    console.log(`%c[ALARM] Alarm system scheduled every ${intervalHours} Hours (${(intervalMs/1000).toFixed(0)} seconds)`, 'color: #10b981; font-weight: bold;');
    
    alarmIntervalId = setInterval(() => {
      triggerSound(activeProfile);
    }, intervalMs);
  }

  // Stop scheduling
  function stop() {
    if (alarmIntervalId) {
      clearInterval(alarmIntervalId);
      alarmIntervalId = null;
      console.log('%c[ALARM] Alarm system stopped.', 'color: #ef4444; font-weight: bold;');
    }
  }

  return {
    triggerSound,
    start,
    stop
  };
})();
