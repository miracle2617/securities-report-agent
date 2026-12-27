/** 웹 페이지와 앱(claude.ai)에서 여는 첫 파일. 서버 없이 브라우저만으로 돈다. */
import './ui/style.css';
import { App } from './ui/app';
import { BrowserBackend } from './web/backend';
import { desktop, drawIcon } from './web/claude';
import { fetchPacked } from './web/files';

const app = new App(document.getElementById('app')!, {
  backend: new BrowserBackend(), model: () => fetchPacked('model'),
  notice: '답은 Claude가 만들어요. 질문은 Claude로 보내지고, 내 Claude 사용량에 들어가요. 목소리는 이 기기 안에서 AI가 만들어요.',
  getLabel: (mb) => `목소리 받고 시작하기 (${mb}MB, 처음 한 번)`,
  install: async () => {
    const d = await desktop(); if (!d) return null; void d.app?.dock.setIcon(drawIcon()).catch(() => undefined); const s = await d.install.state().catch(() => 'unavailable');
    return s === 'available' ? { label: '컴퓨터에 앱으로 설치', run: () => d.install.request() } : null;
  },
});
// 새 판이 올라와 화면이 다시 열려도 쓰던 질문은 남긴다(대화는 남기지 않는다)
interface Hot { snapshot(f: () => unknown): void; ready(f: (d: { draft?: string }) => void): void }
const hot = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot, box = document.querySelector<HTMLInputElement>('input[aria-label="글로 질문"]');
if (hot && box) { hot.snapshot(() => ({ draft: box.value })); hot.ready((d) => { if (typeof d.draft === 'string' && !box.value) box.value = d.draft; }); }
if (/^#debug$/.test(location.hash)) (window as unknown as { lumi: App }).lumi = app;
