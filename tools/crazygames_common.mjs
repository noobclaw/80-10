import fs from 'node:fs'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {homedir} from 'node:os'
export const dep = createRequire(resolve(process.env.CG_MODULES || '../laura-games-1/apps/reellegion/node_modules','entry.cjs'))
export const read = file => fs.readFileSync(file,'utf8')
export const write = (file,obj) => fs.writeFileSync(file,typeof obj === 'string'?obj:JSON.stringify(obj,null,2)+'\n')
export const sha = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex')
export const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trimEnd()
export const head = git('rev-parse','HEAD')
export const zip = 'dist/one-life-crazygames-basic.zip'
export const chrome = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
export const ffmpeg = process.env.FFMPEG || homedir()+'/Library/Python/3.9/lib/python/site-packages/imageio_ffmpeg/binaries/ffmpeg-macos-aarch64-v7.1'
export const cjk = /[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/u
export const sdkURL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js'
