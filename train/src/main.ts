import { Application } from 'pixi.js'

const app = new Application()
await app.init({ resizeTo: window, background: '#cfe3f2', antialias: true })
document.getElementById('app')!.appendChild(app.canvas)
