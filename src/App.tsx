import React, { useState } from 'react'

function App(){
  const [duration, setDuration] = useState(120) // seconds
  const [mood, setMood] = useState('focus')
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const samples = [
    '/samples/sample1.wav',
    '/samples/sample2.wav',
    '/samples/sample3.wav',
    '/samples/sample4.wav',
    '/samples/sample5.wav'
  ]

  async function generate(){
    // simple demo: concatenate random samples until duration
    const ctx = new (window.OfflineAudioContext || (window as any).webkitOfflineAudioContext)(1, 44100 * duration, 44100)
    let offset = 0
    while(offset < duration){
      const url = samples[Math.floor(Math.random()*samples.length)]
      const resp = await fetch(url)
      const arr = await resp.arrayBuffer()
      const buf = await ctx.decodeAudioData(arr)
      const src = ctx.createBufferSource()
      src.buffer = buf
      src.connect(ctx.destination)
      src.start(offset)
      offset += buf.duration
    }
    const rendered = await ctx.startRendering()
    // convert to WAV
    const wav = audioBufferToWav(rendered)
    const blob = new Blob([new DataView(wav)], { type: 'audio/wav' })
    const url = URL.createObjectURL(blob)
    setAudioUrl(url)
  }

  return (
    <div style={{ padding: 20, fontFamily: 'sans-serif' }}>
      <h1>Playlist Generator MVP</h1>
      <label>Duration (seconds): <input type="number" value={duration} onChange={e=>setDuration(Number(e.target.value))} /></label>
      <br />
      <label>Mood: 
        <select value={mood} onChange={e=>setMood(e.target.value)}>
          <option value="focus">Focus</option>
          <option value="relax">Relax</option>
          <option value="energy">Energy</option>
        </select>
      </label>
      <br />
      <button onClick={generate}>Generate</button>
      {audioUrl && (
        <div>
          <h3>Result</h3>
          <audio controls src={audioUrl}></audio>
          <a href={audioUrl} download="playlist.wav">Download WAV</a>
        </div>
      )}
    </div>
  )
}

// small wav encoder
function audioBufferToWav(buffer: AudioBuffer) {
  const numOfChan = buffer.numberOfChannels
  const length = buffer.length * numOfChan * 2 + 44
  const bufferArray = new ArrayBuffer(length)
  const view = new DataView(bufferArray)

  /* RIFF identifier */
  writeString(view, 0, 'RIFF')
  /* file length */
  view.setUint32(4, 36 + buffer.length * numOfChan * 2, true)
  /* RIFF type */
  writeString(view, 8, 'WAVE')
  /* format chunk identifier */
  writeString(view, 12, 'fmt ')
  /* format chunk length */
  view.setUint32(16, 16, true)
  /* sample format (raw) */
  view.setUint16(20, 1, true)
  /* channel count */
  view.setUint16(22, numOfChan, true)
  /* sample rate */
  view.setUint32(24, buffer.sampleRate, true)
  /* byte rate (sample rate * block align) */
  view.setUint32(28, buffer.sampleRate * numOfChan * 2, true)
  /* block align (channel count * bytes per sample) */
  view.setUint16(32, numOfChan * 2, true)
  /* bits per sample */
  view.setUint16(34, 16, true)
  /* data chunk identifier */
  writeString(view, 36, 'data')
  /* data chunk length */
  view.setUint32(40, buffer.length * numOfChan * 2, true)

  // write interleaved data
  let offset = 44
  const channels = []
  for (let i = 0; i < numOfChan; i++) channels.push(buffer.getChannelData(i))
  for (let i = 0; i < buffer.length; i++){
    for (let ch = 0; ch < numOfChan; ch++){
      const sample = Math.max(-1, Math.min(1, channels[ch][i]))
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true)
      offset += 2
    }
  }

  return bufferArray
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i))
}

export default App
