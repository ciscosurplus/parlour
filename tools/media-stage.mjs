// Temporary, in-memory staging for one exact archive of public media.
// Never installed in the game image. No filenames, archives or input are executed.
import { createServer } from 'node:http'
import { createHash } from 'node:crypto'
const { HASH, SIZE } = process.env
let media, busy = false
createServer((req,res)=>{
 res.setHeader('X-Robots-Tag','noindex, nofollow')
 res.setHeader('Cache-Control','no-store')
 const finish=(code,text='')=>{res.statusCode=code;res.end(text)}
 if(req.url==='/healthz')return finish(200,'ok')
 if(req.url!=='/film/'+HASH+'.tgz')return finish(404)
 if(req.method==='GET'||req.method==='HEAD'){
  if(!media)return finish(404)
  res.setHeader('Content-Type','application/octet-stream')
  res.setHeader('Content-Length',media.length)
  return finish(200,media)
 }
 if(req.method!=='PUT'||media||busy)return finish(405)
 if(req.headers['content-length']!==SIZE)return finish(400)
 busy=true
 const chunks=[]
 req.setTimeout(30000,()=>req.destroy())
 req.on('error',()=>res.destroy())
 req.on('close',()=>{busy=false})
 req.on('data',c=>chunks.push(c))
 req.on('end',()=>{
  const payload=Buffer.concat(chunks)
  if(createHash('sha256').update(payload).digest('hex')!==HASH)return finish(400)
  media=payload
  finish(201)
 })
}).listen(3000)
