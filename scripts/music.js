(() => {
  const track = document.querySelector('#soundtrack')
  const switches = document.querySelectorAll('.music-switch')
  let enabled = false, frame, revision = 0
  function update(on) {
    enabled = on
    switches.forEach(button => {
      button.setAttribute('aria-pressed', String(on))
      button.title = on ? '暂停背景音乐' : '播放背景音乐'
    })
  }
  function fade(target) {
    cancelAnimationFrame(frame)
    const from = track.volume, start = performance.now()
    function tick(time) {
      const t = Math.min(1, Math.max(0, (time - start) / (target ? 600 : 240)))
      track.volume = from + (target - from) * t
      if (t < 1) frame = requestAnimationFrame(tick)
      else if (!target) track.pause()
    }
    frame = requestAnimationFrame(tick)
  }
  async function toggleMusic() {
    const token = ++revision
    cancelAnimationFrame(frame)
    update(!enabled)
    if (!enabled) return fade(0)
    if (!track.src || track.error) track.src = 'assets/jing-loop.mp3'
    if (track.paused) track.volume = 0
    try {
      await track.play()
      if (token === revision) fade(.25)
    } catch {
      if (token === revision) update(false)
    }
  }
  // Begin within the first user gesture. Later clicks respect manual pauses.
  function startOnInteraction(event) {
    if (!event.isTrusted) return
    document.removeEventListener('click', startOnInteraction, true)
    if (!event.target.closest('.music-switch') && !enabled) toggleMusic()
  }
  document.addEventListener('click', startOnInteraction, true)
  switches.forEach(button => button.addEventListener('click', toggleMusic))
  track.addEventListener('pause', () => {
    if (track.paused && enabled) update(false)
  })
  track.addEventListener('error', () => update(false))
})()
