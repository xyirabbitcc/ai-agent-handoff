export function demoGit(source) {
  if (['gemini','opencode','copilot'].includes(source)) {
    return { branch:'fix/upload-retry', head:'c7b413f', hidden:0, files:[
      { path:'src/upload.ts', status:'.M', delta:'+15 -6' },
      { path:'test/cancel.test.ts', status:'??', delta:'' }
    ] }
  }
  if (!['claude','codex'].includes(source)) return null
  const isCart = source === 'claude'
  return { branch: isCart ? 'fix/checkout' : 'perf/local-search', head: isCart ? '97efb9a' : 'ac817df', hidden: 0, files: isCart ? [
    { path: 'src/checkout.ts', status: '.M', delta: '+18 -4' },
    { path: 'test/checkout.test.ts', status: '??', delta: '' }
  ] : [
    { path: 'ui/search.ts', status: '.M', delta: '+12 -9' },
    { path: 'ui/search.worker.ts', status: '??', delta: '' }
  ] }
}
