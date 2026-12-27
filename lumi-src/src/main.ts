import './ui/style.css';
import { App } from './ui/app';

const app = new App(document.getElementById('app')!);
// 자동 검사용 손잡이. 대화 내용이나 키는 담지 않는다
if (new URLSearchParams(location.search).has('debug')) (window as unknown as { lumi: App }).lumi = app;
if (import.meta.hot) import.meta.hot.dispose(() => app.dispose());
