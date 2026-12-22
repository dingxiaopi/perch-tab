/** 播放器。每个标签页一个，离开页面就停止；一个标签页开始播放时，其他标签页会让出。 */
import { create } from 'zustand';
import { watchFocus } from '@/lib/focus';
import { useUI } from '@/store/ui';
import { readWidgetConfig, updateWidgetConfig, watchWidgetConfig } from '../useWidgetConfig';
import { ambientConfig, gainOf, SOUNDS, toggleSound, type Sound } from './data';
import { t } from './messages';
import { RATE, renderSound } from './synth';

export const TIMERS = ['0', '15', '30', '60'] as const;
type Minutes = (typeof TIMERS)[number];

interface PlayerState {
  timer: Minutes;
  playing: boolean;
  /** 定时停止的时刻 */
  endsAt: number | null;
}
export const usePlayer = create<PlayerState>()(() => ({
  playing: false,
  endsAt: null,
  timer: '0',
}));

const FADE = 0.35;
let ctx: AudioContext | undefined;
const tracks = new Map<Sound, GainNode>();
let suspendTimer: ReturnType<typeof setTimeout> | undefined;
let stopTimer: ReturnType<typeof setTimeout> | undefined;

const channel =
  typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel('perch:ambient');
if (channel) channel.onmessage = () => stop();

function track(audio: AudioContext, sound: Sound): GainNode {
  const existing = tracks.get(sound);
  if (existing) return existing;
  const channels = renderSound(sound);
  const buffer = audio.createBuffer(2, channels[0].length, RATE);
  channels.forEach((data, i) => buffer.getChannelData(i).set(data));
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const gain = audio.createGain();
  gain.gain.value = 0;
  source.connect(gain).connect(audio.destination);
  source.start();
  tracks.set(sound, gain);
  return gain;
}

/** 让实际声音跟上当前配置。只合成用到的声音 */
function apply() {
  if (!ctx) return;
  const config = readWidgetConfig(ambientConfig, '');
  const { playing } = usePlayer.getState();
  for (const sound of SOUNDS) {
    const value = playing ? gainOf(config, sound) : 0;
    if (!value && !tracks.has(sound)) continue;
    track(ctx, sound).gain.setTargetAtTime(value, ctx.currentTime, FADE);
  }
}

export function play() {
  const config = readWidgetConfig(ambientConfig, '');
  if (!config.active.length) updateWidgetConfig(ambientConfig, '', (c) => toggleSound(c, 'rain'));
  clearTimeout(suspendTimer);
  try {
    ctx ??= new AudioContext();
    usePlayer.setState({ playing: true });
    apply();
    ctx.resume().catch(fail);
    channel?.postMessage('playing');
  } catch {
    fail();
  }
}

function fail() {
  setTimer('0');
  usePlayer.setState({ playing: false });
  useUI.getState().toast(t('failed'));
}

export function stop() {
  if (!usePlayer.getState().playing) return;
  setTimer('0');
  usePlayer.setState({ playing: false });
  apply();
  // 淡出后再挂起，停止播放时不占用处理器
  clearTimeout(suspendTimer);
  suspendTimer = setTimeout(() => void ctx?.suspend(), FADE * 6000);
}

export const togglePlay = () => (usePlayer.getState().playing ? stop() : play());

/** 点选声音：没在播放时顺便开始，取消最后一种时停止 */
export function pickSound(sound: Sound) {
  updateWidgetConfig(ambientConfig, '', (c) =>
    usePlayer.getState().playing || !c.active.includes(sound) ? toggleSound(c, sound) : c,
  );
  if (!readWidgetConfig(ambientConfig, '').active.length) stop();
  else if (!usePlayer.getState().playing) play();
}

export function setTimer(timer: Minutes) {
  if (!usePlayer.getState().playing) timer = '0';
  const minutes = Number(timer);
  clearTimeout(stopTimer);
  if (minutes) stopTimer = setTimeout(stop, minutes * 60_000);
  usePlayer.setState({ timer, endsAt: minutes ? Date.now() + minutes * 60_000 : null });
}

watchWidgetConfig(ambientConfig, apply);

watchFocus((focusing) => {
  if (!readWidgetConfig(ambientConfig, '').follow) return;
  if (!focusing) stop();
  // 只在用户正在操作的标签页播放。没有点击过的页面，浏览器不允许出声
  else if (document.hasFocus() && navigator.userActivation?.hasBeenActive !== false) play();
});
