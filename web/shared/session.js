// What this page does with sound, for iOS (navigator.audioSession): 'playback' plays even when the ring/silent switch is on
// silent, but does not let the microphone open. So while voice chat has it (web/host/voice.js), that comes first.
let wanted = 'auto', recording = false;
function tell() {
  try { if (navigator.audioSession) navigator.audioSession.type = recording ? 'play-and-record' : wanted; } catch { /* older iOS */ }
}
export function soundSession(type) { wanted = type; tell(); }
export function micSession(on) { recording = on; tell(); }
