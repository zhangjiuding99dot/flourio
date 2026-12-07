try {
  if (!HTMLScriptElement.supports?.('importmap')) {
    throw new Error('当前浏览器不支持 import maps');
  }
  await import('./app.js');
  await customElements.whenDefined('flourio-app');
  await document.querySelector('flourio-app').updateComplete;
  document.querySelector('.startup')?.remove();
} catch (error) {
  const message = document.querySelector('#startup-message');
  if (message) {
    message.textContent = '页面组件未能加载。请检查网络连接，并使用新版浏览器通过 HTTP 或 HTTPS 访问后重试。';
  }
  console.error('Flourio 启动失败：', error);
}
