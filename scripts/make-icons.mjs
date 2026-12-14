import sharp from 'sharp'
import { readFileSync } from 'node:fs'

const fav = readFileSync('public/favicon.svg')
const app = readFileSync('public/app-icon.svg')

await sharp(fav, { density: 600 }).resize(32, 32).png().toFile('public/favicon-32.png')
await sharp(fav, { density: 600 }).resize(48, 48).png().toFile('public/favicon-48.png')
await sharp(app, { density: 300 }).resize(180, 180).png().toFile('public/apple-touch-icon.png')
await sharp(app, { density: 300 }).resize(192, 192).png().toFile('public/icon-192.png')
await sharp(app, { density: 300 }).resize(512, 512).png().toFile('public/icon-512.png')
console.log('Ikon selesai dibuat di /public')
