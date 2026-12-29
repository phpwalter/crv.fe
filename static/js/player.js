// Episode player: episode pages and the featured show pages ("Years Ago Today").
//
// The page carries an audio-only API key (public by design: the API accepts it only from
// this site's origin). On the first press of Play the player asks the API for the
// episode's stream address, then the browser plays that stream directly; seeking uses
// the stream host's range requests. Nothing is downloaded until Play is pressed.
//
// After 60 seconds heard (or the end of a shorter recording) it tells the API to add one play
// to the episode's total, once per page visit. It sends no visitor id and saves nothing here.
(function () {
  'use strict';

  function clock(seconds) {
    if (!isFinite(seconds) || seconds < 0) return '–:––';
    var s = Math.floor(seconds);
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = String(s % 60).padStart(2, '0');
    return h ? h + ':' + String(m).padStart(2, '0') + ':' + sec : m + ':' + sec;
  }

  function init(el) {
    var toggle = el.querySelector('button');
    var seek = el.querySelector('.seek, .player__seek');
    var volume = el.querySelector('.volume, .player__volume');
    var current = el.querySelector('[data-current]');
    var total = el.querySelector('[data-duration]');
    var msg = el.querySelector('[role="status"]');
    var title = el.dataset.title || 'this episode';
    var audio = new Audio();
    audio.preload = 'none';
    audio.volume = parseFloat(volume.value);
    var source = null;     // promise of the stream address
    var dragging = false;
    var heard = 0;         // seconds actually played, so skipping ahead doesn't count
    var lastTime = 0;
    var counted = false;

    function say(text) {
      msg.textContent = text || '';
      msg.hidden = !text;
    }

    function fill(input) {
      var max = parseFloat(input.max) || 0;
      var pct = max ? (parseFloat(input.value) / max) * 100 : 0;
      input.style.setProperty('--fill', pct + '%');
    }

    function streamUrl() {
      if (!source) {
        source = fetch(el.dataset.api + '/episodes/' + encodeURIComponent(el.dataset.episode) + '/audio', {
          headers: { 'X-API-Key': el.dataset.key, Accept: 'application/json' },
        }).catch(function () {
          throw new Error('The audio service can’t be reached right now. Please try again later.');
        }).then(function (res) {
          if (res.status === 429) throw new Error('Too many listeners right now. Please try again in a minute.');
          if (!res.ok) throw new Error('This episode can’t be played right now.');
          return res.json();
        }).then(function (body) {
          return body.data.url;
        });
        source.catch(function () { source = null; });   // allow another try
      }
      return source;
    }

    function setPlaying(playing) {
      el.classList.toggle('is-playing', playing);
      toggle.setAttribute('aria-label', (playing ? 'Pause “' : 'Play “') + title + '”');
    }

    function countPlay() {
      if (counted) return;
      counted = true;
      fetch(el.dataset.api + '/episodes/' + encodeURIComponent(el.dataset.episode) + '/plays', {
        method: 'POST', headers: { 'X-API-Key': el.dataset.key }, credentials: 'omit', keepalive: true,
      }).catch(function () {});   // a missed count never disturbs the listener
    }

    toggle.addEventListener('click', function () {
      if (!audio.paused) { audio.pause(); return; }
      say('');
      el.classList.add('is-loading');
      streamUrl().then(function (url) {
        if (audio.src !== url) audio.src = url;
        return audio.play();
      }).catch(function (err) {
        say(err && err.message && !/play\(\)|interrupted/i.test(err.message) ? err.message : 'This episode can’t be played right now.');
      }).then(function () {
        el.classList.remove('is-loading');
      });
    });

    audio.addEventListener('play', function () { setPlaying(true); });
    audio.addEventListener('pause', function () { setPlaying(false); });
    audio.addEventListener('ended', function () { setPlaying(false); if (heard > 0) countPlay(); });
    audio.addEventListener('loadedmetadata', function () {
      seek.max = String(Math.floor(audio.duration) || 0);
      seek.disabled = !isFinite(audio.duration);
      total.textContent = clock(audio.duration);
      fill(seek);
    });
    audio.addEventListener('timeupdate', function () {
      var step = audio.currentTime - lastTime;
      lastTime = audio.currentTime;
      if (step > 0 && step < 2) heard += step;
      if (heard >= 60) countPlay();
      current.textContent = clock(audio.currentTime);
      if (!dragging) { seek.value = String(Math.floor(audio.currentTime)); fill(seek); }
    });
    audio.addEventListener('error', function () {
      if (audio.src) say('The recording could not be loaded.');
      setPlaying(false);
    });

    seek.addEventListener('input', function () {
      dragging = true;
      current.textContent = clock(parseFloat(seek.value));
      fill(seek);
    });
    seek.addEventListener('change', function () {
      dragging = false;
      audio.currentTime = parseFloat(seek.value);
    });
    volume.addEventListener('input', function () {
      audio.volume = parseFloat(volume.value);
      fill(volume);
    });
    fill(volume);
    fill(seek);
  }

  document.querySelectorAll('.player[data-episode]').forEach(init);
})();
