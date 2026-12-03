// Dev server only (home.ts loads it under import.meta.env.DEV): a bar at the bottom of the page that
// plays, pauses and scrubs through the intro, a frame at a time if you like. The intro runs on this
// bar's clock, so going back replays it from the start, fast, up to the moment asked for.
type Run = { step: (now: number) => boolean; stop: () => void };
const FRAME = 1000 / 60;

export function scrub(start: () => Run) {
  const bar = document.createElement('div');
  bar.style.cssText = 'position: fixed; z-index: 50; left: 50%; bottom: 16px; transform: translateX(-50%); display: flex; gap: 6px; align-items: center; padding: 6px 12px 6px 6px; border-radius: 999px; background: rgba(20, 22, 26, 0.88); color: #fff; font: 12px/1 ui-monospace, monospace; box-shadow: 0 6px 24px rgba(0, 0, 0, 0.25);';
  const button = (label: string, title: string) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.title = title;
    b.style.cssText = 'width: 28px; height: 28px; border: 0; border-radius: 50%; background: rgba(255, 255, 255, 0.12); color: inherit; font: inherit; cursor: pointer;';
    return b;
  };
  const back = button('‹', 'Back a frame'), play = button('▶', 'Play'), next = button('›', 'Forward a frame');
  const range = document.createElement('input');
  range.type = 'range';
  range.min = '0';
  range.max = '8000';
  range.step = 'any';
  range.style.width = '320px';
  const time = document.createElement('span');
  time.style.cssText = 'min-width: 5em; text-align: right;';
  bar.append(back, play, next, range, time);
  document.body.append(bar);

  let run: Run | undefined;
  let t = 0, done = false, playing = false, last = 0;
  const show = () => {
    range.value = String(t);
    time.textContent = `${(t / 1000).toFixed(2)} s`;
    play.textContent = playing ? '❚❚' : '▶';
    play.title = playing ? 'Pause' : 'Play';
  };
  // Moves the intro to `to` ms after it began, replaying it from the start to go back. Its clock
  // starts at 1, as it takes 0 for not yet.
  const seek = (to: number) => {
    to = Math.max(0, to);
    if (!run || to < t) {
      run?.stop();
      run = start();
      t = 0;
      done = !run.step(1);
    }
    while (t < to && !done) {
      t = Math.min(to, t + FRAME);
      if (!run.step(1 + t)) {
        done = true;
        range.max = String(t); // now we know how long it is
      }
    }
    if (done) playing = false;
    show();
  };
  const tick = (now: number) => {
    if (!playing) return;
    seek(t + Math.min(100, now - last));
    last = now;
    requestAnimationFrame(tick);
  };
  const pause = () => { playing = false; show(); };
  play.addEventListener('click', () => {
    if (playing) return pause();
    if (done) seek(0);
    playing = true;
    last = performance.now();
    requestAnimationFrame(tick);
  });
  back.addEventListener('click', () => { pause(); seek(t - FRAME); });
  next.addEventListener('click', () => { pause(); seek(t + FRAME); });
  range.addEventListener('input', () => { const to = Number(range.value); pause(); seek(to); });

  seek(0);
  play.click();
}
